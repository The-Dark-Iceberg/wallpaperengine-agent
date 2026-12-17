// One deterministic animation cycle from the selected phase. No screen capture.
'use strict';
const wallExport=(()=>{
const seconds=scene.seconds,rate=48000,channels=2;
const yieldTask=()=>new Promise(resolve=>setTimeout(resolve,0));
let audioSource=null;
function check(signal){
 if(signal.aborted)throw new DOMException('已取消','AbortError');
 if(gl.isContextLost()||gl.drawingBufferWidth!==exportWidth||gl.drawingBufferHeight!==exportHeight)
  throw Error('无法分配导出画布。请释放显存并刷新页面。');
}
function pixels(h){
 const out=document.createElement('canvas');out.width=exportWidth;out.height=h;
 const ctx=out.getContext('2d',{alpha:false});
 if(!ctx)throw Error('无法创建导出画布');
 return {out,render(t){
   draw(t);
   ctx.drawImage(el,0,0);
   {
     if(opts.brightness!==100)ctx.filter='brightness('+opts.brightness+'%)';
     ctx.drawImage(surface,0,0);ctx.filter='none';
   }
 },free(){out.width=out.height=1}};
}
async function still({start,height,signal}){
 check(signal);
 const canvas=pixels(height);
 try{
   canvas.render(start);
   const blob=await new Promise(resolve=>canvas.out.toBlob(resolve,'image/png'));
   check(signal);
   if(!blob)throw Error('无法保存 PNG，请释放内存后重试');
   return blob;
 }finally{canvas.free()}
}
// Mux to immutable blocks. Only the index at the beginning is patched at finalization.
function destination(){
 let parts=[],end=0;
 const target=new Mp4Muxer.StreamTarget({chunked:true,chunkSize:4194304,onData(data,pos){
   if(pos>end)parts.push(new Blob([new Uint8Array(pos-end)]));
   if(pos<end){
     const before=new Blob(parts);
     parts=[before.slice(0,pos),new Blob([data]),before.slice(pos+data.length)];
   }else parts.push(new Blob([data]));
   end=Math.max(end,pos+data.length);
 }});
 return {target,finish(){return new Blob(parts,{type:'video/mp4'})}};
}
async function source(){
 if(audioSource)return audioSource;
 let bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(scene.wav):Uint8Array.from(atob(scene.wav),x=>x.charCodeAt(0));
 let ac=new OfflineAudioContext(channels,1,rate);
 let buffer=await ac.decodeAudioData(bytes.buffer);
 if(buffer.numberOfChannels!==2||buffer.length!==rate*seconds)throw Error('音轨长度不符');
 audioSource=[buffer.getChannelData(0),buffer.getChannelData(1)];
 return audioSource;
}
async function audio(start,volume,signal){
 const cfg={codec:'mp4a.40.2',numberOfChannels:channels,sampleRate:rate,bitrate:192000};
 if(!window.AudioEncoder||!(await AudioEncoder.isConfigSupported(cfg)).supported)
   throw Error('浏览器不支持 AAC 音频，请关闭「包含声音」或用 Chrome 打开。');
 const pcm=await source(),n=1024,packets=[],offset=Math.round(start*rate);
 let error,first;
 const enc=new AudioEncoder({output(chunk,meta){
   if(meta?.decoderConfig&&!first)first=meta;
   const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);packets.push(data);
 },error:e=>error=e});
 // Warm up the encoder with the tail of the same cycle to avoid silence at the seam.
 const warm=4,count=Math.ceil(seconds*rate/n);
 try{
  enc.configure(cfg);
  for(let k=0;k<count+warm;k+=8){
   check(signal);if(error)throw error;
   const frames=Math.min(8,count+warm-k)*n,buf=new Float32Array(frames*2);
   for(let i=0;i<frames;i++){
    const j=(offset+(k-warm)*n+rate*seconds+i)%(rate*seconds);
    buf[i]=pcm[0][j]*volume;buf[frames+i]=pcm[1][j]*volume;
   }
   let block=new AudioData({format:'f32-planar',numberOfFrames:frames,numberOfChannels:2,sampleRate:rate,timestamp:Math.round(k*n*1e6/rate),data:buf});
   try{enc.encode(block)}finally{block.close()}
   if(k%128===0)await yieldTask();
  }
  await enc.flush();if(error)throw error;
 }finally{if(enc.state!=='closed')enc.close()}
 if(packets.length<count+warm)throw Error('声音编码不完整，请重试');
 const begin=packets.length-count;
 return {count,write(mux,i){
   const ts=j=>Math.min(seconds*1e6,Math.round(j*n*1e6/rate));
   mux.addAudioChunkRaw(packets[begin+i],'key',ts(i),ts(i+1)-ts(i),i?undefined:first);
 }};
}
async function configs(fps,height){
 if(!window.VideoEncoder||!window.VideoFrame||!window.Mp4Muxer)
   throw Error('当前浏览器无法编码视频。请用桌面版 Chrome 或 Edge 打开 preview.html。');
 const list=[],level=fps>30?'34':'33';
 for(const hardwareAcceleration of ['prefer-hardware','prefer-software']){
  for(const profile of ['6400','4d00','4200']){
   const cfg={codec:'avc1.'+profile+level,avc:{format:'avc'},width:exportWidth,height,framerate:fps,
    bitrate:Math.round((46+fps*.90)*1e6*Math.min(1,Math.max(.1,exportWidth*height/8294400))),bitrateMode:'variable',latencyMode:'quality',hardwareAcceleration};
   if((await VideoEncoder.isConfigSupported(cfg)).supported){list.push(cfg);break}
  }
 }
 if(!list.length)throw Error('当前浏览器不支持此视频编码配置。请尝试 30 fps 或使用桌面版 Chrome。');
 return list;
}
async function encode(job,config,soundtrack){
 const {start,height,fps,signal,progress}=job,total=seconds*fps;
 const file=destination();
 const mux=new Mp4Muxer.Muxer({target:file.target,
   video:{codec:'avc',width:exportWidth,height,frameRate:fps},
   ...(soundtrack?{audio:{codec:'aac',numberOfChannels:2,sampleRate:rate}}:{}),
   fastStart:{expectedVideoChunks:total,expectedAudioChunks:soundtrack?.count||0}});
 const stamp=i=>Math.round(i*1e6/fps);
  // Start one second earlier to stabilize hardware rate control before the first saved IDR.
 const lead=fps;
 let error=null,written=0,nextAudio=0,received=0,initMeta;
 const enc=new VideoEncoder({output(chunk,meta){
   if(error||signal.aborted)return;
   try{
     if(meta?.decoderConfig)initMeta=meta;
     if(Math.abs(chunk.timestamp-stamp(received))>2)throw Error('编码器的帧时间不连续');
     if(received++<lead)return;
     if(!written&&chunk.type!=='key')throw Error('缺少起始关键帧');
     const bytes=new Uint8Array(chunk.byteLength);chunk.copyTo(bytes);
     mux.addVideoChunkRaw(bytes,chunk.type,stamp(written),stamp(written+1)-stamp(written),written?meta:initMeta);
     written++;
     if(soundtrack)while(nextAudio<soundtrack.count&&nextAudio*fps<written*soundtrack.count/seconds)
        soundtrack.write(mux,nextAudio++);
   }catch(e){error=e}
 },error:e=>error=e});
 const canvas=pixels(height);
 let lastYield=performance.now();
 try{
  enc.configure(config);
  for(let i=-lead;i<total;i++){
    check(signal);if(error)throw error;
    while(enc.encodeQueueSize>=5||performance.now()-lastYield>48){
      progress(written,total,i<0?'正在预热编码器':'正在渲染');await yieldTask();lastYield=performance.now();
      check(signal);if(error)throw error;
    }
    canvas.render((start+i/fps+seconds)%seconds);
    const frame=new VideoFrame(canvas.out,{timestamp:stamp(i+lead),duration:stamp(i+lead+1)-stamp(i+lead),alpha:'discard'});
    try{enc.encode(frame,{keyFrame:i%(2*fps)===0})}finally{frame.close()}
  }
  progress(written,total,'正在封装');
  await enc.flush();check(signal);if(error)throw error;
  if(written!==total||nextAudio!==(soundtrack?.count||0))throw Error('文件帧数不完整');
  mux.finalize();return file.finish();
 }finally{
   if(enc.state!=='closed')enc.close();canvas.free();
 }
}
async function movie(job){
 const {signal,start,volume,fps,progress,height}=job;
 check(signal);progress(0,seconds*fps,'正在检查编码器');
 const choices=await configs(fps,height);
 let track=null;
 if(volume){
  progress(0,seconds*fps,'正在处理声音');
  track=await audio(start,volume,signal);
 }
 let fail;
 for(const cfg of choices){
   check(signal);
   try{return await encode(job,cfg,track)}
   catch(e){
    check(signal);fail=e;console.warn(cfg.hardwareAcceleration,e.message);
    if(cfg!==choices.at(-1))progress(0,seconds*fps,'正在切换到软件编码');
   }
 }
 throw Error('视频编码失败。'+fail.message);
}
return {movie,still};
})();
