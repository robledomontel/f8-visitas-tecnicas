import {test} from 'node:test';
import assert from 'node:assert/strict';
import {withDeadline} from '../src/request-deadline.js';
import {readFile,access} from 'node:fs/promises';
test('prazo limite compartilhado termina espera travada e preserva retorno e erro',async()=>{
 await assert.rejects(()=>withDeadline(()=>new Promise(()=>{}),10,'tempo limite'),/tempo limite/);
 assert.equal(await withDeadline(()=>Promise.resolve('ok'),100,'tempo limite'),'ok');
 await assert.rejects(()=>withDeadline(()=>{throw new Error('falha');},100,'tempo limite'),/falha/);
});
test('projetos preservam levantamento e envio manual sem digitalização antiga',async()=>{
 const source=await readFile(new URL('../src/projetos-ui.js',import.meta.url),'utf8');
 assert.match(source,/Criar planta por fotos/);
 assert.match(source,/Criar planta por vídeo/);
 assert.match(source,/id="planUpload"/);
 assert.doesNotMatch(source,/scanFloorPlan|scanPlan|Digitalização IA/);
 await assert.rejects(()=>access(new URL('../api/digitalizar-planta.js',import.meta.url)));
 await access(new URL('../api/gerar-planta-ambientes.js',import.meta.url));
 await access(new URL('../api/interpretar-video-ambientes.js',import.meta.url));
});
