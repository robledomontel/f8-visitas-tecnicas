// O vídeo fica no aparelho. Apenas quadros JPEG, sem áudio, são enviados à IA.
import {MAX_ROOMS,photoValid,SIZES,SHAPES,DIRECTIONS} from './levantamento-model.js';
import {scanDeadline} from './digitalizacao-request.js';
export const MAX_VIDEO_SECONDS=120,MAX_VIDEO_BYTES=250*1024*1024,MAX_FRAMES=24,MAX_FRAME_LENGTH=120000;
export function sampleTimes(duration){
 if(!Number.isFinite(duration)||duration<3||duration>MAX_VIDEO_SECONDS)throw new Error('Grave um vídeo de 3 segundos a 2 minutos.');
 const n=Math.min(MAX_FRAMES,Math.max(4,Math.ceil(duration/2)));
 return Array.from({length:n},(_,i)=>Math.round((duration*(i+.5)/n)*1000)/1000);
}
export function validateFrames(frames){
 if(!Array.isArray(frames)||frames.length<3||frames.length>MAX_FRAMES)throw new Error('O vídeo precisa fornecer de 3 a '+MAX_FRAMES+' quadros.');
 let prev=-1;
 for(const f of frames){if(!f||!Number.isFinite(f.time)||f.time<0||f.time>MAX_VIDEO_SECONDS||f.time<=prev||!photoValid(f.image)||f.image.length>MAX_FRAME_LENGTH)throw new Error('Quadro de vídeo inválido.');prev=f.time;}
 return frames;
}
export function normalizeVideoRooms(value,frames){
 if(!Array.isArray(value)||value.length<1||value.length>MAX_ROOMS)throw new Error('Não foi possível identificar ambientes suficientes.');
 const used=new Set();
 return value.map((r,i)=>{
  if(!r||typeof r.name!=='string'||!r.name.trim()||r.name.length>60||!Number.isInteger(r.frame)||r.frame<0||r.frame>=frames.length||used.has(r.frame)||!SIZES.includes(r.size)||!SHAPES.includes(r.shape))throw new Error('A análise retornou ambientes inválidos.');
  used.add(r.frame);
  const parent=i>0&&Number.isInteger(r.parent)&&r.parent>=0&&r.parent<i?r.parent:null;
  const side=parent!==null&&Object.hasOwn(DIRECTIONS,r.side)?r.side:null;
  return {name:r.name.trim(),frame:r.frame,size:r.size,shape:r.shape,parent,side};
 });
}
export function roomsFromVideo(suggestions,frames,makeId=()=>crypto.randomUUID()){
 const clean=normalizeVideoRooms(suggestions,frames),ids=clean.map(()=>makeId());
 return clean.map((r,i)=>({id:ids[i],name:r.name,parent:r.parent!==null?ids[r.parent]:'',side:r.side||'',photo:frames[r.frame].image,videoHint:{size:r.size,shape:r.shape}}));
}
function waitMedia(video,event,timeout,action){
 return new Promise((resolve,reject)=>{
  const clean=()=>{clearTimeout(timer);video.removeEventListener(event,ok);video.removeEventListener('error',bad);};
  const ok=()=>{clean();resolve();},bad=()=>{clean();reject(new Error('Não foi possível abrir o vídeo. Tente gravar novamente ou use MP4/MOV compatível.'));};
  const timer=setTimeout(()=>{clean();reject(new Error('O vídeo demorou para carregar. Tente um arquivo menor.'));},timeout);
  video.addEventListener(event,ok,{once:true});video.addEventListener('error',bad,{once:true});
  try{action();}catch(e){clean();reject(e);}
 });
}
function frameData(video,canvas){
 const ctx=canvas.getContext('2d');
 for(const max of [800,640,480,320]){
  const scale=Math.min(1,max/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.round(video.videoWidth*scale);canvas.height=Math.round(video.videoHeight*scale);
  ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(video,0,0,canvas.width,canvas.height);
  for(const q of [.76,.6,.45]){const image=canvas.toDataURL('image/jpeg',q);if(photoValid(image)&&image.length<=MAX_FRAME_LENGTH)return image;}
 }
 throw new Error('Não foi possível compactar os quadros do vídeo.');
}
export async function extractVideoFrames(file,onProgress=()=>{}){
 if(!file||(!file.type.startsWith('video/')&&!/\.(mov|mp4|m4v|webm|3gp)$/i.test(file.name||''))||file.size>MAX_VIDEO_BYTES)throw new Error('Escolha um vídeo compatível de até 250 MB.');
 const url=URL.createObjectURL(file),video=document.createElement('video'),canvas=document.createElement('canvas');
 video.muted=true;video.playsInline=true;video.setAttribute('playsinline','');video.preload='auto';video.style.cssText='position:fixed;width:1px;height:1px;opacity:.01;pointer-events:none;left:0;top:0';document.body.append(video);
 try{
  await waitMedia(video,'loadedmetadata',18000,()=>{video.src=url;video.load();});
  const times=sampleTimes(video.duration),frames=[];
  if(!video.videoWidth||!video.videoHeight)throw new Error('O arquivo não contém vídeo utilizável.');
  for(const [i,time] of times.entries()){
   onProgress('Preparando quadros '+(i+1)+'/'+times.length+'…');
   if(Math.abs(video.currentTime-time)>.001||video.readyState<2)await waitMedia(video,'seeked',12000,()=>{video.currentTime=time;});
   if(video.readyState<2)await waitMedia(video,'loadeddata',8000,()=>{});
   frames.push({time,image:frameData(video,canvas)});
  }
  return {duration:video.duration,frames:validateFrames(frames)};
 }finally{video.pause();video.removeAttribute('src');video.load();video.remove();URL.revokeObjectURL(url);canvas.width=canvas.height=1;}
}
export async function analyzeVideo({db,frames,duration}){
 validateFrames(frames);
 const {data,error}=await scanDeadline(()=>db.auth.getSession(),12000,'Não foi possível verificar sua sessão.');
 if(error||!data?.session?.access_token)throw new Error('Entre novamente no sistema.');
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),105000);
 try{
  const r=await fetch('/api/interpretar-video-ambientes',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({frames,duration,consent:true}),signal:controller.signal});
  const j=await r.json();if(!r.ok)throw new Error(j.error||'Não foi possível analisar o vídeo.');
  return roomsFromVideo(j.rooms,frames);
 }finally{clearTimeout(timer);}
}
