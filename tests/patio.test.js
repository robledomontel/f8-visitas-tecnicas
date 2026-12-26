import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {patioPage,shoppingConfigs} from '../src/patio-ui.js';

for(const [category,config] of Object.entries(shoppingConfigs)){
 test(`${config.title}: formulário, gravação e isolamento de atendimentos`,async()=>{
  const dom=new JSDOM('<main></main>');
  global.document=dom.window.document;
  global.FormData=dom.window.FormData;
  dom.window.HTMLCanvasElement.prototype.getContext=()=>({});
  let saved;
  const tables=[];
  const db={from(table){
   tables.push(table);
   const q={select(){return q;},order(){return q;},ilike(){return q;},single(){return q;},insert(payload){saved={id:'attendance',numero:1,...payload};return q;},then(resolve){return Promise.resolve({data:table==='clientes'?[]:saved||[],error:null}).then(resolve);}};
   return q;
  }};
  const el=document.querySelector('main');
  await patioPage({db,el,category,back(){}});
  assert.equal(el.querySelector('h1').textContent,config.title);
  el.querySelector('#newPatio').click();
  await new Promise(resolve=>setTimeout(resolve,0));
  const form=el.querySelector('form');
  await import('../src/quote-signature.js');
  await new Promise(resolve=>setTimeout(resolve,0));
  const signature=form.querySelector('[data-signature]');
  assert.equal(signature.hidden,false);
  assert.ok(signature.src.startsWith('data:image/png;base64,'));
  const expected=config.systems||['CFTV','Pânico'];
  assert.deepEqual([...form.elements.sistema.options].map(o=>o.value),['',...expected]);
  form.elements.tipo.value='Preventiva';
  form.elements.sistema.value=expected[1];
  form.elements.problema.value='Verificar sistema';
  form.dispatchEvent(new dom.window.Event('submit',{cancelable:true}));
  await new Promise(resolve=>setTimeout(resolve,0));
  assert.equal(saved.sistema,expected[1]);
  assert.equal(saved.shopping.nome,config.shopping.nome);
  assert.ok(tables.filter(t=>t!=='clientes').every(t=>t===config.table));
  assert.ok(el.querySelector('#patioPdf'));
  dom.window.close();
 });
}
