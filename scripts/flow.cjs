#!/usr/bin/env node
'use strict';
const os=require('node:os');
const {fs,path,home,assets,toolRoot,tools,run,ok,read,write,json,hash,probe,rates,inside,resolveScene}=require('./lib.cjs');
const {parseArgs}=require('node:util');
const opt=(type='string')=>({type});
const {positionals:[cmd,project,input],values:flags}=parseArgs({allowPositionals:true,options:{
 title:opt(),brief:opt(),'brief-file':opt(),seconds:opt(),fps:opt(),rain:opt('boolean'),size:opt(),audio:opt(),out:opt(),revision:opt(),silent:opt('boolean'),'frame-hashes':opt('boolean'),help:opt('boolean')
}});
const dir=path.resolve(project||'.'),here=f=>inside(dir,f);
function doctor(){
 const x={node:process.version,toolRoot,ps:tools('ps'),ae:tools('ae')};
 for(let k of ['ffmpeg','ffprobe','python'])try{x[k]=run(k==='python'?(process.env.WALL_PYTHON||k):k,[k==='python'?'--version':'-version']).split('\n')[0].trim()}catch{x[k]=null}
 // Optional dependencies are scoped to the workflows that use them.
 const opt=x.optional={};
 opt.psd2liveRuntime=fs.existsSync(path.join(os.homedir(),'.psd2live','mcp-runtime.json'));
 opt.psd2liveProxy=process.env.WALL_PSD2LIVE_PROXY?fs.existsSync(process.env.WALL_PSD2LIVE_PROXY):false;
 opt.psd2liveDir=process.env.WALL_PSD2LIVE_DIR?fs.existsSync(process.env.WALL_PSD2LIVE_DIR):false;
 try{opt.acemusic=run(process.env.ACEMUSIC_BIN||'acemusic',['--version']).split('\n')[0].trim()}catch{opt.acemusic=null}
 try{opt.rubberband=/\brubberband\b/.test(run('ffmpeg',['-hide_banner','-filters']))}catch{opt.rubberband=null}
 try{
  const probeModules='import importlib.util as u,json;print(json.dumps({m:bool(u.find_spec(m)) for m in ["PIL","numpy","starlette","uvicorn","multipart"]}))';
  opt.pythonModules=JSON.parse(run(process.env.WALL_PYTHON||'python',['-c',probeModules]));
 }catch{opt.pythonModules=null}
 x.aeExe=process.env.AE_MCP_EXE||'auto';
 x.optionalLive2D=Boolean(opt.psd2liveRuntime||opt.psd2liveDir||opt.psd2liveProxy);
 try{x.browserTest=require.resolve(process.env.WALL_PLAYWRIGHT||'playwright-core')}catch{x.browserTest='optional: set WALL_PLAYWRIGHT'}
 x.repos={
  psMcp:'https://github.com/zachshallbetter/adobe-mcp',
  aeMcp:'https://github.com/kumoproductions/mcp-aftereffects',
  psd2live:'https://github.com/tsunehimatoi/psd2live',
  acemusic:'https://github.com/ACE-Music/ACE-Music-V1-Flash',
  mp4Muxer:'https://github.com/Vanilagy/mp4-muxer',
  ffmpegBuilds:'https://github.com/BtbN/FFmpeg-Builds/releases',
  comfyuiOptional:'https://github.com/Comfy-Org/ComfyUI'
 };
 console.log(JSON.stringify(x,null,2))
}
function init(){
 ok(input&&fs.existsSync(input),'请指定原图路径');
 const brief=flags['brief-file']?read(flags['brief-file']):flags.brief;
 ok(brief?.trim(),'请用 --brief 或 --brief-file 提供原话');
 const ext=path.extname(input).toLowerCase(),meta=probe(input).streams[0];
 ok(['.png','.jpg','.jpeg','.webp'].includes(ext)&&['png','mjpeg','webp'].includes(meta.codec_name),'输入为 PNG/JPEG/WebP，其他格式先由 PS 另存副本');
 const w=meta.width,h=meta.height,seconds=+(flags.seconds||32),fps=+(flags.fps||30);
 ok(Number.isInteger(seconds)&&seconds>0&&rates.includes(fps),'时长需整秒，帧率可选 '+rates.join(','));
 ok(!fs.existsSync(dir)||fs.readdirSync(dir).length===0,'目标非空，请使用新项目目录。继续已有项目用 check/build');
 fs.mkdirSync(dir,{recursive:true});
 for(const n of ['00_Input','01_Photoshop','02_Artwork','03_AfterEffects','04_Preview','05_Master','06_WallpaperEngine','90_Work/Checks','90_Work/scripts'])fs.mkdirSync(here(n),{recursive:true});
 let source='00_Input/source'+ext;
 fs.copyFileSync(input,here(source),fs.constants.COPYFILE_EXCL);write(here('00_Input/brief.txt'),brief);
 for(const n of ['rig.js','effects.js'])fs.copyFileSync(path.join(assets,n),here('90_Work/scripts/'+n));
 let sizes=[w>=h?[3840,2160]:[2160,3840]];
 if(w%2===0&&h%2===0&&(w!==sizes[0][0]||h!==sizes[0][1])&&w*h<=3840*2176)sizes.push([w,h]);
 let slider=(text,min,max,value)=>({type:'slider',text,min,max,value});
 const controls={wind:slider('风力',0,130,100),character:slider('人物动态',0,120,100),brightness:slider('画面亮度',70,120,100),parallax:{type:'bool',text:'鼠标视差',value:false}};
 if(flags.rain)controls.rain=slider('雨量',0,150,100);
 let m={version:1,title:flags.title||path.parse(input).name,source,sha256:hash(input),width:w,height:h,seconds,fps,sizes,audio:null,controls,
  layers:[{id:'Plate',file:source,x:0,y:0,depth:0}]};
 write(here('wallpaper.json'),m);
 write(here('90_Work/handoff.md'),'# '+m.title+'\n\n原始要求见 00_Input/brief.txt。原图 '+w+' × '+h+'，哈希见 wallpaper.json。\n\n## 当前阶段\n\n已建项，尚未完成美术验收。\n\n## 画面与约束\n\n- 场景与光源\n- 动作、风向和时序\n- 保持不动的内容\n- 交付目标与已确认版本\n\n## 拆件与责任人\n\n| ID | 负责人 | 文件版本 | 坐标与锚点 | 遮挡与补绘 | 状态 |\n|---|---|---|---|---|---|\n| Plate | 待定 | 输入副本 | 全画布 | 待检查 | 未开工 |\n\n## 验收记录\n\n| 版本 | 参数与起点 | 分辨率与帧率 | 文件与检查证据 | 限制 |\n|---|---|---|---|---|\n\n## 下一步\n\n先检查原画与工程。记录待办、阻塞和交接人。\n');
 console.log(dir,source,w,h,seconds+' s',fps+' fps')
}
function validate(){
 const {m,issue}=resolveScene(dir);
 for(const n of ['rig.js','effects.js'])run(process.execPath,['--check',here('90_Work/scripts/'+n)]);
 for(let msg of issue)console.warn('检查：'+msg);
 if(!m.layers.some(l=>l.motion)&&!m.settings.rain)console.warn('未检测到模板内置运动。若有独立 AE、WebGL 或 PSD2Live 动作，先核对项目专用构建入口，模板 build 不会自动移植。');
 console.log(m.title,m.width+'x'+m.height,m.layers.length+' layers',m.seconds*m.fps+' frames');
 return m;
}
function build(){
 const base=validate(),web=path.join(assets,'web'),asset=f=>read(path.join(web,f));
 let num=1,v;
 do{v='v'+String(num++).padStart(3,'0')}while(['06_WallpaperEngine/'+v,'04_Preview/'+v+'.html','04_Preview/'+v+'.zip','90_Work/'+v+'.json','90_Work/'+v+'_scripts'].some(n=>fs.existsSync(here(n))));
 const dst=here('06_WallpaperEngine/'+v);fs.mkdirSync(dst);
 const raw=json(here('wallpaper.json')),manifest={revision:v,plan:raw,files:{}};
 const reg=n=>{let f=here(n);manifest.files[n]=hash(f);return f};
 const custom=['rig.js','effects.js'].map(n=>read(reg('90_Work/scripts/'+n)));
 // Only the display contract enters the public HTML, never paths, notes, masks or task instructions.
 const pick=(obj,keys)=>Object.fromEntries(keys.split(' ').filter(k=>Object.hasOwn(obj,k)).map(k=>[k,obj[k]]));
 const m=pick(base,'title width height fps seconds sizes settings controls overscan audio');
 m.controls=Object.fromEntries(Object.entries(m.controls).map(([k,v])=>[k,pick(v,'text type value min max')]));
 m.layers=base.layers.map(l=>pick(l,'id x y w h pivot tip opacity depth add motion file mime'));
 for(let l of m.layers){
  if(l.motion)l.motion=pick(l.motion,'control cycles phase wind x y angle bendX bendY');
  l.uri='data:'+l.mime+';base64,'+fs.readFileSync(reg(l.file)).toString('base64');delete l.file}
 if(m.audio)m.wav=fs.readFileSync(reg(m.audio)).toString('base64');
 for(let key of ['source','sha256','audio'])delete m[key];
 const props={};let order=1;
 for(const [k,c] of Object.entries(m.controls)){
  if(k==='character'&&!m.layers.some(l=>l.motion?.control==='character')&&!custom[1].includes('options.character')&&!custom[0].includes('settings.character')&&!raw.customCharacter)continue;
  if(k==='wind'&&!m.controls.rain&&!m.layers.some(l=>l.motion?.wind||l.motion?.control==='wind')&&!raw.customWind)continue;
  if(k==='parallax'&&!m.overscan)continue;
  props[k]={...c,order:order++};
  if(c.type==='slider')Object.assign(props[k],{step:1,editable:true})
 }
 m.controls=props;
 const htmlTitle=m.title.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 const boot=['const scene='+JSON.stringify(m)+';',...custom,asset('runtime.js')];
 const ui=[asset('panel.js'),'/* mp4-muxer 5.2.2\n'+asset('mp4-muxer.LICENSE.txt')+'\n*/\n'+asset('mp4-muxer.js'),asset('encode.js'),asset('studio.js')];
 function html(editor){
  const js=boot.concat(editor?ui:[]).map(s=>'<script>\n'+s.replace(/<\/script/gi,'<\\/script')+'\n</script>').join('\n');
  return asset('page.html').replace(/@@(TITLE|CSS|SCRIPTS)@@/g,(_,k)=>({TITLE:htmlTitle,CSS:editor?asset('studio.css'):'',SCRIPTS:js})[k])
 }
 const dstFile=n=>path.join(dst,n);
 write(dstFile('index.html'),html(false));write(dstFile('preview.html'),html(true));
 write(dstFile('project.json'),{title:m.title,type:'web',file:'index.html',preview:'poster.jpg',general:{properties:props}});
 run('ffmpeg',['-v','error','-n','-i',reg(raw.poster||raw.source),'-vf','scale=960:-2','-frames:v','1','-q:v','2',dstFile('poster.jpg')]);
 fs.copyFileSync(dstFile('preview.html'),here('04_Preview/'+v+'.html'),fs.constants.COPYFILE_EXCL);
 const backup=here('90_Work/'+v+'_scripts');fs.mkdirSync(backup);
 for(const n of ['rig.js','effects.js'])fs.copyFileSync(here('90_Work/scripts/'+n),path.join(backup,n),fs.constants.COPYFILE_EXCL);
 write(here('90_Work/'+v+'.json'),manifest);
 run(process.env.WALL_PYTHON||'python',[path.join(__dirname,'archive.py'),dst,here('04_Preview/'+v+'.zip')]);
 console.log('离线预览和导入包已生成',v,dst)
}
function audit(){
 ok(/^v\d+$/.test(input),'指定构建版本，如 v001');
 const snapshot=json(here('90_Work/'+input+'.json')),bad=[];
 if(JSON.stringify(snapshot.plan)!==JSON.stringify(json(here('wallpaper.json'))))bad.push('wallpaper.json');
 for(const [n,expected] of Object.entries({...snapshot.files,[snapshot.plan.source]:snapshot.plan.sha256})){
  const f=here(n);
  if(!fs.existsSync(f)||hash(f)!==expected)bad.push(n);
 }
 ok(!bad.length,'以下输入与 '+input+' 构建时不一致，请核对后重新构建或恢复对应版本：'+bad.join(', '));
 console.log(input,'工程清单和输入文件与构建记录一致');
}
function dims(){let size=(flags.size||'').split('x').map(Number);ok(size.length===2&&size.every(x=>Number.isInteger(x)&&x>=16&&x%2===0),'需要 --size 3840x2160 或其他偶数宽高');return size}
function encode(){
 const m=resolveScene(dir).m,[w,h]=dims(),fps=+(flags.fps||m.fps);
 ok(input&&flags.out,'指定母版和 --out，均为项目内相对路径');
 const original=here(input),v=probe(original).streams.find(s=>s.codec_type==='video');
 ok(v&&+v.nb_frames===m.seconds*fps&&Math.abs(+v.duration-m.seconds)<.001,'母版帧数或时长不符。若需更高帧率请重新渲染，不能复制帧');
 if(w>v.width||h>v.height)console.warn('包含放大，原始分辨率为',v.width,v.height);
 const args=['-v','error','-n','-i',original];
 if(m.audio&&!m.settings.volume)flags.silent=true;
 if(!flags.silent&&m.audio)args.push('-i',here(m.audio));
 args.push('-map','0:v:0');
 if(flags.silent)args.push('-an');else args.push('-map',m.audio?'1:a:0':'0:a:0?','-c:a','aac','-b:a','192k');
 if(!flags.silent&&m.audio)args.push('-af','volume='+(m.settings.volume/100));
 args.push('-map_metadata','-1','-write_tmcd','0','-vf','scale='+w+':'+h+':force_original_aspect_ratio=increase:flags=lanczos,crop='+w+':'+h+',setsar=1,format=yuv420p','-c:v','libx264','-crf','14','-preset','fast','-movflags','+faststart',here(flags.out));
 run('ffmpeg',args,{stdio:'inherit'});verify(flags.out)
}
function verify(file){
 if(flags.revision)ok(/^v\d+$/.test(flags.revision),'检查版本号');
 if(flags.audio)ok(['on','off'].includes(flags.audio),'--audio on 或 off');
 const m=flags.revision?json(here('90_Work/'+flags.revision+'.json')).plan:json(here('wallpaper.json')),fps=+(flags.fps||m.fps),[w,h]=dims(),f=here(file),a=probe(f).streams;
 const v=a.find(s=>s.codec_type==='video'),audio=a.find(s=>s.codec_type==='audio');
 ok(v&&v.width===w&&v.height===h,'视频尺寸不符');
 const [p,q]=v.avg_frame_rate.split('/').map(Number);ok(p/q===fps&&Math.abs(+v.duration-m.seconds)<.001,'帧率或时长错误');
 const n=fps*m.seconds;
 const pts=run('ffprobe',['-v','error','-select_streams','v:0','-show_entries','frame=best_effort_timestamp_time','-of','csv=p=0',f])
 .trim().split(/\r?\n/).map(s=>s.split(',')[0]).filter(s=>/^-?\d+(\.\d+)?$/.test(s)).map(Number);
 ok(pts.length===n&&pts.every((x,i)=>Math.abs(x-i/fps)<.0001),'缺帧或帧时间不符 '+pts.length+'/'+n);
 if(flags.silent||flags.audio==='off')ok(!audio,'意外音轨');
 if(flags.audio==='on'||(!flags.silent&&!flags.audio&&m.audio))ok(audio,'缺少音轨');
 if(audio)ok(Math.abs(+audio.duration-m.seconds)<.05,'音频时长不符');
 const name=path.basename(f).replace(/[^a-zA-Z0-9_-]/g,'_')+'-'+Date.now();
 const dir=here('90_Work/Checks/'+name);fs.mkdirSync(dir);
 const b=run('ffmpeg',['-v','error','-i',f,'-vf','scale=192:108:flags=area,format=gray','-f','rawvideo','-'],{encoding:null,maxBuffer:Math.max(1048576,n*192*108+50000)});
 const pixels=192*108;ok(b.length===pixels*n,'解码帧数错误');
 let delta=(i,j)=>{let d=0;for(let k=0;k<pixels;k++)d+=Math.abs(b[i*pixels+k]-b[j*pixels+k]);return d/pixels};
 const ds=Array.from({length:n-1},(_,i)=>delta(i,i+1)).sort((a,b)=>a-b);
 const summary={file,revision:flags.revision||null,width:w,height:h,fps,frames:n,seconds:m.seconds,audio:audio?.codec_name||null,seam:delta(0,n-1),median:ds[Math.floor(ds.length/2)],max:ds.at(-1)};
 if(flags['frame-hashes']){
  const rows=run('ffmpeg',['-v','error','-i',f,'-map','0:v:0','-fps_mode','passthrough','-f','framehash','-hash','sha256','-'])
   .split(/\r?\n/).filter(s=>/^\s*\d+\s*,/.test(s)).map(s=>s.split(',').at(-1).trim());
  ok(rows.length===n&&rows.every(s=>/^[0-9a-f]{64}$/i.test(s)),'逐帧哈希数量或格式异常');
  const repeated=[];
  for(let i=1;i<n;i++)if(rows[i]===rows[i-1])repeated.push(i);
  summary.decodedFrames={unique:new Set(rows).size,repeatedAfterPrevious:repeated,sameFirstAndLast:rows[0]===rows.at(-1)};
  if(repeated.length)console.warn('有 '+repeated.length+' 帧与前帧逐像素相同。见 qa.json 的零基帧号，核实停顿或重复帧。');
 }
 const frames=[0,1,Math.floor(n*.25),Math.floor(n*.5),Math.floor(n*.75),n-2,n-1];
 run('ffmpeg',['-v','error','-i',f,'-vf','select='+frames.map(i=>'eq(n\\,'+i+')').join('+')+',scale=480:-2,tile=2x4:nb_frames=7:padding=2','-frames:v','1',path.join(dir,'frames.png')]);
 write(path.join(dir,'qa.json'),summary);console.log(summary,dir)
}
try{
 if(cmd==='doctor')doctor();
 else if(!project||flags.help)console.log('flow.cjs doctor | init <dir> <image> --brief "..." | check <dir> | build <dir> | audit <dir> <v001> | encode <dir> <master> --out <file> --size WxH | verify <dir> <video> --size WxH [--fps N] [--audio on|off] [--revision v001] [--frame-hashes]');
 else if(cmd==='init')init();else if(cmd==='check')validate();else if(cmd==='audit')audit();else if(cmd==='build')build();
 else if(cmd==='verify')verify(input);else if(cmd==='encode')encode();else throw Error('未知操作 '+cmd);
}catch(e){console.error(e.message);process.exitCode=1}
