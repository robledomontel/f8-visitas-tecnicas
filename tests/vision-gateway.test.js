import {test} from 'node:test';
import assert from 'node:assert/strict';
import {analyzeVision,gatewayCredentials,photoSchema,parseGatewayJson} from '../src/vision-gateway-server.js';
const image='data:image/jpeg;base64,AA==',content=[{type:'text',text:'teste'},{type:'image_url',image_url:{url:image}}];
const output=[{id:'a',size:'medio',shape:'retangular'}];
const good=()=>Response.json({choices:[{message:{content:JSON.stringify({rooms:output})}}]});
const fail=status=>Response.json({error:{code:'test_error',message:'private provider details'}},{status});
async function run(steps,env={AI_GATEWAY_API_KEY:'key'},headers={}){
 const seen=[];let i=0;
 const result=await analyzeVision({headers,env,schema:photoSchema,content,normalize:v=>{if(!Array.isArray(v)||!v.length)throw Error('no rooms');return v;},kind:'ambientes_fotos',fetcher:async(url,request)=>{seen.push({url,auth:request.headers.Authorization,body:JSON.parse(request.body)});return steps[i++]();}});
 return {result,seen};
}
test('usa modelo multimodal com esquema JSON válido e mantém imagens na requisição',async()=>{
 const {result,seen}=await run([good]);
 assert.equal(result.ok,true);assert.equal(seen.length,1);
 assert.equal(seen[0].body.model,'openai/gpt-4.1-mini');
 assert.equal(seen[0].body.response_format.type,'json_schema');
 assert.deepEqual(seen[0].body.messages[0].content,content);
});
test('rejeição de formato do primeiro modelo aciona segundo modelo compatível sem modo JSON',async()=>{
 const {result,seen}=await run([()=>fail(400),good]);
 assert.equal(result.ok,true);assert.deepEqual(seen.map(x=>x.body.model),['openai/gpt-4.1-mini','google/gemini-2.5-flash']);
 assert(!('response_format' in seen[1].body));
});
test('credencial configurada expirada usa OIDC atual; se ambas falharem, informa autenticação sem detalhes privados',async()=>{
 const a=await run([()=>fail(401),good],{AI_GATEWAY_API_KEY:'expired'},{'x-vercel-oidc-token':'current'});
 assert.equal(a.result.ok,true);assert.deepEqual(a.seen.map(x=>x.auth),['Bearer expired','Bearer current']);
 const b=await run([()=>fail(403),()=>fail(401)],{AI_GATEWAY_API_KEY:'expired'},{'x-vercel-oidc-token':'current'});
 assert.equal(b.result.code,'IA-AUTH');assert.equal(b.seen.length,2);
 assert(!JSON.stringify(b.result).includes('private provider details'));
});
test('limite ou créditos insuficientes não disparam segunda cobrança',async()=>{
 for(const [status,code] of [[429,'IA-LIMIT'],[402,'IA-CREDIT']]){const r=await run([()=>fail(status)]);assert.equal(r.result.code,code);assert.equal(r.seen.length,1);}
 const r=await run([],{},{});assert.equal(r.result.code,'IA-NOCRED');assert.equal(r.seen.length,0);
});
test('JSON cercado por bloco e saída em partes são aceitos',()=>{
 assert.deepEqual(parseGatewayJson({choices:[{message:{content:'```json\n{"rooms":[]}\n```'}}]}),{rooms:[]});
 assert.deepEqual(parseGatewayJson({choices:[{message:{content:[{type:'text',text:'{"rooms":'},{type:'text',text:'[]}'}]}}]}),{rooms:[]});
 assert.deepEqual(gatewayCredentials({'x-vercel-oidc-token':'fresh'},{AI_GATEWAY_API_KEY:'key',VERCEL_OIDC_TOKEN:'fresh'}),['key','fresh']);
});
