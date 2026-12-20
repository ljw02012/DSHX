// 从当前锁定 DSH 的实际前端获取 React/DOM/Primitives；不使用另一个版本的渲染器冒充。
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const ASSETS=path.resolve('app/src/main/assets');
const STATIC_MODULES=new Set(['@deepseek-ai/cordis','zod','@deepseek-ai/dsh-client-store']);
const REACT_MODULES=new Set(['react','react/jsx-runtime','react-dom','react-dom/client','@tanstack/react-virtual']);
const KNOWN_REACT_PROVIDER='@deepseek-ai/dsh-client-ui-react';
function packageNameOf(specifier){
  if(!specifier||specifier.startsWith('.')||specifier.startsWith('node:'))return undefined;
  if(specifier.startsWith('@')){const [scope,name]=specifier.split('/');return name?scope+'/'+name:undefined;}
  return specifier.split('/')[0];
}
function externalSpecifiers(source){
  const found=new Set();
  for(const match of source.matchAll(/\brequire\(\s*(?:"([^"]+)"|'([^']+)'|`([^`$]+)`)\s*\)/g)){
    const specifier=match[1]??match[2]??match[3];
    if(specifier&&!specifier.startsWith('.'))found.add(specifier);
  }
  return found;
}
// 0.3.0-rc.2 前端改为包内 chunk + provides 的惰性模块表；此垫片执行同一注册格式，
// 只替换传输/解析边界，仍运行实际锁定的 React、Primitives 和客户端模块字节。
function installAuditModuleLoader(staticRegistrations){
  const entries=new Map(),chunks=new Map(),provided=new Map(),cache=new Map(),staticModules=new Map();
  const auditModules={},auditExports={};
  const chunkKey=(owner,file)=>owner+'::'+file;
  const installStyles=reg=>{
    if(reg.chunk!==undefined||typeof reg.meta!=='function')return;
    let stylesheets;
    try{stylesheets=reg.meta().stylesheets??{};}catch(error){console.error('audit module meta failed',reg.id,error);return;}
    for(const [file,descriptor] of Object.entries(stylesheets))try{
      const css=descriptor.text({asset:reference=>reference});
      const style=document.createElement('style');
      style.setAttribute('data-audit-module',reg.id);
      style.setAttribute('data-audit-path',file);
      style.textContent=css;
      document.head.appendChild(style);
    }catch(error){console.error('audit module style failed',reg.id,file,error);}
  };
  const evaluateFactory=(key,reg,owner)=>{
    if(cache.has(key))return cache.get(key);
    const module={exports:{}};
    const result=reg.factory(makeRequire(owner));
    const exports=result===undefined?module.exports:result;
    cache.set(key,exports);
    return exports;
  };
  const evaluateChunk=(owner,file)=>{
    const normalized=file.replace(/^\.\//,'');
    const key=chunkKey(owner,normalized);
    if(cache.has(key))return cache.get(key);
    const reg=chunks.get(key);
    if(!reg)throw Error('Missing audit chunk '+key);
    return evaluateFactory(key,reg,owner);
  };
  const evaluateProvided=specifier=>{
    const key='provided::'+specifier;
    if(cache.has(key))return cache.get(key);
    const provider=provided.get(specifier);
    if(!provider)throw Error('Missing provided module '+specifier);
    const value=provider.factory(makeRequire(provider.ownerId));
    cache.set(key,value);
    auditModules[specifier]=value;
    return value;
  };
  const evaluatePackage=id=>{
    if(staticModules.has(id)){auditModules[id]=staticModules.get(id);return staticModules.get(id);}
    if(cache.has(id)){
      const value=cache.get(id);
      auditModules[id]=auditModules[id+'/client']=auditExports[id]=value;
      return value;
    }
    const reg=entries.get(id);
    if(!reg)throw Error('Missing audit module '+id);
    const value=evaluateFactory(id,reg,id);
    cache.set(id,value);
    auditModules[id]=auditModules[id+'/client']=auditExports[id]=value;
    return value;
  };
  function makeRequire(owner){
    const request=specifier=>{
      if(specifier.startsWith('./'))return evaluateChunk(owner,specifier.slice(2));
      if(provided.has(specifier))return evaluateProvided(specifier);
      if(staticModules.has(specifier))return auditModules[specifier]=staticModules.get(specifier);
      if(entries.has(specifier))return evaluatePackage(specifier);
      const stripped=specifier.endsWith('/client')?specifier.slice(0,-7):specifier;
      if(entries.has(stripped))return evaluatePackage(stripped);
      if(staticModules.has(stripped))return auditModules[specifier]=staticModules.get(stripped);
      throw Error('Missing static module '+specifier);
    };
    request.asset=reference=>reference;
    request.async=async (specifier,options={})=>{
      if(!specifier.startsWith('./')){
        if(entries.has(specifier))return evaluatePackage(specifier);
        if(provided.has(specifier))return evaluateProvided(specifier);
        const stripped=specifier.endsWith('/client')?specifier.slice(0,-7):specifier;
        if(entries.has(stripped))return evaluatePackage(stripped);
        throw Error('Missing static module '+specifier);
      }
      const preload=async fileName=>{
        const normalized=fileName.replace(/^\.\//,'');
        const key=chunkKey(owner,normalized);
        if(!chunks.has(key))await new Promise((resolve,reject)=>{
          const script=document.createElement('script');
          script.src='/__audit_chunk/'+encodeURIComponent(owner)+'/'+encodeURIComponent(normalized);
          script.onload=resolve;
          script.onerror=()=>reject(Error('Missing audit chunk '+key));
          document.head.appendChild(script);
        });
        const reg=chunks.get(key);
        for(const dep of reg?.deps??[])if(typeof dep==='string'&&dep.startsWith('./'))await preload(dep.slice(2));
      };
      for(const dep of options.deps??[])if(typeof dep==='string'&&dep.startsWith('./'))await preload(dep.slice(2));
      const file=specifier.slice(2);
      await preload(file);
      return evaluateChunk(owner,file);
    };
    return request;
  }
  const loader={
    load(reg){
      if(reg.chunk)chunks.set(chunkKey(reg.id,reg.chunk),reg);
      else entries.set(reg.id,reg);
      if(reg.provides)for(const [specifier,factory] of Object.entries(reg.provides))provided.set(specifier,{ownerId:reg.id,factory});
      installStyles(reg);
    },
    hasPackage(id){return entries.has(id);},
    requirePackage(id){return evaluatePackage(id);},
    requireProvided(){for(const specifier of [...provided.keys()])evaluateProvided(specifier);},
    reset(id){
      const prefix=id+'::';
      for(const key of [...cache.keys()])if(key===id||key.startsWith(prefix))cache.delete(key);
      for(const key of [...chunks.keys()])if(key.startsWith(prefix))chunks.delete(key);
      for(const [specifier,provider] of [...provided])if(provider.ownerId===id)provided.delete(specifier);
      entries.delete(id);
      delete auditExports[id];
      delete auditModules[id];
      delete auditModules[id+'/client'];
    },
    missingChunks(owner){
      const missing=new Set();
      const registrations=[];
      if(entries.has(owner))registrations.push(entries.get(owner));
      for(const [key,reg] of chunks)if(key.startsWith(owner+'::'))registrations.push(reg);
      for(const reg of registrations)for(const dep of reg.deps??[]){
        if(typeof dep!=='string'||!dep.startsWith('./'))continue;
        const file=dep.slice(2);
        if(!chunks.has(chunkKey(owner,file)))missing.add(file);
      }
      return [...missing];
    },
  };
  for(const reg of staticRegistrations){
    if(!reg||typeof reg.id!=='string'||typeof reg.factory!=='function')throw Error('Invalid static audit module registration');
    const value=reg.factory(()=>{throw Error('Static audit modules cannot require');});
    staticModules.set(reg.id,value);
    auditModules[reg.id]=value;
  }
  globalThis.auditModules=auditModules;
  globalThis.auditExports=auditExports;
  globalThis.__auditModuleLoader=loader;
  window.__ModuleLoader__={load:reg=>loader.load(reg)};
}
export async function browserFixture(runtime=process.env.DSHA_TEST_RUNTIME||JSON.parse(fs.readFileSync('app/build/test-runtimes/current.json','utf8')).raw, frontendRecipes=[]) {
  const root=path.resolve(runtime,'node_modules/@deepseek-ai/dsh-web-frontend/dist');
  const html=fs.readFileSync(path.join(root,'index.html'),'utf8');
  const entry=html.match(/src="\.\/(assets\/index-[^"]+\.js)"/)[1];
  let bootstrap=fs.readFileSync(path.join(root,entry),'utf8');
  for(const recipe of frontendRecipes)for(const patch of recipe.patches){
    if(recipe.dshVersion!==JSON.parse(fs.readFileSync(path.resolve(runtime,'node_modules/@deepseek-ai/dsh/package.json'),'utf8')).version
      ||recipe.module!=='@deepseek-ai/dsh-web-frontend/dist/'+entry
      ||bootstrap.split(patch.before).length!==2)throw Error('current frontend patch version/module/anchor changed');
    bootstrap=bootstrap.replace(patch.before,patch.after);
  }
  const boundaries=[...bootstrap.matchAll(/\bconst\s+[A-Za-z_$][\w$]*=globalThis\.dshDesktopBoot\b/g)];
  if(boundaries.length!==1)throw Error('current frontend boot boundary changed');
  const boundaryIndex=boundaries[0].index;
  const staticMatch=bootstrap.match(/\bstaticModules:([A-Za-z_$][\w$]*)\(\)/);
  let auditInjection;
  if(staticMatch){
    const staticFactory=staticMatch[1];
    const declaration=bootstrap.indexOf('function '+staticFactory+'(');
    if(declaration<0||declaration>=boundaryIndex)throw Error('current frontend static module anchor changed');
    auditInjection=`globalThis.__auditStaticRegistrations=${staticFactory}();(${installAuditModuleLoader.toString()})(globalThis.__auditStaticRegistrations);`;
  }else{
    const moduleMatch=bootstrap.match(/function ([A-Za-z_$][\w$]*)\(\)\{return\{react:/);
    if(!moduleMatch||moduleMatch.index>=boundaryIndex)throw Error('current frontend static module anchor changed');
    auditInjection=`globalThis.auditModules=${moduleMatch[1]}();globalThis.auditExports={};window.__ModuleLoader__={load:({id,factory})=>{auditExports[id]=factory(name=>{if(!(name in auditModules))throw Error('Missing static module '+name);return auditModules[name]})}};globalThis.__auditModuleLoader={hasPackage:id=>id in auditExports,requirePackage:id=>auditExports[id],requireProvided:()=>{},missingChunks:()=>[]};`;
  }
  bootstrap=bootstrap.slice(0,boundaryIndex)+auditInjection;
  const server=http.createServer((req,res)=>{
    if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body><div id="root"></div><script type="module" src="/assets/__audit.js"></script></body></html>');return;}
    if(req.url==='/assets/__audit.js'){res.setHeader('Content-Type','text/javascript');res.end(bootstrap);return;}
    if(req.url.startsWith('/__audit_chunk/')){
      const parts=req.url.slice('/__audit_chunk/'.length).split('/');
      if(parts.length!==2){res.writeHead(404);res.end();return;}
      const owner=decodeURIComponent(parts[0]),file=decodeURIComponent(parts[1]);
      const libDir=path.resolve(runtime,'node_modules',owner,'lib');
      const chunk=path.resolve(libDir,file);
      if(!chunk.startsWith(libDir+path.sep)||!fs.existsSync(chunk)||!fs.statSync(chunk).isFile()){res.writeHead(404);res.end();return;}
      res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(chunk));return;
    }
    const file=path.resolve(root,'.'+decodeURIComponent(req.url.split('?')[0]));
    if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return;}
    res.setHeader('Content-Type',file.endsWith('.css')?'text/css':'text/javascript');res.end(fs.readFileSync(file));
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  let playwright, browser;
  try {
  try { playwright=require(process.env.DSHA_PLAYWRIGHT||'playwright'); }
  catch { playwright=require(path.join(process.env.USERPROFILE||'', '.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright')); }
  const engine=process.env.DSHA_BROWSER || 'chromium';
  if (!['chromium','firefox'].includes(engine)) throw Error('Unsupported fixture browser: '+engine);
  browser=await playwright[engine].launch({headless:true,...engine==='firefox'?{firefoxUserPrefs:{'ui.primaryPointerCapabilities':1,'ui.allPointerCapabilities':1}}:{}});
  const page=await browser.newPage({viewport:{width:360,height:800},deviceScaleFactor:1,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(`http://127.0.0.1:${server.address().port}/`);
  await page.waitForFunction(()=>globalThis.auditModules);
  const loaded=new Set();
  async function loadPackage(name,recipes=[],extra='',seen=new Set(),force=false){
    if(typeof name!=='string'||!name)throw Error('Invalid audit module name');
    const packageName=name.startsWith('@')?name:'@deepseek-ai/'+name;
    if(seen.has(packageName))return;
    seen.add(packageName);
    const moduleDir=path.resolve(runtime,'node_modules',packageName);
    const libDir=path.join(moduleDir,'lib');
    const clientFile=path.join(libDir,'client.js');
    if(!fs.existsSync(clientFile))throw Error('Missing audit module '+packageName);
    const already=await page.evaluate(id=>globalThis.__auditModuleLoader?.hasPackage(id)??false,packageName);
    if(already&&loaded.has(packageName)){
      if(!force)return;
      await page.evaluate(id=>globalThis.__auditModuleLoader.reset(id),packageName);
      loaded.delete(packageName);
    }
    let source=fs.readFileSync(clientFile,'utf8');
    for(const recipe of recipes)for(const patch of recipe.patches){
      if(source.split(patch.before).length!==2)throw Error('Patch anchor: '+patch.before.slice(0,80));
      const after=(patch.prependAsset?fs.readFileSync(path.join(ASSETS,patch.prependAsset),'utf8')+'\n':'')+patch.after;
      source=source.replace(patch.before,after);
    }
    if(extra){
      const marker='return module.exports';
      const at=source.lastIndexOf(marker);
      if(at<0)throw Error('Module return anchor missing: '+packageName);
      source=source.slice(0,at)+extra+'\n'+source.slice(at);
    }
    await page.addScriptTag({content:source});
    loaded.add(packageName);
    for(;;){
      const missing=await page.evaluate(id=>globalThis.__auditModuleLoader.missingChunks(id),packageName);
      if(!missing.length)break;
      for(const file of missing){
        const chunkFile=path.join(libDir,file);
        if(!fs.existsSync(chunkFile))throw Error('Missing audit chunk '+packageName+'/'+file);
        await page.addScriptTag({content:fs.readFileSync(chunkFile,'utf8')});
      }
    }
    const css=path.join(libDir,'client.css');
    if(fs.existsSync(css))await page.addStyleTag({content:fs.readFileSync(css,'utf8')});
    const specs=externalSpecifiers(source);
    for(const specifier of specs){
      if(REACT_MODULES.has(specifier)){await loadPackage(KNOWN_REACT_PROVIDER,[],'',seen);continue;}
      if(STATIC_MODULES.has(specifier))continue;
      const dependency=packageNameOf(specifier);
      if(!dependency)continue;
      const candidate=path.resolve(runtime,'node_modules',dependency,'lib/client.js');
      if(fs.existsSync(candidate))await loadPackage(dependency,[],'',seen);
    }
  }
  // 0.3.0-rc.2 将 React/DOM 放到独立 provider 包；启动时即加载，保持旧夹具 auditModules 可用。
  await loadPackage(KNOWN_REACT_PROVIDER);
  await page.evaluate(()=>{
    globalThis.__auditModuleLoader.requirePackage('@deepseek-ai/dsh-client-ui-react');
    globalThis.__auditModuleLoader.requireProvided();
  });
  return {page,browser,errors,async close(){await browser.close();await new Promise(resolve=>server.close(resolve));},
    async load(name,recipes=[],extra='') {
      await loadPackage(name,recipes,extra,new Set(),true);
      const packageName=name.startsWith('@')?name:'@deepseek-ai/'+name;
      await page.evaluate(id=>{
        globalThis.__auditModuleLoader.requirePackage(id);
        globalThis.__auditModuleLoader.requireProvided();
      },packageName);
    }};
  } catch (error) {
    const cleanupErrors=[];
    try { if (browser) await browser.close(); } catch (cleanupError) { cleanupErrors.push(cleanupError); }
    try { await new Promise((resolve,reject)=>server.close(error=>error?reject(error):resolve())); }
    catch (cleanupError) { cleanupErrors.push(cleanupError); }
    if (cleanupErrors.length) throw new AggregateError([error,...cleanupErrors],
      'BROWSER_FIXTURE_INITIALIZATION_AND_CLEANUP_FAILED',{cause:error});
    throw error;
  }
}
