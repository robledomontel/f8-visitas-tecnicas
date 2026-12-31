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

test('repara quatro paredes não unidas, alinhando os quatro cantos sem mover os nomes',()=>{
 const raw={walls:[wall([180,100],[805,107]),wall([900,190],[890,620]),wall([805,710],[185,698]),wall([100,620],[108,190])],labels:[{x:430,y:350,name:'Sala'}]};
 const d=normalizeDrawing(raw);
 assert.equal(d.joins,4);
 for(let i=0;i<4;i++)assert.deepEqual(d.walls[i].at(-1),d.walls[(i+1)%4][0]);
 assert.deepEqual(d.labels,raw.labels);
});
test('estende divisória até parede existente e não desloca vértices já unidos',()=>{
 const r={walls:[wall([100,100],[900,100],[900,700],[100,700],[100,100]),wall([500,200],[505,600])],labels:[]};
 const d=normalizeDrawing(r);assert.equal(d.joins,2);
 assert.equal(d.walls[1][0].y,100);assert.equal(d.walls[1].at(-1).y,700);
 assert.deepEqual(d.walls[0],r.walls[0]);
});
test('une vãos pequenos e permite fechar vãos maiores por escolha',()=>{
 const r={walls:[wall([100,100],[350,100]),wall([395,100],[600,100]),wall([750,100],[950,100])],labels:[]};
 const d=normalizeDrawing(r);assert.equal(d.joins,1);
 assert.deepEqual(d.walls[0].at(-1),d.walls[1][0]);
 assert.notDeepEqual(d.walls[1].at(-1),d.walls[2][0]);
 const strong=normalizeDrawing(r,{closeLargeGaps:true});assert.equal(strong.joins,2);assert.deepEqual(strong.walls[1].at(-1),strong.walls[2][0]);
});
