import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {OWNER,today} from '../src/f8-utils.js';
import {quotesPage} from '../src/orcamentos-ui.js';
import {financePage} from '../src/financeiro-ui.js';
import {clientsPage} from '../src/clientes-ui.js';
import {patioPdf} from '../src/patio-pdf.js';
import {shoppingConfigs} from '../src/patio-ui.js';

const profile={id:OWNER,nome:'Teste'};
const prevent={preventDefault(){}};
const active={id:'a',nome:'Clínica Exemplo',documento:'100'};
const archived={id:'b',nome:active.nome,documento:'200',excluido_em:'2026-01-01'};
const proposal={id:'q',numero:'000001',data:today(),cliente:active.nome,documento:active.documento,
  cliente_id:active.id,projeto:'Manutenção',status:'Enviado',itens:[{descricao:'Rede',quantidade:1,valor:90}]};

function setup(t,quotes=[proposal]){
  const dom=new JSDOM('<main id="page"></main>',{url:'https://f8.test/',pretendToBeVisual:true});
  const {window}=dom;
  Object.assign(globalThis,{window,document:window.document,FormData:window.FormData,localStorage:window.localStorage});
  const el=document.querySelector('main'),$=sel=>el.querySelector(sel);
  const input=(s,value)=>{$(s).value=value;$(s).dispatchEvent(new window.Event('input',{bubbles:true}));};
  const timers=new Set(),writes=[],reads=[];
  window.setInterval=(fn,ms)=>{assert.equal(ms,30000);timers.add(fn);return fn;};
  window.clearInterval=fn=>timers.delete(fn);
  t.after(()=>{el.dispose?.();window.close()});
  const data={clientes:[active,archived],orcamentos_f8:quotes,financeiro_f8:[]};
  const db={from(table){
    let values,head=false;
    return {
      select(key,opts){head=opts?.head;return this;},eq(){return this;},is(){return this;},order(){return this;},
      range(){return this;},insert(v){values=v;return this;},update(v){values=v;return this;},
      single(){writes.push(values);return {data:{id:'q',...values}};},
      then(resolve,reject){reads.push(table);return Promise.resolve(data[table]||[]).then(rows=>resolve({data:head?null:rows,count:rows.length}),reject);}
    };
  }};
  const open=()=>quotesPage({db,el,profile});
  return {el,$,input,db,data,reads,writes,timers,open};
}

test('rascunho de nova proposta conserva a seleção, inclusive com cliente homônimo arquivado',async t=>{
  const {open,$,input,writes}=setup(t,[]);
  await open();await $('#newQuote').onclick();
  input('#clientSearch','clinica');
  assert.equal(document.querySelectorAll('[data-client]').length,1);
  $('[data-client]').click();
  input('.itemDesc','Cabeamento');input('.itemQty','2');input('.itemPrice','8');
  $('#backQuotes').click();await $('#newQuote').onclick();$('.draftNotice button').click();
  assert.equal($('[name=cliente]').value,active.nome);
  await $('#quoteForm').onsubmit(prevent);
  assert.equal(writes[0].cliente_id,'a');
  assert.equal(writes[0].itens[0].quantidade,2);
  assert.ok(!('clienteId' in writes[0]));
});

test('edição recupera rascunho anterior à atualização sem perder o cliente já vinculado',async t=>{
  const {open,$,input,writes}=setup(t);
  await open();await $('[data-edit]').onclick();
  input('[name=projeto]','Revisão de projeto');
  const key=localStorage.key(0),stored=JSON.parse(localStorage.getItem(key));
  delete stored.values.clienteId;
  localStorage.setItem(key,JSON.stringify(stored));
  $('#backQuotes').click();await $('[data-edit]').onclick();$('.draftNotice button').click();
  await $('#quoteForm').onsubmit(prevent);
  assert.equal(writes[0].cliente_id,proposal.cliente_id);
  assert.equal(writes[0].projeto,'Revisão de projeto');
});

test('cadastro arquivado depois do rascunho exige revisão e nunca escolhe outro pelo nome',async t=>{
  const {open,$,input,writes,data}=setup(t,[]);
  await open();await $('#newQuote').onclick();input('#clientSearch','100');$('[data-client]').click();
  data.clientes=[{...active,excluido_em:'2026-02-01'},{...archived,excluido_em:null}];
  $('#backQuotes').click();await $('#newQuote').onclick();$('.draftNotice button').click();
  assert.equal($('#clientLinkNotice').hidden,false);
  await $('#quoteForm').onsubmit(prevent);
  assert.equal(writes.length,0);
  input('#clientSearch','200');$('[data-client]').click();await $('#quoteForm').onsubmit(prevent);
  assert.equal(writes[0].cliente_id,'b');
});

test('a lista sinaliza arquivo, preserva o campo de busca e não altera propostas ao consultar',async t=>{
  const {open,$,input,writes}=setup(t,[proposal,{...proposal,id:'qa',cliente_id:'b',documento:'200',clientes:{excluido_em:archived.excluido_em}}]);
  await open();
  const search=$('#quoteSearch'),graph=$('#quoteDashboard');
  input('#quoteSearch','cliente arquivado');
  assert.equal($('#quoteSearch'),search);assert.equal($('#quoteDashboard'),graph);
  assert.equal(document.querySelectorAll('.quoteRow').length,1);
  await $('[data-edit="qa"]').onclick();
  assert.match($('#clientLinkNotice').textContent,/Cliente arquivado/);
  assert.equal(writes.length,0);
});

test('um único relógio atualiza a lista e uma resposta atrasada não apaga a edição salva',async t=>{
  const {open,$,input,timers,data,el}=setup(t);
  await open();await open();
  assert.equal(timers.size,1);
  let deliver;
  data.orcamentos_f8=new Promise(r=>{deliver=r;});
  const pending=[...timers][0]();
  await Promise.resolve();
  await $('[data-edit]').onclick();assert.equal(timers.size,0);
  input('[name=projeto]','Nova versão');await $('#quoteForm').onsubmit(prevent);
  deliver([proposal]);await pending;
  assert.match($('.quoteRow').textContent,/Nova versão/);
  assert.equal(timers.size,1);
  el.dispose();assert.equal(timers.size,0);
});

test('ao abrir PDF de orçamento, a assinatura carrega antes de habilitar o compartilhamento',async t=>{
  const {open,$}=setup(t);
  await open();await $('[data-edit]').onclick();await $('#printQuote').onclick();
  assert.ok(document.querySelector('#shareQuotePdf'));
  assert.match(document.querySelector('#reportPreview img[alt*="Assinatura"]').src,/^data:image\/png/);
  assert.equal($('#printQuote').disabled,false);
  document.querySelector('#closeQuotePrint').click();
});

test('a busca financeira mantém foco e gráficos, filtra registros e preserva a ação de edição',async t=>{
  const {el,$,input,db,data}=setup(t);
  data.financeiro_f8=['Alfa','Beta'].map((descricao,i)=>({id:String(i),tipo:'entrada',descricao,valor:50,status:'pendente',vencimento:today()}));
  await financePage({db,el,profile});
  const chart=$('.financeChart'),search=$('#financeSearch');
  search.focus();input('#financeSearch','beta');
  assert.equal(document.activeElement,search);assert.equal(chart,$('.financeChart'));
  assert.equal(document.querySelectorAll('.financeRow').length,1);
  await $('[data-edit-finance]').onclick();
  assert.equal($('[name=descricao]').value,'Beta');
});

test('o gestor é avisado sobre propostas e lançamentos antes de confirmar o arquivamento',async t=>{
  const {el,$,db,writes,data}=setup(t);data.financeiro_f8=[{id:'exemplo'}];
  let confirmation;
  window.confirm=msg=>{confirmation=msg;return false;};
  await clientsPage({el,db,profile});
  await $('[data-delete]').onclick();
  assert.match(confirmation,/Orçamentos vinculados: 1/);
  assert.match(confirmation,/Lançamentos vinculados: 1/);
  assert.equal(writes.length,0);
});

test('o PDF das quatro fichas preserva o nome do contrato e cabe em uma página com dados curtos',()=>{
  for(const config of Object.values(shoppingConfigs)){
    const pdf=patioPdf({numero:12,data:today(),servico:'Teste'},config);
    assert.equal(pdf.getNumberOfPages(),1);
    assert.ok(pdf.output().includes(config.shortName));
  }
});

test('exportação de projeto só libera as ações depois que o PDF fica pronto',async t=>{
  const {el,$,input}=setup(t);
  const {projectsPage}=await import('../src/projetos-ui.js');
  const {quoteLogo}=await import('../src/quote-logo.js');
  const project={id:'project',nome:'Projeto teste',planta:{image:quoteLogo,width:500,height:500,cameras:[]}};
  const db={from(){return {select(){return this;},eq(){return this;},
    order(){return Promise.resolve({data:[project]});},single(){return Promise.resolve({data:project});}
  }}};
  const previous=globalThis.Image;
  globalThis.Image=class{async decode(){}};
  t.after(()=>{globalThis.Image=previous;});
  window.HTMLCanvasElement.prototype.getContext=()=>({fillRect(){},drawImage(){}});
  window.HTMLCanvasElement.prototype.toDataURL=()=>quoteLogo;
  projectsPage({db,el,profile,back(){}});
  $('[data-kind=cftv]').click();
  await new Promise(resolve=>setImmediate(resolve));
  await $('[data-open]').onclick();
  assert.equal($('#scanPlan'),null);
  assert.ok($('#surveyPlan')&&$('#surveyVideo')&&$('#drawPlan')&&$('#planUpload'));
  assert.equal($('#shareProject').hidden,true);
  await $('#exportProject').onclick();
  assert.equal($('#shareProject').hidden,false);
  assert.equal($('#downloadProject').hidden,false);
  assert.equal($('#openProjectPdf').hidden,false);
  assert.match($('#openProjectPdf').href,/^blob:/);
  assert.match($('#downloadProject').download,/\.pdf$/);
  input('[name=nome]','Alteração');
  assert.equal($('#shareProject').hidden,true);
  assert.equal($('#openProjectPdf').hidden,true);
});
