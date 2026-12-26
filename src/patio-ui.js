import {allRows} from './f8-utils.js';
const esc=s=>String(s??'').replace(/[&<>"']/g,m=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[m]));
export const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const period=(data,month)=>data.slice(0,7)===month?'current':data.slice(0,7)<month?'previous':'future';
const checked=r=>{if(r.error)throw r.error;return r.data;};
const patioShopping={"nome":"CONDOMINIO DO PATIO NORTE SHOPPING","endereco":"Estrada do Cajueiro, 1000, km 05 — Rodovia MA-201, Saramanta — São José de Ribamar/MA"};
export const shoppingConfigs={
 'patio-norte':{table:'patio_atendimentos',title:'Pátio Norte Shopping',shortName:'Pátio Norte',signatureName:'Shopping Pátio Norte',fileName:'Patio-Norte',clientSearch:'%norte%',clientMatch:/p[aá]tio/i,shopping:patioShopping},
 'shopping-ilha':{table:'ilha_atendimentos',title:'Shopping da Ilha',shortName:'Shopping da Ilha',signatureName:'Shopping da Ilha',fileName:'Shopping-da-Ilha',clientSearch:'%ilha%',clientMatch:/shopping\s+da\s+ilha/i,shopping:{nome:'Shopping da Ilha'}},
 'mirante-peninsula':{table:'mirante_atendimentos',title:'Mirante da Península',shortName:'Mirante da Península',signatureName:'Mirante da Península',fileName:'Mirante-da-Peninsula',clientSearch:'%mirante%',clientMatch:/mirante/i,shopping:{nome:'Mirante da Península'},systems:['CFTV','Incêndio'],clientLabel:'Cliente'},
 'executive-lake-center':{table:'executive_atendimentos',title:'Executive Lake Center',shortName:'Executive Lake Center',signatureName:'Executive Lake Center',fileName:'Executive-Lake-Center',clientSearch:'%executive%',clientMatch:/executive\s+lake\s+center/i,shopping:{nome:'Executive Lake Center'},systems:['CFTV','Incêndio'],clientLabel:'Cliente'}
};
export async function patioPage({db,el,back,category='patio-norte',initial}){
 const config=shoppingConfigs[category];
 const table=()=>db.from(config.table);
 let filter='current',rows=[];
 const shell=body=>{el.innerHTML=`<button class="ghost" id="patioBack">← ${initial?"Início":"Ficha de Controle"}</button><h1>${config.title}</h1>${body}`;el.querySelector('#patioBack').onclick=back;};
 async function list(){
 el.canLeave=null;
 shell('<p role="status">Carregando atendimentos…</p>');
 try{rows=await allRows(()=>table().select('*').order('data',{ascending:false}).order('numero',{ascending:false}));render();}catch(e){shell(`<p role="alert">${esc(e.message)}</p><button id="retry">Tentar novamente</button>`);el.querySelector('#retry').onclick=list;}
 }
 async function deleteAttendance(row,button){
  if(!row||!confirm(`Excluir permanentemente o atendimento #${row.numero} de ${config.title}?`))return;
  button.disabled=true;
  try{
   checked(await table().delete().eq('id',row.id).select('id').single());
   await list();
  }catch(error){
   const message=el.querySelector('#deleteMessage');
   if(message)message.textContent='Não foi possível excluir o atendimento: '+error.message;
   button.disabled=false;
  }
 }
 function render(){const month=today().slice(0,7);shell(`<div class="cards">${[['current','Atendimento no mês corrente'],['previous','Meses anteriores']].map(([key,label])=>`<button class="visitIndicator" data-period="${key}" aria-pressed="${filter===key}"><b>${rows.filter(r=>period(r.data,month)===key).length}</b><span>${label}</span></button>`).join('')}</div><div class="actions"><button class="primary" id="newPatio">+ Novo atendimento</button></div><section class="box"><p id="deleteMessage" role="alert"></p><h2>${filter==='current'?'Atendimentos do mês corrente':'Atendimentos de meses anteriores'}</h2>${rows.filter(r=>period(r.data,month)===filter).map(r=>`<article class="box"><strong>#${r.numero} · ${r.data.split('-').reverse().join('/')}</strong><p>${esc(r.tipo)} · ${esc(r.sistema)} · ${esc(r.hora_chegada?.slice(0,5)||'')} – ${esc(r.hora_saida?.slice(0,5)||'')}</p><p>${esc(r.problema)}</p><div class="actions"><button data-edit="${r.id}">Abrir atendimento</button><button class="danger" data-delete="${r.id}">Excluir atendimento</button></div></article>`).join('')||'<p>Nenhum atendimento neste período.</p>'}</section>`);
 el.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{filter=b.dataset.period;render();});el.querySelector('#newPatio').onclick=()=>form();el.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>form(rows.find(r=>r.id===b.dataset.edit)));
 el.querySelectorAll('[data-delete]').forEach(button=>button.onclick=()=>deleteAttendance(rows.find(row=>row.id===button.dataset.delete),button));
 }
 async function form(row){
 let shopping={...row?.shopping,...config.shopping},signature=row?.assinatura||null,dirty=false;
 if(!row){try{const clients=checked(await db.from('clientes').select('nome,documento,endereco,telefone,email,excluido_em').ilike('nome',config.clientSearch));const found=clients.find(c=>!c.excluido_em&&config.clientMatch.test(c.nome));if(found){const {excluido_em,...contact}=found;shopping={...contact,...config.shopping};}}catch(e){shell(`<p role="alert">${esc(e.message)}</p>`);return;}}
 shell(`<h2>${row?'Atendimento #'+row.numero:'Novo atendimento'}</h2><p>${esc(shopping.nome)}${shopping.endereco?' · '+esc(shopping.endereco):''}</p><form id="patioForm" class="box"><div class="grid"><label>Data<input type="date" name="data" required value="${row?.data||today()}"></label>${[['hora_chegada','Hora da chegada'],['hora_saida','Hora da saída']].map(([key,label])=>`<label>${label}<input type="time" name="${key}" value="${row?.[key]?.slice(0,5)||''}"></label>`).join('')}${[['tipo','Tipo de atendimento',['Preventiva','Corretiva','Emergencial']],['sistema','Sistema',config.systems||['CFTV','Pânico']]].map(([key,label,values])=>`<label>${label}<select name="${key}" required><option value="">Selecione</option>${values.map(v=>`<option ${row?.[key]===v?'selected':''}>${v}</option>`).join('')}</select></label>`).join('')}</div>${[['problema','Problema relatado'],['servico','Serviço executado'],['observacao','Observação']].map(([key,label])=>`<label>${label}<textarea rows="4" name="${key}">${esc(row?.[key])}</textarea></label>`).join('')}<div style="display:grid;grid-template-columns:minmax(0,1fr);gap:28px;min-width:0"><div><div style="height:130px;display:flex;align-items:center"><span data-signature-status>Carregando assinatura…</span><img hidden data-signature alt="Assinatura F8" style="width:100%;max-height:110px;object-fit:contain"></div><strong style="display:block;border-top:1px solid #999">F8 Soluções em Tecnologia</strong></div><div><canvas id="patioSignature" width="600" height="260" aria-label="Assinatura manuscrita de ${config.signatureName}" style="display:block;width:100%;height:auto;aspect-ratio:30/13;border:1px solid #ccd5dd;touch-action:none;background:white"></canvas><strong style="display:block;border-top:1px solid #999">${config.signatureName}</strong><button type="button" id="clearSignature" class="ghost">Limpar assinatura</button></div></div><p role="status" id="patioMessage"></p><div class="actions"><button type="submit" class="primary">Salvar atendimento</button><button type="button" id="patioCancel">Voltar</button>${row?'<button type="button" id="patioPdf">Baixar PDF</button>':''}</div></form>`);
 const f=el.querySelector('#patioForm'),message=el.querySelector('#patioMessage'),canvas=el.querySelector('canvas'),ctx=canvas.getContext('2d');ctx.lineWidth=3;ctx.lineCap='round';let drawing=false;
 const signatureImage=f.querySelector('[data-signature]'),loading=f.querySelector('[data-signature-status]');
 // Keep the form usable while the company's signature is loading.
 import('./quote-signature.js').then(({quoteSignature})=>{
   if(!f.isConnected)return;
   signatureImage.src=quoteSignature;
   signatureImage.hidden=false;
   loading.remove();
 }).catch(()=>{loading.textContent='Prévia da assinatura indisponível. Confira a conexão antes de exportar.';});
 if(signature){const img=new Image();img.onload=()=>{if(!dirty)ctx.drawImage(img,0,0,600,260);};img.src=signature;}
 const point=e=>{const rect=canvas.getBoundingClientRect();return [(e.clientX-rect.left)*600/rect.width,(e.clientY-rect.top)*260/rect.height];};
 canvas.onpointerdown=e=>{drawing=true;dirty=true;canvas.setPointerCapture(e.pointerId);ctx.beginPath();ctx.moveTo(...point(e));ctx.lineTo(...point(e));ctx.stroke();};canvas.onpointermove=e=>{if(drawing){ctx.lineTo(...point(e));ctx.stroke();}};const stop=()=>{if(drawing){drawing=false;signature=canvas.toDataURL('image/png');}};canvas.onpointerup=stop;canvas.onpointercancel=stop;
 el.querySelector('#clearSignature').onclick=()=>{ctx.clearRect(0,0,600,260);signature=null;dirty=true;};f.oninput=()=>{dirty=true;};
 el.canLeave=()=>!f.querySelector('button[type="submit"]').disabled&&(!dirty||confirm('Sair sem salvar as alterações?'));
 el.querySelector('#patioCancel').onclick=()=>{if(el.canLeave())return initial?back():list();};
 el.querySelector('#patioBack').onclick=()=>{if(el.canLeave())return back();};
 f.onsubmit=async e=>{e.preventDefault();const buttons=f.querySelectorAll('button');buttons.forEach(b=>b.disabled=true);try{const payload={...Object.fromEntries(new FormData(f)),shopping,assinatura:signature};payload.hora_chegada||=null;payload.hora_saida||=null;const saved=checked(await (row?table().update(payload).eq('id',row.id):table().insert(payload)).select('*').single());dirty=false;await form(saved);}catch(e){message.textContent='Não foi possível salvar: '+e.message;buttons.forEach(b=>b.disabled=false);}};
 if(row){
   const button=el.querySelector('#patioPdf');
   button.onclick=async()=>{
     if(dirty){message.textContent='Salve as alterações antes de exportar.';return;}
     button.disabled=true;
     message.textContent='Preparando PDF…';
     try{
       const {patioPdf}=await import('./patio-pdf.js');
       if(!button.isConnected)return;
       if(dirty){message.textContent='Salve as alterações antes de exportar.';return;}
       patioPdf(row,config).save(`Atendimento-${config.fileName}-${row.numero}.pdf`);
       message.textContent='';
     }catch{message.textContent='Não foi possível gerar o PDF. Confira a conexão e tente novamente.';}
     finally{button.disabled=false;}
   };
 }
 }
 if(initial?.newRecord)return form();
 if(initial?.id){
   try{
     const record=checked(await table().select('*').eq('id',initial.id).single());
     if(!el.isConnected)return;
     if(record)return form(record);
   }catch{}
   shell('<p role="alert">Não foi possível abrir o atendimento. Consulte a Ficha de Controle.</p>');
   return;
 }
 await list();
}
