#!/usr/bin/env node
// Local project tests. Run only against HTML built from reviewed project scripts.
const {fs,path,inside,ok,json,write,rates,run,probe}=require('./lib.cjs');
const {pathToFileURL}=require('node:url'),{parseArgs}=require('node:util');
const {positionals:[project,rev],values:o}=parseArgs({allowPositionals:true,options:{
 movie:{type:'boolean'},fps:{type:'string'},size:{type:'string'},at:{type:'string'},settings:{type:'string'},silent:{type:'boolean'}
}});
(async()=>{
 const root=path.resolve(project);ok(/^v\d+$/.test(rev),'指定 build 产生的版本，如 v001');
 const here=f=>inside(root,f),folder=here('06_WallpaperEngine/'+rev);
 const props=json(path.join(folder,'project.json')).general.properties;
 const spec=json(here('90_Work/'+rev+'.json')).plan,updates=o.settings?json(here(o.settings)):{};
 const fps=Number(o.fps||spec.fps),at=Number(o.at||0),size=o.size||spec.sizes[0].join('x'),index=spec.sizes.findIndex(a=>a.join('x')===size);
 ok(index>=0&&rates.includes(fps)&&at>=0&&at<spec.seconds,'帧率、尺寸或时间超出范围');
 const key=rev+'-'+Date.now(),dir=here('90_Work/Checks/'+key);fs.mkdirSync(dir);
 const localModule=here('90_Work/scripts/node_modules/playwright-core');
 const {chromium}=require(process.env.WALL_PLAYWRIGHT||(fs.existsSync(localModule)?localModule:'playwright-core'));
 let exe=process.env.WALL_BROWSER;
 if(!exe&&process.platform==='win32')exe=['C:/Program Files/Google/Chrome/Application/chrome.exe','C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'].find(f=>fs.existsSync(f));
 const browser=await chromium.launch({headless:true,executablePath:exe,args:['--enable-gpu','--enable-unsafe-swiftshader']});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:800},acceptDownloads:true,offline:true}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('外部请求 '+r.url())});
  async function open(f){
   await page.goto(pathToFileURL(f).href);
   await page.waitForFunction(()=>document.body.classList.contains('fallback')||(typeof ready!=='undefined'&&ready),null,{timeout:60000});
   ok(await page.evaluate(()=>ready&&gl.getError()===0),'加载失败 '+await page.textContent('#error'))
  }
  await open(path.join(folder,'index.html'));
  ok(await page.locator('#mix').count()===0,'壁纸入口不应含面板');
  await page.evaluate(()=>{
   wallpaperPropertyListener.setPaused(true);
   wallpaperPropertyListener.applyUserProperties(Object.fromEntries(Object.entries(scene.controls).map(([k,s])=>[k,{value:
     k==='parallax'?true:['rain','volume'].includes(k)?0:
     k==='wind'||scene.layers.some(l=>l.motion?.control===k)?s.max:s.value}])));
  });
  for(const [n,t,view] of [['left',.23,[-1,1]],['right',.72,[1,-1]],['plate',0,[0,0]]]){
   await page.evaluate(([n,t,v])=>{
    fixedView=v;
    if(n==='plate'){scene.layers.forEach((l,i)=>l.hidden=i>0);opts.parallax=false}
    draw(t*duration);
    if(n==='plate')ctx.clearRect(0,0,surface.width,surface.height);
   },[n,t,view]);await page.screenshot({path:path.join(dir,n+'.png')})
  }
  await open(here('04_Preview/'+rev+'.html'));
  for(let [k,v] of Object.entries(updates)){
   const s=props[k];ok(s&&((s.type==='bool'&&typeof v==='boolean')||(s.type==='slider'&&Number.isInteger(v)&&v>=s.min&&v<=s.max)),'无效设置 '+k);
   await page.locator('#param-'+k).evaluate((e,x)=>{if(e.type==='checkbox')e.checked=x;else e.value=x;e.dispatchEvent(new Event('input'))},v);
  }
  await page.selectOption('#liveFps',String(fps));await page.click('#openExport');await page.selectOption('#size',String(index));
  await page.locator('#phase').evaluate((e,x)=>{e.value=Math.round(x*1000);e.dispatchEvent(new Event('input'))},at);
  if(o.silent&&await page.isVisible('#includeAudio')&&await page.isEnabled('#includeAudio'))await page.uncheck('#includeAudio');
  await page.screenshot({path:path.join(dir,'settings.png')});
  async function save(file){
   const done=page.waitForEvent('download',{timeout:1800000});
   const failed=page.waitForSelector('#status.error',{timeout:1800000}).then(async()=>{throw Error(await page.textContent('#status'))});
   await page.click('#save');
   const dl=await Promise.race([done,failed]);await dl.saveAs(file);
   ok(fs.statSync(file).size>0,'下载为空');console.log(file)
  }
  await page.click('#imageTab');await save(path.join(dir,'still.png'));
  const still=probe(path.join(dir,'still.png')).streams[0];
  ok(still.codec_name==='png'&&still.width+'x'+still.height===size,'静帧尺寸错误');
  const video='04_Preview/'+key+'-'+fps+'fps.mp4';
  if(o.movie){await page.click('#videoTab');await save(here(video))}
  await page.click('#back');
  const state=await page.evaluate(()=>({settings:opts,playing:!stopped,webgl:gl.getError()}));
  ok(state.playing&&state.webgl===0&&!errors.length,'异常 '+errors.join(';'));
  const audio=spec.audio&&state.settings.volume&&!o.silent?'on':'off';
  write(path.join(dir,'browser.json'),{rev,fps,at,size,movie:o.movie?video:null,silent:!!o.silent,...state});console.log('检查文件',dir);
  if(o.movie)run(process.execPath,[path.join(__dirname,'flow.cjs'),'verify',root,video,'--revision',rev,'--size',size,'--fps',String(fps),'--audio',audio],{stdio:'inherit'})
 }finally{await browser.close()}
})().catch(e=>{console.error(e.message);process.exitCode=1});
