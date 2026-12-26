import {test} from 'node:test';
import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import {setImmediate as nextTick} from 'node:timers/promises';
import {JSDOM} from 'jsdom';
import {OWNER,today} from '../src/f8-utils.js';

test('atalhos abrem diretamente, o painel mantém os indicadores e a última navegação prevalece',async t=>{
  const dom=new JSDOM('<div id="app"></div>',{url:'https://f8.test/',pretendToBeVisual:true});
  const {window}=dom;
  Object.assign(globalThis,{document:window.document,window,FormData:window.FormData,localStorage:window.localStorage});
  window.matchMedia=()=>({matches:true});
  const timers=new Set(),panelTimers=new Set(),calls=[],modules=[];
  window.setInterval=(fn,ms)=>{
    if(ms===60000)panelTimers.add(fn);
    else{assert.equal(ms,30000);timers.add(fn);}
    return fn;
  };
  window.clearInterval=fn=>{timers.delete(fn);panelTimers.delete(fn);};
  const profile={id:OWNER,ativo:true,nome:'Teste'};
  let waiting;
  globalThis.testDatabase={
    auth:{getSession:async()=>({data:{session:{user:{id:OWNER}}}})},
    rpc(name){
      if(name==='f8_proximo_orcamento')return Promise.resolve({data:'000021'});
      assert.equal(name,'f8_painel_gestor');
      return Promise.resolve({data:{dia:today(),caixa:[],propostas:{enviados:0,vencidos:0,rascunhos:0},visitas:0,concluidas:0,atrasadas:0,hoje:[]}});
    },
    from(table){
      let head=false;
      return {
        select(_,opts){head=!!opts?.head;return this},eq(){return this},is(){return this},
        maybeSingle(){assert.equal(table,'perfis');return Promise.resolve({data:profile})},
        order(){return this},range(){return this},
        then(resolve,reject){
          calls.push(table);
          if(!head&&table==='financeiro_f8'&&waiting)return waiting.then(resolve,reject);
          return Promise.resolve({data:head?null:[],count:0}).then(resolve,reject);
        }
      };
    }
  };
  const hooks=registerHooks({resolve(id,ctx,next){
    if(id==='@supabase/supabase-js')return {url:'data:text/javascript,export const createClient=()=>globalThis.testDatabase',shortCircuit:true};
    if(id.endsWith('.css'))return {url:'data:text/javascript,',shortCircuit:true};
    modules.push(id);
    return next(id,ctx);
  }});
  t.after(()=>{hooks.deregister();dom.window.close();delete globalThis.testDatabase});
  const $=s=>document.querySelector(s);
  const go=async (s)=>{const button=$(s);assert.ok(button,s);await button.onclick();};
  await import('../src/main.js');
  await nextTick();
  assert.ok($('#openQuotes'));assert.equal(panelTimers.size,1);
  for(const [shortcut,ready,reads] of [
    ['#openFinance','#financeMonth',['financeiro_f8']],
    ['#hubAgenda','#newSchedule',['agenda_f8','clientes']],
    ['#hubClients','#clientList',['clientes']],
    ['#openQuotes','#quoteSearch',['orcamentos_f8']]
  ]){
    await go(shortcut);assert.ok($(ready),ready);assert.equal(panelTimers.size,0);
    assert.deepEqual(calls.splice(0).sort(),reads.sort());
    if(shortcut==='#openQuotes'){
      assert.equal(timers.size,1);
      await go('[data-page=financeiro]');assert.equal(timers.size,0);
      await go('[data-page=orcamentos]');assert.equal(timers.size,1);
      calls.length=0;
      await [...timers][0]();
      assert.deepEqual(calls.splice(0),['orcamentos_f8']);
    }
    await go('[data-page=hub]');assert.equal(timers.size,0);assert.equal(panelTimers.size,1);
  }
  for(const [key,selector,pattern] of [
    ['[data-stat=sent]','.quoteDestination',/Enviado/],
    ['[data-stat=draft]','.quoteDestination',/Rascunho/],
    ['[data-stat=late]','#financeEntries h2',/Recebimentos vencidos/],
    ['[data-stat=visits]','#page h1',/Visitas hoje/],
    ['#mgToday','[data-filter="hoje"][aria-pressed="true"]',/Hoje/],
    ['#mgBook','#page h1',/Novo agendamento/],
    ['#mgNewQuote','#page h1',/Novo orçamento/]
  ]){
    await go(key);assert.ok($(selector),key);assert.match($(selector).textContent,pattern);
    assert.equal(panelTimers.size,0);
    await go('[data-page=hub]');assert.equal(panelTimers.size,1);
  }
  await go('[data-kind=saida]');await go('[data-period=semana]');
  assert.match($('#financeEntries h2').textContent,/Pagamentos dos próximos 7 dias/);
  await go('[data-page=hub]');calls.length=0;
  await go('#openVisits');await go('#openArklok');
  assert.equal(document.querySelectorAll('[data-visit-filter]').length,6);
  assert.equal(calls.splice(0).length,6);
  let deliver;
  waiting=new Promise(resolve=>{deliver=resolve;});
  const first=go('[data-page=financeiro]');
  await nextTick();
  assert.equal(calls[0],'financeiro_f8');
  await go('[data-page=orcamentos]');
  deliver({data:[]});await first;
  assert.ok($('#quoteSearch'));assert.equal($('#financeMonth'),null);
  await go('#controlCategoriesBack');assert.equal(timers.size,0);
  await go('[data-control-category=patio-norte]');assert.ok($('#newPatio'));
  assert.equal(modules.some(m=>/jspdf|quote-signature|quote-logo/.test(m)),false);
});
