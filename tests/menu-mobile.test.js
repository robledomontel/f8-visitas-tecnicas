import test from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {setImmediate as tick} from 'node:timers/promises';
import {JSDOM} from 'jsdom';
import {OWNER,today} from '../src/f8-utils.js';
import {mountMobileMenu} from '../src/mobile-menu.js';

const owner={id:OWNER,nome:'Gestor',ativo:true};
const team={id:'tecnico',nome:'Técnico',ativo:true};
const managerLabels=['Início','Agenda','Clientes','Financeiro','Áreas'];
function checkBar(document,selected,labels=managerLabels){
  const controls=[...document.querySelectorAll('#f8Mobile .mg-bar button')];
  assert.equal(document.querySelectorAll('#f8Mobile').length,1);
  assert.deepEqual(controls.map(b=>b.textContent),labels);
  assert.ok(controls.every(b=>b.querySelector('svg')&&b.type==='button'));
  assert.deepEqual(controls.filter(b=>b.hasAttribute('aria-current')).map(b=>b.dataset.route),[selected]);
}

test('Áreas exibe apenas os módulos do sistema permitidos, sem a seção de visitas',()=>{
  const {window}=new JSDOM('<div id="app"></div>');
  const host=window.document.querySelector('#app');
  for(const profile of [owner,team]){
    const menu=mountMobileMenu(host,profile,'home',()=>{});
    menu.querySelector('.mg-bar [data-route=areas]').click();
    const sheet=menu.querySelector('.mobileAreas');
    assert.equal(sheet.closest('[hidden]'),null);
    assert.equal(sheet.querySelectorAll('.mobileLinks').length,1);
    assert.doesNotMatch(sheet.textContent,/Arklok/i);
    assert.deepEqual([...sheet.querySelectorAll('[data-route]')].map(b=>b.textContent),profile===owner
      ?['Ficha de Controle','Orçamentos','Controle financeiro','Clientes','Agenda e preventivas','Projetos','Senhas','Histórico e recuperação']
      :['Ficha de Controle','Clientes']);
  }
  window.close();
});

test('o destaque de Áreas acompanha cada módulo e volta à guia atual ao fechar',()=>{
  const {window}=new JSDOM('<div id="app"></div>'),d=window.document;
  const host=d.querySelector('#app'),events=[];
  const root=mountMobileMenu(host,owner,'hub',n=>events.push(n));
  const toggle=root.querySelector('.mg-bar [data-route=areas]');
  checkBar(d,'hub');
  for(const name of ['agenda','financeiro','clientes']){
    root.setRoute(name);checkBar(d,name);
    toggle.click();checkBar(d,'areas');
    assert.equal(toggle.getAttribute('aria-expanded'),'true');
    assert.equal(root.querySelector('.mobileAreas [aria-current]').dataset.route,name);
    d.activeElement.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true}));
    assert.equal(toggle.getAttribute('aria-expanded'),'false');checkBar(d,name);
  }
  for(const name of ['projetos','sistemas','controle','recuperacao','orcamentos','contrato','home','nova','gerenciar','visitas','pendencias']){
    root.setRoute(name);checkBar(d,'areas');
    toggle.click();
    const selected=['projetos','sistemas','recuperacao','orcamentos'].includes(name)?name:'controle';
    assert.equal(root.querySelector('.mobileAreas [aria-current]').dataset.route,selected);
    root.querySelector('.mobileShade').click();checkBar(d,'areas');
  }
  assert.equal(events.length,0);
  window.close();
});

test('o rodapé da equipe mantém somente os destinos permitidos',()=>{
  const {window}=new JSDOM('<div id="app"></div>'),d=window.document;
  const host=d.querySelector('#app'),events=[];
  const root=mountMobileMenu(host,team,'controle',name=>events.push(name));
  checkBar(d,'controle',['Início','Visitas','Nova visita','Clientes','Áreas']);
  const allowed=['controle','gerenciar','clientes','areas','nova'];
  for(const b of root.querySelectorAll('button[data-route]'))assert.ok(allowed.includes(b.dataset.route));
  root.querySelector('.mg-bar [data-route=gerenciar]').click();
  assert.deepEqual(events,['gerenciar']);
  window.close();
});

async function setup(t,profile=owner,url='https://f8.test/'){
  const {window}=new JSDOM('<div id="app"></div>',{url,pretendToBeVisual:true});
  const d=window.document;
  Object.assign(globalThis,{window,document:d,FormData:window.FormData,localStorage:window.localStorage});
  window.matchMedia=()=>({matches:true});
  window.HTMLCanvasElement.prototype.getContext=()=>({});
  let confirmLeave=false,prompts=0;
  globalThis.confirm=window.confirm=()=>{prompts++;return confirmLeave};
  const timers=new Set(),reads=[];
  window.setInterval=fn=>{timers.add(fn);return fn};
  window.clearInterval=fn=>timers.delete(fn);
  globalThis.footerDb={
    auth:{getSession:async()=>({data:{session:{user:{id:profile.id}}}}),signOut:async()=>({})},
    rpc:async name=>{
      reads.push(name);
      return {data:name==='f8_painel_gestor'?{dia:today(),caixa:[],propostas:{enviados:0,rascunhos:0,vencidos:0},hoje:[],visitas:0,concluidas:0,atrasadas:0}:[]};
    },
    from(name){
      reads.push(name);
      const q={select(){return q},order(){return q},range(){return q},limit(){return q},
        eq(){return q},is(){return q},ilike(){return q},maybeSingle(){return Promise.resolve({data:profile})},
        then(resolve,reject){return Promise.resolve({data:[],count:0}).then(resolve,reject)}};
      return q;
    }
  };
  const hooks=registerHooks({resolve(id,ctx,next){
    if(id==='@supabase/supabase-js')return {url:'data:text/javascript,export const createClient=()=>globalThis.footerDb',shortCircuit:true};
    if(id.endsWith('.css'))return {url:'data:text/javascript,',shortCircuit:true};
    return next(id,ctx);
  }});
  t.after(()=>{hooks.deregister();d.querySelector('#manager')?.dispose?.();d.querySelector('#page')?.dispose?.();window.close();delete globalThis.footerDb});
  await import('../src/main.js?footer='+encodeURIComponent(t.name));await tick();
  const $=s=>d.querySelector(s);
  const click=async s=>{const b=$(s);assert.ok(b,s);await b.onclick();await tick()};
  const tab=name=>click('.mg-bar [data-route="'+name+'"]');
  const area=async name=>{await tab('areas');await click('.mobileAreas [data-route="'+name+'"]')};
  const edit=s=>{const input=$(s);assert.ok(input,s);input.value='Teste';input.dispatchEvent(new window.Event('input',{bubbles:true}));};
  return {d,$,tab,area,click,timers,edit,reads,prompts:()=>prompts,allow:()=>{confirmLeave=true}};
}

test('o mesmo rodapé atravessa painel, módulos e fichas de contrato sem acumular consultas',async t=>{
  const {d,$,tab,area,click,timers}=await setup(t);
  checkBar(d,'hub');
  const icons=[...d.querySelectorAll('.mg-bar svg')].map(svg=>svg.innerHTML);
  for(const [route,selector] of [['agenda','#newSchedule'],['clientes','#clientList'],['financeiro','#financeMonth']]){
    await tab(route);checkBar(d,route);assert.ok($(selector));assert.equal(timers.size,0);
    assert.deepEqual([...d.querySelectorAll('.mg-bar svg')].map(svg=>svg.innerHTML),icons);
  }
  for(const [route,selector] of [['orcamentos','#quoteSearch'],['recuperacao','#snapshots'],['projetos','#projectBody'],
    ['sistemas','#systemsBack'],['controle','#openArklok']]){
    await area(route);checkBar(d,'areas');assert.ok($(selector),route);
    assert.equal($('.mobileAreas [aria-current]').dataset.route,route);
    assert.equal(timers.size,route==='orcamentos'?1:0);
  }
  for(const [action,selector] of [['[data-go=gerenciar]','#visitSearch'],['[data-go=visitas]','#page h1'],['[data-visit-filter=pendencias]','#page h1']]){
    await click('#openArklok');assert.ok($('[data-visit-filter]'));
    await click('#page '+action);checkBar(d,'areas');assert.ok($(selector));
    assert.equal($('.mobileAreas [aria-current]').dataset.route,'controle');
    await area('controle');
  }
  for(const category of ['patio-norte','shopping-ilha','mirante-peninsula','executive-lake-center']){
    await area('controle');await click('[data-control-category="'+category+'"]');
    checkBar(d,'areas');assert.ok($('#newPatio'));assert.equal($('.mobileAreas [aria-current]').dataset.route,'controle');
  }
  await tab('hub');checkBar(d,'hub');assert.equal(timers.size,1);
  await click('#hubOut');assert.ok($('#login'));assert.equal($('#f8Mobile'),null);
});

test('entrada pela notificação da agenda marca Agenda antes de passar pelo início',async t=>{
  const {d,reads,$,tab}=await setup(t,owner,'https://f8.test/?agenda=hoje');
  checkBar(d,'agenda');assert.ok($('#newSchedule'));
  assert.ok(!reads.includes('f8_painel_gestor'));
  await tab('hub');checkBar(d,'hub');
});

test('a navegação de campo não executa consultas exclusivas do gestor',async t=>{
  const {d,tab,area,click,reads}=await setup(t,team);
  const labels=['Início','Visitas','Nova visita','Clientes','Áreas'];
  checkBar(d,'controle',labels);
  await tab('gerenciar');checkBar(d,'gerenciar',labels);
  await area('controle');await click('#openArklok');
  await click('[data-visit-filter=pendencias]');checkBar(d,'areas',labels);
  await tab('controle');checkBar(d,'controle',labels);
  assert.ok(!reads.some(name=>/painel|financeiro|orcamentos|agenda/.test(name)));
});

test('cancelar a saída mantém o conteúdo e o destaque na ficha de atendimento',async t=>{
  const {d,click,edit,tab,$,allow,prompts}=await setup(t);
  await click('.mg-favs [data-contract="patio-norte"]');
  edit('#patioForm [name=servico]');
  await tab('agenda');assert.equal(prompts(),1);checkBar(d,'areas');
  assert.equal($('#patioForm [name=servico]').value,'Teste');
  allow();await tab('agenda');checkBar(d,'agenda');assert.ok($('#newSchedule'));
});

test('projetos, senhas e visitas preservam alterações quando a navegação é cancelada',async t=>{
  const {d,click,edit,area,tab,$,allow,prompts}=await setup(t);
  await area('projetos');await click('[data-kind=cftv]');await click('#newProject');
  edit('#projectForm [name=nome]');await tab('hub');checkBar(d,'areas');
  assert.equal($('#projectForm [name=nome]').value,'Teste');assert.equal(prompts(),1);
  $('#projectForm [name=nome]').value='';
  allow();await area('sistemas');await click('[data-system-group=cftv]');await click('#newCftv');
  edit('#cftvForm [name=cliente]');
  window.confirm=()=>false;
  await tab('financeiro');assert.equal($('#cftvForm [name=cliente]').value,'Teste');checkBar(d,'areas');
  window.confirm=()=>true;
  await area('controle');await click('#openArklok');await click('#page [data-go=nova]');
  edit('#visit [name=numero_chamado]');
  window.confirm=()=>false;
  await tab('clientes');assert.equal($('#visit [name=numero_chamado]').value,'Teste');checkBar(d,'areas');
  window.confirm=()=>true;
  await tab('clientes');checkBar(d,'clientes');
});
