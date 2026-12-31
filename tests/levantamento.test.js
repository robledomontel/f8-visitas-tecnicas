import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateRooms,buildLayout,movedRoom,diagramGeometry} from '../src/levantamento-model.js';
import {annotationSvg} from '../src/projeto-anotacoes.js';
import {normalizeSuggestions} from '../api/gerar-planta-ambientes.js';
const photo='data:image/jpeg;base64,AA==';
const rooms=[{id:'sala',name:'Sala',photo,parent:'',side:''},{id:'quarto',name:'Quarto',photo,parent:'sala',side:'right'},{id:'cozinha',name:'Cozinha',photo,parent:'sala',side:'below'}];
test('gera croqui coerente com conexões informadas, sem inferir outros ambientes',()=>{
 const result=buildLayout(rooms,[{id:'sala',size:'grande',shape:'quadrado'},{id:'extra',size:'grande',shape:'quadrado'}]);
 assert.deepEqual(result.map(r=>[r.id,r.x,r.y]),[['sala',0,0],['quarto',1,0],['cozinha',0,1]]);
 assert.equal(result[0].size,'grande');assert.equal(result.length,3);
 const g=diagramGeometry(rooms,result);assert(g.width>420&&g.height>330);assert.equal(g.nodes.find(r=>r.id==='quarto').parent,'sala');
});
test('rejeita conexão inexistente e foto inválida antes de analisar',()=>{
 assert.throws(()=>validateRooms([rooms[0],{...rooms[1],parent:'inexistente'}]),/conexão/);
 assert.throws(()=>validateRooms([{...rooms[0],photo:'https://externo'}],{photos:true}),/foto/);
 assert.throws(()=>validateRooms([{...rooms[0],photo:''}],{photos:true}),/foto/);
 assert.throws(()=>validateRooms([{...rooms[0],name:' '}]),/nome/);
 assert.equal(validateRooms(rooms,{photos:true}).length,3);
});
test('conflitos de posição sinalizados e ajustes não sobrepõem ambientes',()=>{
 const result=buildLayout([...rooms,{id:'outro',name:'Outro',parent:'sala',side:'right'}]);
 assert.equal(result.at(-1).conflict,true);assert.equal(result.at(-1).x,2);
 assert.equal(movedRoom(result,'sala',1,0),result);
 assert.equal(movedRoom(result,'sala',-1,0)[0].x,-1);
});
test('normaliza saída IA e rejeita salas inventadas e tamanhos inválidos',()=>{
 const values=rooms.map(r=>({id:r.id,size:'medio',shape:'retangular',untrusted:'extra'}));
 assert.deepEqual(normalizeSuggestions(values,rooms).map(r=>r.id),rooms.map(r=>r.id));
 assert(!('untrusted' in normalizeSuggestions(values,rooms)[0]));
 assert.throws(()=>normalizeSuggestions(values.slice(0,1),rooms));
 assert.throws(()=>normalizeSuggestions(values.map(r=>({...r,id:'fake'})),rooms));
});
test('anotações de cabos e equipamentos não expõem HTML nem fotografias',()=>{
 const svg=annotationSvg({equipment:[{id:'1',name:'<img>',x:10,y:10}],routes:[{points:[{x:1,y:2},{x:20,y:30}]}]});
 assert.match(svg,/<polyline/);assert.match(svg,/&lt;img&gt;/);assert(!svg.includes('<img>'));
});
let sequence=0;
async function call({token='Bearer token',owner=true,active=true,consent=true,images=rooms,gatewayStatus=200,reply=rooms.map(r=>({id:r.id,size:'medio',shape:'retangular'}))}={}){
 const {default:handler}=await import('../api/gerar-planta-ambientes.js?t='+(++sequence));
 const oldFetch=globalThis.fetch,oldKey=process.env.AI_GATEWAY_API_KEY;process.env.AI_GATEWAY_API_KEY='test-key';
 const requests=[];
 globalThis.fetch=async(url,opts)=>{requests.push({url,opts});if(url.includes('/auth/v1/user'))return Response.json({id:owner?'922c325a-19c7-45fc-958a-8c7e561a9a73':'other'});if(url.includes('/rest/v1/perfis'))return Response.json([{ativo:active}]);return Response.json({choices:[{message:{content:JSON.stringify({rooms:reply})}}]},{status:gatewayStatus});};
 const res={setHeader(){},status(c){this.code=c;return this;},json(d){this.data=d;return this;}};
 try{await handler({method:'POST',headers:{authorization:token},body:{rooms:images,consent}},res);return {...res,requests};}finally{globalThis.fetch=oldFetch;if(oldKey===undefined)delete process.env.AI_GATEWAY_API_KEY;else process.env.AI_GATEWAY_API_KEY=oldKey;}
}
test('API não envia foto sem permissão, consentimento e validação',async()=>{
 for(const opts of [{token:''},{owner:false},{active:false},{consent:false},{images:[{...rooms[0],photo:'https://abc'}]}]){
  const r=await call(opts);assert([400,401,403].includes(r.code));assert(!r.requests.some(r=>r.url.includes('ai-gateway')));
 }
});
test('API utiliza fotos autenticadas, devolve somente sugestões e lida com resposta inválida',async()=>{
 const r=await call();assert.equal(r.code,200);assert.equal(r.data.rooms.length,3);
 const req=JSON.parse(r.requests.at(-1).opts.body);assert.equal(req.messages[0].content.filter(x=>x.type==='image_url').length,3);
 assert.equal((await call({reply:[]})).code,422);assert.equal((await call({gatewayStatus:429})).code,429);
});
