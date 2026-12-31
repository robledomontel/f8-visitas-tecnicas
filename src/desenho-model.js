export const DRAW_WIDTH=1200,DRAW_HEIGHT=900,MAX_WALLS=160,MAX_LABELS=48;
const clamp=(n,max)=>Math.max(0,Math.min(max,Number(n)||0));
const point=p=>({x:clamp(p.x,DRAW_WIDTH),y:clamp(p.y,DRAW_HEIGHT)});
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
export function segmentDistance(p,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
 return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
export function simplifyStroke(points,tolerance=12){
 if(points.length<3)return points.map(point);
 const result=[0,points.length-1],stack=[[0,points.length-1]];
 while(stack.length){
  const [a,b]=stack.pop();let far=-1,d=tolerance;
  for(let i=a+1;i<b;i++){const n=segmentDistance(points[i],points[a],points[b]);if(n>d){d=n;far=i;}}
  if(far>=0){result.push(far);stack.push([a,far],[far,b]);}
 }
 return result.sort((a,b)=>a-b).map(i=>point(points[i]));
}
export const emptyDrawing=()=>({walls:[],labels:[]});
export function cleanDrawing(raw){
 const walls=(raw?.walls||[]).slice(0,MAX_WALLS).map(w=>simplifyStroke(w.slice(0,2500).map(point),2)).filter(w=>w.length>=2&&w.some(p=>distance(p,w[0])>=8));
 const labels=(raw?.labels||[]).slice(0,MAX_LABELS).map(l=>({...point(l),name:String(l.name||'').trim().slice(0,48)})).filter(l=>l.name);
 return {walls,labels};
}
// Repair incomplete joins by extending the actual wall directions. The
// intersection limit is deliberately larger at corners/T-junctions than for
// straight gaps (which may be intentional doorways).
const cross=(a,b)=>a.x*b.y-a.y*b.x;
const dot=(a,b)=>a.x*b.x+a.y*b.y;
const minus=(a,b)=>({x:a.x-b.x,y:a.y-b.y});
const unit=(p,q)=>{const d=distance(p,q);return d>1?{x:(p.x-q.x)/d,y:(p.y-q.y)/d}:null;};
const bounded=p=>p.x>=0&&p.x<=DRAW_WIDTH&&p.y>=0&&p.y<=DRAW_HEIGHT;
function intersection(p,v,q,w){
 const den=cross(v,w);if(Math.abs(den)<.32)return null;
 const d=minus(q,p),t=cross(d,w)/den,u=cross(d,v)/den;
 return {t,u,p:{x:p.x+v.x*t,y:p.y+v.y*t}};
}
function repairJoins(walls,{closeLargeGaps=false}={}){
 const cornerLimit=closeLargeGaps?220:140,straightLimit=closeLargeGaps?210:55;
 let ends=[];
 for(const [wi,w] of walls.entries())if(w.length>=2&&distance(w[0],w.at(-1))>1){
  for(const [i,j] of [[0,1],[w.length-1,w.length-2]]){const p=w[i],v=unit(p,w[j]);if(v)ends.push({wi,i,p,v});}
 }
 // Endpoints already touching another segment are anchored: never pull
 // a correct corner away from an existing wall.
 ends=ends.filter(a=>!walls.some((w,wi)=>w.some((p,i)=>i>0&&!(wi===a.wi&&(i===a.i||i-1===a.i))&&segmentDistance(a.p,w[i-1],p)<1.5)));
 const candidates=[];
 // Always compare original geometry and choose closest plausible joins first.
 for(let i=0;i<ends.length;i++)for(let j=i+1;j<ends.length;j++){
  const a=ends[i],b=ends[j],gap=distance(a.p,b.p);if(gap<1||gap>cornerLimit*1.5)continue;
  if(a.wi===b.wi&&walls[a.wi].length===2)continue;
  const hit=intersection(a.p,a.v,b.p,b.v);
  if(hit&&hit.t>=-22&&hit.u>=-22&&hit.t<=cornerLimit&&hit.u<=cornerLimit&&bounded(hit.p)){
   candidates.push({a,b,p:hit.p,cost:Math.abs(hit.t)+Math.abs(hit.u)});continue;
  }
  const d=minus(b.p,a.p);
  if(gap<=straightLimit&&dot(a.v,b.v)<-.94&&dot(d,a.v)>0&&dot(d,b.v)<0&&Math.abs(cross(d,a.v))<=18){
   candidates.push({a,b,p:{x:(a.p.x+b.p.x)/2,y:(a.p.y+b.p.y)/2},cost:gap});
  }
 }
 // Endpoints close to another wall interior form a T-junction. This also
 // catches slight overshoots. Do not connect endpoints sideways to parallel walls.
 for(const a of ends)for(const [wi,w] of walls.entries())for(let i=1;i<w.length;i++){
  if(wi===a.wi&&(i===a.i||i-1===a.i))continue;
  const start=w[i-1],end=w[i],v=unit(end,start),length=distance(start,end);if(!v)continue;
  const hit=intersection(a.p,a.v,start,v);
  if(hit&&hit.t>=-22&&hit.t<=cornerLimit&&Math.abs(hit.t)>1&&hit.u>6&&hit.u<length-6&&bounded(hit.p)){
   candidates.push({a,p:hit.p,cost:Math.abs(hit.t)+3,target:{wi,i}});
  }
 }
 candidates.sort((a,b)=>a.cost-b.cost);
 const used=new Set(),key=e=>e.wi+':'+e.i;
 let joins=0;
 for(const c of candidates){
  if(used.has(key(c.a))||(c.b&&used.has(key(c.b))))continue;
  if(c.target){
   const w=walls[c.target.wi];
   if(segmentDistance(c.p,w[c.target.i-1],w[c.target.i])>1)continue;
  }
  // Avoid shrinking short wall fragments to zero or reversing their direction.
  const valid=e=>{const w=walls[e.wi],neighbor=w[e.i===0?1:w.length-2];return dot(minus(c.p,neighbor),e.v)>5;};
  if(!valid(c.a)||(c.b&&!valid(c.b)))continue;
  for(const e of [c.a,c.b].filter(Boolean)){walls[e.wi][e.i]={x:Math.round(c.p.x*10)/10,y:Math.round(c.p.y*10)/10};used.add(key(e));}
  joins++;
 }
 return joins;
}
export function normalizeDrawing(raw,options={}){
 const clean=cleanDrawing(raw);
 const walls=clean.walls.map(w=>{
  const p=simplifyStroke(w,15);
  if(p.length>=4&&distance(p[0],p.at(-1))<30)p[p.length-1]={...p[0]};
  return p;
 });
 for(const axis of ['x','y']){
  const other=axis==='x'?'y':'x',all=walls.flat(),refs=new Map(all.map((p,i)=>[p,i])),parents=all.map((_,i)=>i);
  const root=i=>{while(parents[i]!==i){parents[i]=parents[parents[i]];i=parents[i];}return i;};
  const union=(a,b)=>{a=root(a);b=root(b);if(a!==b)parents[b]=a;};
  for(const w of walls){
   for(let i=1;i<w.length;i++){
    const a=w[i-1],b=w[i],dx=Math.abs(a[axis]-b[axis]),dy=Math.abs(a[other]-b[other]);
    if(dx<=dy*.24)union(refs.get(a),refs.get(b));
   }
   if(distance(w[0],w.at(-1))<2)union(refs.get(w[0]),refs.get(w.at(-1)));
  }
  const groups=new Map();
  all.forEach((p,i)=>{const r=root(i);if(!groups.has(r))groups.set(r,[]);groups.get(r).push(p);});
  const levels=[...groups.values()].map(points=>({points,value:points.reduce((a,p)=>a+p[axis],0)/points.length})).sort((a,b)=>a.value-b.value);
  // Merge only a bounded range, not chained nearby values that could swallow rooms.
  for(let i=0;i<levels.length;){
   let j=i+1;while(j<levels.length&&levels[j].value-levels[i].value<=20)j++;
   const batch=levels.slice(i,j),v=Math.round(batch.reduce((n,g)=>n+g.value,0)/batch.length/5)*5;
   for(const g of batch)for(const p of g.points)p[axis]=clamp(v,axis==='x'?DRAW_WIDTH:DRAW_HEIGHT);
   i=j;
  }
 }
 const aligned=walls.map(w=>w.filter((p,i)=>!i||distance(p,w[i-1])>1)).filter(w=>w.length>=2);
 const joins=repairJoins(aligned,options);
 return {walls:aligned,labels:clean.labels,joins};
}
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function drawingMarkup(drawing,{preview=false}={}){
 const d=cleanDrawing(drawing);
 return d.walls.map(w=>`<polyline points="${w.map(p=>`${p.x},${p.y}`).join(' ')}" fill="none" stroke="${preview?'#203c52':'#263c4c'}" stroke-width="${preview?5:8}" stroke-linejoin="round" stroke-linecap="round"/>`).join('')+
 d.labels.map((l,i)=>`<text ${preview?'data-label-index="'+i+'" cursor="grab"':''} x="${l.x}" y="${l.y}" font-size="40" font-weight="600" font-family="Arial,sans-serif" fill="#172e42" stroke="white" stroke-width="5" paint-order="stroke" text-anchor="middle" dominant-baseline="central">${esc(l.name)}</text>`).join('');
}
export function drawingPlan(raw,options={}){
 const source=cleanDrawing(raw),drawing=normalizeDrawing(source,options);
 if(!drawing.walls.length)throw new Error('Desenhe pelo menos uma parede antes de gerar a planta.');
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="${DRAW_WIDTH}" height="${DRAW_HEIGHT}" viewBox="0 0 ${DRAW_WIDTH} ${DRAW_HEIGHT}"><rect width="100%" height="100%" fill="white"/>${drawingMarkup(drawing)}</svg>`;
 const bytes=new TextEncoder().encode(svg);let binary='';for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);
 return {image:'data:image/svg+xml;base64,'+btoa(binary),width:DRAW_WIDTH,height:DRAW_HEIGHT,drawing, drawingSource:source, drawingOptions:{closeLargeGaps:!!options.closeLargeGaps},cameras:[],equipment:[],routes:[]};
}
