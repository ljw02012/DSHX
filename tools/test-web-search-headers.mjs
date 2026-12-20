// rc.2 provider with a synthetic authorizer and intercepted native Request/fetch.
// No credentials, sockets, model service, or account session are used.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';

const root=path.resolve(import.meta.dirname,'..');
const modules=path.resolve(process.env.DSHA_TEST_MODULES||path.join(process.env.DSHA_TEST_RUNTIME||path.join(root,'app/build/upgrade030-reference'),'node_modules'));
const packageRoot=path.join(modules,'@deepseek-ai/dsh-web-search-deepseek');
const output=fs.mkdtempSync(path.join(root,'app/build/web-search-headers-'));
fs.symlinkSync(modules,path.join(output,'node_modules'),process.platform==='win32'?'junction':'dir');
const sha=value=>createHash('sha256').update(value).digest('hex');
const recipeName='deepseek-web-search-headers-patch.json';
const recipePath=path.join(root,'app/src/main/assets',recipeName);
const recipe=JSON.parse(fs.readFileSync(recipePath,'utf8'));
const canonical=fs.readFileSync(path.join(packageRoot,'lib/index.js'),'utf8');
const packageJson=JSON.parse(fs.readFileSync(path.join(packageRoot,'package.json'),'utf8'));
const lock=JSON.parse(fs.readFileSync(path.join(root,'tools/dsh-runtime/package-lock.json'),'utf8'));
const registry=JSON.parse(fs.readFileSync(path.join(root,'app/src/main/assets/runtime-patches.json'),'utf8'));
assert.equal(packageJson.version,'0.3.0-rc.4');
assert.equal(recipe.dshVersion,packageJson.version);
assert.equal(sha(canonical),recipe.sourceSha256);
assert.equal(recipe.packageIntegrity,lock.packages['node_modules/'+packageJson.name].integrity);
const registration=registry.active.find(row=>row.asset===recipeName);
assert.ok(registration,'web-search Host recipe must be active');
assert.deepEqual(registration.markers,['DSHA_WEB_SEARCH_HEADERS_V1']);
const registryIntegrated=registry.dshVersion===packageJson.version;
const registryGateRequired=process.env.DSHA_REQUIRE_PATCH_REGISTRY!=='0';
let changed=canonical;
for(const {before,after} of recipe.patches){
  assert.equal(changed.split(before).length,2,'recipe anchor must be unique');
  assert.notEqual(before,after);
  changed=changed.replace(before,()=>after);
}
assert.equal(sha(changed),recipe.patchedSha256);
const syntax=spawnSync(process.execPath,['--check','--input-type=module'],{input:changed,encoding:'utf8',windowsHide:true});
assert.equal(syntax.status,0,syntax.stderr);
for(const[name,value]of [['official.mjs',canonical],['patched.mjs',changed]])fs.writeFileSync(path.join(output,name),value);
const [Official,Fixed]=await Promise.all([
  import(pathToFileURL(path.join(output,'official.mjs'))),
  import(pathToFileURL(path.join(output,'patched.mjs')))
]);
const nativeFetch=globalThis.fetch,originalConsole=console.error;
const calls=[],logs=[],results=[];
const response=()=>new Response(JSON.stringify({content:[{type:'web_search_tool_result',content:[{type:'web_search_result',url:'https://fixture.invalid/result',title:'synthetic result'}]}]}),{status:200,headers:{'content-type':'application/json'}});
let dispatchMode='success',resolvePending,fetchEntered;
globalThis.fetch=async(input,init)=>{
  const request=new Request(input,init);
  calls.push(request);
  fetchEntered?.();
  if(dispatchMode==='reject')throw new TypeError('synthetic transport exception SECRET_MUST_NOT_APPEAR');
  if(dispatchMode==='401')return new Response('{}',{status:401});
  if(dispatchMode==='hold')return await new Promise(resolve=>{resolvePending=resolve;});
  return response();
};
console.error=(...items)=>logs.push(items);
const defaults={baseURL:'https://fixture.invalid/anthropic/v1',model:'fixture-model',apiVersion:'2023-06-01',maxTokens:64,maxUses:1};
function direct(Provider=Fixed,extras={}){
  const events=[];
  const options={...defaults,apiKey:'SYNTHETIC-KEY-KEEP-EXACT',...extras,recordRequest:extras.recordRequest??(value=>events.push(value))};
  return {events,provider:new Provider.DeepSeekSearchProvider(()=>options)};
}
async function test(name,operation){await operation();results.push({name,status:'PASS'});}
async function rejected(f,expected,query='synthetic query'){
  const startCalls=calls.length,startEvents=f.events.length,startLogs=logs.length;
  const error=await f.provider.search({query}).then(()=>assert.fail('unsafe request accepted'),value=>value);
  assert.equal(error.code,'WEB_PROVIDER_ERROR');
  assert.equal(calls.length,startCalls,'unsafe header reached Request/fetch');
  assert.equal(f.events.length,startEvents,'local failure recorded a dispatch');
  assert.match(error.message,/before HTTP dispatch; no request was sent/);
  assert.equal(error.cause,undefined,'raw construction/resolver errors must not escape');
  const serialized=JSON.stringify({message:error.message,cause:error.cause,logs:logs.slice(startLogs)});
  for(const secret of ['SYNTHETIC-KEY','SECRET_MUST_NOT_APPEAR','PRIVATE-ENDPOINT','Bearer SYNTHETIC'])assert(!serialized.includes(secret),'credential or exception escaped: '+secret);
  if(expected.diagnostic){
    const emitted=logs.slice(startLogs);assert.equal(emitted.length,1);assert.equal(emitted[0].length,1);
    const diagnostic=JSON.parse(emitted[0][0].slice('[deepseek-web-search] preflight rejected '.length));
    assert.deepEqual(Object.keys(diagnostic).sort(),['phase','dispatched','field','source','category','index','codePoint','codePointHex'].sort());
    assert.equal(diagnostic.phase,'local-preflight');assert.equal(diagnostic.dispatched,false);
    for(const[key,value]of Object.entries(expected.diagnostic))assert.equal(diagnostic[key],value,key);
  }
  return error;
}
try{
  await test('hash-locked rc.2 source, generator and recipe chain',async()=>{
    const check=spawnSync(process.env.DSHA_PYTHON||'python3',['-B','tools/prepare-web-search-headers-patch.py','--modules',modules,'--check'],{cwd:root,encoding:'utf8',windowsHide:true,timeout:30000});
    assert.equal(check.status,0,check.stderr);assert.match(check.stdout,/matches generated source/);
    if(registryGateRequired)assert.equal(registry.dshVersion,packageJson.version,'runtime patch registry must be integrated with the package generation');
  });
  await test('legal API key preserves request bytes and fetch-invoked event',async()=>{
    const f=direct(),result=await f.provider.search({query:'drone logistics'});
    assert.equal(result.sources.length,1);assert.equal(calls.length,1);assert.equal(f.events.length,1);
    assert.equal(calls[0].headers.get('x-api-key'),'SYNTHETIC-KEY-KEEP-EXACT');
    assert.equal(calls[0].headers.get('authorization'),'Bearer SYNTHETIC-KEY-KEEP-EXACT');
    assert.equal(calls[0].headers.get('anthropic-version'),'2023-06-01');
    assert.equal(JSON.parse(await calls[0].clone().text()).messages[0].content[0].text,'Perform a web search for the query: drone logistics');
    assert.equal(f.events[0].dispatchState,'fetch-invoked');
  });
  await test('reject non-ByteString API key before dispatch',async()=>{
    const f=direct(Fixed,{apiKey:'x\u115f'});
    await rejected(f,{diagnostic:{field:'x-api-key',source:'plugin-config.apiKey',category:'non-bytestring',index:1,codePoint:4447,codePointHex:'U+115F'}});
  });
  for(const[value,category,index,point]of [['x\rkey','control-character',1,13],['x\nkey','control-character',1,10],['x\0key','control-character',1,0],['x\tkey','control-character',1,9],['x\x7fkey','control-character',1,127],['x\x85key','control-character',1,133],['x key','credential-format',1,32],['xékey','credential-format',1,233],['x🙂key','non-bytestring',1,128578],['x\ud800key','non-bytestring',1,55296]]){
    await test('reject credential character '+category+'/'+point,async()=>{
      await rejected(direct(Fixed,{apiKey:value}),{diagnostic:{field:'x-api-key',source:'plugin-config.apiKey',category,index,codePoint:point}});
    });
  }
  for(const value of ['bad-version','2023-6-01','2023-06-01 ','2023-06-01-2024']){
    await test('reject invalid API version grammar '+value,async()=>{
      await rejected(direct(Fixed,{apiVersion:value}),{diagnostic:{field:'anthropic-version',source:'plugin-config.apiVersion',category:'api-version-format'}});
    });
  }
  for(const value of [null,42,{}])await test('reject malformed credential type '+(value===null?'null':typeof value),async()=>{
    await rejected(direct(Fixed,{authorize:async()=>({kind:'account',headers:{'x-dsh-auth-token':value}})}),{diagnostic:{field:'x-dsh-auth-token',source:'deepseek-account',category:'invalid-type'}});
  });
  await test('unsafe selected account token does not fall back to a valid API key',async()=>{
    const f=direct(Fixed,{apiKey:'VALID-FALLBACK',authorize:async()=>({kind:'account',headers:{'x-dsh-auth-token':'x\u115f'}})});
    await rejected(f,{diagnostic:{field:'x-dsh-auth-token',source:'deepseek-account',category:'non-bytestring',index:1,codePoint:4447}});
  });
  await test('credential resolver errors are sanitized before dispatch',async()=>{
    await rejected(direct(Fixed,{apiKey:undefined,authorize:async()=>{throw new Error('SECRET_MUST_NOT_APPEAR');}}),{});
  });
  await test('request construction errors cannot disclose credentialed endpoint',async()=>{
    await rejected(direct(Fixed,{baseURL:'https://user:PRIVATE-ENDPOINT@fixture.invalid/v1'}),{diagnostic:{field:'request',source:'provider-config',category:'request-construction'}});
  });
  await test('pre-aborted call does not authorize, record or fetch',async()=>{
    let reads=0;const controller=new AbortController();controller.abort();const f=direct(Fixed,{apiKey:undefined,authorize:async()=>{reads++;return undefined;}}),before=calls.length;
    const error=await f.provider.search({query:'synthetic'},controller.signal).catch(value=>value);
    assert.equal(error.code,'WEB_ABORTED');assert.equal(reads,0);assert.equal(calls.length,before);assert.equal(f.events.length,0);
  });
  await test('fetch exception is sanitized and reports uncertain transmission',async()=>{
    dispatchMode='reject';const f=direct(),before=calls.length;
    try{const error=await f.provider.search({query:'synthetic'}).catch(value=>value);assert.equal(calls.length,before+1);assert.equal(f.events.length,1);assert.match(error.message,/transmission is unconfirmed/);assert(!error.message.includes('SECRET_MUST_NOT_APPEAR'));assert.equal(error.cause,undefined);}
    finally{dispatchMode='success';}
  });
  await test('throwing observer cannot abandon an invoked fetch',async()=>{
    dispatchMode='hold';let settled=false;const before=calls.length;const entered=Promise.withResolvers();fetchEntered=entered.resolve;const f=direct(Fixed,{recordRequest:()=>{throw new Error('SECRET_MUST_NOT_APPEAR');}});
    try{
      const running=f.provider.search({query:'synthetic'}).then(value=>{settled=true;return value;});
      await entered.promise;assert.equal(settled,false);assert.equal(calls.length,before+1);
      assert.deepEqual(logs.at(-1),['[deepseek-web-search] request event unavailable after fetch invocation']);
      resolvePending(response());assert.equal((await running).sources.length,1);assert.equal(settled,true);
      assert(!JSON.stringify(logs).includes('SECRET_MUST_NOT_APPEAR'));
    }finally{fetchEntered=undefined;dispatchMode='success';}
  });
  await test('account 401 retains sign-in guidance without a second request',async()=>{
    dispatchMode='401';const f=direct(Fixed,{apiKey:'VALID-FALLBACK',authorize:async()=>({kind:'account',headers:{'x-dsh-auth-token':'SYNTHETIC-ACCOUNT-EXACT'}})}),before=calls.length;
    try{const error=await f.provider.search({query:'synthetic'}).catch(value=>value);assert.match(error.message,/rejected the account sign-in/);assert.equal(calls.length,before+1);assert.equal(f.events.length,1);}
    finally{dispatchMode='success';}
  });
  const receipt={status:'PASS',tests:results.length,results,module:recipe.module,sourceSha256:recipe.sourceSha256,patchedSha256:sha(changed),recipeSha256:sha(fs.readFileSync(recipePath)),registryIntegration:registryIntegrated?'PASS':{status:'PENDING',current:registry.dshVersion,required:packageJson.version,owner:'W16'},registryGateRequired,networkMode:'synthetic auth objects with intercepted native Request/fetch; no network sockets or real credentials',deviceValidation:false,output};
  fs.writeFileSync(path.join(output,'result.json'),JSON.stringify(receipt,null,2)+'\n');
  console.log(JSON.stringify(receipt));
}finally{globalThis.fetch=nativeFetch;console.error=originalConsole;}
