import { testRuntime } from './test-runtime-fixture.mjs';
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,mkdtempSync,existsSync,rmSync,realpathSync} from 'node:fs';
import {resolve,join,sep} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createRequire} from 'node:module';
// 专项只验证精确官方包 API；默认仍要求 proven raw 输入，不生成健康证明。
const apiOnly=process.argv[2]==='--api-fixture';
if(apiOnly&&!process.argv[3])throw Error('usage: --api-fixture RUNTIME');
const runtime=apiOnly?resolve(process.argv[3]):testRuntime('raw');
const require=createRequire(pathToFileURL(resolve(runtime,'package.json')));
if(apiOnly){
 assert.equal(require('@deepseek-ai/dsh-settings/package.json').version,'0.3.0-rc.4');
 assert.equal(require('@deepseek-ai/cordis/package.json').version,'4.2.1');
}
const asset=readFileSync('app/src/main/assets/profile-settings-review.js','utf8');
const source=asset.replace("from 'yaml'",`from '${pathToFileURL(require.resolve('yaml')).href}'`).replace("from '@deepseek-ai/schemastery'",`from '${pathToFileURL(require.resolve('@deepseek-ai/schemastery')).href}'`).replace("from '@deepseek-ai/cordis'",`from '${pathToFileURL(require.resolve('@deepseek-ai/cordis')).href}'`);
const {review,parseIncoming,apply}=await import('data:text/javascript;base64,'+Buffer.from(source).toString('base64'));
const secret={type:'string',meta:{role:'secret'}};
function service(){
 let value={model:'current',options:{size:1,apiKey:'retained-secret'}},user=structuredClone(value),revision=0;
 const schema={type:'object',dict:{model:{type:'string'},options:{type:'object',dict:{size:{type:'number'},apiKey:secret}}},'~standard':{validate(v){if(typeof v.model!=='string'||typeof v.options?.size!=='number'||v.options.size<0) return {issues:[{}]};return {value:v};}}};
 return {calls:[],describe(options){const row={ns:'llm',schema,revision,value:structuredClone(value),user:structuredClone(user),base:{model:'default',options:{size:0}}};if(options?.redactSecrets){delete row.value.options.apiKey;delete row.user.options.apiKey;}return [row];},
  async update(ns,patch,expected){assert.equal(ns,'llm');assert.equal(expected,revision);if(patch.model!==undefined&&typeof patch.model!=='string')throw Error('schema refused');this.calls.push(patch);for(const [k,v] of Object.entries(patch))value[k]=v&&typeof v==='object'?{...value[k],...v}:v;user=structuredClone(value);revision++;},
  async mutate(ns,ops,expected){assert.equal(expected,revision);for(const op of ops){if(op.op==='unset'){if(op.path[0]==='model')value.model='default';else if(op.path[0]==='options')value.options.size=0;}else value[op.path[0]]=op.value;}user=structuredClone(value);revision++;}
 };
}
let live=service();let result=await review(live,{mode:'preview'},'- id: llm\n  config:\n    model: restored\n    options:\n      size: 4\n      apiKey: incoming-secret\n');
assert.equal(result.items.length,2);assert(!JSON.stringify(result).includes('incoming-secret'));assert(!JSON.stringify(result).includes('retained-secret'));
assert.equal(live.describe()[0].value.options.apiKey,'retained-secret');
assert.equal(live.describe()[0].value.model,'current');assert.equal(live.describe()[0].value.options.size,1);
live=service();result=await review(live,{mode:'apply',selected:['llm/model']},'- id: llm\n  config:\n    model: restored\n    options:\n      size: 4\n');
assert.equal(live.calls.length,1);assert.equal(live.describe()[0].value.options.size,1);
await review(live,{mode:'verify',expected:result.items},'[]');
await assert.rejects(()=>review(service(),{mode:'verify',expected:result.items},'[]'),/READBACK/);
live=service();result=await review(live,{mode:'reset'},'[]');assert.equal(live.describe()[0].value.model,'default');assert.equal(live.describe()[0].value.options.size,0);assert.equal(live.describe()[0].value.options.apiKey,'retained-secret');
assert(!JSON.stringify(result).includes('retained-secret'));
result=await review(service(),{mode:'preview'},'- insert:\n    - id: arbitrary-code\n      name: evil\n- id: llm\n  config:\n    model: 42\n');
assert.equal(result.items.length,0);assert(result.warnings.includes('SCHEMA_REJECTED:llm/model'));assert(result.warnings.includes('CODE_OR_COMPOSITION_REQUIRES_REVIEW'));
await assert.rejects(()=>review(service(),{mode:'apply',selected:['llm/model']},'- id: llm\n  config:\n    model: 42\n'),/VALIDATION_FAILED/);
assert.throws(()=>parseIncoming('- id: llm\n  config: !!js process.exit()\n'),/YAML/);
assert.throws(()=>parseIncoming('- &a {id: llm, config: {model: ok}}\n- *a\n'),/ALIAS/);
result=await review(service(),{mode:'preview'},'- id: llm\n  config:\n    model: "${process.exit()}"\n');assert.equal(result.items.length,0);
// 真实 SettingsForms / schemastery 验证，不仅测试接口替身。
const {SettingsForms}=await import(pathToFileURL(require.resolve('@deepseek-ai/dsh-settings')).href);
const {Context,resolveConfig}=await import(pathToFileURL(require.resolve('@deepseek-ai/cordis')).href);
const {default:Schema}=await import(pathToFileURL(require.resolve('@deepseek-ai/schemastery')).href);
let Service,Loader,ConfigEditor;
if(apiOnly){
 ({Service}=await import(pathToFileURL(require.resolve('@deepseek-ai/cordis')).href));
 ({default:Loader}=await import(pathToFileURL(require.resolve('@deepseek-ai/cordis-plugin-loader')).href));
 ({default:ConfigEditor}=await import(pathToFileURL(require.resolve('@deepseek-ai/dsh-config-editor')).href));
}
const Config=Schema.object({model:Schema.string().default('default'),limit:Schema.number().min(1).max(100).default(5)});
Config.meta.volatile=true;
let raw={model:'current',limit:5};const runtimeOwner={Config};
const fiber={uid:1,state:2,runtime:runtimeOwner,rawConfig:raw,effectiveConfig:resolveConfig(runtimeOwner,raw)};fiber.ctx={fiber};
const entry={id:'llm',options:{id:'llm',name:'test-settings',config:raw},fiber};
const actual=Object.create(SettingsForms.prototype);actual.revisions=new Map();actual.presentations=new Map();
actual.ownerContext={emit(){},configEditor:{entries:()=>[entry],configuration:()=>[{entry,inherited:{},override:raw}],async edit(_entry,change){const next=change(raw,{});const validated=resolveConfig(runtimeOwner,next);raw=next;entry.options.config=raw;entry.fiber.rawConfig=raw;entry.fiber.effectiveConfig=validated;}}};
result=await review(actual,{mode:'preview'},'- id: llm\n  config:\n    model: valid\n    limit: 101\n');
assert.equal(result.items.length,1);assert(result.warnings.includes('SCHEMA_REJECTED:llm/limit'));assert.equal(actual.describe()[0].value.limit,5);
result=await review(actual,{mode:'apply',selected:['llm/limit']},'- id: llm\n  config:\n    limit: 42\n');assert.equal(actual.describe()[0].value.limit,42);
await review(actual,{mode:'verify',expected:result.items},'[]');
// 原生仍把 asset 注入主受管 DSH 的隔离 profile；失败回执由原生关闭进程。
const native=readFileSync('app/src/main/java/com/deepseekharness/app/runtime/ProfileSettingsTrial.java','utf8');
assert.match(native,/getAssets\(\)\.open\("profile-settings-review\.js"\)/);
assert.match(native,/\/usr\/local\/lib\/node_modules\/@deepseek-ai\/dsh\/lib\/bin\.js --profile/);
assert.match(native,/"FAILED"\.equals\(review\.get\("status"\)\)\)[\s\S]*throw new IOException\("SETTINGS_VALIDATION_FAILED:/);
assert.match(native,/finally\s*\{[\s\S]*manager\.stop\(\)[\s\S]*confirmTrackedTrialStopped/);
assert.match(native,/if \(!exited\) \{[\s\S]*lease\.retainUntilExit\([\s\S]*throw new IOException\("SETTINGS_TRIAL_PROCESS_UNCONFIRMED"\)/);
assert.match(native,/lease\.close\(\);[\s\S]*"closed"[\s\S]*fs\.removeOwned\(operation, "payload"\)/);
assert.doesNotMatch(asset,/ctx\.root/); // 只能通过官方 Context.root token 访问。
const rootContext=new Context();
assert.equal(rootContext[Context.root],rootContext);
await rootContext.fiber.dispose();
const parent=resolve('app/build/profile-settings-review');mkdirSync(parent,{recursive:true});
const owned=mkdtempSync(join(parent,'root-token-'));
const before={directory:process.env.DSHA_PROFILE_SETTINGS_DIRECTORY,nonce:process.env.DSHA_PROFILE_SETTINGS_NONCE};
const nonce='a'.repeat(32);
const rootToken=Context.root;
const failures={'missing-token':'SETTINGS_TRIAL_ROOT_UNAVAILABLE','missing-root':'SETTINGS_TRIAL_ROOT_UNAVAILABLE','missing-loader':'SETTINGS_TRIAL_LOADER_UNAVAILABLE','root-injection':'ROOT_INJECTION_FAILED','loader-injection':'LOADER_INJECTION_FAILED','loader-await-fault-injected':'LOADER_REJECTED','settings-injection':'SETTINGS_INJECTION_FAILED'};
if(apiOnly){
 assert.equal(require('@deepseek-ai/cordis-plugin-loader/package.json').version,'1.2.1');
 assert.equal(require('@deepseek-ai/dsh-config-editor/package.json').version,'0.3.0-rc.4');
}
async function receipt(directory){
 for(let i=0;i<50;i++){
  if(existsSync(join(directory,'result.json')))return JSON.parse(readFileSync(join(directory,'result.json'),'utf8'));
  await new Promise(resolve=>setImmediate(resolve));
 }
 throw Error('SETTINGS_RECEIPT_MISSING');
}
try{
 // These synthetic cases inject otherwise unreachable boundary faults; the rc.2 Loader lifecycle is exercised below with real Cordis services.
 for(const scenario of ['ready',...Object.keys(failures)]){
  const directory=join(owned,scenario);mkdirSync(directory);
  process.env.DSHA_PROFILE_SETTINGS_DIRECTORY=directory;process.env.DSHA_PROFILE_SETTINGS_NONCE=nonce;
  writeFileSync(join(directory,'request.json'),JSON.stringify({nonce,mode:'apply',selected:['llm/model']}));
  writeFileSync(join(directory,'incoming.yml'),'- id: llm\n  config:\n    model: restored\n');
  const live=service();let release,accessed=0;
  const ready=new Promise(resolve=>{release=resolve});
  const root=scenario==='missing-root'?undefined:scenario==='missing-loader'?{}:{loader:{await(){return scenario==='loader-await-fault-injected'?Promise.reject(Error('LOADER_REJECTED')):ready}}};
  if(scenario==='loader-injection')Object.defineProperty(root,'loader',{get(){throw Error('LOADER_INJECTION_FAILED')}});
  const ctx={get root(){throw Error('LEGACY_ROOT_FORBIDDEN')},get settings(){accessed++;if(scenario==='settings-injection')throw Error('SETTINGS_INJECTION_FAILED');return live}};
  Object.defineProperty(ctx,rootToken,{get(){if(scenario==='root-injection')throw Error('ROOT_INJECTION_FAILED');return root}});
  try{
   if(scenario==='missing-token')Context.root=undefined;
   assert.equal(apply(ctx),undefined,'插件初始化不得等待 loader 自己');
  }finally{Context.root=rootToken}
  await new Promise(resolve=>setImmediate(resolve));
  if(scenario==='ready'||scenario==='settings-injection'){
   assert.equal(existsSync(join(directory,'result.json')),false);assert.equal(accessed,0);assert.equal(live.calls.length,0);
  }
  release();
  const result=await receipt(directory);assert.equal(result.nonce,nonce);
  if(scenario==='ready'){assert.equal(result.status,'VERIFIED');assert.equal(live.calls.length,1)}
  else {assert.equal(result.status,'FAILED');assert.equal(result.error,failures[scenario]);assert.equal(live.calls.length,0);assert.equal(result.items,undefined)}
  if(scenario!=='ready'&&scenario!=='settings-injection')assert.equal(accessed,0);
  assert.equal(existsSync(join(directory,'result.tmp')),false,'只发布原子完成回执');
  }
  if(apiOnly){
   const directory=join(owned,'real-loader');mkdirSync(directory);
   process.env.DSHA_PROFILE_SETTINGS_DIRECTORY=directory;process.env.DSHA_PROFILE_SETTINGS_NONCE=nonce;
   writeFileSync(join(directory,'request.json'),JSON.stringify({nonce:'b'.repeat(32),mode:'apply',selected:['llm/model']}));
   writeFileSync(join(directory,'incoming.yml'),'- id: llm\n  config:\n    model: restored\n');
   const assetModule=join(owned,'profile-settings-review.mjs');writeFileSync(assetModule,source,{mode:0o600});
   const gateKey=`dsha.profile-settings-loader.${nonce}`,gateSymbol=Symbol.for(gateKey);
   let releaseGate,markStarted,blockerFailed=false;
   const gatePromise=new Promise(resolve=>{releaseGate=resolve}),started=new Promise(resolve=>{markStarted=resolve}),previousGate=globalThis[gateSymbol];
   globalThis[gateSymbol]={started:markStarted,promise:gatePromise,failed(){blockerFailed=true}};
   const blockerModule=join(owned,'loader-blocker.mjs');
   writeFileSync(blockerModule,`export default async function blocker(){const gate=globalThis[Symbol.for(${JSON.stringify(gateKey)})];gate.started();await gate.promise;gate.failed();throw Error('FIXTURE_LOADER_ENTRY_REJECTED')}`,{mode:0o600});
   const root=new Context();let loaderBarrier;
   try{
    await root.plugin(Loader,{baseUrl:pathToFileURL(resolve(runtime,'package.json')).href});
    class ProfileContextFixture extends Service{constructor(ctx){super(ctx,'profileContext');Object.assign(this,{home:join(directory,'home'),dir:join(directory,'home'),installAnchor:runtime,patchPath:join(directory,'profile.yml')})}}
    await root.plugin(ProfileContextFixture);await root.plugin(ConfigEditor);await root.plugin(SettingsForms);
    assert.equal(typeof root.settings.describe,'function');assert.equal(typeof root.configEditor.configuration,'function');
    const blockerCreation=root.loader.create({id:'fixture-blocker',name:pathToFileURL(blockerModule).href}).then(value=>({value}),error=>({error}));
    let timer;await Promise.race([started.promise,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('REAL_LOADER_BLOCKER_DID_NOT_START')),1000)})]);clearTimeout(timer);
    const reviewId=await root.loader.create({id:'profile-settings-review',name:pathToFileURL(assetModule).href});
    const reviewEntry=root.loader.resolve(reviewId);
    assert.equal(typeof reviewEntry.fiber.ctx.settings.describe,'function','真实 Loader 注入目标 SettingsForms 服务');assert.equal(typeof reviewEntry.fiber.ctx.profileContext.home,'string','真实 Loader 注入 profileContext 服务');
    loaderBarrier=root.loader.await();let loaderSettled=false;loaderBarrier.then(()=>{loaderSettled=true});
    await new Promise(resolve=>setImmediate(resolve));
    assert.equal(loaderSettled,false,'真实 Loader 尚有未完成入口时不能越过 await');
    assert.equal(existsSync(join(directory,'result.json')),false,'真实 Loader settle 前不得发布失败回执');
    releaseGate();
    await loaderBarrier;await blockerCreation;
    assert.equal(blockerFailed,true,'真实 Loader 入口确实在 gate 释放后失败');
    const result=await receipt(directory);
    assert.equal(result.nonce,nonce);assert.equal(result.status,'FAILED');assert.equal(result.error,'SETTINGS_TRIAL_ID');
    assert.equal(existsSync(join(directory,'result.tmp')),false,'真实 Loader settle 后仍以原子方式发布回执');
   }finally{
    releaseGate();if(loaderBarrier)await loaderBarrier;
    await root.fiber.dispose();
    if(previousGate===undefined)delete globalThis[gateSymbol];else globalThis[gateSymbol]=previousGate;
   }
  }
 }finally{
 if(before.directory===undefined)delete process.env.DSHA_PROFILE_SETTINGS_DIRECTORY;else process.env.DSHA_PROFILE_SETTINGS_DIRECTORY=before.directory;
 if(before.nonce===undefined)delete process.env.DSHA_PROFILE_SETTINGS_NONCE;else process.env.DSHA_PROFILE_SETTINGS_NONCE=before.nonce;
 const target=realpathSync(owned);assert.ok(target.startsWith(realpathSync(parent)+sep));rmSync(target,{recursive:true});
}
console.log((apiOnly?'PASS_API_SUBSET':'PASS')+' profile settings: selection/schema/quarantine/secrets/reset/readback; root token readiness and seven injected failure receipts; real Cordis Loader ordering; native close source contract. Android trial not executed.');
