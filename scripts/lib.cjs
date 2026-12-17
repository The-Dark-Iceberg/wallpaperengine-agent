'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),{spawnSync}=require('node:child_process');
const home=path.resolve(__dirname,'..'),assets=path.join(home,'assets'),toolRoot=path.resolve(process.env.WALL_TOOLS||path.join(home,'../..'));
const rates=[24,25,30,50,60];
function ok(x,msg){if(!x)throw Error(msg)}
function run(cmd,args,opt={}){
 const r=spawnSync(cmd,args,{windowsHide:true,maxBuffer:128*1024*1024,encoding:'utf8',...opt});
 if(r.error)throw r.error;
 ok(r.status===0,cmd+' '+(r.stderr||r.stdout||'failed').toString().slice(-1800));return r.stdout;
}
function read(file){return fs.readFileSync(file,'utf8').replace(/^\uFEFF/,'')}
function json(file){return JSON.parse(read(file))}
function write(file,data){fs.writeFileSync(file,typeof data==='string'?data:JSON.stringify(data,null,2)+'\n',{flag:'wx'})}
function hash(file){return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}
function inside(dir,f){
 ok(typeof f==='string'&&f&&!path.isAbsolute(f),'需提供项目内相对路径 '+f);
 const p=path.resolve(dir,f),contains=(a,b)=>{const rel=path.relative(a,b);return rel!==''&&!path.isAbsolute(rel)&&!rel.split(path.sep).includes('..')};
 ok(contains(dir,p),'路径越界 '+f);
 let ancestor=p;while(!fs.existsSync(ancestor))ancestor=path.dirname(ancestor);
 const base=fs.realpathSync(dir);const real=fs.realpathSync(ancestor);
 ok(base===real||contains(base,real),'链接指向项目外 '+f);return p;
}
function probe(f){return JSON.parse(run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',f]))}
function tools(kind){
 const ps=kind==='ps';
 const appDir=path.resolve(ps?(process.env.WALL_PS_MCP||path.join(toolRoot,'ps-agent/adobe-mcp-photoshop')):(process.env.WALL_AE_MCP||path.join(toolRoot,'ae-agent/mcp/mcp-aftereffects')));
 const lib=path.join(appDir,'node_modules');
 const pkg=ps?'adobe-mcp-photoshop':'@kumoproductions/mcp-aftereffects';
 const repo=ps?'https://github.com/zachshallbetter/adobe-mcp':'https://github.com/kumoproductions/mcp-aftereffects';
 const entry=path.join(lib,ps?'adobe-mcp-photoshop/src/index.js':'@kumoproductions/mcp-aftereffects/dist/index.js');
 return {pkg,repo,lib,entry,available:fs.existsSync(entry)&&fs.existsSync(path.join(lib,'@modelcontextprotocol/sdk'))}
}
function resolveScene(dir){
 const raw=json(inside(dir,'wallpaper.json')),m=structuredClone(raw),issue=[];
 ok(m.version===1&&m.title&&typeof m.title==='string','缺少项目名称或版本');
 const source=inside(dir,m.source);ok(hash(source)===m.sha256,'原始素材与建项时不一致，请另建版本');
 const meta=probe(source).streams[0];ok(meta.width===m.width&&meta.height===m.height,'原图和工程尺寸不一致');
 ok(Number.isInteger(m.seconds)&&m.seconds>=1&&rates.includes(m.fps),'检查秒数和帧率');
 ok(Array.isArray(m.sizes)&&m.sizes.length,'请提供至少一种导出尺寸');
 for(let size of m.sizes){
  ok(Array.isArray(size)&&size.length===2&&size.every(v=>Number.isInteger(v)&&v>=16&&v%2===0),'输出尺寸需要偶数宽高');
  if(Math.max(size[0]/m.width,size[1]/m.height)>1.00001)issue.push(size.join('×')+' 需要放大原图，注明真实细节上限');
  if(Math.abs(size[0]/size[1]-m.width/m.height)>.025)issue.push(size.join('×')+' 会居中裁边，检查人物和重要信息');
 }
 ok(Array.isArray(m.layers)&&m.layers.length>0,'缺少图层');
 const names=new Set(),files=new Set(),pair=v=>Array.isArray(v)&&v.length===2&&v.every(Number.isFinite);
 let maxDepth=0;
 m.settings={wind:100,brightness:100,rain:0,volume:0,parallax:false};
 for(let [k,c] of Object.entries(m.controls)){
  ok(/^[a-z][a-z0-9_]*$/.test(k)&&!Object.hasOwn(Object.prototype,k)&&c.text,'无效控制项 '+k);
  if(c.type==='bool')ok(typeof c.value==='boolean','布尔值错误 '+k);
  else ok(c.type==='slider'&&[c.min,c.max,c.value].every(Number.isFinite)&&c.min<=c.value&&c.value<=c.max&&c.max>c.min,'范围错误 '+k);
  m.settings[k]=c.value;
 }
 ok(m.settings.volume>=0&&m.settings.volume<=100&&(!m.controls.volume||(m.controls.volume.max<=100&&m.controls.volume.min>=0)),'音量应在 0 到 100 之间');
 if(m.audio){
  ok(m.controls.volume?.type==='slider','有声音文件时需要 volume 滑杆');const a=probe(inside(dir,m.audio)).streams[0];
  ok(a.codec_name==='pcm_s16le'&&+a.sample_rate===48000&&a.channels===2&&Math.abs(+a.duration-m.seconds)<.5/48000,'请准备与画面同长的 48 kHz 双声道 PCM16 WAV');
 }else {m.settings.volume=0;delete m.controls.volume}
 for(const [i,l] of m.layers.entries()){
  ok(/^[A-Za-z][A-Za-z0-9_-]*$/.test(l.id)&&!names.has(l.id.toLowerCase()),'图层 ID 错误或重复 '+l.id);names.add(l.id.toLowerCase());
  let file=inside(dir,l.file),a=probe(file).streams[0];
  ok(['png','mjpeg','webp'].includes(a.codec_name),'请使用 PNG、JPEG 或 WebP');
  l.mime={png:'image/png',mjpeg:'image/jpeg',webp:'image/webp'}[a.codec_name];
  l.w=a.width;l.h=a.height;l.x??=0;l.y??=0;l.opacity??=1;l.depth??=0;l.pivot??=[l.x+l.w/2,l.y+l.h/2];
  ok(pair(l.pivot)&&[l.x,l.y,l.opacity,l.depth].every(Number.isFinite)&&l.opacity>=0&&l.opacity<=1,'检查图层坐标和透明度 '+l.id);
  ok(!l.tip||pair(l.tip),'检查端点坐标 '+l.id);
  if(files.has(file))issue.push(l.id+' 复用了其他图层的素材，确认没有重复轮廓');files.add(file);
  maxDepth=Math.max(maxDepth,Math.abs(l.depth));
  if(i===0){
   if(m.layers.length>1&&a.width===m.width&&a.height===m.height){
    const digest=f=>run('ffmpeg',['-v','error','-i',f,'-frames:v','1','-pix_fmt','rgba','-f','hash','-hash','sha256','-']).trim();
    if(hash(file)===m.sha256||digest(source)===digest(file))issue.push('底层像素与原图相同。若上层人物来自该图，须先补齐空景并检查残影');
   }
   if(l.x>0||l.y>0||l.x+l.w<m.width||l.y+l.h<m.height||l.opacity<1||l.motion)issue.push('最底层可能露边，请检查完整覆盖范围');
  }else if(!/^(rgba|bgra|yuva|gbrap|ya|pal)/.test(a.pix_fmt)&&!l.add)issue.push(l.id+' 未检测到透明通道，检查遮挡');
  if(l.motion){
   const q=l.motion;
   ok(Number.isInteger(q.cycles??1)&&(q.cycles??1)>0,'cycles 应为正整数，避免循环跳变');
   for(let k of ['angle','x','y','phase','bendX','bendY'])ok(q[k]===undefined||Number.isFinite(q[k]),'非法运动值 '+k);
   if(q.control)ok(m.controls[q.control]?.type==='slider','运动控制项不存在 '+q.control);
   if(q.bendX||q.bendY)ok(l.tip&&Math.hypot(l.pivot[0]-l.tip[0],l.pivot[1]-l.tip[1])>0,'弯曲需要不同的 pivot 与 tip');
  }
 }
 ok(2*maxDepth<Math.min(m.width,m.height),'视差超出画布');
 m.overscan=maxDepth?1/(1-2*maxDepth/Math.min(m.width,m.height))-1+.002:0;
 return {m,issue};
}
module.exports={fs,path,home,assets,toolRoot,tools,run,ok,read,write,json,hash,probe,rates,inside,resolveScene};
