import {test} from 'node:test';
import assert from 'node:assert/strict';
import {buildLayout,diagramGeometry} from '../src/levantamento-model.js';
import {projectPdfFile,projectPdfSnapshot} from '../src/projeto-pdf.js';
import {quoteLogo} from '../src/quote-logo.js';
const rooms=[{id:'sala',name:'Sala',parent:'',side:'',photo:'data:image/jpeg;base64,QUJD'},{id:'quarto',name:'Quarto',parent:'sala',side:'right',photo:'data:image/jpeg;base64,REVG'}],layout=buildLayout(rooms);
const g=diagramGeometry(rooms,layout);
const project={nome:'Croqui',cliente:'Cliente fictício',observacoes:'Teste',planta:{image:'raster deliberately invalid',width:g.width,height:g.height,survey:{rooms,layout,mode:'manual'},cameras:[{name:'Camera 1',x:120,y:140,direction:60,angle:90,range:100,color:'#1677c8'}],equipment:[{name:'Rack',x:280,y:140}],routes:[{name:'Cabo 1',points:[{x:280,y:140},{x:120,y:140}]}]}};
test('snapshot para PDF não inclui fotos e quadros de vídeo, preserva geometria e marcações',()=>{
 const snapshot=projectPdfSnapshot(project);
 assert.equal(snapshot.planta.survey.rooms[0].name,'Sala');
 assert(!('photo' in snapshot.planta.survey.rooms[0]));
 assert.equal(snapshot.planta.cameras.length,1);assert.equal(snapshot.planta.routes.length,1);
 assert.notEqual(snapshot.planta.routes[0].points,project.planta.routes[0].points);
});
test('croqui vetorial gera PDF sem DOM, canvas ou decodificação de foto',async()=>{
 const file=await projectPdfFile(projectPdfSnapshot(project)),bytes=Buffer.from(await file.arrayBuffer());
 assert.equal(file.type,'application/pdf');assert.match(file.name,/Croqui/);
 assert.equal(bytes.subarray(0,4).toString(),'%PDF');assert(bytes.length>1000&&bytes.length<150000);
});
test('planta importada continua exportável, e erro de imagem é identificado',async()=>{
 const file=await projectPdfFile({nome:'Importado',planta:{image:quoteLogo,width:500,height:500,cameras:[]}});
 assert.equal(Buffer.from(await file.arrayBuffer()).subarray(0,4).toString(),'%PDF');
 await assert.rejects(()=>projectPdfFile({planta:{image:'invalid',width:100,height:100}}),/PDF-IMAGEM/);
 await assert.rejects(()=>projectPdfFile({planta:{image:'',width:0,height:0}}),/PDF-PLANTA/);
});
