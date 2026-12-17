const mix=document.createElement('aside');mix.id='mix';
mix.innerHTML='<header><h1></h1><button title="收起" id="close">×</button></header><div id="sliders"></div><div id="note"></div><footer><button id="reset">恢复默认</button><button id="full">全屏欣赏</button></footer>';
document.body.append(mix);mix.querySelector('h1').textContent=scene.title;
const openBtn=document.createElement('button');openBtn.textContent='调节';openBtn.id='open';openBtn.hidden=true;document.body.append(openBtn);
function flip(){mix.hidden=!mix.hidden;openBtn.hidden=!mix.hidden||!!document.fullscreenElement}
$('close').onclick=flip;openBtn.onclick=flip;
$('full').onclick=async()=>{if(!document.fullscreenElement)await document.documentElement.requestFullscreen();if(!mix.hidden)flip()};
document.addEventListener('fullscreenchange',()=>openBtn.hidden=!mix.hidden||!!document.fullscreenElement);
window.onkeydown=e=>{if(e.key.toLowerCase()==='h')flip()};
const widgets={};
for(let [k,s] of Object.entries(scene.controls)){
 const row=document.createElement('label'),v=document.createElement('span'),x=document.createElement('input'),toggle=s.type==='bool';
 x.id='param-'+k;row.htmlFor=x.id;row.textContent=s.text;row.append(v);
 x.type=toggle?'checkbox':'range';$('sliders').append(row);
 if(toggle)row.append(x);else{x.min=s.min;x.max=s.max;x.step=1;$('sliders').append(x)}
 const sync=()=>{if(toggle)x.checked=opts[k];else{x.value=opts[k];v.textContent=opts[k]+'%'}};
 widgets[k]=sync;x.oninput=()=>{opts[k]=toggle?x.checked:+x.value;sync();sound()};sync();
}
$('note').textContent=(scene.wav?'轻点画面开启声音 · ':'')+'按 H 隐藏或显示面板';
$('reset').onclick=()=>{Object.assign(opts,scene.settings);for(let sync of Object.values(widgets))sync();sound()};
