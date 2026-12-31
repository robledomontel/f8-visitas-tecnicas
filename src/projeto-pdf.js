import {jsPDF} from 'jspdf';
import {diagramGeometry,validateRooms} from './levantamento-model.js';
import {cleanDrawing} from './desenho-model.js';
import {alarmType,alarmCoverage,alarmConnection,alarmSummary} from './alarme-model.js';
import {quoteLogo} from './quote-logo.js';

export function projectFilename(name,kind='cftv'){return `Projeto-${kind==='alarme'?'Alarme':'CFTV'}-F8-${String(name||'sem-titulo').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-zA-Z0-9_-]+/g,'-').slice(0,90)}.pdf`;}
export function projectPdfSnapshot(project){
 const p=project.planta||{};
 // Never clone or embed the original photographs/frames when exporting.
 return {tipo:project.tipo,nome:project.nome,cliente:project.cliente,observacoes:project.observacoes,planta:{
  image:p.image,width:p.width,height:p.height,cameras:(p.cameras||[]).map(c=>({...c})),
  equipment:(p.equipment||[]).map(e=>({...e})),routes:(p.routes||[]).map(r=>({id:r.id,name:r.name,points:(r.points||[]).map(q=>({...q}))})),
  ...(p.drawing?{drawing:cleanDrawing(p.drawing)}:{}),
  ...(p.survey?{survey:{mode:p.survey.mode,rooms:(p.survey.rooms||[]).map(({id,name,parent,side})=>({id,name,parent,side})),layout:(p.survey.layout||[]).map(r=>({...r}))}}:{})
 }};
}
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
const finite=v=>typeof v==='number'&&Number.isFinite(v);
const hex=(v,fallback='#1677c8')=>typeof v==='string'&&/^#[0-9a-f]{6}$/i.test(v)?v:fallback;
const textValue=(v,max=60)=>String(v??'').slice(0,max);
function surveyGeometry(plan){
 if(!plan.survey)return null;
 try{
  const {rooms,layout}=plan.survey;validateRooms(rooms);
  if(!Array.isArray(layout)||layout.length!==rooms.length||new Set(layout.map(r=>r.id)).size!==rooms.length)return null;
  if(layout.some(r=>!rooms.some(a=>a.id===r.id)||!finite(r.x)||!finite(r.y)||Math.abs(r.x)>32||Math.abs(r.y)>32))return null;
  return diagramGeometry(rooms,layout);
 }catch{return null;}
}
// The croqui is drawn as vectors on the PDF. No second canvas, image decoding,
// or large PNG conversion is needed on Safari/iPhone.
function drawSurvey(pdf,g,box){
 const sx=box.w/g.width,sy=box.h/g.height,X=n=>box.x+n*sx,Y=n=>box.y+n*sy;
 const pts=px=>clamp(px*Math.min(sx,sy)*72/25.4,5,13);
 pdf.setFillColor(255,255,255);pdf.rect(box.x,box.y,box.w,box.h,'F');
 pdf.setFont('helvetica','bold');pdf.setFontSize(pts(23));pdf.setTextColor('#1c3953');pdf.text('CROQUI DE AMBIENTES',X(24),Y(32));
 pdf.setFont('helvetica','normal');pdf.setFontSize(pts(15));pdf.text('Sem escala - conexões informadas - conferir no local',X(24),Y(53));
 pdf.setDrawColor('#597b89');pdf.setLineWidth(clamp(3*sx,.18,.7));pdf.setLineDashPattern([1.2,.8],0);
 for(const n of g.nodes){const p=g.nodes.find(a=>a.id===n.parent);if(p)pdf.line(X(p.cx),Y(p.cy),X(n.cx),Y(n.cy));}
 pdf.setLineDashPattern([],0);
 for(const n of g.nodes){
  pdf.setFillColor('#f2f7fa');pdf.setDrawColor('#263c4c');pdf.setLineWidth(clamp(4*sx,.2,.9));
  pdf.rect(X(n.cx-n.w/2),Y(n.cy-n.h/2),n.w*sx,n.h*sy,'FD');
  pdf.setFont('helvetica','bold');pdf.setFontSize(pts(17));pdf.setTextColor('#172e42');
  const ls=pdf.splitTextToSize(textValue(n.name),Math.max(3,n.w*sx-2));const step=pdf.getFontSize()*25.4/72*1.1;
  for(const [i,line] of ls.entries())pdf.text(line,X(n.cx),Y(n.cy)+(i-(ls.length-1)/2)*step,{align:'center',baseline:'middle'});
 }
}
function drawHandDrawing(pdf,plan,box){
 const d=cleanDrawing(plan.drawing),sx=box.w/plan.width,sy=box.h/plan.height,X=n=>box.x+n*sx,Y=n=>box.y+n*sy;
 pdf.setFillColor('#ffffff');pdf.rect(box.x,box.y,box.w,box.h,'F');
 pdf.setDrawColor('#263c4c');pdf.setLineWidth(clamp(8*sx,.2,1.3));pdf.setLineJoin('round');pdf.setLineCap('round');
 for(const w of d.walls)for(let i=1;i<w.length;i++)pdf.line(X(w[i-1].x),Y(w[i-1].y),X(w[i].x),Y(w[i].y));
 pdf.setFont('helvetica','bold');pdf.setFontSize(clamp(40*Math.min(sx,sy)*72/25.4,5,15));pdf.setTextColor('#172e42');
 for(const l of d.labels)pdf.text(textValue(l.name),X(l.x),Y(l.y),{align:'center',baseline:'middle'});
}
function drawUploaded(pdf,plan,box){
 const match=/^data:image\/(png|jpeg|webp);base64,/i.exec(plan.image||'');
 if(!match)throw new Error('PDF-IMAGEM: A imagem salva da planta não é válida.');
 try{pdf.addImage(plan.image,match[1].toUpperCase(),box.x,box.y,box.w,box.h,undefined,'FAST');}
 catch{throw new Error('PDF-IMAGEM: Não foi possível incorporar a imagem da planta.');}
}
function drawMarkers(pdf,plan,box,alarm=false){
 const sx=box.w/plan.width,sy=box.h/plan.height,X=n=>box.x+n*sx,Y=n=>box.y+n*sy;
 const pointValid=p=>p&&finite(p.x)&&finite(p.y);
 const size=px=>clamp(px*Math.min(sx,sy),.25,6);
 const label=(name,x,y,color)=>{pdf.setFont('helvetica','bold');pdf.setFontSize(clamp(18*Math.min(sx,sy)*72/25.4,5,11));pdf.setTextColor(color);pdf.text(textValue(name),X(clamp(x,0,plan.width)),Y(clamp(y,0,plan.height)),{align:'center'});};
 pdf.saveGraphicsState();pdf.rect(box.x,box.y,box.w,box.h,null);pdf.clip();pdf.discardPath();
 pdf.setDrawColor('#b45309');pdf.setLineWidth(size(4));pdf.setLineDashPattern([1.8,1],0);
 for(const route of plan.routes||[]){const pts=(route.points||[]).filter(pointValid);for(let i=1;i<pts.length;i++)pdf.line(X(pts[i-1].x),Y(pts[i-1].y),X(pts[i].x),Y(pts[i].y));}
 pdf.setLineDashPattern([],0);
 for(const c of (alarm?(plan.equipment||[]).filter(alarmCoverage).map(e=>({...e,color:alarmType(e.type).color})):(plan.cameras||[]))){
  if(!pointValid(c)||!finite(c.range)||!finite(c.direction)||!finite(c.angle)||c.range<=0)continue;
  const color=hex(c.color),a=(c.direction-c.angle/2)*Math.PI/180,b=(c.direction+c.angle/2)*Math.PI/180;
  const maxRange=Math.max(plan.width,plan.height)*2,r=clamp(c.range,0,maxRange),pts=[[c.x,c.y]];
  for(let i=0;i<=24;i++){const angle=a+(b-a)*i/24;pts.push([c.x+Math.cos(angle)*r,c.y+Math.sin(angle)*r]);}
  const delta=pts.slice(1).map((p,i)=>[(p[0]-pts[i][0])*sx,(p[1]-pts[i][1])*sy]);
  pdf.saveGraphicsState();pdf.setGState(new pdf.GState({opacity:.20,'stroke-opacity':.65}));pdf.setFillColor(color);pdf.setDrawColor(color);pdf.setLineWidth(size(2));
  pdf.lines(delta,X(c.x),Y(c.y),[1,1],'FD',true);pdf.restoreGraphicsState();
 }
 for(const e of plan.equipment||[]){
  if(!pointValid(e))continue;
  if(alarm){const t=alarmType(e.type);pdf.setFillColor('#ffffff');pdf.setDrawColor(t.color);pdf.setLineWidth(size(3));pdf.roundedRect(X(e.x-22),Y(e.y-18),44*sx,36*sy,size(5),size(5),'FD');pdf.setFont('helvetica','bold');pdf.setFontSize(clamp(19*Math.min(sx,sy)*72/25.4,5,12));pdf.setTextColor(t.color);pdf.text(t.code,X(e.x),Y(e.y+1),{align:'center',baseline:'middle'});label(e.name,e.x,e.y+38,'#172e42');continue;}
  pdf.setFillColor('#ffffff');pdf.setDrawColor('#0f766e');pdf.setLineWidth(size(3));pdf.roundedRect(X(e.x-17),Y(e.y-13),34*sx,26*sy,size(3),size(3),'FD');
  for(const y of [-5,2,8])pdf.line(X(e.x-10),Y(e.y+y),X(e.x+10),Y(e.y+y));
  label(e.name,e.x,e.y+32,'#134e4a');
 }
 for(const c of (alarm?[]:(plan.cameras||[]))){
  if(!pointValid(c))continue;const color=hex(c.color),r=size(16);
  pdf.setFillColor('#ffffff');pdf.setDrawColor(color);pdf.setLineWidth(size(3));pdf.circle(X(c.x),Y(c.y),r,'FD');
  pdf.setFillColor(color);pdf.rect(X(c.x-9),Y(c.y-5),14*sx,10*sy,'F');
  pdf.triangle(X(c.x+4),Y(c.y-3),X(c.x+11),Y(c.y-8),X(c.x+11),Y(c.y+8),'F');
  label(c.name,c.x,c.y+34,'#0f172a');
 }
 pdf.restoreGraphicsState();
}
export async function projectPdfFile(project){
 const plan=project.planta,alarm=project.tipo==='alarme',title=alarm?'Projeto de alarme':'Projeto de CFTV';
 if(!plan||!finite(plan.width)||!finite(plan.height)||plan.width<=0||plan.height<=0||(!plan.image&&!plan.survey))throw new Error('PDF-PLANTA: Adicione a planta baixa antes de exportar.');
 const pdf=new jsPDF({orientation:'landscape',unit:'mm',format:'a4',compress:true}),margin=12,width=273,bottom=194;
 const font=(bold=false,size=10)=>{pdf.setFont('helvetica',bold?'bold':'normal');pdf.setFontSize(size);pdf.setTextColor(30,45,60);};
 function header(title){
  // An unavailable logo should never prevent the technical report.
  try{pdf.addImage(quoteLogo,'PNG',margin,8,18,18,undefined,'FAST');}catch{font(true,18);pdf.text('F8',margin,20);}
  font(true,15);pdf.text(title,35,16);font(false,9);pdf.text('F8 Soluções em Tecnologia',35,23);pdf.setDrawColor(200,210,220);pdf.line(margin,29,285,29);
 }
 header(title);let y=36;
 function lines(text,bold=false){font(bold);for(const line of pdf.splitTextToSize(String(text),width)){if(y>bottom){pdf.addPage();header(title+' - detalhes');y=37;font(bold);}pdf.text(line,margin,y);y+=5;}}
 lines(project.nome||title,true);if(project.cliente)lines('Cliente: '+project.cliente);y+=3;
 const available=bottom-y-10,scale=Math.min(width/plan.width,available/plan.height),w=plan.width*scale,h=plan.height*scale,box={x:margin+(width-w)/2,y,w,h};
 const geometry=surveyGeometry(plan);
 if(plan.drawing)drawHandDrawing(pdf,plan,box);else if(geometry)drawSurvey(pdf,geometry,box);else drawUploaded(pdf,plan,box);
 drawMarkers(pdf,plan,box,alarm);y+=h+6;
 font(false,8);pdf.text(alarm?'Cobertura ilustrativa: não considera paredes, obstáculos ou distância real. Sem escala.':'Visada ilustrativa: não considera paredes, obstáculos ou distância real. Sem escala.',margin,Math.min(y,bottom));
 pdf.addPage();header(alarm?'Componentes e observações':'Câmeras e observações');y=37;
 lines('Projeto: '+(project.nome||title),true);
 if(alarm){
  lines('Quantidade de componentes: '+(plan.equipment||[]).length);y+=3;
  for(const [type,n] of alarmSummary(plan.equipment))lines(type+': '+n);
  if(plan.equipment?.length){y+=4;lines('Identificação dos componentes',true);
   for(const e of plan.equipment){const t=alarmType(e.type);lines(`${t.code} | ${e.name} | ${t.label} | ${alarmConnection(e.connection)}`);
    if(e.zone||e.model)lines([e.zone?'Zona / setor: '+e.zone:'',e.model?'Modelo: '+e.model:''].filter(Boolean).join(' | '));
    if(alarmCoverage(e))lines(`Cobertura ilustrativa: abertura ${e.angle}° | direção ${e.direction}°`);
   }
  }
 }else{lines('Quantidade de câmeras: '+(plan.cameras||[]).length);y+=3;for(const c of plan.cameras||[])lines(`${c.name} | Abertura: ${c.angle}° | Direção: ${c.direction}°`);}
 if(plan.survey||plan.drawing){y+=4;lines('Croqui de uso interno, sem escala. Distribuição e tamanhos devem ser conferidos no local.');}
 if(!alarm&&plan.equipment?.length){y+=4;lines('Equipamentos',true);for(const e of plan.equipment)lines(e.name);}
 if(plan.routes?.length){y+=4;lines('Trajetos de cabeamento (ilustrativos)',true);for(const r of plan.routes)lines(r.name);}
 if(project.observacoes){y+=5;lines('Observações',true);lines(project.observacoes);}
 const total=pdf.getNumberOfPages();for(let page=1;page<=total;page++){pdf.setPage(page);font(false,8);pdf.text(`Página ${page} de ${total}`,285,204,{align:'right'});}
 const bytes=pdf.output('arraybuffer'),name=projectFilename(project.nome,project.tipo);
 if(!bytes.byteLength)throw new Error('PDF-ARQUIVO: Não foi possível criar o arquivo.');
 try{return new File([bytes],name,{type:'application/pdf'});}catch{const blob=new Blob([bytes],{type:'application/pdf'});Object.defineProperty(blob,'name',{value:name});return blob;}
}
export function downloadProjectFile(file){const url=URL.createObjectURL(file),link=document.createElement('a');link.href=url;link.download=file.name;document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);}
export async function shareProjectFile(file,kind='cftv'){
 if(navigator.share&&navigator.canShare?.({files:[file]})){await navigator.share({files:[file],title:(kind==='alarme'?'Projeto de alarme':'Projeto CFTV')+' - F8 Soluções em Tecnologia'});return 'Compartilhamento concluído.';}
 return 'Use Abrir PDF para visualizar e compartilhar ou Baixar PDF para salvar o arquivo.';
}
