import {test} from 'node:test';
import assert from 'node:assert/strict';
import {drawingPlan,normalizeDrawing,emptyDrawing,DRAW_WIDTH,DRAW_HEIGHT} from '../src/desenho-model.js';
import {projectPdfFile,projectPdfSnapshot} from '../src/projeto-pdf.js';
const wall=(...xy)=>xy.map(([x,y])=>({x,y}));
const raw={walls:[wall([102,102],[340,107],[690,98],[698,400],[692,702],[97,695],[102,104]),wall([400,103],[405,280],[399,380]),wall([398,460],[402,695])],labels:[{x:245,y:300,name:'Sala'},{x:550,y:300,name:'Quarto'},{x:550,y:600,name:'Cozinha & área <teste>'}]};
test('regulariza contorno traçado à mão sem inventar paredes nem fechar o vão da porta',()=>{
 const d=normalizeDrawing(raw);assert.equal(d.walls.length,3);assert.deepEqual(d.walls[0][0],d.walls[0].at(-1));
 assert.equal(d.walls[0][0].y,d.walls[0][1].y);
 assert.equal(d.walls[1][0].x,d.walls[2][0].x);
 assert(d.walls[2][0].y-d.walls[1].at(-1).y>=70);
 assert.deepEqual(d.labels,raw.labels);
});
test('preserva diagonais, rejeita quadro vazio, codifica nomes acentuados e escapa markup',()=>{
 const d=normalizeDrawing({walls:[wall([10,10],[100,100])],labels:[]});assert.notEqual(d.walls[0][0].x,d.walls[0][1].x);assert.notEqual(d.walls[0][0].y,d.walls[0][1].y);
 assert.throws(()=>drawingPlan(emptyDrawing()),/parede/);
 const plan=drawingPlan(raw);assert.equal(plan.width,DRAW_WIDTH);assert.equal(plan.height,DRAW_HEIGHT);
 const svg=Buffer.from(plan.image.split(',')[1],'base64').toString();
 assert.match(svg,/Cozinha &amp; área &lt;teste&gt;/);assert(!svg.includes('<teste>'));
 assert.equal(plan.drawingSource.walls.length,3);assert.equal(plan.cameras.length,0);
});
test('PDF da planta desenhada é vetorial e inclui nomes e objetos, sem depender da imagem',async()=>{
 const p=drawingPlan(raw);p.image='invalid intentionally';p.cameras.push({name:'Camera 1',x:200,y:200,direction:60,angle:90,range:100,color:'#1677c8'});
 p.equipment.push({name:'Rack',x:300,y:500});p.routes.push({name:'Cabo 1',points:[{x:300,y:500},{x:200,y:200}]});
 const snapshot=projectPdfSnapshot({nome:'Desenho',planta:p});assert(snapshot.planta.drawing);assert(!('drawingSource' in snapshot.planta));
 const f=await projectPdfFile(snapshot);assert.equal(Buffer.from(await f.arrayBuffer()).subarray(0,4).toString(),'%PDF');
});
