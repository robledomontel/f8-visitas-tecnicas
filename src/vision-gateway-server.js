// Server-side only. Keep provider messages and images out of logs and client errors.
const URL='https://ai-gateway.vercel.sh/v1/chat/completions';
const PRIMARY='openai/gpt-4.1-mini',SECONDARY='google/gemini-2.5-flash';
export const photoSchema={type:'object',additionalProperties:false,required:['rooms'],properties:{rooms:{type:'array',items:{type:'object',additionalProperties:false,required:['id','size','shape'],properties:{id:{type:'string'},size:{type:'string',enum:['pequeno','medio','grande']},shape:{type:'string',enum:['retangular','quadrado','alongado']}}}}}};
export const videoSchema={type:'object',additionalProperties:false,required:['rooms'],properties:{rooms:{type:'array',items:{type:'object',additionalProperties:false,required:['name','frame','size','shape','parent','side'],properties:{name:{type:'string'},frame:{type:'integer'},size:{type:'string',enum:['pequeno','medio','grande']},shape:{type:'string',enum:['retangular','quadrado','alongado']},parent:{type:['integer','null']},side:{type:['string','null'],enum:['right','left','above','below',null]}}}}}};
export function gatewayCredentials(headers,env=process.env){
 const candidates=[env.AI_GATEWAY_API_KEY,headers?.['x-vercel-oidc-token'],env.VERCEL_OIDC_TOKEN];
 return [...new Set(candidates.filter(c=>typeof c==='string'&&c.trim()).map(c=>c.trim()))];
}
const failure=(status,code,message)=>({ok:false,status,code,message});
function classify(status){
 if(status===401||status===403)return failure(503,'IA-AUTH','O serviço de IA recusou a autenticação do projeto. A configuração da IA precisa ser conferida.');
 if(status===402)return failure(503,'IA-CREDIT','O serviço de IA está sem créditos disponíveis.');
 if(status===413)return failure(400,'IA-SIZE','O serviço rejeitou o tamanho das imagens. Tente com menos ambientes.');
 if(status===429)return failure(429,'IA-LIMIT','O serviço de IA está temporariamente ocupado. Aguarde e tente novamente.');
 if(status===400||status===404||status===415||status===422)return failure(503,'IA-FORMAT','O serviço de IA rejeitou o modelo ou o formato da análise.');
 return failure(503,'IA-SERVICE','O serviço de IA está indisponível no momento.');
}
function safeCode(value){return typeof value==='string'&&/^[a-zA-Z0-9_.-]{1,48}$/.test(value)?value:undefined;}
export function parseGatewayJson(result){
 let content=result?.choices?.[0]?.message?.content;
 if(Array.isArray(content))content=content.filter(p=>p?.type==='text').map(p=>p.text).join('');
 if(typeof content!=='string')throw new Error('Resposta sem texto.');
 const text=content.trim().replace(/^\x60\x60\x60(?:json)?\s*/i,'').replace(/\s*\x60\x60\x60$/,'');
 return JSON.parse(text);
}
// One alternate model only, and an existing alternate credential only after an
// authentication rejection. Respect time and rate limits; never log photo data.
export async function analyzeVision({headers,content,schema,normalize,kind,maxTokens=2000,deadlineMs=70000,fetcher=fetch,env=process.env}){
 const creds=gatewayCredentials(headers,env);
 if(!creds.length)return failure(503,'IA-NOCRED','O serviço de IA ainda não tem autenticação configurada.');
 const started=Date.now();let credentialIndex=0,last=failure(503,'IA-SERVICE','O serviço de IA está indisponível no momento.');
 for(const model of [PRIMARY,SECONDARY]){
  let retryCredential=true;
  while(retryCredential){
   retryCredential=false;
   const remaining=deadlineMs-(Date.now()-started);
   if(remaining<1000)return failure(504,'IA-TIMEOUT','A análise excedeu o tempo limite. Tente com menos ambientes.');
   const body={model,messages:[{role:'user',content}],max_tokens:maxTokens};
   if(model===PRIMARY)body.response_format={type:'json_schema',json_schema:{name:kind,schema,strict:true}};
   // The alternate model uses the explicit JSON instructions in the prompt,
   // avoiding provider-specific JSON mode incompatibilities.
   let response;
   try{response=await fetcher(URL,{method:'POST',headers:{Authorization:'Bearer '+creds[credentialIndex],'Content-Type':'application/json'},signal:AbortSignal.timeout(Math.min(35000,remaining)),body:JSON.stringify(body)});}
   catch(e){console.warn('F8 vision request failed',{kind,model,code:safeCode(e?.name)});last=failure(503,'IA-SERVICE','O serviço de IA não respondeu.');break;}
   if(!response.ok){
    let detail;try{detail=await response.json();}catch{}
    console.warn('F8 vision gateway response',{kind,model,status:response.status,code:safeCode(detail?.error?.code),type:safeCode(detail?.error?.type)});
    last=classify(response.status);
    if(response.status===401||response.status===403){
     if(credentialIndex+1<creds.length){credentialIndex++;retryCredential=true;continue;}
     return last;
    }
    if([402,413,429].includes(response.status))return last;
    break;
   }
   try{
    const result=await response.json(),parsed=parseGatewayJson(result),rooms=normalize(parsed.rooms);
    return {ok:true,rooms};
   }catch{console.warn('F8 vision invalid output',{kind,model});last=failure(422,'IA-OUTPUT','A IA não reconheceu todos os ambientes. Confira as imagens ou utilize o croqui manual.');break;}
  }
 }
 return last;
}
