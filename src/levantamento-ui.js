import {MAX_ROOMS,MAX_PHOTO,photoValid,validateRooms,buildLayout,movedRoom,diagramGeometry} from './levantamento-model.js';
import {withDeadline} from './request-deadline.js';
import {extractVideoFrames,analyzeVideo} from './video-levantamento.js';
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const sizeNames={pequeno:'Pequeno',medio:'Médio',grande:'Grande'};
const shapeNames={retangular:'Retangular',quadrado:'Quadrado',alongado:'Alongado'};
const newRoom=(parent='')=>({id:crypto.randomUUID(),name:'',parent,side:parent?'right':'',photo:''});
export async function compressRoomPhoto(file){
 if(!file||!file.type.startsWith('image/')||file.size>20*1024*1024)throw new Error('Escolha uma imagem de até 20 MB.');
 const url=URL.createObjectURL(file);
 try{
  const img=new Image();img.src=url;await withDeadline(()=>img.decode(),15000,'Não foi possível abrir a foto. Use JPG, PNG ou WebP.');
  const c=document.createElement('canvas'),ctx=c.getContext('2d');
  let max=960;while(max>=320){
   const s=Math.min(1,max/Math.max(img.width,img.height));c.width=Math.round(img.width*s);c.height=Math.round(img.height*s);
   ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(img,0,0,c.width,c.height);
   for(const q of [.78,.62,.48]){const data=c.toDataURL('image/jpeg',q);if(data.length<=MAX_PHOTO)return data;}
   max-=160;
  }throw new Error('Não foi possível compactar a foto.');
 }finally{URL.revokeObjectURL(url);}
}
export function renderRoomDiagram(rooms,layout){
 const g=diagramGeometry(rooms,layout),c=document.createElement('canvas'),scale=Math.min(1,2100/Math.max(g.width,g.height));
 c.width=Math.round(g.width*scale);c.height=Math.round(g.height*scale);const ctx=c.getContext('2d');ctx.scale(scale,scale);
 ctx.fillStyle='#fff';ctx.fillRect(0,0,g.width,g.height);
 ctx.fillStyle='#1c3953';ctx.font='bold 23px Arial';ctx.fillText('CROQUI DE AMBIENTES',24,32);ctx.font='15px Arial';ctx.fillText('Sem escala • conexões informadas • conferir no local',24,53);
 // Explicitly reported connections only; line links are schematic, not door locations.
 ctx.strokeStyle='#597b89';ctx.lineWidth=3;ctx.setLineDash([7,5]);
 for(const n of g.nodes){const p=g.nodes.find(v=>v.id===n.parent);if(!p)continue;ctx.beginPath();ctx.moveTo(p.cx,p.cy);ctx.lineTo(n.cx,n.cy);ctx.stroke();}
 ctx.setLineDash([]);
 for(const n of g.nodes){
  ctx.fillStyle='#f2f7fa';ctx.strokeStyle='#263c4c';ctx.lineWidth=4;ctx.fillRect(n.cx-n.w/2,n.cy-n.h/2,n.w,n.h);ctx.strokeRect(n.cx-n.w/2,n.cy-n.h/2,n.w,n.h);
  ctx.fillStyle='#172e42';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 17px Arial';
  const words=n.name.split(/\s+/),lines=[];let line='';for(const w of words){if(line&&ctx.measureText(line+' '+w).width>n.w-12){lines.push(line);line=w;}else line=line?line+' '+w:w;}if(line)lines.push(line);
  for(const [i,t] of lines.entries())ctx.fillText(t,n.cx,n.cy+(i-(lines.length-1)/2)*20,n.w-10);
 }
 return {image:c.toDataURL('image/png'),width:c.width,height:c.height};
}
async function analyze({db,rooms}){
 const {data,error}=await withDeadline(()=>db.auth.getSession(),12000,'Não foi possível verificar sua sessão.');
 if(error||!data?.session?.access_token)throw new Error('Entre novamente no sistema.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),105000);
 try{
  const r=await fetch('/api/gerar-planta-ambientes',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({rooms,consent:true}),signal:controller.signal});
  let j;try{j=await r.json();}catch{throw new Error('O servidor retornou uma resposta inválida. Tente novamente (IA-RESPONSE).');}if(!r.ok||!Array.isArray(j.rooms))throw new Error(j.error||'Análise indisponível.');
  return j.rooms;
 }finally{clearTimeout(timer);}
}
export function surveyFloorPlan({db,existing,startWithVideo=false}){
 return new Promise(resolve=>{
  let rooms=existing?.rooms?.length?structuredClone(existing.rooms):[newRoom()],layout=existing?.layout?.length?structuredClone(existing.layout):null,mode=existing?.mode||null,busy=false,videoSelection=null,videoImported=!!existing?.rooms?.some(r=>r.videoHint);
  const dialog=document.createElement('dialog');dialog.className='surveyDialog';dialog.style.cssText='width:min(850px,94vw);max-height:92dvh;overflow:auto;border:0;border-radius:16px;padding:18px;color:#1e293b;box-sizing:border-box;';
  dialog.innerHTML=`<style>
 .surveyDialog [hidden]{display:none!important}.surveyDialog button{min-height:42px}.surveyDialog .svRow{border:1px solid #cbd5e1;border-radius:12px;padding:14px;margin:10px 0;background:#fff}.surveyDialog label{display:grid;gap:5px;min-width:0}.surveyDialog input,.surveyDialog select{width:100%;box-sizing:border-box;font-size:16px}.svGrid{display:grid;grid-template-columns:1fr 1fr;gap:10px}.svActions{display:flex;gap:8px;flex-wrap:wrap;margin:12px 0}.svPhoto{width:100%;max-height:150px;object-fit:contain;background:#f1f5f9;border-radius:8px}.svPreview{width:100%;height:auto;max-height:60vh;object-fit:contain;border:1px solid #cbd5e1;border-radius:8px}.svMsg{padding:10px;background:#edf6fa;border-radius:8px}.svAdjust{display:flex;flex-wrap:wrap;gap:6px}.svAdjust button{min-width:42px}.surveyDialog .svConsent{display:flex;align-items:flex-start;gap:8px}.svConsent input{width:auto;margin-top:4px}.surveyDialog::backdrop{background:#0f172a99}@media(max-width:600px){.svGrid{grid-template-columns:1fr}.surveyDialog{padding:12px!important}}
 </style><h2>Criar planta por fotos ou vídeo</h2><p class="muted">Croqui ilustrativo, sem escala. Confira sempre os ambientes e suas conexões. Fotos originais não aparecem no PDF.</p><section class="svRow" id="svVideoSection"><h3>🎥 Levantamento por vídeo</h3><p>Grave percorrendo o imóvel em um vídeo de até 2 minutos. Mostre cada cômodo, girando devagar para mostrar paredes e portas, e filme as passagens entre eles.</p><input id="svVideoCamera" type="file" accept="video/*" capture="environment" hidden><input id="svVideoGallery" type="file" accept="video/*" hidden><div class="svActions"><button type="button" id="svRecordVideo">Gravar vídeo</button><button type="button" id="svChooseVideo" class="ghost">Escolher vídeo</button></div><p id="svVideoInfo" class="muted">O vídeo completo e o áudio não são enviados. Somente quadros compactados serão analisados após sua autorização.</p><div id="svVideoPreview" hidden><img class="svPhoto" id="svVideoThumb" alt="Primeiro quadro do vídeo"><label class="svConsent"><input type="checkbox" id="svVideoConsent">Autorizo enviar os quadros para identificação dos ambientes. Evite pessoas, documentos e objetos particulares.</label><div class="svActions"><button type="button" id="svAnalyzeVideo">Criar planta pelo vídeo</button><button type="button" id="svRemoveVideo" class="ghost">Remover vídeo</button></div></div></section><h3>Ambientes e conexões</h3><p>Cadastre os ambientes por fotos ou confira os ambientes identificados pelo vídeo.</p><div id="svRooms"></div><div class="svActions"><button id="svAdd" type="button">+ Adicionar ambiente</button></div><label class="svConsent"><input id="svConsent" type="checkbox">Autorizo analisar as fotos no serviço de IA para sugerir formato e tamanho visual. Evite pessoas, documentos e objetos privados nas fotos.</label><div class="svActions"><button id="svAI" type="button">Gerar planta com IA</button><button id="svVideoLayout" type="button" hidden>Montar croqui do vídeo</button><button id="svManual" class="ghost" type="button">Gerar croqui sem IA</button></div><p class="svMsg" id="svMessage" role="status" aria-live="polite"></p><section id="svResult" hidden><h3>Conferir e ajustar ambientes</h3><p id="svMode" class="muted"></p><img class="svPreview" id="svImage" alt="Croqui esquemático dos ambientes"><div id="svAdjustments"></div><label class="svConsent" id="svConfirmVideoLabel" hidden><input type="checkbox" id="svConfirmVideo">Conferi os ambientes, as conexões e as posições sugeridas. O croqui é apenas aproximado.</label><p class="muted">Depois de usar a planta, toque em Exportar PDF no editor de projetos.</p><div class="svActions"><button id="svApply" type="button">Usar esta planta</button></div></section><div class="svActions"><button id="svCancel" type="button" class="ghost">Cancelar</button></div>`;
  document.body.append(dialog);dialog.showModal();
  const q=s=>dialog.querySelector(s);
  const message=t=>q('#svMessage').textContent=t;
  const finish=v=>{dialog.close();dialog.remove();resolve(v);};
  const invalidate=()=>{layout=null;mode=null;q('#svResult').hidden=true;q('#svConfirmVideo').checked=false;};
  const lock=(v)=>{busy=v;dialog.setAttribute('aria-busy',String(v));for(const el of dialog.querySelectorAll('button,input,select'))el.disabled=v;};
  const options=(obj,selected)=>Object.entries(obj).map(([v,label])=>`<option value="${v}"${v===selected?' selected':''}>${label}</option>`).join('');
  function renderRooms(){
   q('#svRooms').innerHTML=rooms.map((r,i)=>`<div class="svRow" data-room="${r.id}"><div class="svGrid"><label>Ambiente ${i+1}<input data-field="name" maxlength="60" placeholder="Ex.: Sala" value="${esc(r.name)}"></label>${i?`<label>Conecta com<select data-field="parent"><option value="">Selecione</option>${rooms.slice(0,i).map(p=>`<option value="${p.id}"${r.parent===p.id?' selected':''}>${esc(p.name||'Ambiente '+(rooms.indexOf(p)+1))}</option>`).join('')}</select></label><label>Posição em relação a esse ambiente<select data-field="side"><option value="">Selecione</option>${options({right:'À direita',left:'À esquerda',above:'Acima',below:'Abaixo'},r.side)}</select></label>`:'<p class="muted">Ambiente inicial do croqui.</p>'}</div><input type="file" accept="image/*" capture="environment" data-file="camera" hidden><input type="file" accept="image/*" data-file="gallery" hidden>${photoValid(r.photo)?`<img class="svPhoto" src="${esc(r.photo)}" alt="Foto de ${esc(r.name||'ambiente')}">`:''}<div class="svActions"><button type="button" data-act="camera">📷 Tirar foto</button><button type="button" class="ghost" data-act="gallery">Galeria</button>${r.photo?'<button type="button" class="ghost" data-act="remove-photo">Remover foto</button>':''}${rooms.length>1?'<button type="button" class="ghost" data-act="remove">Remover ambiente</button>':''}</div></div>`).join('');
   for(const row of q('#svRooms').children){
    const r=rooms.find(r=>r.id===row.dataset.room);
    for(const f of row.querySelectorAll('[data-field]')){f.oninput=()=>{r[f.dataset.field]=f.value;invalidate();};f.onchange=()=>{if(f.dataset.field==='name')for(const opt of q('#svRooms').querySelectorAll('select[data-field=parent] option'))if(opt.value===r.id)opt.textContent=r.name||'Ambiente';};}
    for(const b of row.querySelectorAll('[data-act]'))b.onclick=()=>{
     const a=b.dataset.act;
     if(a==='camera'||a==='gallery')return row.querySelector('[data-file="'+a+'"]').click();
     if(a==='remove-photo'){r.photo='';invalidate();renderRooms();return;}
     rooms=rooms.filter(v=>v.id!==r.id);for(const [i,v] of rooms.entries())if(v.parent===r.id||i===0){v.parent='';v.side='';}invalidate();renderRooms();
    };
    for(const file of row.querySelectorAll('[data-file]'))file.onchange=async()=>{const f=file.files[0];if(!f)return;lock(true);message('Preparando foto…');try{r.photo=await compressRoomPhoto(f);invalidate();message('Foto adicionada.');}catch(e){message(e.message);}finally{lock(false);renderRooms();}};
   }
   q('#svAdd').disabled=rooms.length>=MAX_ROOMS;
   q('#svVideoLayout').hidden=!videoImported;
  }
  function renderResult(){
   if(!layout)return;
   const preview=renderRoomDiagram(rooms,layout);q('#svImage').src=preview.image;q('#svResult').hidden=false;
   q('#svMode').textContent=(mode==='video'?'Ambientes e conexões sugeridos a partir dos quadros do vídeo. ':mode==='ai'?'Formato e tamanho visual sugeridos por IA. ':'Croqui sem análise IA. ')+'Acerte as posições e tamanhos antes de usar.';
   q('#svConfirmVideoLabel').hidden=!videoImported;q('#svConfirmVideo').checked=false;
   q('#svAdjustments').innerHTML=layout.map(v=>`<div class="svRow" data-adjust="${v.id}"><strong>${esc(rooms.find(r=>r.id===v.id).name)}</strong>${v.conflict?'<p class="muted">Posição conflitante, revise.</p>':''}<div class="svGrid"><label>Tamanho visual<select data-key="size">${options(sizeNames,v.size)}</select></label><label>Formato<select data-key="shape">${options(shapeNames,v.shape)}</select></label></div><div class="svAdjust" aria-label="Mover ambiente"><button type="button" data-move="0,-1" aria-label="Acima">↑</button><button type="button" data-move="-1,0" aria-label="Esquerda">←</button><button type="button" data-move="1,0" aria-label="Direita">→</button><button type="button" data-move="0,1" aria-label="Abaixo">↓</button></div></div>`).join('');
   for(const row of q('#svAdjustments').children){
    const v=layout.find(v=>v.id===row.dataset.adjust);
    for(const sel of row.querySelectorAll('select'))sel.onchange=()=>{v[sel.dataset.key]=sel.value;renderResult();};
    for(const b of row.querySelectorAll('[data-move]'))b.onclick=()=>{const [dx,dy]=b.dataset.move.split(',').map(Number),next=movedRoom(layout,v.id,dx,dy);if(next===layout){message('Essa posição já está ocupada ou fora do limite.');return;}layout=next;renderResult();};
   }
  }
  async function generate(useAI){
   try{validateRooms(rooms,{photos:useAI});if(useAI&&!q('#svConsent').checked)throw new Error('Autorize a análise das fotos antes de gerar com IA.');}catch(e){message(e.message);return;}
   lock(true);message(useAI?'Analisando fotos. Aguarde…':'Montando croqui…');
   try{const suggestions=useAI?await analyze({db,rooms}):[];layout=buildLayout(rooms,suggestions);mode=useAI?'ai':'manual';message('Croqui gerado. Confira antes de usar.');renderResult();q('#svResult').scrollIntoView?.({block:'start'});}catch(e){const detail=e.name==='AbortError'?'A análise excedeu o tempo limite (IA-TIMEOUT).':e.message;if(useAI&&!layout){layout=buildLayout(rooms);mode='manual';renderResult();message(detail+' Suas fotos foram preservadas. Croqui preliminar gerado sem IA; ajuste os ambientes ou tente novamente.');q('#svResult').scrollIntoView?.({block:'start'});}else message(detail+' Suas fotos foram preservadas.');}finally{lock(false);q('#svAdd').disabled=rooms.length>=MAX_ROOMS;}
  }
  function makeVideoLayout(scroll=true){
   try{validateRooms(rooms);layout=buildLayout(rooms,rooms.map(r=>({id:r.id,...r.videoHint})));mode='video';renderResult();message('Croqui do vídeo gerado. Revise as posições e confirme antes de usar.');if(scroll)q('#svResult').scrollIntoView?.({block:'start'});return true;}
   catch(e){message('Confira as conexões: '+e.message);return false;}
  }
  function clearVideo(){
   videoSelection=null;q('#svVideoPreview').hidden=true;q('#svVideoThumb').removeAttribute('src');q('#svVideoConsent').checked=false;
   q('#svVideoInfo').textContent='O vídeo completo e o áudio não são enviados. Somente quadros compactados serão analisados após sua autorização.';
  }
  async function selectVideo(input){
   const file=input.files[0];input.value='';if(!file)return;clearVideo();lock(true);
   try{videoSelection=await extractVideoFrames(file,t=>{message(t);q('#svVideoInfo').textContent=t;});q('#svVideoThumb').src=videoSelection.frames[0].image;q('#svVideoPreview').hidden=false;
    q('#svVideoInfo').textContent=Math.round(videoSelection.duration)+' s de vídeo • '+videoSelection.frames.length+' quadros selecionados. Autorize a análise abaixo.';
    message('Vídeo preparado. Autorize a análise e toque em Criar planta pelo vídeo.');
   }catch(e){clearVideo();message(e.message||'Não foi possível preparar o vídeo.');q('#svVideoInfo').textContent=e.message||'Não foi possível preparar o vídeo.';}
   finally{lock(false);q('#svAdd').disabled=rooms.length>=MAX_ROOMS;}
  }
  q('#svRecordVideo').onclick=()=>q('#svVideoCamera').click();
  q('#svChooseVideo').onclick=()=>q('#svVideoGallery').click();
  q('#svVideoCamera').onchange=e=>selectVideo(e.target);q('#svVideoGallery').onchange=e=>selectVideo(e.target);
  q('#svRemoveVideo').onclick=()=>{clearVideo();message('Vídeo removido.');};
  q('#svAnalyzeVideo').onclick=async()=>{
   if(!videoSelection||busy)return;if(!q('#svVideoConsent').checked){message('Autorize a análise dos quadros do vídeo primeiro.');q('#svVideoInfo').textContent='Autorize a análise dos quadros primeiro.';return;}
   if(rooms.some(r=>r.name||r.photo)&&!confirm('A análise do vídeo substituirá os ambientes deste levantamento. Continuar?'))return;
   lock(true);message('Identificando ambientes no vídeo…');q('#svVideoInfo').textContent='Analisando quadros do vídeo. Aguarde até dois minutos…';
   try{
    const found=await analyzeVideo({db,...videoSelection});rooms=found;videoImported=true;invalidate();clearVideo();renderRooms();
    if(!makeVideoLayout())q('#svRooms').scrollIntoView?.({block:'start'});
   }catch(e){message(e.name==='AbortError'?'A análise demorou demais. Tente novamente ou use fotos.':e.message);q('#svVideoInfo').textContent=e.name==='AbortError'?'A análise demorou demais. Tente novamente.':e.message;}
   finally{lock(false);q('#svAdd').disabled=rooms.length>=MAX_ROOMS;}
  };
  q('#svVideoLayout').onclick=()=>makeVideoLayout();
  q('#svAdd').onclick=()=>{if(rooms.length<MAX_ROOMS){rooms.push(newRoom(rooms.at(-1).id));invalidate();renderRooms();}};
  q('#svAI').onclick=()=>generate(true);q('#svManual').onclick=()=>generate(false);
  q('#svApply').onclick=()=>{if(layout&&!busy){if(videoImported&&!q('#svConfirmVideo').checked){message('Confirme que conferiu as posições e conexões sugeridas.');q('#svConfirmVideoLabel').scrollIntoView?.({block:'center'});return;}const img=renderRoomDiagram(rooms,layout);finish({...img,cameras:[],equipment:[],routes:[],survey:{rooms,layout,mode}});}};
  q('#svCancel').onclick=()=>{if(!busy)finish(null);};dialog.oncancel=e=>{e.preventDefault();if(!busy)finish(null);};
  renderRooms();if(layout)renderResult();message(startWithVideo?'Grave ou selecione o vídeo do imóvel para começar.':'Preencha os ambientes por fotos ou use o vídeo.');if(startWithVideo)q('#svVideoSection').scrollIntoView?.({block:'start'});
 });
}
