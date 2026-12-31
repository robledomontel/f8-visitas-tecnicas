import {DRAW_WIDTH,DRAW_HEIGHT,MAX_WALLS,MAX_LABELS,emptyDrawing,cleanDrawing,drawingMarkup,drawingPlan,simplifyStroke,segmentDistance} from './desenho-model.js';
export function drawFloorPlan({existing,options}={}){
 return new Promise(resolve=>{
  let raw=existing?cleanDrawing(existing):emptyDrawing(),history=[],redo=[],mode='pen',active=null,generated=null,selectedLabel=-1,closeLargeGaps=!!options?.closeLargeGaps;
  const dialog=document.createElement('dialog');
  dialog.className='drawDialog';dialog.setAttribute('aria-labelledby','drawTitle');
  dialog.innerHTML=`<style>
  .drawDialog{box-sizing:border-box;width:min(920px,96vw);max-height:94dvh;overflow:auto;border:0;border-radius:16px;padding:16px;color:#1e293b;background:#f8fafc}.drawDialog::backdrop{background:#0f172a99}.drawDialog [hidden]{display:none!important}.drawDialog button{min-height:42px;font-size:14px;padding:9px 12px}.drawDialog .drawBar{display:flex;gap:6px;flex-wrap:wrap;margin:10px 0}.drawDialog button[aria-pressed=true]{outline:2px solid #145b91;background:#dbeafe;color:#153b57}.drawDialog svg{display:block;width:100%;height:auto;background:white;border:1px solid #94a3b8;border-radius:8px;touch-action:none;user-select:none;box-sizing:border-box}.drawDialog #drawLabel{width:100%;font-size:16px;box-sizing:border-box}.drawDialog .drawNameTools{padding:10px;background:#eaf2fa;border-radius:10px;margin:8px 0}.drawDialog .drawNameTools label{display:grid;gap:4px}.drawDialog .drawOption{display:flex;align-items:center;gap:8px;margin:10px 0;font-size:14px}.drawDialog .drawOption input{width:auto}.drawDialog svg [data-label-index]{cursor:grab}.drawDialog .drawBottom{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.drawDialog .drawBottom button{flex:1}.drawDialog #drawStatus{font-size:14px;margin:8px 0;color:#334155}.drawDialog #drawPreview{width:100%;display:block;border:1px solid #94a3b8;border-radius:8px;background:white}.drawDialog h2{margin:0 0 8px}.drawDialog p{margin:8px 0}@media(max-width:600px){.drawDialog{padding:10px}.drawDialog .drawBar button{flex:1 1 auto}}
  </style><h2 id="drawTitle">Desenhar planta baixa</h2><p class="muted">Desenhe a planta inteira com o dedo. Os nomes podem ser adicionados e movidos individualmente. Não precisa estar em escala.</p><section id="drawEdit"><div class="drawBar" aria-label="Ferramentas de desenho"><button type="button" data-tool="pen" aria-pressed="true">✎ Lápis</button><button type="button" data-tool="rect" aria-pressed="false">▭ Retângulo</button><button type="button" data-tool="label" aria-pressed="false">T Nomes / mover</button><button type="button" data-tool="erase" aria-pressed="false">Borracha</button></div><div id="drawLabelField" class="drawNameTools" hidden><label>Nome do cômodo<input type="text" id="drawLabel" placeholder="Ex.: Sala, cozinha" maxlength="48" enterkeyhint="done"></label><div class="drawBar"><button type="button" id="drawAddName">+ Adicionar nome</button><button type="button" class="ghost" id="drawRename" hidden>Renomear selecionado</button><button type="button" class="ghost" id="drawDeleteName" hidden>Excluir selecionado</button></div><small id="drawNameCount"></small></div><p id="drawHint" class="muted">Arraste para desenhar as paredes.</p><svg id="drawBoard" viewBox="0 0 ${DRAW_WIDTH} ${DRAW_HEIGHT}" aria-label="Quadro branco para desenhar" xmlns="http://www.w3.org/2000/svg"><g id="drawContent"></g></svg><div class="drawBar"><button type="button" class="ghost" id="drawUndo">↶ Desfazer</button><button type="button" class="ghost" id="drawRedo">↷ Refazer</button><button type="button" class="ghost" id="drawClear">Limpar</button></div><div class="drawBottom"><button type="button" id="drawGenerate">Gerar planta baixa</button></div></section><section id="drawResult" hidden><h3>Conferir planta gerada</h3><p>As paredes foram regularizadas e as junções próximas corrigidas. Confira as aberturas e os nomes antes de aplicar.</p><label class="drawOption"><input type="checkbox" id="drawCloseGaps">Unir também vãos maiores (pode fechar portas)</label><p id="drawJoinCount" class="muted"></p><img id="drawPreview" alt="Planta baixa regularizada"><div class="drawBottom"><button type="button" class="ghost" id="drawEditAgain">Editar desenho</button><button type="button" id="drawApply">Usar esta planta</button></div></section><p id="drawStatus" role="status" aria-live="polite"></p><button type="button" class="ghost" id="drawCancel">Cancelar</button>`;
  document.body.append(dialog);dialog.showModal();
  const q=s=>dialog.querySelector(s),board=q('#drawBoard'),content=q('#drawContent'),msg=t=>q('#drawStatus').textContent=t;
  const paint=()=>{const view=active?.type==='label'?{...raw,labels:raw.labels.map((l,i)=>i===active.index?active.label:l)}:raw;content.innerHTML=drawingMarkup(view,{preview:true})+(active?.points?.length>=2?`<polyline points="${active.points.map(p=>p.x+','+p.y).join(' ')}" fill="none" stroke="#246aa3" stroke-width="5" stroke-linejoin="round" stroke-linecap="round"/>`:'');q('#drawUndo').disabled=!history.length;q('#drawRedo').disabled=!redo.length;
   if(mode==='label'&&view.labels[selectedLabel]){
    const node=content.querySelector('[data-label-index="'+selectedLabel+'"]');if(node){node.setAttribute('fill','#0877c9');node.setAttribute('stroke','#dbeafe');node.setAttribute('stroke-width','12');}
   }
   q('#drawRename').hidden=q('#drawDeleteName').hidden=selectedLabel<0||!raw.labels[selectedLabel];
   q('#drawNameCount').textContent=raw.labels.length+' nome(s) na planta'+(raw.labels[selectedLabel]?' • selecionado: '+raw.labels[selectedLabel].name:'');
  };
  const apply=next=>{history.push(raw);if(history.length>80)history.shift();raw=next;redo=[];paint();};
  const finish=value=>{dialog.close();dialog.remove();resolve(value);};
  const cancel=()=>{if(history.length&&!confirm('Sair sem aplicar o desenho?'))return;finish(null);};
  q('#drawCancel').onclick=cancel;dialog.oncancel=e=>{e.preventDefault();cancel();};
  const setMode=m=>{mode=m;q('#drawLabelField').hidden=m!=='label';for(const b of dialog.querySelectorAll('[data-tool]'))b.setAttribute('aria-pressed',String(b.dataset.tool===m));q('#drawHint').textContent={pen:'Arraste para desenhar as paredes.',rect:'Arraste de um canto ao outro para criar um cômodo retangular.',label:'Adicione quantos nomes quiser. Arraste cada nome para o cômodo desejado.',erase:'Toque próximo a uma linha ou nome para apagar.'}[m];paint();};
  for(const button of dialog.querySelectorAll('[data-tool]'))button.onclick=()=>setMode(button.dataset.tool);
  const local=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(board.getScreenCTM().inverse());return {x:Math.round(Math.max(0,Math.min(DRAW_WIDTH,p.x))),y:Math.round(Math.max(0,Math.min(DRAW_HEIGHT,p.y)))};};
  const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),nameNear=p=>raw.labels.findIndex(l=>Math.abs(l.y-p.y)<40&&Math.abs(l.x-p.x)<Math.max(42,l.name.length*11));
  const positionLabel=(name,p)=>({x:Math.round(Math.max(Math.min(550,name.length*11),Math.min(DRAW_WIDTH-Math.min(550,name.length*11),p.x))),y:Math.round(Math.max(24,Math.min(DRAW_HEIGHT-24,p.y))),name});
  const namePosition=()=>{for(const y of [450,350,550,250,650,150,750])for(const x of [600,350,850,200,1000])if(nameNear({x,y})<0)return {x,y};return {x:600,y:450};};
  function addName(p=namePosition()){
   const input=q('#drawLabel'),name=input.value.trim();
   if(!name){msg('Digite o nome do cômodo primeiro.');input.focus();return;}
   if(raw.labels.length>=MAX_LABELS){msg('Limite de nomes atingido.');return;}
   selectedLabel=raw.labels.length;apply({...raw,labels:[...raw.labels,positionLabel(name,p)]});input.value='';input.blur();msg('Nome adicionado. Arraste para a posição desejada.');
  }
  q('#drawAddName').onclick=()=>addName();
  q('#drawLabel').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();addName();}};
  q('#drawRename').onclick=()=>{if(!raw.labels[selectedLabel])return;const name=q('#drawLabel').value.trim();if(!name){q('#drawLabel').value=raw.labels[selectedLabel].name;q('#drawLabel').focus();q('#drawLabel').select();msg('Edite o texto e toque novamente em Renomear selecionado.');return;}apply({...raw,labels:raw.labels.map((l,i)=>i===selectedLabel?positionLabel(name,l):l)});q('#drawLabel').value='';q('#drawLabel').blur();msg('Nome alterado.');};
  q('#drawDeleteName').onclick=()=>{const i=selectedLabel;if(i<0)return;selectedLabel=-1;apply({...raw,labels:raw.labels.filter((_,j)=>j!==i)});};
  board.onpointerdown=e=>{
   if(active||e.isPrimary===false||e.button>0)return;e.preventDefault();const p=local(e);msg('');
   if(mode==='label'){
    const target=e.target.closest?.('[data-label-index]'),i=target?Number(target.dataset.labelIndex):nameNear(p);
    if(i>=0&&raw.labels[i]){selectedLabel=i;const l=raw.labels[i];active={type:'label',id:e.pointerId,index:i,dx:l.x-p.x,dy:l.y-p.y,label:{...l},start:p};q('#drawLabel').blur();board.setPointerCapture(e.pointerId);paint();return;}
    if(q('#drawLabel').value.trim())addName(p);else{selectedLabel=-1;paint();msg('Digite um nome e toque em Adicionar nome.');}return;
   }
   if(mode==='erase'){
    const i=nameNear(p);if(i>=0){selectedLabel=-1;apply({...raw,labels:raw.labels.filter((_,j)=>j!==i)});return;}
    let hit=-1,best=35;raw.walls.forEach((w,i)=>{for(let j=1;j<w.length;j++){const d=segmentDistance(p,w[j-1],w[j]);if(d<best){best=d;hit=i;}}});
    if(hit>=0)apply({...raw,walls:raw.walls.filter((_,i)=>i!==hit)});else msg('Toque mais perto do traço que deseja apagar.');return;
   }
   if(raw.walls.length>=MAX_WALLS){msg('Limite de traços atingido.');return;}
   active={type:'wall',id:e.pointerId,points:[p],start:p};board.setPointerCapture(e.pointerId);
  };
  function extend(e){if(!active||active.id!==e.pointerId)return;const p=local(e),a=active.start;if(active.type==='label'){active.label=positionLabel(active.label.name,{x:p.x+active.dx,y:p.y+active.dy});paint();return;}if(mode==='rect'){active.points=[a,{x:p.x,y:a.y},p,{x:a.x,y:p.y},a];}else if(distance(p,active.points.at(-1))>=4&&active.points.length<2500)active.points.push(p);paint();}
  board.onpointermove=extend;
  board.onpointerup=e=>{if(!active||active.id!==e.pointerId)return;extend(e);if(active.type==='label'){const {index,label}=active;active=null;const old=raw.labels[index];if(old.x!==label.x||old.y!==label.y)apply({...raw,labels:raw.labels.map((l,i)=>i===index?label:l)});else paint();return;}const stroke=simplifyStroke(active.points,2);active=null;if(stroke.length>=2&&stroke.some(p=>distance(p,stroke[0])>=10))apply({...raw,walls:[...raw.walls,stroke]});else paint();};
  board.onpointercancel=board.onlostpointercapture=()=>{if(active){active=null;paint();}};
  q('#drawUndo').onclick=()=>{if(!history.length)return;redo.push(raw);raw=history.pop();selectedLabel=-1;paint();};
  q('#drawRedo').onclick=()=>{if(!redo.length)return;history.push(raw);raw=redo.pop();selectedLabel=-1;paint();};
  q('#drawClear').onclick=()=>{if((raw.walls.length||raw.labels.length)&&confirm('Limpar todos os traços e nomes?')){selectedLabel=-1;apply(emptyDrawing());}};
  function generate(){try{generated=drawingPlan(raw,{closeLargeGaps});q('#drawPreview').src=generated.image;q('#drawJoinCount').textContent=generated.drawing.joins+' junção(ões) corrigida(s).';q('#drawCloseGaps').checked=closeLargeGaps;q('#drawEdit').hidden=true;q('#drawResult').hidden=false;msg('Planta pronta. Revise antes de usar.');dialog.scrollTop=0;}catch(e){msg(e.message);}}
  q('#drawGenerate').onclick=generate;q('#drawCloseGaps').onchange=e=>{closeLargeGaps=e.target.checked;generate();};
  q('#drawEditAgain').onclick=()=>{generated=null;q('#drawResult').hidden=true;q('#drawEdit').hidden=false;msg('');};
  q('#drawApply').onclick=()=>{if(generated)finish(generated);};paint();
 });
}
