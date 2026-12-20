#!/usr/bin/env node
import {testRuntime} from './test-runtime-fixture.mjs';
// 宿主协议回归：真实 JSON / JSONL / SessionData + 合成浏览器事件；不是 Android 健康证明。
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL,fileURLToPath} from 'node:url';
import vm from 'node:vm';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const repository=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const entrySource=await fs.readFile(path.join(repository,'app/src/main/assets/runtime-trial-entry.js'),'utf8');
function assertNodeEngineGate(source){
 const match=source.match(/function dshNodeVersionSupported\(version\) \{[\s\S]*?\n\}/);
 assert.ok(match,'runtime trial must expose its Node engine predicate');
  const supported=vm.runInNewContext(match[0]+'\ndshNodeVersionSupported');
  for(const [version,expected] of [
   ['24.8.9',false],['24.9.0',false],['24.22.2',false],['24.22.3',true],
   ['24.99.99',true],['25.0.0',false],['25.99.0',false],['26.13.0',false],['26.13.1',true],
  ['26.14.0',true],['27.0.0',true],['v26.13.1',false],['26.13.1-nightly',false],
 ])assert.equal(supported(version),expected,version);
}
if(process.argv[2]==='--node-version-only'){
 assertNodeEngineGate(entrySource);
 console.log('runtime trial Node engine cases passed');
 process.exit(0);
}
// 最小官方包树只能运行 API 专项，不能冒充已证明的完整 raw/managed 运行时。
// 默认路径保持原有 testRuntime 证明门禁；专项报告明确列出未运行的门禁。
const apiOnly=process.argv[2]==='--api-fixture';
if(apiOnly&&!process.argv[3])throw Error('usage: --api-fixture NODE_MODULES');
const selected=apiOnly?undefined:path.join(testRuntime('raw'),'node_modules');
const modules=path.resolve(apiOnly?process.argv[3]:(process.argv[2]||selected));
if(!apiOnly)assert.equal(modules,selected,'Runtime trial must use the current proven raw modules');
const importModule=name=>import(pathToFileURL(path.join(modules,'@deepseek-ai',name,'lib/index.js')).href);
const fixtureLock=apiOnly?createHash('sha256').update(await fs.readFile(path.join(modules,'../package-lock.json'))).digest('hex'):undefined;
if(apiOnly)for(const name of ['dsh-session-store','dsh-session-data','dsh-session-data-persisted','dsh-session-persistence-jsonl','dsh-storage-json']){
 const manifest=JSON.parse(await fs.readFile(path.join(modules,'@deepseek-ai',name,'package.json'),'utf8'));
 assert.equal(manifest.version,'0.3.0-rc.4',`Wrong target API fixture: ${name}`);
}
const expectedVersion=apiOnly?'0.3.0-rc.4':JSON.parse(await fs.readFile(path.join(modules,'@deepseek-ai/dsh/package.json'),'utf8')).version;
const explicitParent=apiOnly?process.argv[4]:process.argv[3];
const parent=path.resolve(explicitParent||path.join(repository,'app/build/backup-upgrade-baseline'));
const buildRoot=path.join(repository,'app/build')+path.sep;
if(!parent.startsWith(buildRoot)&&(!explicitParent||parent===repository||parent.startsWith(repository+path.sep)))throw Error('Unsafe test output directory');
await fs.mkdir(parent,{recursive:true});
const owned=await fs.mkdtemp(path.join(parent,'trial-protocol-'));
const results=[];
async function test(name,run){try{await run();results.push({name,status:'PASS'});}catch(error){results.push({name,status:'FAIL',error:error.code||error.name,message:error.message});throw error;}}
async function loadTrialPlugin(){
 const directory=path.join(owned,`.dsha-runtime-trial-test-${randomUUID()}`);
 await fs.mkdir(directory);
 await fs.symlink(modules,path.join(directory,'node_modules'),process.platform==='win32'?'junction':'dir');
 await Promise.all([
  fs.copyFile(path.join(repository,'app/src/main/assets/runtime-trial-plugin.js'),path.join(directory,'index.mjs')),
  fs.copyFile(path.join(repository,'app/src/main/assets/runtime-trial-page.js'),path.join(directory,'page.js')),
 ]);
 try{return {plugin:await import(pathToFileURL(path.join(directory,'index.mjs')).href+`?v=${randomUUID()}`),directory}}
 catch(error){await fs.rm(directory,{recursive:true,force:true});throw error}
}
async function trialContext(backend,root,compression='none'){
 const {Context}=await importModule('cordis');
 const Jsonl=await importModule('dsh-session-persistence-jsonl');
 const {PersistedSessionDataService}=await importModule('dsh-session-data-persisted');
 const ctx=new Context();
 try{
  await ctx.plugin(Jsonl,{root,compression});
  await ctx.plugin(PersistedSessionDataService);
  let endpoint;
  return {
   storage:{backend:{get(name){assert.equal(name,'json');return backend}}},
   sessionData:ctx.sessionData,sessionPersistence:ctx.sessionPersistence,
   webServer:{port:3080,register(value){endpoint=value;return ()=>{}}},
   effect(install){return install()},on(){return ()=>{}},
   get endpoint(){return endpoint},async dispose(){await ctx.fiber.dispose()},
  };
 }catch(error){await ctx.fiber.dispose();throw error}
}
try{
 await test('dsh_node_engine_gate_matches_supported_release_ranges',async()=>assertNodeEngineGate(entrySource));
 if(!apiOnly){
 await test('private_trial_preload_preserves_real_cli_main_and_other_options',async()=>{
  // Run the exact production option-consumption prelude with real Node --import
  // and locked official bin.js. ARM64 native calls remain device-only evidence.
   const source=entrySource;
  const boundary=source.indexOf('\ntry {');assert.ok(boundary>0);
  const preload=path.join(owned,'trial-preload.mjs'),other=path.join(owned,'other-preload.mjs');
  await fs.writeFile(preload,source.slice(0,boundary));
  await fs.writeFile(other,"process.stderr.write('DSHA_TEST_OTHER_PRELOAD_READY\\n');\n");
  const rest='--import='+pathToFileURL(other).href+' --conditions=dsha-trial-host-check';
  const child=spawnSync(process.execPath,[path.join(modules,'@deepseek-ai/dsh/lib/bin.js'),'--version'],{encoding:'utf8',timeout:15000,windowsHide:true,env:{...process.env,NODE_OPTIONS:'--import='+pathToFileURL(preload).href+' '+rest}});
  assert.equal(child.error,undefined);assert.equal(child.status,0,child.stderr);
  assert.equal(child.stdout,expectedVersion+'\n');assert.equal(child.stderr,'DSHA_TEST_OTHER_PRELOAD_READY\n');
 });
 await test('private_trial_preload_is_not_inherited_by_fresh_storage_child',async()=>{
  const preload=path.join(owned,'trial-preload.mjs'),other=path.join(owned,'other-preload.mjs'),probe=path.join(owned,'child-probe.mjs');
  await fs.writeFile(probe,"import {spawnSync} from 'node:child_process';\nif((process.env.NODE_OPTIONS||'')!==process.env.DSHA_TEST_OPTIONS_AFTER)throw Error('OPTIONS_CHANGED');\nconst child=spawnSync(process.execPath,['--eval',\"process.stdout.write('DSHA_TRIAL_FRESH_REOPEN_OK\\\\n')\"],{encoding:'utf8',env:process.env});\nif(child.error||child.status!==0)throw Error('CHILD_FAILED');process.stdout.write(child.stdout);process.stderr.write(child.stderr);\n");
  for(const rest of ['', '--import='+pathToFileURL(other).href+' --conditions=dsha-trial-host-check']){
   const child=spawnSync(process.execPath,[probe],{encoding:'utf8',timeout:15000,windowsHide:true,env:{...process.env,NODE_OPTIONS:'--import='+pathToFileURL(preload).href+' '+rest,DSHA_TEST_OPTIONS_AFTER:rest}});
   assert.equal(child.error,undefined);assert.equal(child.status,0,child.stderr);
   assert.equal(child.stdout,'DSHA_TRIAL_FRESH_REOPEN_OK\n');
   assert.equal(child.stderr,rest?'DSHA_TEST_OTHER_PRELOAD_READY\nDSHA_TEST_OTHER_PRELOAD_READY\n':'');
  }
  });
 }
 await test('android_health_gate_requires_fresh_process_reopen',async()=>{
  const host=await fs.readFile(path.join(repository,'app/src/main/java/com/deepseekharness/app/runtime/RuntimeTrial.java'),'utf8');
  const receipt=await fs.readFile(path.join(repository,'app/src/main/java/com/deepseekharness/app/backup/RuntimeDescriptor.java'),'utf8');
  const plugin=await fs.readFile(path.join(repository,'app/src/main/assets/runtime-trial-plugin.js'),'utf8');
  const builder=await fs.readFile(path.join(repository,'tools/build-dsh-runtime.py'),'utf8');
  assert.match(host,/for\s*\(\s*String\s+check\s*:\s*List\.of\([\s\S]*?"storageFreshReopened"[\s\S]*?\)\s*\)/);
  assert.match(host,/proof\.put\(\s*"storageFreshReopened"\s*,\s*true\s*\)/);
  assert.match(receipt,/for\s*\(\s*String\s+check\s*:\s*Arrays\.asList\([\s\S]*?"storageFreshReopened"[\s\S]*?\)\s*\)\s*if\s*\(!Boolean\.TRUE\.equals\(receipt\.get\(check\)\)\)/);
  // process.execPath may be the host-side proroot bridge.  A fresh child must
  // be launched through the guest Node path so it receives the same path
  // translation and can independently read the durable record.
  assert.match(plugin,/const trialNode\s*=\s*process\.platform===['"]win32['"]\?process\.execPath:['"]\/usr\/local\/bin\/node['"];[\s\S]*spawnSync\(trialNode/);
  assert.match(plugin,/DSHA_TRIAL_STORAGE_RECORD_KEYS/);
  assert.match(plugin,/hints\.reserve\(join\(process\.env\.DSHA_TRIAL_STORAGE_ROOT/);
  assert.match(plugin,/import \{Session\} from ['"]@deepseek-ai\/dsh-session-store['"]/);
  assert.match(plugin,/export const inject=\[[^\]]*'sessionPersistence'[^\]]*'sessionData'/);
  assert.match(plugin,/ctx\.sessionData\.create\(sessionId,\{cwd:process\.cwd\(\)\}\)/);
  assert.match(plugin,/Session\.fromData\(created,\{mode:'create'\}\)/);
  assert.match(plugin,/sample\.append\('turn\/start'/);
  assert.match(plugin,/sample\.append\('turn\/end'/);
  assert.match(plugin,/finally\{await created\.close\(\)\}/);
  assert.match(plugin,/ctx\.sessionPersistence\.open\(sessionId,'read'\)/);
  assert.match(builder,/SESSION_PERSISTENCE_JSONL_MODULE/);
  assert.match(builder,/DSHA_SESSION_DIRECT_HINTS_V1/);
  assert.match(builder,/resolveHintedGeneration/);
  const runtimeTools=await fs.readFile(path.join(repository,'app/src/main/java/com/deepseekharness/app/runtime/RuntimeTools.java'),'utf8');
  assert.match(runtimeTools,/runtime-patches\.json/);
  assert.match(runtimeTools,/ManagedPatchChain\.apply/);
 });
 if(!apiOnly)await test('managed_session_backend_keeps_direct_hints_and_exclusive_publish',async()=>{
  const shipped=await fs.readFile(path.join(testRuntime('managed'),'node_modules/@deepseek-ai/dsh-session-persistence-jsonl/lib/index.js'),'utf8');
  assert.match(shipped,/DSHA_SESSION_DIRECT_HINTS_V1[\s\S]*publishSessionExclusive|publishSessionExclusive[\s\S]*DSHA_SESSION_DIRECT_HINTS_V1/);
 });
 await test('real_locked_json_backend_reopens_isolated_record',async()=>{
  const {JsonStorageBackend}=await import(pathToFileURL(path.join(modules,'@deepseek-ai/dsh-storage-json/lib/index.js')));
  const backend=new JsonStorageBackend(path.join(owned,'storage')),nonce=randomUUID().replaceAll('-','');
  const descriptor={name:'dsha_trial_'+nonce,version:1,tables:['items'],hasGlobal:false,layout:'per-record'};
  let unit=await backend.kv.open(descriptor);await unit.putRecord('items','probe',{nonce});await unit.close();
  unit=await backend.kv.open(descriptor);assert.equal((await unit.loadAll()).tables.items.probe.nonce,nonce);await unit.close();await backend.close();
 });
 for(const compression of ['none','zstd'])await test('trial_plugin_uses_real_json_and_session_backends_'+compression,async()=>{
  const {JsonStorageBackend}=await import(pathToFileURL(path.join(modules,'@deepseek-ai/dsh-storage-json/lib/index.js')));
  const loaded=await loadTrialPlugin(),home=path.join(owned,'plugin-success-'+compression),nonce=randomUUID().replaceAll('-','');
  const before={home:process.env.DSH_HOME,nonce:process.env.DSHA_RUNTIME_TRIAL_NONCE};
  process.env.DSH_HOME=home;process.env.DSHA_RUNTIME_TRIAL_NONCE=nonce;
  const backend=new JsonStorageBackend(path.join(home,'storages'));let context;
  try{
   context=await trialContext(backend,path.join(home,'sessions'),compression);
   await loaded.plugin.apply(context);
   const record=JSON.parse(await fs.readFile(path.join(home,'storages',`dsha_trial_${nonce}`,'items','probe.json'),'utf8'));
   assert.equal(record.version,1);assert.equal(record.record.nonce,nonce);
   assert.ok(context.endpoint,'Session durability must be checked before publishing the endpoint');
   assert.equal(context.endpoint.auth,'required','WebServer must own trial route authentication');
   let responseBody='';await context.endpoint.handler({method:'GET'},{
    setHeader(){},writeHead(){},end(value){responseBody=typeof value==='string'?value:String(value)},
   });
   const health=JSON.parse(responseBody);assert.equal(health.nonce,nonce);assert.equal(health.sessionReopened,true);
  }finally{
   await context?.dispose();await backend.close();await fs.rm(loaded.directory,{recursive:true,force:true});
   if(before.home===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=before.home;
   if(before.nonce===undefined)delete process.env.DSHA_RUNTIME_TRIAL_NONCE;else process.env.DSHA_RUNTIME_TRIAL_NONCE=before.nonce;
  }
 });
 await test('trial_plugin_reports_bounded_kv_reopen_diagnostics',async()=>{
  const {JsonStorageBackend}=await import(pathToFileURL(path.join(modules,'@deepseek-ai/dsh-storage-json/lib/index.js')));
  const loaded=await loadTrialPlugin(),home=path.join(owned,'plugin-diagnostic'),nonce=randomUUID().replaceAll('-','');
  const before={home:process.env.DSH_HOME,nonce:process.env.DSHA_RUNTIME_TRIAL_NONCE};
  process.env.DSH_HOME=home;process.env.DSHA_RUNTIME_TRIAL_NONCE=nonce;
  const real=new JsonStorageBackend(path.join(home,'storages'));let opened=0;
  const backend=new Proxy(real,{get(target,property,receiver){
   if(property==='kv')return {open:async descriptor=>{
    const unit=await target.kv.open(descriptor);opened++;
    if(opened!==2)return unit;
    return {putRecord:(...args)=>unit.putRecord(...args),deleteRecord:(...args)=>unit.deleteRecord(...args),setGlobal:(...args)=>unit.setGlobal(...args),close:()=>unit.close(),loadAll:async()=>({tables:{items:{}},global:null})};
   }};
   return Reflect.get(target,property,receiver);
  }});
  let context;
  try{
   context=await trialContext(backend,path.join(home,'sessions'));
   let failure;try{await loaded.plugin.apply(context)}catch(error){failure=error}
   assert.ok(failure instanceof Error);
   assert.match(failure.message,/^Trial KV reopen mismatch; DSHA_TRIAL_KV_DIAG=/);
   const diagnostic=JSON.parse(failure.message.split('DSHA_TRIAL_KV_DIAG=')[1]);
   assert.equal(diagnostic.backendRole,'JsonStorageBackend');assert.equal(diagnostic.rootRole,'dsh-home-storages');assert.equal(diagnostic.rootBase,'storages');
   assert.equal(diagnostic.layout,'per-record');assert.equal(diagnostic.tableRole,'items');assert.equal(diagnostic.recordRole,'probe.json');
   assert.equal(diagnostic.backendWrite,'ok');assert.equal(diagnostic.recordRead,'ok');assert.equal(diagnostic.recordBytesNonzero,true);assert.equal(diagnostic.recordParse,'ok');assert.equal(diagnostic.recordJsonObject,true);assert.equal(diagnostic.recordVersion,'match');assert.equal(diagnostic.recordNonce,'match');assert.equal(diagnostic.backendReload,'mismatch');
   assert.equal(diagnostic.freshProcess.status,'not-attempted');
   assert.equal(diagnostic.unitDirectory.expected,true);assert.equal(diagnostic.tableDirectory.expected,true);
   assert.match(diagnostic.rootHash,/^[a-f0-9]{64}$/);assert.match(diagnostic.patch.entryHash,/^(?:[a-f0-9]{64}|unavailable)$/);
   assert.equal(typeof diagnostic.patch.directRecordHints,'boolean');
   assert.doesNotMatch(failure.message,new RegExp(home.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')));
  }finally{
   await context?.dispose();await real.close();await fs.rm(loaded.directory,{recursive:true,force:true});
   if(before.home===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=before.home;
   if(before.nonce===undefined)delete process.env.DSHA_RUNTIME_TRIAL_NONCE;else process.env.DSHA_RUNTIME_TRIAL_NONCE=before.nonce;
  }
 });
 for(const fault of ['construction','flush','close','open','read','mismatch'])await test('session_'+fault+'_cannot_publish_health',async()=>{
  const {JsonStorageBackend}=await importModule('dsh-storage-json');
  const loaded=await loadTrialPlugin(),home=path.join(owned,'session-'+fault),nonce=randomUUID().replaceAll('-','');
  const before={home:process.env.DSH_HOME,nonce:process.env.DSHA_RUNTIME_TRIAL_NONCE};
  process.env.DSH_HOME=home;process.env.DSHA_RUNTIME_TRIAL_NONCE=nonce;
  const backend=new JsonStorageBackend(path.join(home,'storages'));let context,writerClosed=false,readerClosed=false;
  try{
   context=await trialContext(backend,path.join(home,'sessions'));
   const provider=context.sessionData,persistence=context.sessionPersistence;
   context.sessionData={async create(...args){
    const data=await provider.create(...args);
    return new Proxy(data,{get(target,key,receiver){
     if(key==='header'&&fault==='construction')return {...target.header,cwd:undefined};
     if(key==='flush'&&fault==='flush')return async()=>{throw Error('injected session flush failure')};
     if(key==='close')return async()=>{writerClosed=true;await target.close();if(fault==='close')throw Error('injected session close failure')};
     return Reflect.get(target,key,receiver);
    }});
   }};
   context.sessionPersistence={async open(...args){
    assert.equal(writerClosed,true,'Reopen must follow writer close');
    if(fault==='open')throw Error('injected session open failure');
    const reader=await persistence.open(...args);
    return new Proxy(reader,{get(target,key,receiver){
     if(key==='read'&&fault==='read')return async()=>{throw Error('injected session read failure')};
     if(key==='read'&&fault==='mismatch')return async()=>({...await target.read(),events:[]});
     if(key==='close')return async()=>{readerClosed=true;await target.close()};
     const value=Reflect.get(target,key,receiver);return typeof value==='function'?value.bind(target):value;
    }});
   }};
   await assert.rejects(loaded.plugin.apply(context),fault==='construction'?/Trial session creation mismatch/:fault==='mismatch'?/Trial session reopen mismatch/:new RegExp('injected session '+fault+' failure'));
   assert.equal(writerClosed,true,'Failed creation/flush must still close owned data');
   if(fault==='read'||fault==='mismatch')assert.equal(readerClosed,true);
   assert.equal(context.endpoint,undefined,'Failed Session check cannot publish a healthy endpoint');
  }finally{
   await context?.dispose();await backend.close();await fs.rm(loaded.directory,{recursive:true,force:true});
   if(before.home===undefined)delete process.env.DSH_HOME;else process.env.DSH_HOME=before.home;
   if(before.nonce===undefined)delete process.env.DSHA_RUNTIME_TRIAL_NONCE;else process.env.DSHA_RUNTIME_TRIAL_NONCE=before.nonce;
  }
 });
 await test('locked_session_header_contract',async()=>{
  const {Session}=await importModule('dsh-session-store');
  const context=await trialContext(undefined,path.join(owned,'header-contract'));
  const id=randomUUID();
  try{
   const data=await context.sessionData.create(id,{cwd:process.cwd()});
   try{
    const session=Session.fromData(data,{mode:'create'});assert.equal(session.header.id,id);assert.equal(session.header.cwd,process.cwd());
    assert.deepEqual(await session.readEvents(),[]);
    session.append('turn/start',{turn:1});session.append('turn/end',{turn:1,reason:{kind:'completed'}});
    await data.flush();
   }finally{await data.close()}
   const restored=await context.sessionData.open(id,{mode:'write'});
   try{
    const session=Session.fromData(restored,{mode:'restore'}),events=await session.readEvents();
    assert.deepEqual(events.map(event=>event.type),['turn/start','turn/end','session/end-seed']);
    await restored.flush();
   }finally{await restored.close()}
  }finally{await context.dispose()}
 });
 const home='/root/.dsha-runtime-trial-'+ 'a'.repeat(32)+'/isolated-user-home';
 const readyFrame={type:'item',streamId:'test-stream',value:{type:'ready',clientId:'test-client',host:{home}}};
 const source=(await fs.readFile(path.join(repository,'app/src/main/assets/runtime-trial-page.js'),'utf8')).replace('__DSHA_TRIAL_NONCE__','a'.repeat(32)).replace('__DSHA_TRIAL_HOME__',JSON.stringify(home));
 function browser(responses){let tick,cleared=0,requests=0;const sockets=[];
  function Socket(){this.events={};this.addEventListener=(name,fn)=>{this.events[name]=fn};sockets.push(this)}
  const context={window:{WebSocket:Socket,addEventListener(){}},URL,Object,JSON,location:{href:'http://127.0.0.1:3080/',host:'127.0.0.1:3080'},
   document:{getElementById:()=>({children:[{}]}),querySelector:()=>null},setInterval(fn){tick=fn;return 7},clearInterval(id){assert.equal(id,7);cleared++},
   fetch:async()=>{requests++;const response=responses.shift();if(response instanceof Error)throw response;return response||{ok:true}}};
  vm.runInNewContext(source,context);return{connect(url='ws://127.0.0.1:3080/api/remote.mux',frame=readyFrame){new context.window.WebSocket(url);const socket=sockets.at(-1);socket.events.open?.();socket.events.message?.({data:JSON.stringify(frame)});},async tick(){tick();await new Promise(resolve=>setImmediate(resolve));},get requests(){return requests},get cleared(){return cleared}};
 }
 for(const response of [{ok:false},new Error('synthetic_network_failure')])await test('synthetic_renderer_retry_'+(response instanceof Error?'network':'http'),async()=>{
  const page=browser([response,{ok:true}]);page.connect();await page.tick();assert.equal(page.requests,1);assert.equal(page.cleared,0);
  await page.tick();assert.equal(page.requests,2);assert.equal(page.cleared,1);
 });
 await test('synthetic_foreign_socket_cannot_acknowledge_trial',async()=>{const page=browser([]);page.connect('ws://127.0.0.1:9999/socket');await page.tick();assert.equal(page.requests,0);assert.equal(page.cleared,0);});
 await test('synthetic_error_or_unrelated_frame_is_not_a_backend_handshake',async()=>{for(const frame of [{type:'error',streamId:'bad',error:{}},{type:'item',streamId:'another',value:{message:'not ready'}}]){const page=browser([]);page.connect(undefined,frame);await page.tick();assert.equal(page.requests,0)}});
 await test('synthetic_wrong_trial_home_cannot_acknowledge',async()=>{const page=browser([]);page.connect(undefined,{...readyFrame,value:{...readyFrame.value,host:{home:'/other-generation'}}});await page.tick();assert.equal(page.requests,0)});
}catch{process.exitCode=1;}
finally{
 const report={version:1,platform:process.platform,arch:process.arch,node:process.version,dsh:expectedVersion,result:process.exitCode?'FAIL':apiOnly?'PASS_API_SUBSET':'PASS_HOST_PROTOCOL',fixture:apiOnly?'official target package API subset; not a managed runtime':'proven raw/managed runtime; private temporary directory',fixtureLockSha256:fixtureLock,excluded:apiOnly?['official CLI preload','managed backend patch bytes','Android RuntimeTrial/renderer']:['Android RuntimeTrial/renderer'],androidRendererVerified:false,results};
 await fs.writeFile(path.join(parent,apiOnly?'runtime-trial-api-protocol.json':'runtime-trial-protocol.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report));
 const resolved=await fs.realpath(owned),allowed=await fs.realpath(parent);
 if(!resolved.startsWith(allowed+path.sep)||!path.basename(resolved).startsWith('trial-protocol-'))throw Error('Unsafe fixture cleanup');
 await fs.rm(resolved,{recursive:true});
}
