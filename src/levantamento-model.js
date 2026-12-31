// Croqui propositalmente esquemático: a posição só vem do técnico, nunca da IA.
export const MAX_ROOMS=16;
export const MAX_PHOTO=180000;
export const DIRECTIONS={right:[1,0],left:[-1,0],above:[0,-1],below:[0,1]};
export const SIZES=['pequeno','medio','grande'];
export const SHAPES=['retangular','quadrado','alongado'];
export const photoValid=v=>typeof v==='string'&&v.length<=MAX_PHOTO&&/^data:image\/jpeg;base64,[A-Za-z0-9+/]+=*$/.test(v);
export function validateRooms(rooms,{photos=false}={}){
 if(!Array.isArray(rooms)||rooms.length<1||rooms.length>MAX_ROOMS)throw new Error('Cadastre de 1 a '+MAX_ROOMS+' ambientes.');
 const ids=new Set();for(const [i,r] of rooms.entries()){
  if(!r||typeof r.id!=='string'||!/^[\w-]{1,60}$/.test(r.id)||ids.has(r.id))throw new Error('Ambiente inválido.');
  if(typeof r.name!=='string'||!r.name.trim()||r.name.length>60)throw new Error('Informe o nome de todos os ambientes.');
  if(i>0&&(!ids.has(r.parent)||!Object.hasOwn(DIRECTIONS,r.side)))throw new Error('Indique a conexão e a posição de '+r.name+'.');
  if(photos&&!photoValid(r.photo))throw new Error('Adicione uma foto válida de '+r.name+'.');
  ids.add(r.id);
 }
 return rooms;
}
export function buildLayout(rooms,suggestions=[]){
 validateRooms(rooms);
 const hints=new Map(suggestions.map(s=>[s.id,s])),placed=new Map(),used=new Set();
 for(const [i,r] of rooms.entries()){
  const hint=hints.get(r.id)||{},parent=placed.get(r.parent),d=DIRECTIONS[r.side]||[1,0];
  let x=i?parent.x+d[0]:0,y=i?parent.y+d[1]:0;
  // Detect conflicts: displace along the requested direction, then allow correction.
  let conflict=false;while(used.has(x+','+y)){x+=d[0];y+=d[1];conflict=true;}
  const room={id:r.id,x,y,size:SIZES.includes(hint.size)?hint.size:'medio',shape:SHAPES.includes(hint.shape)?hint.shape:'retangular',conflict};
  placed.set(r.id,room);used.add(x+','+y);
 }
 return [...placed.values()];
}
export function movedRoom(layout,id,dx,dy){
 const r=layout.find(v=>v.id===id);if(!r)return layout;
 const x=r.x+dx,y=r.y+dy;if(Math.abs(x)>MAX_ROOMS*2||Math.abs(y)>MAX_ROOMS*2)return layout;
 if(layout.some(v=>v.id!==id&&v.x===x&&v.y===y))return layout;
 return layout.map(v=>v.id===id?{...v,x,y,conflict:false}:v);
}
export function diagramGeometry(rooms,layout){
 const minX=Math.min(...layout.map(r=>r.x)),maxX=Math.max(...layout.map(r=>r.x));
 const minY=Math.min(...layout.map(r=>r.y)),maxY=Math.max(...layout.map(r=>r.y));
 const cellW=210,cellH=170,pad=42,header=58;
 const nodes=layout.map(r=>{
  const source=rooms.find(v=>v.id===r.id);
  const factor=r.size==='pequeno'?.78:r.size==='grande'?1:.9;
  const w=Math.round((r.shape==='quadrado'?150:r.shape==='alongado'?190:180)*factor);
  const h=Math.round((r.shape==='alongado'?95:150)*factor);
  return {...r,name:source.name,parent:source.parent,cx:pad+(r.x-minX+.5)*cellW,cy:header+pad+(r.y-minY+.5)*cellH,w,h};
 });
 return {width:Math.max(420,(maxX-minX+1)*cellW+pad*2),height:Math.max(330,(maxY-minY+1)*cellH+header+pad*2),nodes};
}
