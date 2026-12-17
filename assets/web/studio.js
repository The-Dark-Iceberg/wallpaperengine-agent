'use strict';
(()=>{
const rates=[24,25,30,50,60];
const icon=d=>'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+d+'"/></svg>';
const down=icon('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5');
$('close').insertAdjacentHTML('beforebegin','<select id="liveFps" title="预览和导出帧率" aria-label="预览和导出帧率">'+rates.map(n=>'<option value="'+n+'">'+n+' fps</option>').join('')+'</select>');
mix.insertAdjacentHTML('beforeend','<button id="openExport" disabled>'+down+'导出下载</button>');
let studio=document.createElement('aside');studio.id='studio';studio.hidden=true;studio.setAttribute('aria-label','导出壁纸');
studio.innerHTML=`
<header><button id="back" title="返回调节" aria-label="返回调节">${icon('M20 12H4m7-7-7 7 7 7')}</button><h2>导出壁纸</h2><span id="badge">高清</span></header>
<fieldset id="choices">
<div class="segments" role="group" aria-label="导出格式"><button id="videoTab" aria-pressed="true">动态视频</button><button id="imageTab" aria-pressed="false">静态图片</button></div>
<label class="row" for="size">画幅<select id="size">${scene.sizes.map(([w,h],i)=>'<option value="'+i+'">'+w+' × '+h+(i===0?'　默认':'')+'</option>').join('')}</select></label>
<div id="movieControls">
<div class="row"><span>帧率</span><span id="frameCount" class="hint"></span></div>
<div class="segments" id="fps" role="group" aria-label="导出帧率">${rates.map(n=>'<button data-fps="'+n+'" aria-label="'+n+' fps">'+n+'</button>').join('')}</div>
</div>
<label for="phase" class="row"><span id="phaseTitle">起始画面</span><output id="time"></output></label>
<input type="range" id="phase" min="0" max="${duration*1000-1}" step="1" value="0">
<label class="row" id="audioRow"><span id="audioLabel">包含声音</span><input type="checkbox" id="includeAudio" checked></label>
<div id="viewNote" hidden>鼠标视差将固定在当前视角。</div>
</fieldset>
<div id="summary"></div>
<button id="save"></button>
<div id="process" hidden>
 <div class="row"><span id="processTitle"></span><span id="percent"></span></div>
 <progress id="progress" aria-label="导出进度"></progress>
 <button id="abort">取消导出</button>
</div>
<div id="status" role="status" aria-live="polite"></div>
<a id="again" hidden>重新下载</a>`;
document.body.append(studio);
let includeSound=true,movie=true,busy=null,phase=0,saved=null,wasStopped=false,priorAudio=false,entry=0;
const buttons=Array.from($('fps').children);
function selectedRate(n){
 limit=Number(n);$('liveFps').value=String(n);
 buttons.forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.fps===limit)));
 $('frameCount').textContent=limit+' fps · '+limit*duration+' 帧';
}
function enable(){
 if(ready){$('openExport').disabled=false;return}
 if(document.body.classList.contains('fallback')){$('openExport').textContent='请开启 WebGL 2 后刷新';return}
 requestAnimationFrame(enable);
}
enable();selectedRate(scene.fps);
$('liveFps').onchange=e=>selectedRate(e.target.value);
$('reset').addEventListener('click',()=>{selectedRate(scene.fps);includeSound=true;$('size').value='0'});
const kb=window.onkeydown;
window.onkeydown=e=>{
 if(studio.hidden)return kb(e);
 if(e.key==='Escape'&&!busy&&!document.fullscreenElement)back();
 if(busy||!['ArrowLeft','ArrowRight'].includes(e.key)||e.target!==$('phase'))return;
 e.preventDefault();phase=(phase+(e.key==='ArrowLeft'?-1:1)/limit+duration)%duration;position();invalidate();show();
};
function invalidate(){
 if(saved){URL.revokeObjectURL(saved);saved=null}
 $('again').hidden=true;$('again').removeAttribute('href');$('status').textContent='';$('status').className='';
}
function format(t){
 const n=Math.floor(t*1000+1e-6);return String(Math.floor(n/1000)).padStart(2,'0')+'.'+String(n%1000).padStart(3,'0')+' 秒';
}
function position(){
 $('phase').value=String(Math.min(duration*1000-1,Math.round(phase*1000)));
 $('time').textContent=format(phase);
}
function show(){
 [exportWidth,exportHeight]=scene.sizes[+$('size').value];resize();draw(phase);
}
function describe(){
 $('movieControls').hidden=!movie;
 $('audioRow').hidden=!movie||!scene.wav;
 $('videoTab').setAttribute('aria-pressed',String(movie));$('imageTab').setAttribute('aria-pressed',String(!movie));
 $('phaseTitle').textContent=movie?'起始画面':'当前画面';
 $('includeAudio').disabled=!opts.volume;$('includeAudio').checked=!!opts.volume&&includeSound;
 $('audioLabel').textContent=opts.volume?'包含声音 · '+opts.volume+'%':'声音音量为 0%';
 $('viewNote').hidden=!opts.parallax;
 const audio=opts.volume&&$('includeAudio').checked;
 $('summary').textContent=movie?'MP4 · '+duration+' 秒循环 · '+limit+' fps · '+(audio?'立体声':'无声'):'PNG · 无损图片 · '+scene.sizes[+$('size').value].join(' × ');
 $('save').innerHTML=down+(movie?'下载视频':'下载图片');
}
function enter(){
 if(!ready||busy)return;
 invalidate();wasStopped=stopped;priorAudio=!song.paused;
 stopped=true;sound();phase=clock;entry=phase;
 fixedView=opts.parallax?inertia.slice():[0,0];
 mix.hidden=true;openBtn.hidden=true;studio.hidden=false;
 document.body.classList.add('framing');
 position();describe();show();studio.scrollTop=0;
}
function back(){
 if(busy)return;
 invalidate();studio.hidden=true;mix.hidden=false;
 document.body.classList.remove('framing');fixedView=null;exportHeight=exportWidth=0;
 clock=phase;last=-1;resize();draw(clock);stopped=wasStopped;
 if(Math.abs(entry-phase)>.001&&song.readyState>=1)song.currentTime=phase;
 if(priorAudio||opts.volume)sound();
}
$('openExport').onclick=enter;$('back').onclick=back;
$('size').onchange=()=>{invalidate();describe();show()};
$('includeAudio').onchange=()=>{includeSound=$('includeAudio').checked;invalidate();describe()};
$('phase').oninput=e=>{phase=+e.target.value/1000;position();invalidate();show()};
for(let b of buttons)b.onclick=()=>{selectedRate(+b.dataset.fps);invalidate();describe()};
for(let id of ['videoTab','imageTab'])$(id).onclick=()=>{movie=id==='videoTab';invalidate();describe()};
function lock(v){
 $('choices').disabled=$('back').disabled=v;
 $('save').hidden=v;$('process').hidden=!v;
 $('abort').disabled=false;$('abort').textContent='取消导出';
}
$('abort').onclick=()=>{busy?.abort();$('abort').disabled=true;$('abort').textContent='正在取消…'};
$('save').onclick=async()=>{
 if(busy)return;
 invalidate();busy=new AbortController();lock(true);
 const h=exportHeight;
 const progress=(done,total,label)=>{
   $('progress').max=total;$('progress').value=done;
   $('processTitle').textContent=label;
   $('percent').textContent=Math.floor(100*done/total)+'%';
 };
 progress(0,1,'正在生成图片');
 const volume=opts.volume&&$('includeAudio').checked?opts.volume/100:0;
 const opts4k={height:h,start:phase,fps:limit,volume,signal:busy.signal,progress};
 try{
   const blob=movie?await wallExport.movie(opts4k):await wallExport.still(opts4k);
   if(busy.signal.aborted)return;
   const name='Wallpaper_'+exportWidth+'x'+h+(movie?'_'+limit+'fps': '')+'_'+new Date().toISOString().slice(0,19).replace(/[-:T]/g,'')+(movie?'.mp4':'.png');
   saved=URL.createObjectURL(blob);const link=$('again');link.href=saved;link.download=name;link.hidden=false;
   $('status').textContent='已生成 '+(blob.size/1048576).toFixed(1)+' MB 文件。下载未开始时，可点击下方按钮。';
   link.click();
 }catch(err){
   if(busy.signal.aborted){$('status').textContent='已取消。当前设置和画面已保留。'}
   else{$('status').className='error';$('status').textContent=err.message||'导出失败，请重试。';console.error(err)}
 }finally{
   busy=null;lock(false);show();studio.scrollTop=studio.scrollHeight;
 }
};
})();
