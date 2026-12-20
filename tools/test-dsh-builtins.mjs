// 新版消息工厂参与的设备引导回归；模拟准入与已提交事件，不调用模型。
import test from 'node:test';
import assert from 'node:assert/strict';
import { cp, readFile, mkdtemp, rm, mkdir, writeFile, symlink } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
const runtime = resolve(process.env.DSHA_TEST_RUNTIME || 'app/build/dsh-alpha15/host-runtime');
const directory = resolve(runtime, 'node_modules/dsh-device-shell-guide');
if (!process.env.DSHA_TEST_GUIDE) {
  if (!runtime.startsWith(resolve('app/build'))) throw Error('测试运行时必须位于 app/build');
  await cp('app/src/main/assets/builtin-plugins/dsh-device-shell-guide', directory, {recursive:true});
}
const guide = await import(pathToFileURL(process.env.DSHA_TEST_GUIDE || resolve(directory, 'lib/index.js')));

function fixture(standard = false, history = []) {
  const handlers = new Map(), sections = [];
  guide.apply({on:(type,fn)=>handlers.set(type,fn),inject(names,apply){
    if (standard) apply({systemPrompt:{section:section=>sections.push(section)},effect:fn=>fn()});
  }});
  const session = { snapshotEvents:()=>history }, original = {kind:'enter', messages:[{id:'human'}]};
  return {sections, original, session, handlers,
    step: (decision=original, extra={})=>handlers.get('agent/pre-step')({agent:{session},step:1,signal:new AbortController().signal,...extra},async()=>decision)};
}
test('标准模式只注入一份系统引导', async()=>{
  const f=fixture(true); assert.equal(f.sections.length,1);
  assert.equal(await f.step(), f.original);
});
test('极简模式必须等消息提交后才判重，失败准入不会吞掉引导', async()=>{
  const f=fixture(); const first=await f.step();
  assert.equal(first.messages[0].role,'user'); assert.equal(first.messages[0].source.kind,'plugin');
  assert.equal(first.messages[0].source.plugin,guide.name); assert.ok(first.messages[0].id);
  assert.equal((await f.step()).messages.length,2);
  f.handlers.get('session/event')(f.session,{type:'user/message',data:first.messages[0]});
  assert.equal(await f.step(),f.original);
});
test('恢复会话仅刷新旧引导，当前引导、拒绝准入、取消步骤和非首步不重复注入', async()=>{
  const restored=fixture(false,[{type:'user/message',data:{source:{kind:'plugin',plugin:guide.name}}}]);
  assert.equal((await restored.step()).messages.length,2,'old Chinese-only built-in snapshots need a current language default');
  const current=(await fixture().step()).messages[0];
  const restoredCurrent=fixture(false,[{type:'user/message',data:current}]);
  assert.equal(await restoredCurrent.step(),restoredCurrent.original);
  const f=fixture(), decision={kind:'reject'};
  assert.equal(await f.step(decision),decision);
  assert.equal(await f.step(f.original,{signal:{aborted:true}}),f.original);
  assert.equal(await f.step(f.original,{step:2}),f.original);
});


// Exercise the actual upstream admission policy. A signed wrapper is subject to
// exactly the same no-exemption version gate as a third-party bundle.
const runtimeRequire = createRequire(resolve(runtime, 'package.json'));
const { satisfies } = runtimeRequire('semver');
const { evaluatePluginCompatibility, getDshRuntimeVersion } = await import(
  pathToFileURL(runtimeRequire.resolve('@deepseek-ai/dsh-app-boot')));
const builtinRegistry = JSON.parse(await readFile('app/src/main/assets/builtin-plugins.json','utf8'));
const officialLock = JSON.parse(await readFile('tools/dsh-runtime/package-lock.json','utf8'));
const officialManifest = JSON.parse(await readFile('tools/dsh-runtime/package.json','utf8'));
const runtimeVersion = getDshRuntimeVersion();
const bundledManifest = async plugin => JSON.parse(await readFile(plugin.name === 'dsh-app-integration'
  ? 'app/src/main/assets/app-integration/package.json'
  : resolve('app/src/main/assets/builtin-plugins', plugin.name, 'package.json'),'utf8'));
const migratedPeers = {
  'dsh-auto-review': ['@deepseek-ai/dsh-experimental-auto-review'],
  'dsh-computer-use-android': ['@deepseek-ai/dsh-brand','@deepseek-ai/dsh-computer-use','@deepseek-ai/dsh-mcp-client'],
  'dsh-device-shell-guide': ['@deepseek-ai/dsh-system-prompt','@deepseek-ai/dsh-llm'],
};
test('all signed builtin manifests pass the actual upstream version gate without exemptions',async()=>{
  assert.equal(runtimeVersion,officialManifest.dependencies['@deepseek-ai/dsh']);
  assert.equal(builtinRegistry.plugins.length,11);
  for (const plugin of builtinRegistry.plugins) {
    const manifest = await bundledManifest(plugin);
    assert.equal(evaluatePluginCompatibility(manifest,{},runtimeVersion),undefined,
      plugin.name+' must pass the unmodified upstream version gate');
  }
});
test('migrated exact peers match actual installed official modules and npm lock',async()=>{
  for (const [name,peers] of Object.entries(migratedPeers)) {
    const manifest = await bundledManifest({name});
    for (const peer of peers) {
      const installed=JSON.parse(await readFile(resolve(runtime,'node_modules',peer,'package.json'),'utf8'));
      assert.equal(installed.name,peer);
      assert.equal(installed.version,runtimeVersion);
      assert.ok(satisfies(installed.version, manifest.peerDependencies[peer]), `${name} peer ${peer} must accept ${installed.version}`);
      assert.ok(satisfies(installed.version, officialManifest.dependencies[peer]), `official dependency ${peer} must accept ${installed.version}`);
      assert.equal(officialLock.packages['node_modules/'+peer].version,installed.version);
    }
  }
});
test('the upstream version gate still rejects each original stale wrapper declaration',async()=>{
  for (const [name,peers] of Object.entries(migratedPeers)) {
    const original=await bundledManifest({name});
    for(const peer of peers) original.peerDependencies[peer]='0.2.0-rc.2';
    const issue=evaluatePluginCompatibility(original,{},runtimeVersion);
    assert.equal(issue.name,name);assert.equal(issue.runtimeVersion,runtimeVersion);
    assert.equal(issue.exempted,false);
    assert.deepEqual(issue.requirements,Object.fromEntries(peers.map(peer=>[peer,'0.2.0-rc.2'])));
  }
});


test('all signed wrappers activate with rc.2 services; actual MCP and Auto lifecycles dispose cleanly',async()=>{
  process.env.DSHA_BUILTIN_TEST_RUNTIME = runtime;
  await import('./fixtures/builtin-host-hooks.mjs');
  const load = async name => import(pathToFileURL(runtimeRequire.resolve(name)));
  const {Context} = await load('@deepseek-ai/cordis');
  const {default:SystemPrompt} = await load('@deepseek-ai/dsh-system-prompt');
  const {default:ToolRuntime,ToolRegistryUnavailableError} = await load('@deepseek-ai/dsh-tools');
  const NativeRegistry = await load('@deepseek-ai/dsh-tool-registry-native');
  const {default:ComputerUse} = await load('@deepseek-ai/dsh-computer-use');
  const {default:Agents} = await load('@deepseek-ai/dsh-agent');
  const {default:Projections} = await load('@deepseek-ai/dsh-session-projection');
  const {default:SessionData} = await load('@deepseek-ai/dsh-session-data-persisted');
  const {default:Permissions} = await load('@deepseek-ai/dsh-permission-presets');
  const {default:LocalFS} = await load('@deepseek-ai/dsh-fs-local');
  const {default:WorkingDirectory} = await load('@deepseek-ai/dsh-working-directory');
  const {default:WebServer} = await load('@deepseek-ai/dsh-host-webserver');
  const {HostConnectionService:Connection} = await load('@deepseek-ai/dsh-client-connection');
  for (const method of ['register']) assert.equal(typeof WebServer.prototype[method],'function');
  for (const method of ['admit','createPeer']) assert.equal(typeof Connection.prototype[method],'function');
  for (const method of ['authorizeIndex','requestRejection']) assert.equal(Connection.prototype[method],undefined);
  const owned = await mkdtemp(resolve('app/build/builtin-runtime-activation-'));
  assert.ok(owned.startsWith(resolve('app/build')+sep),'owned cleanup must remain below app/build');
  const ctx = new Context(), routes = [], fibers = [];
  let nativeRoot;
  let llmRequests = 0;
  const oldGeneration = process.env.DSHA_WEB_GENERATION;
  delete process.env.DSHA_WEB_GENERATION; // no application activity file outside the owned fixture
  try {
    // Controlled host carriers own no socket, model credentials, or user Session.
    ctx.provide('webServer',{port:41821,register(route){routes.push(route);return()=>{routes.splice(routes.indexOf(route),1);};}});
    ctx.provide('connection',{admit(){return {rejection:403};},createPeer(){throw Error('fixture must not mint untrusted Peers');}});
    ctx.provide('sessions',{list(){return [];}});
    ctx.provide('sessionController',{list(){return {items:[]};},state(){return {running:false};},events(){return {records:[]};}});
    ctx.provide('shell',{sandboxMode:'danger-full-access'});
    ctx.provide('approval',{config:{policy:'never'},overrideOf(){return 'never';}});
    ctx.provide('llm',{stream(){llmRequests++;throw Error('No model request is permitted by this fixture');}});
    // rc.2 由所声明的上下文服务决定 Fiber 是否进入 loaded；先装投影 owner，
    // 再装依赖投影与工具系统提示的服务，避免只断言尚未激活的插件 Fiber。
    for (const [plugin,config] of [[SessionData,{}],[Projections,{}],[Agents,{}],
      [SystemPrompt,{}],[ToolRuntime,{}],[NativeRegistry,{}],[ComputerUse,{}],
      [LocalFS,{cwd:owned}],[WorkingDirectory,{defaultDirectory:owned}],
      [Permissions,{defaultPreset:'danger-full-access'}]]) {
      const fiber=ctx.plugin(plugin,config);await fiber;assert.equal(fiber.state,2);fibers.push(fiber);
      if (plugin === NativeRegistry) nativeRoot = fiber;
    }
    assert.equal(ctx.permissionPresets.defaultPreset,'danger-full-access');
    assert.equal(ctx.permissionPresets.names.includes('auto'),false);
    const mounted = [];
    for (const plugin of builtinRegistry.plugins) {
      const filename = plugin.name==='dsh-app-integration' ? resolve('app/src/main/assets/app-integration/index.js')
        : resolve('app/src/main/assets/builtin-plugins',plugin.name,plugin.entrypoint);
      const module = await import(pathToFileURL(filename));
      assert.equal(typeof module.apply,'function',plugin.name+' apply export');
      const fiber=ctx.plugin(module);await fiber;assert.equal(fiber.state,2,plugin.name+' must activate');mounted.push(fiber);
    }
    for (const path of ['/api/dsha-assistant','/api/dsha-launch-target']) {
      const route=routes.find(candidate=>candidate.path===path);
      assert.ok(route,path+' must be registered');
      assert.equal(route.auth,'required',path+' must delegate token/cookie admission to WebServer');
    }
    // The wrapper's cordis.patch inserts this actual official integration.
    const auto=ctx.plugin(await load('@deepseek-ai/dsh-experimental-auto-review'));await auto;
    assert.equal(auto.state,2);assert.equal(ctx.permissionPresets.names.includes('auto'),true);
    assert.equal(ctx.permissionPresets.defaultPreset,'danger-full-access','Auto is offered, never selected by this bundle');
    let next=0;
    const passthrough=await ctx.waterfall(null,'tools/pre-execute',{name:'fixture',signal:new AbortController().signal},async()=>{next++;return {kind:'allow'};});
    assert.equal(passthrough.kind,'allow');assert.equal(next,1);assert.equal(llmRequests,0);
    const schemas=ctx.tools.getAll().map(tool=>tool.name);
    assert.equal(schemas.filter(name=>name.startsWith('mcp__dsha-android__')).length,12);
    assert(schemas.includes('mcp__dsha-android__android_read_image'),'shared-storage image reads are exposed as a separate physical-phone tool');
    assert(schemas.includes('mcp__dsha-android__android_node'),'physical-screen semantic actions must be exposed to ordinary conversations');
    assert(schemas.includes('mcp__dsha-android__android_control'),'ordinary conversations need explicit task begin/finish without changing chats');
    assert(schemas.includes('mcp__dsha-android__android_history'),'physical-phone task activity history must be exposed');
    assert.equal(schemas.filter(name=>name.startsWith('mcp__dsha-vscreen__')).length,15);
    assert.equal(ctx.computerUse.providerName,'dsha-android');
    for(const [routePath,label] of [['/api/dsha-assistant','status overlay assistant API'],
      ['/api/dsha-launch-target','launch target API']]) {
      const route=routes.find(value=>value.path===routePath);assert.ok(route,label+' must be registered');
      assert.equal(route.auth,'required',label+' must use WebServer authenticated admission');
    }
    const assembly=await ctx.systemPrompt.assemble();
    assert.ok(assembly.sections.some(section=>section.name==='dsh:device-shell-guide'));
    const phoneInstructions=assembly.sections.find(section=>section.name==='dsha:android-mcp')?.text;
    assert(phoneInstructions?.includes('先调用 android_control begin'),'actual MCP initialization must explain task begin');
    assert(phoneInstructions?.includes('调用一次 android_control finish'),'actual MCP initialization must explain task cleanup');
    assert.ok(routes.some(route=>route.path==='/api/mobile-nav.session.delete'));
    const restore=routes.find(route=>route.path==='/__dsha/browser-origin-restore');assert.ok(restore);
    assert.equal(restore.auth,'required','restore route remains authenticated by WebServer admission');
    let denied;
    await restore.handler({method:'GET'},{writeHead(code){denied=code;},end(){}},undefined);assert.equal(denied,403);
    await restore.handler({method:'GET'},{writeHead(code){denied=code;},end(){}},
      {principal:{kind:'guest'},signal:new AbortController().signal});assert.equal(denied,403);
    const restoreOwner={principal:{kind:'owner'},signal:new AbortController().signal};
    await restore.handler({method:'GET'},{writeHead(code){denied=code;},end(){}},restoreOwner);assert.equal(denied,200);
    const answer=routes.find(route=>route.path==='/__dsha_question_answer');assert.ok(answer);
    assert.equal(answer.auth,'anonymous','native POST has no browser cookie and must declare anonymous admission');
    const post=remoteAddress=>({method:'POST',socket:{remoteAddress},async *[Symbol.asyncIterator](){yield Buffer.from('{"token":"invalid","callId":"none","answers":[]}');}});
    let answerStatus,answerBody;
    const response={writeHead(code){answerStatus=code;},end(body){answerBody=body;}};
    await answer.handler(post('192.0.2.1'),response);assert.equal(answerStatus,403);
    await answer.handler(post('127.0.0.1'),response);assert.equal(answerStatus,409);
    assert.equal(JSON.parse(answerBody).error,'TOKEN','anonymous loopback admission still requires the answer token');
    await auto.dispose();assert.equal(ctx.permissionPresets.names.includes('auto'),false);
    for (const fiber of mounted.reverse()) await fiber.dispose();
    await nativeRoot.dispose();
    assert.throws(()=>ctx.tools.getAll(),error=>error instanceof ToolRegistryUnavailableError,
      'unloading the selected root must fail closed instead of falling through to another registry');
    assert.equal(ctx.computerUse.providerName,undefined);
    assert.equal(routes.length,0);assert.equal(llmRequests,0);
  } finally {
    await ctx.fiber.dispose();
    if(oldGeneration===undefined)delete process.env.DSHA_WEB_GENERATION;else process.env.DSHA_WEB_GENERATION=oldGeneration;
    delete process.env.DSHA_BUILTIN_TEST_RUNTIME;
    await rm(owned,{recursive:true,force:true});
  }
});



test('status overlay actual apply forwards current stream and tool events through bounded authenticated bridge IO',async()=>{
  const {default:fs} = await import('node:fs');
  const {syncBuiltinESMExports} = await import('node:module');
  const {Context} = await import(pathToFileURL(runtimeRequire.resolve('@deepseek-ai/cordis')));
  const originalRead = fs.readFileSync, originalFetch = globalThis.fetch;
  const traffic = []; let tokenReads=0;
  const ctx = new Context();
  try {
    // Only the guest token read and network boundary are controlled. The actual
    // plugin body, timers, event callbacks, aggregation and request construction run.
    fs.readFileSync = function(file,...args) {
      if(file === '/root/.dsh/.bridge_token'){tokenReads++;return 'owned-fixture-token';}
      return originalRead.call(this,file,...args);
    };
    syncBuiltinESMExports();
    // 生产不再回退 3090：无本机端口文件时显式发布，期望值取实际解析结果（文件优先于环境）。
    process.env.DSHA_BRIDGE_PORT ??= '3090';
    const expectedOrigin='http://127.0.0.1:'+createRequire(import.meta.url)(resolve('app/src/main/assets/builtin-plugins/dsh-status-overlay/lib/bridge-port.cjs'))();
    globalThis.fetch = async (input,options) => {
      const url=new URL(input);
      assert.equal(url.origin,expectedOrigin);
      assert.ok(['/app/overlay','/app/plugins'].includes(url.pathname));
      assert.equal(url.searchParams.has('token'),false);
      assert.equal(options.headers['X-Token'],'owned-fixture-token');
      assert.ok(options.signal instanceof AbortSignal);
      traffic.push(url);
      return new Response(JSON.stringify({result:'OK'}));
    };
    const overlay=await import(pathToFileURL(resolve('app/src/main/assets/builtin-plugins/dsh-status-overlay/lib/index.js')).href+'?builtin-activation-stream');
    const mounted=ctx.plugin(overlay);await mounted;assert.equal(mounted.state,2);
    const session={id:'owned-overlay-session'};
    ctx.emit('session/event',session,{type:'turn/start',data:{}});
    ctx.emit('agent/assistant-stream',{agent:{session},frame:{type:'start'}});
    ctx.emit('agent/assistant-stream',{agent:{session},frame:{type:'chunk',chunk:{type:'reasoning-delta',text:'fixture thought'}}});
    await new Promise(done=>setTimeout(done,160));
    ctx.emit('agent/assistant-stream',{agent:{session},frame:{type:'chunk',chunk:{type:'text-delta',text:'fixture reply'}}});
    await new Promise(done=>setTimeout(done,160));
    ctx.emit('session/event',session,{type:'tool/call',data:{name:'bash',arguments:JSON.stringify({command:'printf fixture'})}});
    ctx.emit('session/event',session,{type:'turn/end',data:{reason:{kind:'completed'}}});
    await new Promise(done=>setImmediate(done));
    const overlayRequests=traffic.filter(url=>url.pathname==='/app/overlay');
    for(const [kind,text] of [['reasoning','fixture thought'],['text','fixture reply'],['tool','printf fixture']])
      assert.ok(overlayRequests.some(url=>url.searchParams.get('kind')===kind&&url.searchParams.get('text').includes(text)),kind+' current rc2 event must forward');
    assert.ok(overlayRequests.some(url=>url.searchParams.get('kind')==='done'));
    assert.ok(tokenReads>0);await mounted.dispose();
  } finally {
    await ctx.fiber.dispose();fs.readFileSync=originalRead;syncBuiltinESMExports();globalThis.fetch=originalFetch;
  }
});

test('task notifier prefers rc.2 title, turn-boundary and public question projection APIs',async()=>{
  const notifier=await import(pathToFileURL(resolve('app/src/main/assets/builtin-plugins/dsh-task-notifier/lib/index.js')));
  const session={id:'rc2-api-session'},boundary={lastTurn:8,openTurnStartSeq:24};
  const question={callId:'rc2-question',state:'open',questions:[{id:'continue',question:'继续吗？'}]};
  let legacyReads=0;
  const reporter=new notifier.TaskReporter({
    get(name){assert.equal(name,'sessionTitle');return {get(value){assert.equal(value,session);return {title:'rc.2 标题'}}};},
    agents:{turnBoundaryOf(value){assert.equal(value,session);return boundary;}},
    sessionProjections:{
      getProjections(value,keys){
        assert.equal(value,session);assert.deepEqual(keys,['userQuestions']);
        return {values:{userQuestions:{active:[question],settled:[]}},meta:{userQuestions:{error:false}}};
      },
      stateOf(){legacyReads++;throw Error('deprecated stateOf must not be used when rc.2 APIs exist');},
    },
  },async()=>true,()=>0,{});
  assert.equal(reporter.titleOf(session),'rc.2 标题');
  assert.deepEqual(reporter.boundaryOf(session),boundary);
  assert.equal(reporter.openQuestion(session),question);
  assert.equal(legacyReads,0);
  reporter.dispose();
});

// 使用真实 rc.2 HTTP 路由选择、Connection 来源准入和 Peer 分发；不绑定生产端口。
test('real rc.2 WebServer denies untrusted sources and admits native one-shot answers without cookies',async()=>{
  const load=async name=>import(pathToFileURL(runtimeRequire.resolve(name)));
  const {Context}=await load('@deepseek-ai/cordis');
  const {default:WebServer}=await load('@deepseek-ai/dsh-host-webserver');
  const Connection=await load('@deepseek-ai/dsh-client-connection');
  const notifier=await import(pathToFileURL(resolve('app/src/main/assets/builtin-plugins/dsh-task-notifier/lib/index.js')));
  const integration=await import(pathToFileURL(resolve('app/src/main/assets/app-integration/index.js')));
  const {request}=await import('node:http');
  const ctx=new Context();
  const savedGeneration=process.env.DSHA_WEB_GENERATION;
  delete process.env.DSHA_WEB_GENERATION;
  let captured;
  const originalPayload=notifier.TaskReporter.prototype.questionPayload;
  // 观察真实生产载荷，不代造 token；恢复后不留观察钩子。
  notifier.TaskReporter.prototype.questionPayload=function(...args){
    const payload=originalPayload.apply(this,args);if(payload)captured=JSON.parse(payload);return payload;
  };
  const http=(method,path,body,headers={})=>new Promise((resolveResponse,reject)=>{
    const req=request({hostname:'127.0.0.1',port:ctx.webServer.port,method,path,headers},res=>{
      let text='';res.setEncoding('utf8');res.on('data',chunk=>{text+=chunk;});
      res.on('end',()=>resolveResponse({status:res.statusCode,headers:res.headers,text}));
    });req.on('error',reject);req.end(body);
  });
  try {
    const server=ctx.plugin(WebServer,{host:'127.0.0.1',port:0});await server;assert.equal(server.state,2);
    const connection=ctx.plugin(Connection,{});await connection;assert.equal(connection.state,2);
    const restore=ctx.plugin(integration);await restore;assert.equal(restore.state,2);
    const restorePath='/__dsha/browser-origin-restore',answerPath='/__dsha_question_answer';
    assert.equal((await http('GET',restorePath)).status,401,'no authentication provider must fail closed');
    assert.equal((await http('GET',restorePath,undefined,{Origin:'https://remote.invalid'})).status,403);
    // 测试 Provider 仅认自有短期请求头；真实 Connection 做鉴权与来源检查。
    const owner=ctx.connection.createPeer({principal:{kind:'owner'}});
    const guest=ctx.connection.createPeer({principal:{kind:'fixture-guest'}});
    ctx['connection.authentication'].register({authenticate(facts){
      if(facts.headers['x-fixture-peer']==='owner')return owner;
      if(facts.headers['x-fixture-peer']==='guest')return guest;
    }});
    assert.equal((await http('GET',restorePath)).status,401);
    assert.equal((await http('GET',restorePath,undefined,{'X-Fixture-Peer':'guest'})).status,403);
    const restored=await http('GET',restorePath,undefined,{'X-Fixture-Peer':'owner'});
    assert.equal(restored.status,200);assert.ok(restored.text.includes('<!doctype html>'));
    assert.equal(restored.headers['cache-control'],'no-store');
    const head=await http('HEAD',restorePath,undefined,{'X-Fixture-Peer':'owner'});
    assert.equal(head.status,200);assert.equal(head.text,'');
    assert.equal((await http('POST',restorePath,'{}',{'X-Fixture-Peer':'owner'})).status,405);
    await owner.dispose();
    assert.equal((await http('GET',restorePath,undefined,{'X-Fixture-Peer':'owner'})).status,401,'disposed Peer cannot read');
    const session={id:'owned-native-question',surface:{contentGeneration:0}};
    const agent={session,status:'running'};
    ctx.provide('agents',{get:()=>agent,roots:()=>[agent],turnBoundaryOf:()=>({lastTurn:1,openTurnStartSeq:1})});
    ctx.provide('sessionProjections',{stateOf:()=>undefined});
    let answerRoute;
    const originalRegister=WebServer.prototype.register;
    WebServer.prototype.register=function(route,...args){
      if(route.path===answerPath)answerRoute=route;
      return originalRegister.call(this,route,...args);
    };
    let mounted;
    try {mounted=ctx.plugin(notifier);await mounted;} finally {WebServer.prototype.register=originalRegister;}
    assert.equal(mounted.state,2);assert.equal(answerRoute?.auth,'anonymous');
    let remoteStatus;
    await answerRoute.handler({method:'POST',socket:{remoteAddress:'192.0.2.9'},async *[Symbol.asyncIterator](){yield Buffer.from('{}');}},
      {writeHead(status){remoteStatus=status;},end(){}});
    assert.equal(remoteStatus,403,'anonymous route handler rejects non-loopback transport before reading the answer');
    const questions=[{id:'q',question:'继续？',options:[{label:'继续'},{label:'停止'}]}];
    const begin=callId=>{
      const request={wait:{callId},questions};
      const pending=ctx.waterfall('user-questions/request',request,()=>new Promise(()=>{}));
      ctx.emit('session/event',session,{type:'tool/call',data:{turn:1,callId,name:'ask_user_question',arguments:JSON.stringify({questions})}});
      assert.equal(captured.callId,callId);return {pending,payload:captured};
    };
    const first=begin('owned-call-one'),second=begin('owned-call-two');
    assert.notEqual(first.payload.token,second.payload.token,'concurrent calls do not share answer credentials');
    const body=(payload,selected=['继续'])=>JSON.stringify({token:payload.token,callId:payload.callId,answers:[{id:'q',selected}]});
    assert.equal((await http('POST',answerPath,body(first.payload),{Host:'remote.invalid'})).status,403);
    assert.equal((await http('POST',answerPath,body(first.payload),{Origin:'https://remote.invalid'})).status,403);
    assert.equal((await http('POST',answerPath,body({...first.payload,token:second.payload.token}))).status,409);
    assert.equal((await http('POST',answerPath,body(first.payload,['不存在']))).status,409);
    assert.equal((await http('POST',answerPath,body(first.payload))).status,200,'native JSON POST needs no cookie');
    assert.deepEqual(await first.pending,{answers:[{id:'q',selected:['继续']}]});
    assert.equal((await http('POST',answerPath,body(first.payload))).status,409,'consumed token cannot replay');
    assert.equal((await http('POST',answerPath,body(second.payload))).status,200,'answering another call does not invalidate this call');
    await second.pending;
    assert.equal((await http('POST',answerPath,'{')).status,400);
    assert.equal((await http('POST',answerPath,'中'.repeat(1400))).status,413,'body limit counts UTF-8 bytes');
    assert.equal((await http('GET',answerPath)).status,405);
    await mounted.dispose();assert.equal((await http('POST',answerPath,'{}')).status,404);
    await guest.dispose();
  } finally {
    notifier.TaskReporter.prototype.questionPayload=originalPayload;
    if(savedGeneration===undefined)delete process.env.DSHA_WEB_GENERATION;else process.env.DSHA_WEB_GENERATION=savedGeneration;
    await ctx.fiber.dispose();
  }
});


test('actual official base/Web and all signed bundle patches compose with every intended plugin enabled',async()=>{
  const {loadProfileDirectory,composeEntries} = await import(pathToFileURL(runtimeRequire.resolve('@deepseek-ai/dsh-app-boot')));
  const owned=await mkdtemp(resolve('app/build/builtin-profile-composition-'));
  assert.ok(owned.startsWith(resolve('app/build')+sep),'owned cleanup must remain below app/build');
  try {
    await mkdir(resolve(owned,'node_modules'));
    for(const plugin of builtinRegistry.plugins) {
      const directory=plugin.name==='dsh-app-integration' ? resolve('app/src/main/assets/app-integration')
        : resolve('app/src/main/assets/builtin-plugins',plugin.name);
      await symlink(directory,resolve(owned,'node_modules',plugin.name),process.platform==='win32'?'junction':'dir');
    }
    await writeFile(resolve(owned,'package.json'),JSON.stringify({name:'owned-builtin-activation-profile',version:'1.0.0',
      dsh:{profile:{bundles:['@deepseek-ai/dsh-base','@deepseek-ai/dsh-web-app',...builtinRegistry.plugins.map(plugin=>plugin.name)]}}}));
    await writeFile(resolve(owned,'cordis.patch.yml'),'[]\n');
    const profile=loadProfileDirectory('dsh',owned,resolve(runtime,'node_modules/@deepseek-ai/dsh/package.json'));
    assert.deepEqual(profile.skippedBundles,[]);assert.equal(profile.layers.length,13);
    const entries=composeEntries([...profile.layers.map(layer=>layer.patches),profile.patches]);
    for(const name of ['dsh-device-shell-guide','dsh-task-notifier','dsh-status-overlay','dshx-mobile',
      '@deepseek-ai/dsh-computer-use','dsh-computer-use-android','@deepseek-ai/dsh-experimental-auto-review',
      'dsh-tool-vscreen','dsh-launch-target','dsh-fs-read-hint','dsh-fs-search-scope','dsh-app-integration']) {
      const rows=entries.filter(row=>row.name===name);assert.equal(rows.length,1,name+' must be composed exactly once');
      assert.notEqual(rows[0].disabled,true,name+' must not be accidentally disabled');
    }
    for(const name of ['@deepseek-ai/dsh-working-directory','@deepseek-ai/dsh-permission-presets',
      '@deepseek-ai/dsh-agent','@deepseek-ai/dsh-session-projection','@deepseek-ai/dsh-tools',
      '@deepseek-ai/dsh-host-webserver','@deepseek-ai/dsh-client-connection'])
      assert.ok(entries.some(row=>row.name===name),name+' required service provider must be in official profile');
  } finally {await rm(owned,{recursive:true,force:true});}
});
