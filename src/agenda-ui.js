import {allRows,OWNER,esc,today,result,versioned,archive,showError} from './f8-utils.js';
import {bindAgendaPush} from './agenda-push.js';
import {bindDraft} from './drafts.js';
export function monthlyDate(date,months){const d=new Date(date+'T12:00:00Z'),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()+months);const last=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();d.setUTCDate(Math.min(day,last));return d.toISOString().slice(0,10);}
export async function agendaPage({db,el,profile,onVisit,category='arklok',initial}){
 if(profile.id!==OWNER){el.textContent='Acesso restrito.';return;}
 const defaultFilter=new URLSearchParams(window.location.search).get('agenda')==='hoje'?'hoje':'proximos';
 let rows=[],clients=[],filter=['hoje','atrasadas'].includes(initial?.scope)?initial.scope:defaultFilter;
 async function load(open){
   try{
     [rows,clients]=await Promise.all([
       allRows(()=>db.from('agenda_f8').select('*,clientes(nome)').eq('ficha_categoria',category).order('data').order('hora').order('id')),
       allRows(()=>db.from('clientes').select('id,nome,excluido_em').order('id'))
     ]);
     if(open?.newRecord){
       if(open.followUp){
         const {cliente_id,titulo}=open.followUp;
         if(clients.some(c=>c.id===cliente_id))return form({cliente_id,titulo});
         render();
         const msg=el.ownerDocument.createElement('p');
         msg.textContent='O cliente do orçamento não está disponível. Revise o cadastro antes de agendar.';
         msg.setAttribute('role','alert');el.prepend(msg);
         return;
       }
       return form();
     }
     if(open?.id){
       const row=rows.find(r=>r.id===open.id);
       if(row)return form(row);
     }
     render();
     if(open?.id){
       const msg=el.ownerDocument.createElement('p');msg.textContent='Agendamento indisponível. Confira a agenda atualizada.';
       msg.setAttribute('role','status');el.prepend(msg);
     }
   }catch(error){el.innerHTML='<h1>Agenda</h1><p role="alert"></p>';showError(el.querySelector('p'),error);}
 }
 function render(){
 const day=today();
 const list=rows.filter(r=>{
   if(filter==='todos')return true;
   if(filter==='hoje')return r.data===day;
   return r.status==='agendado'&&(filter!=='atrasadas'||r.data<day);
 });
 el.innerHTML=`<div class="welcome"><div><h1>Agenda e preventivas</h1><p class="muted">Agendamentos, retornos e manutenções periódicas</p></div><button id="newSchedule">+ Agendar</button></div><section id="agendaPush" class="agendaPush" aria-label="Avisos da agenda"></section><div class="actions"><button data-filter="proximos">Pendentes e próximos</button><button data-filter="hoje">Hoje</button><button data-filter="atrasadas">Em atraso</button><button data-filter="todos">Todos</button></div><div>${list.map(r=>`<article class="row"><div><b>${esc(r.titulo)}</b><p>${esc(r.clientes?.nome)} · ${r.data.split('-').reverse().join('/')} ${esc(r.hora?.slice(0,5)||'')}</p><span>${r.status==='agendado'&&r.data<day?'Agendamento atrasado':esc(r.status)}</span></div><div class="actions"><button data-edit="${r.id}">Abrir</button>${r.visita_id?`<button data-visit="${r.visita_id}">Abrir visita</button>`:''}</div></article>`).join('')||'<p>Nenhum agendamento neste filtro.</p>'}</div>`;void bindAgendaPush({db,el:el.querySelector('#agendaPush'),profile});el.querySelector('#newSchedule').onclick=()=>form();el.querySelectorAll('[data-filter]').forEach(b=>{
   const active=b.dataset.filter===filter;
   b.setAttribute('aria-pressed',String(active));
   b.classList.toggle('ghost',!active);
   b.onclick=()=>{filter=b.dataset.filter;render()};
 });el.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>form(rows.find(r=>r.id===b.dataset.edit)));el.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>onVisit(b.dataset.visit));}
 function form(r={}){el.innerHTML=`<h1>${r.id?'Editar agendamento':'Novo agendamento'}</h1><form class="form"><label>Cliente<select name="cliente_id" required><option value="">Selecione</option>${clients.map(c=>`<option value="${c.id}" ${r.cliente_id===c.id?'selected':''}>${esc(c.nome)}</option>`).join('')}</select></label><label>Descrição<input name="titulo" required value="${esc(r.titulo||'')}"></label><label>Data<input name="data" type="date" required value="${r.data||today()}"></label><label>Horário<input name="hora" type="time" value="${esc(r.hora||'')}"></label><label>Situação<select name="status">${['agendado','concluido','cancelado'].map(v=>`<option ${r.status===v?'selected':''}>${v}</option>`).join('')}</select></label>${r.id?'':`<label>Repetir a cada<select name="intervalo"><option value="0">Não repetir</option><option value="1">1 mês</option><option value="3">3 meses</option><option value="6">6 meses</option><option value="12">12 meses</option></select></label><label>Quantidade de ocorrências<input name="quantidade" type="number" min="1" max="60" value="1"></label>`}<label class="wide">Observações<textarea name="observacoes">${esc(r.observacoes||'')}</textarea></label><div class="actions wide"><button>Salvar</button><button type="button" id="cancelSchedule">Voltar</button>${r.id?'<button type="button" id="scheduleVisit">Criar / abrir visita</button><button type="button" id="deleteSchedule" class="danger">Mover para lixeira</button>':''}</div><p class="wide" role="status"></p></form>`;const f=el.querySelector('form'),msg=f.querySelector('[role]'),key=crypto.randomUUID(),draft=bindDraft(f,'agenda:'+(category==='arklok'?'':category+':')+(r.id||'novo'));el.querySelector('#cancelSchedule').onclick=render;
 f.onsubmit=async e=>{e.preventDefault();const b=f.querySelector('button');b.disabled=true;try{const values=Object.fromEntries(new FormData(f)),n=Number(values.quantidade||1),interval=Number(values.intervalo||0);delete values.quantidade;delete values.intervalo;values.hora=values.hora||null;if(r.id)result(await versioned(db.from('agenda_f8').update(values).eq('id',r.id),r).select().single());else result(await db.rpc('f8_agendar_serie',{p_dados:{...values,ficha_categoria:category},p_quantidade:interval?n:1,p_intervalo:interval,p_chave:key}));draft.clear();await load();}catch(error){showError(msg,error);b.disabled=false;}};
 if(r.id){el.querySelector('#deleteSchedule').onclick=async()=>{if(!confirm('Mover este agendamento para a lixeira?'))return;try{await archive(db,'agenda_f8',r);await load();}catch(error){showError(msg,error);}};el.querySelector('#scheduleVisit').onclick=async e=>{const button=e.currentTarget;button.disabled=true;try{const id=result(await db.rpc('f8_visita_agenda',{p_id:r.id}));onVisit(id);}catch(error){showError(msg,error);button.disabled=false;}};}}
 await load(initial);
}
