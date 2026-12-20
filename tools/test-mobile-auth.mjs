// 删除与文件传输路由把鉴权交给 DSH WebServer admission，再做本插件的 Origin 与正文校验。
import test from 'node:test';
import assert from 'node:assert/strict';
import {apply} from '../app/src/main/assets/builtin-plugins/dsh-web-mobile/lib/index.js';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import { Readable } from 'node:stream';
function fixture(t, getService=()=>{throw Error('不应访问会话');}) {
  let handler, deleteRoute, consulted=0;
  const fileRoutes=[];
  const injections=[];
  const disposers=[];
  class Agents {
    async create(){throw Error('鉴权与正文检查前不得创建会话');}
    async resume(){throw Error('鉴权与正文检查前不得恢复会话');}
  }
  const webServer={port:3080,register:route=>{
    assert.equal(route.kind,'exact');
    // 文件传输在同一 ctx 上另注册 /api/dsha/files/* 四类路由；这里只截获删除入口。
    if(route.path==='/api/mobile-nav.session.delete'){assert.equal(handler,undefined);handler=route.handler;deleteRoute=route;}
    else if(route.path?.startsWith('/api/dsha/files/'))fileRoutes.push(route);
    return ()=>{};
  }};
  t.after(()=>{for(const dispose of disposers.reverse())dispose();});
  const ctx={effect(){},logger:{warn(){}},get(name){consulted++;return getService(name);},inject(names,fn){
    injections.push(names);
    if (names.length === 1 && names[0] === 'settings') return; // 此夹具未提供可选设置服务。
    // 删除入口只依赖 webServer/agents；文件传输另行声明 fs/sandboxPolicy/sessions，
    // 用空壳满足装配即可，断言仍集中在删除路由的鉴权与正文读取顺序。
    const services={webServer,agents:new Agents(),fs:{},sandboxPolicy:{},sessions:{}};
    fn({...services,effect:run=>{const dispose=run();assert.equal(typeof dispose,'function');disposers.push(dispose);}});
  }};
  apply(ctx);
  assert.equal(typeof handler,'function');
  return {handler,deleteRoute,fileRoutes,injections,get consulted(){return consulted;}};
}
test('删除与文件传输都由 WebServer 在 handler 前认证，不使用已移除的 Connection API',t=>{
  const f=fixture(t);
  assert.equal(f.deleteRoute.auth,'required');
  assert.deepEqual(f.fileRoutes.map(route=>route.path).sort(),[
    '/api/dsha/files/content','/api/dsha/files/prepare','/api/dsha/files/release','/api/dsha/files/resolve',
  ]);
  for(const route of [f.deleteRoute,...f.fileRoutes])assert.equal(route.auth,'required',route.path);
  assert.equal(f.injections.some(names=>names.includes('connection')),false);
  assert.equal(readFileSync('app/src/main/assets/builtin-plugins/dsh-web-mobile/lib/index.js','utf8').includes('requestRejection'),false);
});
test('Host准入后的方法错误仍不能删除会话',async t=>{
  const f=fixture(t);let code;
  await f.handler({method:'GET'},{writeHead:status=>code=status,end(){}});
  assert.equal(code,405);assert.equal(f.consulted,0);
});

for(const value of ['null','[]','true','"x"','{bad'])
  test(`非法删除正文保持结构化错误：${value.slice(0,20)}`,async t=>{
    const f=fixture(t);let code,body;
    const req=Readable.from([value]);req.method='POST';
    req.headers={host:'127.0.0.1:3080',origin:'http://127.0.0.1:3080'};
    await f.handler(req,{writeHead:status=>code=status,end:text=>body=JSON.parse(text)});
    assert.equal(code,400);assert.equal(body.error.code,'invalid-body');assert.equal(f.consulted,0);
  });

for(const origin of [undefined,'','http://127.0.0.1:3080'])
  test(`Host准入后允许同源或非浏览器请求：${origin??'无Origin'}`,async t=>{
    const f=fixture(t);let code,body;
    const req=Readable.from(['null']);req.method='POST';req.headers={host:'127.0.0.1:3080',origin};
    await f.handler(req,{writeHead:status=>code=status,end:text=>body=JSON.parse(text)});
    assert.equal(code,400);assert.equal(body.error.code,'invalid-body');assert.equal(f.consulted,0);
  });

for(const origin of ['http://evil.example','http://127.0.0.1:3081','null','invalid://'])
  test(`Origin拒绝跨域/畸形来源且不读取正文：${origin}`,async t=>{
    const f=fixture(t);let code,body;
    const req={method:'POST',headers:{host:'127.0.0.1:3080',origin},setEncoding(){throw Error('不得读取正文');}};
    await f.handler(req,{writeHead:status=>code=status,end:text=>body=JSON.parse(text)});
    assert.equal(code,403);assert.equal(body.error.code,'cross-origin');assert.equal(f.consulted,0);
  });

for(const [name,value,status,error] of [
  ['精确1MiB', '"'+'x'.repeat(1_048_574)+'"',400,'invalid-body'],
  ['超过1MiB', '"'+'x'.repeat(1_048_575)+'"',413,'payload-too-large'],
  ['多字节超过1MiB','"'+'中'.repeat(349_526)+'"',413,'payload-too-large'],
]) test(`删除正文按真实字节限制：${name}`,async t=>{
  const f=fixture(t);let code,body;
  const req=Readable.from([value]);req.method='POST';req.headers={host:'127.0.0.1:3080'};
  await f.handler(req,{writeHead:status=>code=status,end:text=>body=JSON.parse(text)});
  assert.equal(code,status);assert.equal(body.error.code,error);assert.equal(f.consulted,0);
});
test('删除入口的意外 Host 异常返回结构化500',async t=>{
  const f=fixture(t,name=>{
    if(name==='sessionPersistence')return {};
    throw Error('unexpected Host service failure');
  });
  const req=Readable.from([JSON.stringify({sessionId:'fixture'})]);
  req.method='POST';req.headers={host:'127.0.0.1:3080',origin:'http://127.0.0.1:3080'};
  let code,body;
  await f.handler(req,{writeHead:status=>code=status,end:text=>body=JSON.parse(text)});
  assert.equal(code,500);assert.equal(body.error.code,'delete-failed');
});

test('移动 UI 模块对锁定 rc2 Host 声明实际服务依赖',()=>{
  let plugin;
  vm.runInNewContext(readFileSync('app/src/main/assets/builtin-plugins/dsh-web-mobile/lib/client.js','utf8'),
    {window:{__ModuleLoader__:{load:value=>plugin=value}}});
  const exported=plugin.factory(()=>({}));
  for (const name of ['slots','layout','locale','sessions','sessionLogDownload'])
    assert.ok(exported.inject.includes(name), name);
  assert.equal(exported.inject.includes('workspaces'), false);
  assert.equal(exported.inject.includes('sidebarRight'), false);
});
