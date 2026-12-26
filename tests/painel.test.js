import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {setImmediate as nextTick} from 'node:timers/promises';
import {JSDOM} from 'jsdom';
import {OWNER,today} from '../src/f8-utils.js';
import {agendaPage} from '../src/agenda-ui.js';
import {financePage} from '../src/financeiro-ui.js';
import {quotesPage} from '../src/orcamentos-ui.js';
import {clientsPage} from '../src/clientes-ui.js';
import {patioPage,shoppingConfigs} from '../src/patio-ui.js';

const hooks=registerHooks({resolve(module,ctx,next){
  if(module.endsWith('.css'))return {url:'data:text/javascript,',shortCircuit:true};
  return next(module,ctx);
}});
const {managerPage}=await import('../src/painel-ui.js');
hooks.deregister();
const profile={id:OWNER,ativo:true,nome:'Gestor Teste'};
const sample=()=>({
  dia:today(),propostas:{enviados:3,rascunhos:1,vencidos:1},visitas:1,concluidas:0,atrasadas:2,
  caixa:[{tipo:'entrada',periodo:'atrasado',quantidade:2,valor:1517.86},
    {tipo:'saida',periodo:'semana',quantidade:1,valor:320}],
  hoje:[{destino:'agenda',hora:'08:50',id:'a',titulo:'Revisão <teste>',nome:'Loja'},
    {destino:'visita',hora:'09:50',id:'v',titulo:'CFTV'},
    {destino:'contrato',id:'c',titulo:'Preventiva',categoria:'patio-norte'},
    {destino:'cliente',id:'x',titulo:'Manutenção'}],
  proxima:{destino:'agenda',id:'z',titulo:'Retorno',data:'2031-08-07'}
});
function setup(t){
  const {window}=new JSDOM('<div id="root"></div>',{pretendToBeVisual:true,url:'https://f8.test/'});
  Object.assign(globalThis,{window,document:window.document,localStorage:window.localStorage,FormData:window.FormData});
  window.HTMLCanvasElement.prototype.getContext=()=>({});
  const root=document.querySelector('#root'),$=s=>root.querySelector(s);
  const events=[],timers=new Set(),calls=[];
  window.setInterval=fn=>{timers.add(fn);return fn;};window.clearInterval=fn=>timers.delete(fn);
  const nav=(...args)=>events.push(args);
  const db={rpc:async(name,args)=>{calls.push([name,args]);return {data:sample()}}};
  const open=(props={})=>managerPage({db,el:root,profile,navigate:nav,...props});
  t.after(()=>{root.dispose?.();window.close()});
  return {root,$,open,events,db,window,timers,calls};
}
function tables(data){
  return {from(table){
    let rows=data[table]||[];
    return {select(){return this;},is(key,v){rows=rows.filter(r=>(r[key]??null)===v);return this;},
      eq(key,v){rows=rows.filter(r=>r[key]===v);return this;},order(){return this;},range(){return this;},
      maybeSingle(){return Promise.resolve({data:rows[0]});},single(){return this.maybeSingle();},
      ilike(){return this;},then(resolve,reject){return Promise.resolve({data:rows}).then(resolve,reject);}};
  }};
}

test('a equipe e o perfil desativado não executam consultas do gestor',async t=>{
  const {open,root,calls,timers}=setup(t);
  for(const p of [{id:'tecnico',ativo:true},{id:OWNER,ativo:false},null]){
    await open({profile:p});assert.match(root.textContent,/restrito/);
  }
  assert.deepEqual(calls,[]);assert.equal(timers.size,0);
});

test('uma consulta reúne o dia e os dois fluxos. Ocultar valores persiste sem gravar o extrato',async t=>{
  const {open,$,root,calls,timers,events,window}=setup(t);
  await open();
  assert.deepEqual(calls,[['f8_painel_gestor',{}]]);assert.equal(timers.size,1);
  assert.equal($('[data-stat=sent] b').textContent,'3');
  assert.match($('[data-stat=sent] small').textContent,/1 com validade/);
  assert.equal($('[data-stat=draft] b').textContent,'1');
  assert.match($('[data-stat=late] b').textContent,/1\.517,86/);
  assert.equal($('teste'),null);assert.match($('#mgDay').textContent,/Revisão <teste>/);
  $('[data-kind=saida]').click();
  assert.match($('[data-period=semana] strong').textContent,/320,00/);
  $('#mgPrivacy').click();assert.doesNotMatch(root.textContent,/1\.517|320,00/);
  await open();assert.equal(timers.size,1);assert.doesNotMatch(root.textContent,/1\.517/);
  assert.equal(window.localStorage.length,1);assert.equal(window.localStorage.getItem(window.localStorage.key(0)),'1');
  $('[data-kind=saida]').click();$('[data-period=semana]').click();
  assert.deepEqual(events,[['financeiro',{type:'saida',scope:'semana'}]]);
  assert.equal(timers.size,0);
});

test('atalhos e compromissos abrem a operação e o registro corretos e encerram a atualização',async t=>{
  const {open,$,events,timers}=setup(t);
  for(const [selector,route,options] of [
    ['[data-stat=sent]','orcamentos',{status:'Enviado'}],['[data-stat=draft]','orcamentos',{status:'Rascunho'}],
    ['[data-stat=late]','financeiro',{type:'entrada',scope:'atrasado'}],
    ['[data-stat=visits]','visitasHoje',undefined],['#mgToday','agenda',{scope:'hoje'}],
    ['#mgOverdue','agenda',{scope:'atrasadas'}],['#mgBook','agenda',{newRecord:true}],
    ['#mgNewQuote','orcamentos',{newRecord:true}],
    ['[data-task="0"]','agenda',{id:'a'}],['[data-task="1"]','nova',{id:'v'}],
    ['[data-task="2"]','contrato',{category:'patio-norte',id:'c'}],
    ['[data-task="3"]','clientes',{id:'x'}],['[data-task="-1"]','agenda',{id:'z'}],
    ['.mg-favs [data-contract=shopping-ilha]','contrato',{category:'shopping-ilha',newRecord:true}],
    ['.mg-favs [data-contract=patio-norte]','contrato',{category:'patio-norte',newRecord:true}]
  ]){
    await open();$(selector).click();
    assert.deepEqual(events.pop(),[route,options],selector);
    assert.equal(timers.size,0);
  }
});

test('o carregamento não bloqueia atalhos, não sobrepõe consultas e não redesenha outra página',async t=>{
  const {open,$,root,events,window,db,timers}=setup(t);
  const {promise,resolve}=Promise.withResolvers();let calls=0;
  db.rpc=()=>{calls++;return promise;};
  const opened=open();
  assert.ok($('#openQuotes'));assert.equal($('#mgRefresh').disabled,true);
  await [...timers][0]();assert.equal(calls,1);
  $('#openQuotes').click();root.innerHTML='<h1>Orçamentos</h1>';
  resolve({data:sample()});await opened;
  window.dispatchEvent(new window.Event('online'));assert.equal(calls,1);
  assert.equal(events[0][0],'orcamentos');assert.equal(root.textContent,'Orçamentos');
});

test('falha de conexão não vira saldo zerado e o último resumo fica identificado até a reconexão',async t=>{
  const {open,$,db,window,timers}=setup(t);
  db.rpc=async()=>({error:'falha'});await open();
  assert.equal($('#mgError').hidden,false);assert.equal($('[data-stat=late] b').textContent,'—');
  db.rpc=async()=>({data:sample()});await $('#mgError button').onclick();
  assert.ok($('#mgError').hidden);assert.match($('[data-stat=late] b').textContent,/1\.517/);
  Object.defineProperty(window.document,'hidden',{value:true,configurable:true});
  db.rpc=async()=>({error:'falha'});await [...timers][0]();assert.ok($('#mgError').hidden);
  Object.defineProperty(window.document,'hidden',{value:false});
  await [...timers][0]();assert.match($('#mgError').textContent,/Sem atualização/);
  assert.match($('[data-stat=late] b').textContent,/1\.517/);
});

test('busca respeita a digitação mais recente, escapa o texto e abre por ID',async t=>{
  const {open,$,db,window,events}=setup(t);
  await open();
  const pending=Promise.withResolvers(),queries=[];
  window.setTimeout=(fn,ms)=>{if(ms===260)queueMicrotask(fn)};
  db.rpc=(name,{p_termo})=>{
    queries.push([name,p_termo]);
    return p_termo==='il'?pending.promise:{data:[
      {destino:'cliente',titulo:'Unidade <script>',id:'cliente-2'},
      {destino:'orcamento',titulo:'Proposta',id:'q1'}]};
  };
  const type=async term=>{const input=$('#mgSearch');input.value=term;input.oninput();await nextTick()};
  await type('i');assert.deepEqual(queries,[]);
  await type('il');await type('ilha');
  pending.resolve({data:[{destino:'cliente',titulo:'Resposta antiga'}]});await nextTick();
  assert.deepEqual(queries,[['f8_busca_painel','il'],['f8_busca_painel','ilha']]);
  assert.equal($('#mgResults script'),null);assert.match($('#mgResults').textContent,/Unidade <script>/);
  assert.doesNotMatch($('#mgResults').textContent,/antiga/);
  $('#mgResults section button').click();assert.deepEqual(events[0],['clientes',{id:'cliente-2'}]);
});

test('listas financeiras separam vencidos, hoje e próximos sete dias, mesmo com baixas parciais',async t=>{
  const {root:el,$}=setup(t);
  const offset=n=>{const d=new Date(today()+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10)};
  const row=(id,tipo,n,props={})=>({id,descricao:id,tipo,vencimento:offset(n),valor:100,status:'pendente',...props});
  const db=tables({financeiro_f8:[
    row('parcial','entrada',-45,{financeiro_baixas:[{valor:80,data:offset(-1)}]}),
    row('quitada','entrada',-1,{financeiro_baixas:[{valor:100,data:offset(-1)}]}),
    row('agora','entrada',0),row('pagar','saida',0),row('semana','saida',7),
    row('depois','saida',8),row('cancelada','saida',3,{status:'cancelado'}),
    row('amanha','entrada',1),row('lixeira','entrada',4,{excluido_em:'x'}),
    row('ja-baixada','saida',4,{financeiro_baixas:[{valor:100,data:today()}]})
  ]});
  for(const [type,scope,id] of [['entrada','atrasado','parcial'],['entrada','hoje','agora'],
    ['saida','hoje','pagar'],['entrada','semana','amanha'],['saida','semana','semana']]){
    await financePage({db,el,profile,initial:{type,scope}});
    assert.deepEqual([...el.querySelectorAll('[data-edit-finance]')].map(b=>b.dataset.editFinance),[id]);
    if(id==='parcial')assert.match($('#financeList').textContent,/Restante.*20,00/);
    $('#clearDue').click();assert.equal($('#financeStatus').value,'');assert.equal($('#financeType').value,'');
  }
});

test('a lista de enviados começa pelos vencidos e os outros atalhos abrem rascunhos ou um formulário',async t=>{
  const {root:el,$,timers}=setup(t);
  const q={numero:'123',cliente:'Loja',itens:[],data:today(),status:'Enviado'};
  const db=tables({orcamentos_f8:[{...q,id:'sem'},{...q,id:'hoje',validade:today()},
    {...q,id:'vencido',validade:'2000-01-01'},{...q,id:'r',status:'Rascunho'},
    {...q,id:'arquivado',excluido_em:'2001-01-01'}]});
  const ids=()=>[...el.querySelectorAll('[data-edit]')].map(n=>n.dataset.edit);
  const open=initial=>quotesPage({db,el,profile,initial});
  await open({status:'Enviado'});assert.deepEqual(ids(),['vencido','sem','hoje']);
  assert.match($('.quoteList').textContent,/Validade vencida em 01\/01\/2000/);
  $('#clearQuoteStatus').click();assert.equal(ids().length,4);
  await open({status:'Rascunho'});assert.deepEqual(ids(),['r']);
  await open({id:'r'});assert.equal($('[name=status]').value,'Rascunho');assert.equal(timers.size,0);
  await open({newRecord:true});assert.ok($('#quoteForm'));assert.equal(timers.size,0);
  await open({id:'arquivado'});assert.equal($('#quoteForm'),null);assert.match(el.textContent,/indisponível/);
});

test('agenda diferencia atrasados de cancelados e abre o compromisso ou novo agendamento',async t=>{
  const {root:el,$}=setup(t);
  const r={ficha_categoria:'arklok',status:'agendado',titulo:'Vistoria',data:'2001-02-05'};
  const db=tables({agenda_f8:[{...r,id:'ag'},{...r,id:'can',status:'cancelado'},
    {...r,id:'ok',status:'concluido'},{...r,id:'hoje',data:today()},{...r,id:'trash',excluido_em:'x'}]});
  const open=initial=>agendaPage({db,el,profile,initial});
  await open({scope:'atrasadas'});assert.equal(el.querySelectorAll('[data-edit]').length,1);
  assert.equal($('[data-edit]').dataset.edit,'ag');
  await open({scope:'hoje'});assert.equal($('[data-edit]').dataset.edit,'hoje');
  await open({id:'ag'});assert.equal($('[name=titulo]').value,'Vistoria');assert.ok($('#scheduleVisit'));
  await open({newRecord:true});assert.equal($('[name=titulo]').value,'');assert.ok($('[name=intervalo]'));
});

test('a ficha escolhida na busca usa a identidade do cliente e ignora um cadastro arquivado',async t=>{
  const {root:el,$}=setup(t);
  const db=tables({clientes:[{id:'1',nome:'Teste',cidade:'Recife'},{id:'2',nome:'Teste',cidade:'São Luís'},
    {id:'3',nome:'Teste',excluido_em:'x'}]});
  await clientsPage({db,el,profile,initial:{id:'2'}});
  assert.ok($('#fileBack'));assert.match(el.textContent,/São Luís/);assert.doesNotMatch(el.textContent,/Recife/);
  await clientsPage({db,el,profile,initial:{id:'3'}});
  assert.equal($('#fileBack'),null);assert.ok($('[role=alert]'));
});

test('atalho de contrato abre sem buscar o histórico inteiro. A escolha por ID carrega a ficha correta',async t=>{
  const {root:el,$}=setup(t);
  for(const [category,config] of Object.entries(shoppingConfigs)){
    const db=tables({[config.table]:[{id:'9',numero:41,data:today(),servico:'Rede'}]});
    let closed=0;
    const open=initial=>patioPage({db,el,category,back:()=>closed++,initial});
    await open({newRecord:true});assert.ok($('#patioForm'));assert.equal($('#newPatio'),null);
    assert.equal($('h1').textContent,config.title);$('#patioCancel').click();assert.equal(closed,1);
    await open({id:'9'});assert.equal($('[name=servico]').value,'Rede');assert.ok($('#patioPdf'));
    await open({id:'ausente'});assert.equal($('#patioForm'),null);assert.ok($('[role=alert]'));
  }
});

test('agendar retorno já seleciona o cliente ativo e não grava sem confirmação',async t=>{
  const {root:el,$}=setup(t);
  const q={id:'p',cliente:'Teste',cliente_id:'c',numero:'001234',projeto:'Rede',itens:[],data:today(),status:'Enviado'};
  const db=tables({clientes:[{id:'c',nome:'Teste'}],orcamentos_f8:[
    q,{...q,id:'outro',clientes:{excluido_em:'2020-02-02'}},{...q,id:'sem',cliente_id:null}]});
  let followUp;
  await quotesPage({db,el,profile,initial:{status:'Enviado'},onSchedule:r=>{followUp=r;}});
  assert.equal(el.querySelectorAll('[data-return]').length,1);
  $('[data-return]').click();el.dispose();
  assert.equal(followUp.cliente_id,'c');
  await agendaPage({db,el,profile,initial:{newRecord:true,followUp}});
  assert.equal($('[name=cliente_id]').value,'c');
  assert.match($('[name=titulo]').value,/001234 · Rede/);
  assert.equal($('[name=quantidade]').value,'1');
  await agendaPage({db,el,profile,initial:{newRecord:true,followUp:{cliente_id:'naoexiste'}}});
  assert.ok($('[role=alert]'));assert.equal($('[name=titulo]'),null);
});

test('se o acesso for revogado durante a sessão o painel remove o resumo e interrompe a atualização',async t=>{
  const {open,db,$,root,timers}=setup(t);
  await open();assert.ok($('#mgCash'));
  db.rpc=async()=>({error:{code:'42501'}});
  await $('#mgRefresh').onclick();assert.equal($('#mgCash'),null);
  assert.equal(timers.size,0);assert.match(root.textContent,/restrito/);
});
