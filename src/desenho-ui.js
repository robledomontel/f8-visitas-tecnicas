import {DRAW_WIDTH,DRAW_HEIGHT,MAX_WALLS,MAX_LABELS,emptyDrawing,cleanDrawing,drawingMarkup,drawingPlan,simplifyStroke,segmentDistance} from './desenho-model.js';
export function drawFloorPlan({existing}={}){
 return new Promise(resolve=>{
  let raw=existing?cleanDrawing(existing):emptyDrawing(),history=[],redo=[],mode='pen',active=null,generated=null;
  const dialog=document.createElement('dialog');
  dialog.className='drawDialog';dialog.setAttribute('aria-labelledby','drawTitle');
  dialog.innerHTML=`<style>
  .drawDialog{box-sizing:border-box;width:min(920px,96vw);max-height:94dvh;overflow:auto;border:0;border-radius:16px;padding:16px;color:#1e293b;background:#f8fafc}.drawDialog::backdrop{background:#0f172a99}.drawDialog [hidden]{display:none!important}.drawDialog button{min-height:42px;font-size:14px;padding:9px 12px}.drawDialog .drawBar{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.drawDialog button[aria-pressed=true]{outline:2px solid #145b91;background:#dbeafe;color:#153b57}.drawDialog svg{display:block;width:100%;height:auto;background:white;border:1px solid #94a3b8;border-radius:8px;touch-action:none;user-select:none;box-sizing:border-box}.drawDialog #drawLabel{width:100%;font-size:16px;box-sizing:border-box}.drawDialog .drawBottom{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.drawDialog .drawBottom button{flex:1}.drawDialog #drawStatus{font-size:14px;margin:8px 0;color:#334155}.drawDialog #drawPreview{width:100%;display:block;border:1px solid #94a3b8;border-radius:8px;background:white}.drawDialog h2{margin:0 0 8px}.drawDialog p{margin:8px 0}@media(max-width:600px){.drawDialog{padding:10px}.drawDialog .drawBar button{flex:1 1 auto}}
  </style><h2 id="drawTitle">Desenhar planta baixa</h2><p class="muted">Desenhe as paredes com o dedo. Deixe espaços para portas; não precisa estar em escala.</p><section id="drawEdit"><div class="drawBar" aria-label="Ferramentas de desenho"><button type="button" data-tool="pen" aria-pressed="true">✎ Lápis</button><button type="button" data-tool="rect" aria-pressed="false">▭ Retângulo</button><button type="button" data-tool="label" aria-pressed="false">T Nome</button><button type="button" data-tool="erase" aria-pressed="false">Borracha</button></div><label id="drawLabelField" hidden>Nome do cômodo<input type="text" id="drawLabel" placeholder="Ex.: Sala, cozinha" maxlength="48"></label><p id="drawHint" class="muted">Arraste para desenhar as paredes.</p><svg id="drawBoard" viewBox="0 0 ${DRAW_WIDTH} ${DRAW_HEIGHT}" aria-label="Quadro branco para desenhar" xmlns="http://www.w3.org/2000/svg"><g id="drawContent"></g></svg><div class="drawBar"><button type="button" class="ghost" id="drawUndo">↶ Desfazer</button><button type="button" class="ghost" id="drawRedo">↷ Refazer</button><button type="button" class="ghost" id="drawClear">Limpar</button></div><div class="drawBottom"><button type="button" id="drawGenerate">Gerar planta baixa</button></div></section><section id="drawResult" hidden><h3>Conferir planta gerada</h3><p>As linhas foram regularizadas automaticamente. Confira as paredes, as aberturas e os nomes antes de aplicar.</p><img id="drawPreview" alt="Planta baixa regularizada"><div class="drawBottom"><button type="button" class="ghost" id="drawEditAgain">Editar desenho</button><button type="button" id="drawApply">Usar esta planta</button></div></section><p id="drawStatus" role="status" aria-live="polite"></p><button type="button" class="ghost" id="drawCancel">Cancelar</button>`;
  document.body.append(dialog);dialog.showModal();
  const q=s=>dialog.querySelector(s),board=q('#drawBoard'),content=q('#drawContent'),msg=t=>q('#drawStatus').textContent=t;
  const paint=()=>{content.innerHTML=drawingMarkup(raw,{preview:true})+(active?.points.length>=2?`<polyline points="${active.points.map(p=>p.x+','+p.y).join(' ')}" fill="none" stroke="#246aa3" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`:'');q('#drawUndo').disabled=!history.length;q('#drawRedo').disabled=!redo.length;};
  const apply=next=>{history.push(raw);if(history.length>80)history.shift();raw=next;redo=[];paint();};
  const finish=value=>{dialog.close();dialog.remove();resolve(value);};
  const cancel=()=>{if(history.length&&!confirm('Sair sem aplicar o desenho?'))return;finish(null);};
  q('#drawCancel').onclick=cancel;dialog.oncancel=e=>{e.preventDefault();cancel();};
  const setMode=m=>{mode=m;q('#drawLabelField').hidden=m!=='label';for(const b of dialog.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===m));q('#drawHint').textContent={pen:'Arraste para desenhar as paredes.',rect:'Arraste de um canto ao outro para criar um cômodo retangular.',label:'Digite o nome e toque no quadro. Toque sobre um nome existente para substituí-lo.',erase:'Toque próximo a uma linha ou nome para apagar.'}[m];if(m==='label')q('#drawLabel').focus();};
  for(const button of dialog.querySelectorAll('[data-tool]'))button.onclick=()=>setMode(button.dataset.tool);
  const local=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());return {x:Math.round(Math.max(0,Math.min(DRAW_WIDTH,p.x))),y:Math.round(Math.max(0,Math.min(DRAW_HEIGHT,p.y)))};};
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),nameNear=p=>raw.labels.findIndex(l=>Math.abs(l.y-p.y)<40&&Math.abs(l.x-p.x)<Math.max(42,l.name.length*11));
  board.onpointerdown=e=>{
   if(active||e.isPrimary===false||e.button>0)return;e.preventDefault();const p=local(e);msg('');
   if(mode==='label'){
    const name=q('#drawLabel').value.trim();if(!name){msg('Digite o nome do cômodo primeiro.');q('#drawLabel').focus();return;}
    const i=nameNear(p);if(i<0&&raw.labels.length>=MAX_LABELS){msg('Limite de nomes atingido.');return;}
    const labels=raw.labels.slice();const text={x:Math.max(name.length*11,Math.min(DRAW_WIDTH-name.length*11,p.x)),y:Math.max(22,Math.min(DRAW_HEIGHT-22,p.y)),name};if(i>=0)labels[i]=text;else labels.push(text);
    apply({...raw,labels});q('#drawLabel').value='';q('#drawLabel').blur();msg('Nome inserido.');return;
   }
   if(mode==='erase'){
    const i=nameNear(p);if(i>=0){apply({...raw,labels:raw.labels.filter((_,j)=>j!==i)});return;}
    let hit=-1,best=35;raw.walls.forEach((w,i)=>{for(let j=1;j<w.length;j++){const d=segmentDistance(p,w[j-1],w[j]);if(d<best){best=d;hit=i;}}});
    if(hit>=0)apply({...raw,walls:raw.walls.filter((_,i)=>i!==hit)});else msg('Toque mais perto do traço que deseja apagar.');return;
   }
   if(raw.walls.length>=MAX_WALLS){msg('Limite de traços atingido.');return;}
   active={id:e.pointerId,points:[p],start:p};board.setPointerCapture(e.pointerId);
  };
  function extend(e){if(!active||active.id!==e.pointerId)return;const p=local(e),a=active.start;if(mode==='rect'){active.points=[a,{x:p.x,y:a.y},p,{x:a.x,y:p.y},a];}else if(distance(p,active.points.at(-1))>=4&&active.points.length<2500)active.points.push(p);paint();}
  board.onpointermove=extend;
  board.onpointerup=e=>{if(!active||active.id!==e.pointerId)return;extend(e);const stroke=simplifyStroke(active.points,2);active=null;if(stroke.length>=2&&stroke.some(p=>distance(p,stroke[0])>=10))apply({...raw,walls:[...raw.walls,stroke]});else paint();};
  board.onpointercancel=board.onlostpointercapture=()=>{if(active){active=null;paint();}};
  q('#drawUndo').onclick=()=>{if(!history.length)return;redo.push(raw);raw=history.pop();paint();};
  q('#drawRedo').onclick=()=>{if(!redo.length)return;history.push(raw);raw=redo.pop();paint();};
  q('#drawClear').onclick=()=>{if((raw.walls.length||raw.labels.length)&&confirm('Limpar todos os traços e nomes?'))apply(emptyDrawing());};
  q('#drawGenerate').onclick=()=>{try{generated=drawingPlan(raw);q('#drawPreview').src=generated.image;q('#drawEdit').hidden=true;q('#drawResult').hidden=false;msg('Planta pronta. Revise antes de usar.');dialog.scrollTop=0;}catch(e){msg(e.message);}};
  q('#drawEditAgain').onclick=()=>{generated=null;q('#drawResult').hidden=true;q('#drawEdit').hidden=false;msg('');};
  q('#drawApply').onclick=()=>{if(generated)finish(generated);};paint();
 });
}
