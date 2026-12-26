import {jsPDF} from 'jspdf';
import {quoteLogo} from './quote-logo.js';
import {quoteSignature} from './quote-signature.js';
export function patioPdf(row,config){
 row={...row,shopping:{...row.shopping,...config.shopping}};
 const pdf=new jsPDF(),left=14,width=182,bottom=281;
 const fields=[
 [config.clientLabel||'Shopping',row.shopping.nome],
 ...[['Documento','documento'],['Endereço','endereco'],['Telefone','telefone'],['E-mail','email']].filter(([,key])=>row.shopping[key]).map(([label,key])=>[label,row.shopping[key]]),
 ['Data / Horário',`${row.data.split('-').reverse().join('/')} · Chegada: ${row.hora_chegada?.slice(0,5)||'-'} · Saída: ${row.hora_saida?.slice(0,5)||'-'}`],
 ['Tipo de atendimento / Sistema',`${row.tipo} · ${row.sistema}`],
 ['Problema relatado',row.problema],['Serviço executado',row.servico],['Observação',row.observacao]
 ];
 // Measure the complete report before choosing a readable, compact font.
 const signatureHeight=65;
 let size=10,lineHeight=4.5,blocks;
 for(const candidate of [10,9,8]){
  size=candidate;lineHeight=size*.43;pdf.setFont('helvetica','normal');pdf.setFontSize(size);
  blocks=fields.map(([label,value])=>({label,lines:pdf.splitTextToSize(String(value||'-'),width)}));
  const height=blocks.reduce((sum,b)=>sum+5+b.lines.length*lineHeight+2,0);
  if(35+height+signatureHeight<=bottom)break;
 }
 let y=35;
 const header=()=>{pdf.addImage(quoteLogo,'PNG',14,8,19,19);pdf.setFont('helvetica','bold');pdf.setFontSize(13);pdf.text('F8 Soluções em Tecnologia',38,15);pdf.setFontSize(10);pdf.text(`Ficha de atendimento #${row.numero||''} · ${config.shortName}`,38,23);pdf.line(14,29,196,29);};
 header();
 const ensure=h=>{if(y+h>bottom){pdf.addPage();header();y=35;}};
 for(const block of blocks){
  ensure(5+lineHeight);pdf.setFont('helvetica','bold');pdf.setFontSize(size);pdf.text(block.label,left,y);y+=5;
  for(const line of block.lines){ensure(lineHeight);pdf.setFont('helvetica','normal');pdf.setFontSize(size);pdf.text(line,left,y);y+=lineHeight;}
  y+=2;
 }
 // Keep both signatures together, one above the other, without cutting long reports.
 ensure(signatureHeight);y+=22;
 pdf.addImage(quoteSignature,'PNG',78,y-20,54,54*725/2168);
 pdf.line(14,y,196,y);pdf.setFont('helvetica','normal');pdf.setFontSize(9);pdf.text('F8 Soluções em Tecnologia',105,y+5,{align:'center'});
 y+=35;if(row.assinatura)pdf.addImage(row.assinatura,'PNG',75,y-28,60,26);
 pdf.line(14,y,196,y);pdf.text(config.signatureName,105,y+5,{align:'center'});
 return pdf;
}
