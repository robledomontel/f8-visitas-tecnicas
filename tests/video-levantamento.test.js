import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sampleTimes,validateFrames,normalizeVideoRooms,roomsFromVideo,MAX_FRAMES,MAX_FRAME_LENGTH} from '../src/video-levantamento.js';
import {buildLayout,validateRooms} from '../src/levantamento-model.js';
const frames=[1,3,5,7].map(time=>({time,image:'data:image/jpeg;base64,AA=='}));
const suggestions=[{name:'Sala',frame:0,size:'grande',shape:'retangular',parent:null,side:null},{name:'Quarto',frame:2,size:'medio',shape:'quadrado',parent:0,side:'right'},{name:'Cozinha',frame:3,size:'pequeno',shape:'retangular',parent:null,side:null}];
test('quadros distribuídos ao longo do vídeo e limitados a 24',()=>{
 const times=sampleTimes(120);assert.equal(times.length,MAX_FRAMES);assert(times[0]>0&&times.at(-1)<120);assert.equal(new Set(times).size,times.length);
 assert.equal(sampleTimes(3).length,4);for(const n of [0,121,Infinity,NaN])assert.throws(()=>sampleTimes(n));assert.equal(validateFrames(frames).length,4);
});
test('rejeita quadros externos, fora de ordem, grandes ou sem formato válido',()=>{
 for(const bad of [[...frames.slice(0,3),{time:10,image:'https://externo'}],[frames[0],frames[0],frames[2]],[{time:0,image:'data:image/jpeg;base64,'+'A'.repeat(MAX_FRAME_LENGTH)},...frames]])assert.throws(()=>validateFrames(bad));
});
test('não inventa conexão, valida frame e conserva apenas informações permitidas',()=>{
 const result=normalizeVideoRooms(suggestions,frames);assert.equal(result[2].parent,null);
 assert.throws(()=>normalizeVideoRooms([{...suggestions[0],frame:99}],frames));
 assert.throws(()=>normalizeVideoRooms([suggestions[0],{...suggestions[1],frame:0}],frames));
 assert.equal(normalizeVideoRooms([suggestions[0],{...suggestions[1],parent:2,side:'right'}],frames)[1].side,null);
 let i=0;const rooms=roomsFromVideo(result,frames,()=>String(++i));
 assert.equal(rooms[1].parent,'1');assert.equal(rooms[2].parent,'');assert.equal(rooms[2].side,'');
 assert.throws(()=>validateRooms(rooms),/conexão/);
 rooms[2].parent='1';rooms[2].side='below';
 assert.deepEqual(buildLayout(rooms,rooms.map(r=>({id:r.id,...r.videoHint}))).map(r=>[r.x,r.y,r.size]),[[0,0,'grande'],[1,0,'medio'],[0,1,'pequeno']]);
});
let seq=0;
async function call({token='Bearer token',owner=true,active=true,consent=true,input=frames,gatewayStatus=200,reply=suggestions,duration=8}={}){
 const {default:handler}=await import('../api/interpretar-video-ambientes.js?test='+(++seq));
 const oldFetch=globalThis.fetch,oldKey=process.env.AI_GATEWAY_API_KEY;process.env.AI_GATEWAY_API_KEY='test';
 const requests=[];
 globalThis.fetch=async(url,opts)=>{requests.push({url,opts});if(url.includes('/auth/v1/user'))return Response.json({id:owner?'922c325a-19c7-45fc-958a-8c7e561a9a73':'other'});if(url.includes('/rest/v1/perfis'))return Response.json([{ativo:active}]);return Response.json({choices:[{message:{content:JSON.stringify({rooms:reply})}}]},{status:gatewayStatus});};
 const res={setHeader(){},status(c){this.code=c;return this;},json(d){this.data=d;return this;}};
 try{await handler({method:'POST',headers:{authorization:token},body:{frames:input,consent,duration}},res);return {...res,requests};}finally{globalThis.fetch=oldFetch;if(oldKey===undefined)delete process.env.AI_GATEWAY_API_KEY;else process.env.AI_GATEWAY_API_KEY=oldKey;}
}
test('somente proprietário ativo e consentimento permitem envio de quadros',async()=>{
 for(const opts of [{token:''},{owner:false},{active:false},{consent:false},{input:[frames[0]]},{duration:3}]){const r=await call(opts);assert([400,401,403].includes(r.code));assert(!r.requests.some(x=>x.url.includes('ai-gateway')));}
});
test('API encaminha somente quadros e conserva conexões incertas',async()=>{
 const r=await call();assert.equal(r.code,200);assert.equal(r.data.rooms.length,3);assert.equal(r.data.rooms[2].side,null);
 const request=JSON.parse(r.requests.at(-1).opts.body);assert.equal(request.messages[0].content.filter(x=>x.type==='image_url').length,4);
 assert(!JSON.stringify(r.data).includes('data:image'));assert.equal((await call({reply:[]})).code,422);assert.equal((await call({gatewayStatus:429})).code,429);
});
