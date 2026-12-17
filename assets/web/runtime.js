'use strict';
const $=id=>document.getElementById(id),el=$('scene'),surface=$('effects'),ctx=surface.getContext('2d');
const gl=el.getContext('webgl2',{alpha:false,antialias:false,depth:false});
const opts={...scene.settings},song=new Audio(),duration=scene.seconds;
const W=scene.width,H=scene.height;
let stopped=false,ready=false,limit=scene.fps,clock=0,last=-1,carry=0;
let mouse=[0,0],inertia=[0,0],fixedView=null,exportHeight=0,exportWidth=0;
if(scene.wav){song.src='data:audio/wav;base64,'+scene.wav;song.loop=true}
function sound(){
 if(!scene.wav)return;
 song.volume=opts.volume/100;
 if(stopped||!opts.volume||document.hidden)song.pause();
 else if(song.paused){if(song.readyState>=1)song.currentTime=clock;song.play().catch(()=>{})}
}
function resize(){
 if(!gl)return;
 const scale=Math.min(devicePixelRatio,2688/innerWidth,1700/innerHeight);
 const w=exportWidth||Math.round(innerWidth*scale),h=exportHeight||Math.round(innerHeight*scale);
 if(el.width!==w||el.height!==h){
   el.width=surface.width=w;el.height=surface.height=h;gl.viewport(0,0,w,h)
 }
}
addEventListener('resize',resize);
addEventListener('pointerdown',sound);
addEventListener('pointermove',e=>mouse=[e.clientX/innerWidth*2-1,e.clientY/innerHeight*2-1]);
addEventListener('pointerout',e=>{if(!e.relatedTarget)mouse=[0,0]});
document.addEventListener('visibilitychange',sound);
window.wallpaperPropertyListener={
 applyUserProperties(properties){for(let k in opts)if(properties[k])opts[k]=properties[k].value;sound()},
 applyGeneralProperties(p){if(p.fps)limit=Math.max(1,Math.min(120,p.fps))},
 setPaused(p){stopped=!!p;last=-1;sound()}
};
const vertex=`#version 300 es
precision highp float;
layout(location=0) in vec2 uv;
uniform vec4 rect,shape;
uniform vec2 pivot,shift,center,scale,tip,bend;
uniform float theta;
out vec2 st;
void main(){
 vec2 q=rect.xy+uv*rect.zw-pivot;
 float k=clamp(dot(q,tip)/max(dot(tip,tip),1.),0.,1.);
 q+=bend*k*k;
 q=mat2(cos(theta),sin(theta),-sin(theta),cos(theta))*q;
 vec2 p=q+pivot+shift;
 gl_Position=vec4((p-center)*scale,0.,1.);st=uv;
}`;
const fragment=`#version 300 es
precision highp float;
uniform float brightness,opacity;
uniform sampler2D img;
in vec2 st;out vec4 color;
void main(){vec4 v=texture(img,st);color=vec4(v.rgb*brightness,v.a)*opacity;}`;
let U={},meshSize=0;
function shader(kind,src){
 let s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);
 if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));return s;
}
async function init(){
 if(!gl)throw Error('请启用 WebGL 2');resize();
 const p=gl.createProgram();gl.attachShader(p,shader(gl.VERTEX_SHADER,vertex));gl.attachShader(p,shader(gl.FRAGMENT_SHADER,fragment));
 gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));gl.useProgram(p);
 for(let n of 'rect pivot shift center scale tip bend theta brightness opacity'.split(' '))U[n]=gl.getUniformLocation(p,n);
 const a=[],b=[],w=72,h=96;
 for(let j=0;j<=h;j++)for(let i=0;i<=w;i++){
  a.push(i/w,j/h);let f=j*(w+1)+i;if(i<w&&j<h)b.push(f,f+1,f+w+1,f+1,f+w+2,f+w+1)
 }
 meshSize=b.length;b.push(0,w,h*(w+1),w,h*(w+1)+w,h*(w+1));
 function buffer(k,x){gl.bindBuffer(k,gl.createBuffer());gl.bufferData(k,x,gl.STATIC_DRAW)}
 buffer(gl.ARRAY_BUFFER,new Float32Array(a));buffer(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(b));
 gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.enable(gl.BLEND);
 for(let l of scene.layers){
  const im=new Image();im.src=l.uri;await im.decode();
  if(Math.max(im.width,im.height)>gl.getParameter(gl.MAX_TEXTURE_SIZE))throw Error(l.id+' 超出纹理上限，请分块');
  l.tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,l.tex);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
  for(let k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);
  gl.generateMipmap(gl.TEXTURE_2D);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  if(gl.getError())throw Error(l.id+' 纹理上传失败');
  delete l.uri;
 }
}
function draw(t){
 if(!fixedView)for(let i=0;i<2;i++)inertia[i]+=(mouse[i]-inertia[i])*.073;
 const v=fixedView||inertia,px=opts.parallax?1:0;
 const world=Math.max(el.width/W,el.height/H)*(1+scene.overscan*px);
 gl.clearColor(.03,.05,.08,1);gl.clear(gl.COLOR_BUFFER_BIT);
 gl.uniform2f(U.center,W/2,H/2);gl.uniform2f(U.scale,2*world/el.width,-2*world/el.height);gl.uniform1f(U.brightness,opts.brightness/100);
 const poses={};
 for(let l of scene.layers){
   if(l.hidden)continue;
   const a=wpPose(l,t,duration,opts),p=l.pivot,tip=l.tip||p;
   let dx=a[0]+px*l.depth*v[0],dy=a[1]+px*l.depth*v[1];poses[l.id]=[dx,dy,a[2],a[3],a[4]];
   gl.bindTexture(gl.TEXTURE_2D,l.tex);gl.blendFunc(gl.ONE,l.add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);
   gl.uniform4f(U.rect,l.x,l.y,l.w,l.h);gl.uniform2fv(U.pivot,p);gl.uniform2f(U.tip,tip[0]-p[0],tip[1]-p[1]);
   gl.uniform2f(U.shift,dx,dy);gl.uniform2f(U.bend,a[3],a[4]);gl.uniform1f(U.theta,a[2]*Math.PI/180);gl.uniform1f(U.opacity,l.opacity);
   let bent=a[3]||a[4];gl.drawElements(gl.TRIANGLES,bent?meshSize:6,gl.UNSIGNED_SHORT,bent?0:meshSize*2);
 }
 ctx.resetTransform();ctx.clearRect(0,0,el.width,el.height);ctx.save();
 ctx.translate(el.width/2,el.height/2);ctx.scale(world,world);ctx.translate(-W/2,-H/2);
 surface.style.filter='brightness('+opts.brightness+'%)';
 effects(ctx,t,duration,W,H,opts,poses);ctx.restore();
}
function tick(now){
 requestAnimationFrame(tick);
 if(stopped||document.hidden){last=-1;return}
 if(last<0){last=now;carry=0;return}
 carry+=Math.min(140,Math.max(0,now-last));last=now;
 const step=1000/limit,n=Math.floor((carry+.4)/step);if(!n)return;
 carry-=n*step;clock=(clock+n/limit)%duration;draw(clock);
}
init().then(()=>{draw(0);ready=true;requestAnimationFrame(tick);sound()}).catch(e=>{
 console.error(e);document.body.classList.add('fallback');$('error').textContent=e.message;
});

