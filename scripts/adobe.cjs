#!/usr/bin/env node
'use strict';
const {fs,path,tools,assets,read,json,ok,hash,inside,resolveScene,write}=require('./lib.cjs');
const [kind,op,project,arg,extra]=process.argv.slice(2);
const ps=kind==='ps',dir=path.resolve(project||'.'),local=f=>inside(dir,f);
function sourceString(x){return JSON.stringify(x).replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029')}
function codeFor(name){
 const template=name!=='jsx',file=template?path.join(assets,'adobe',kind+'-'+name+'.jsx'):local(arg);
 let m=(!ps&&name==='start')?resolveScene(dir).m:json(local('wallpaper.json'));
 if(ps&&['start','split','export'].includes(name))ok(hash(local(m.source))===m.sha256,'原图哈希不符');
 if(ps&&['split','export'].includes(name)){
   ok(m.layers.length&&m.layers[0].id==='Plate','第一层应为 Plate');
   ok(new Set(m.layers.map(l=>l.id.toLowerCase())).size===m.layers.length,'图层 ID 重复');
 }
 if(ps&&name==='split'){
  ok(!fs.existsSync(local('01_Photoshop/Split.psd')),'Split.psd 已存在');
  for(let l of m.layers){
   ok(/^[A-Za-z][A-Za-z0-9_-]*$/.test(l.id),'检查图层 ID');
   ok(!(l.mask&&l.outlines),'请只选用一种拆件方式');
   if(l.mask)ok(fs.existsSync(local(l.mask)),'蒙版不存在');
   if(l.outlines)ok(l.outlines.length&&l.outlines.every(a=>a.length>=3&&a.every(v=>[2,6].includes(v.length)&&v.every(Number.isFinite))),'检查路径坐标');
  }
 }
 if(ps&&name==='export'){
  ok(['Artwork.psd','Split.psd'].includes(m.psd||'Artwork.psd'),'psd 只能填 Artwork.psd 或 Split.psd');
  for(let l of m.layers){
    ok(/^[A-Za-z][A-Za-z0-9_-]*$/.test(l.id),'Use simple unique IDs');
    ok(/^02_Artwork\/.+\.png$/i.test(l.file),'先把 '+l.id+' 的 file 指向 02_Artwork/ 下的新 PNG');
    const f=local(l.file);ok(!fs.existsSync(f),'已存在 '+l.file);fs.mkdirSync(path.dirname(f),{recursive:true})
  }
  ok(new Set(m.layers.map(l=>l.file.toLowerCase())).size===m.layers.length,'重复文件名');
 }
 local(m.source);
 if(!ps&&name==='start'){
   ok(!fs.existsSync(local('03_AfterEffects/Scene.aep')),'Scene.aep 已存在，另建版本');
   require('./maps.cjs')(dir,m);
 }
 if(ps&&name==='start')ok(!fs.existsSync(local('01_Photoshop/Artwork.psd')),'Artwork.psd 已存在，续作时请打开原稿');
 const ctx={root:dir.replaceAll('\\','/')+'/',plan:m,module:arg||'高品质',rootFile:file};
 const rig=(!ps&&name==='start')?read(local('90_Work/scripts/rig.js')):'';
 return 'var WP='+sourceString(ctx)+';\n'+rig+'\n'+read(file)
}
async function main(){
 ok(['ps','ae'].includes(kind)&&op,'adobe.cjs ps|ae list|schema|inspect|start|split|preview|export|frame|render|call|jsx');
 const {pkg,repo,lib,entry,available}=tools(kind);
 ok(available,'找不到 '+entry+'。请先在独立目录安装 `npm install '+pkg+' @modelcontextprotocol/sdk` 并设置 '+(ps?'WALL_PS_MCP':'WALL_AE_MCP')+'（或直接在宿主中配置 MCP），仓库见 '+repo+' 与 README.md');
 const sdk=path.join(lib,'@modelcontextprotocol/sdk/dist/cjs/client');
 const {Client}=require(path.join(sdk,'index.js')),{StdioClientTransport}=require(path.join(sdk,'stdio.js'));
 const client=new Client({name:'WallpaperAgent',version:'1.0'});
 let env={...process.env};
 if(ps){env.PHOTOSHOP_ALLOWED_DIRS=dir;env.PHOTOSHOP_SCRIPT_TIMEOUT_MS='800000'}
 else {
  if(['start','jsx','render','inspect'].includes(op))env.AE_MCP_ENABLE_EVAL='1';
 }
 if(!['list','schema'].includes(op))ok(project&&fs.existsSync(local('wallpaper.json')),'指定已建项目根目录');
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:[entry],env}));
  if(op==='list'||op==='schema'){
    let result=[],cursor;
    do{let r=await client.listTools(cursor?{cursor}:{});result.push(...r.tools);cursor=r.nextCursor}while(cursor);
    if(op==='schema'){const tool=result.find(t=>t.name===project);ok(tool,'工具不存在');console.log(JSON.stringify(tool,null,2))}
    else console.log(result.map(t=>t.name).join('\n'));
    return;
  }
  let method,args={};
  if(op==='call'){
    method=arg;args=extra?json(local(extra)):{};
  }else if(op==='frame'){
    ok(!ps&&arg&&extra,'ae frame <dir> <compId> 0,1,2');
    const times=extra.split(',').map(Number);ok(times.every(t=>Number.isFinite(t)&&t>=0),'无效时间');
    method='ae_render_frame';args={compNameOrId:/^\d+$/.test(arg)?Number(arg):arg,times,outPath:local('90_Work/Checks/ae_'+Date.now()+'.png').replaceAll('\\','/')};
  }else if(ps&&op==='inspect')method='get_document_info';
  else{
   ok(['start','inspect','jsx',...(ps?['export','split','preview']:['render'])].includes(op),'不支持 '+op);
   const code=op==='inspect'?'var p=app.project,a=[];for(var i=1;i<=p.numItems;i++){var x=p.item(i);if(x instanceof CompItem)a.push([x.name,x.id,x.duration,x.frameRate])}return {file:p.file?p.file.fsName:null,dirty:p.dirty,queue:p.renderQueue.numItems,comps:a};':codeFor(op);
   method=ps?'execute_photoshop_code':'ae_do';
   args=ps?{code}:{operation:'eval.run',args:{code},timeoutMs:800000};
  }
  const response=await client.callTool({name:method,arguments:args},undefined,{timeout:840000});
  let bad=response.isError;
  for(const block of response.content){
   if(block.type!=='text'){console.log(block.type);continue}
   console.log(block.text);
   try{let r=JSON.parse(block.text);if(r.ok===false||r.success===false){
     if(!(ps&&op==='inspect'&&r.result==='No document open'))bad=true
   }}catch{}
  }
  if(bad)process.exitCode=1;
 }finally{await client.close()}
}
main().catch(e=>{console.error(e.message);process.exitCode=1});
