// Procedural animation data for AE. The artwork remains untouched.
const {path,fs,inside,ok}=require('./lib.cjs'),z=require('node:zlib');
function int(n){const b=Buffer.alloc(4);b.writeUInt32BE(n);return b}
function chunk(type,data){
 let bytes=Buffer.concat([Buffer.from(type),data]);
 return Buffer.concat([int(data.length),bytes,int(z.crc32(bytes))])
}
function png(file,w,h,color,buf){
 const ihdr=Buffer.concat([int(w),int(h),Buffer.from([8,color,0,0,0])]);
 fs.writeFileSync(file,Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),chunk('IHDR',ihdr),chunk('IDAT',z.deflateSync(buf)),chunk('IEND',Buffer.alloc(0))]),{flag:'wx'})
}
module.exports=(dir,m)=>{
 const sub='03_AfterEffects/Maps_'+Date.now(),dst=inside(dir,sub);
 fs.mkdirSync(dst);ok(typeof z.crc32==='function','生成 AE 贴图需要 Node 22.2 或更高版本');
 for(const l of m.layers){
  if(!l.motion||(!l.motion.bendX&&!l.motion.bendY))continue;
  const [cx,cy]=l.pivot,u=l.tip[0]-cx,v=l.tip[1]-cy,len=u*u+v*v,row=1+3*l.w;
  const buf=Buffer.alloc(l.h*row);
  for(let y=0;y<l.h;y++)for(let x=0;x<l.w;x++){
   let f=Math.min(1,Math.max(0,((x+l.x-cx)*u+(y+l.y-cy)*v)/len)),i=y*row+1+x*3;
   buf[i]=buf[i+1]=128+Math.round(f*f*126);buf[i+2]=128
  }
  l.field=sub+'/'+l.id+'.png';png(inside(dir,l.field),l.w,l.h,2,buf)
 }
 m.rainSheets=[];
 if(!m.controls.rain)return;
 let seed=108;const random=()=>{seed=seed*16807%2147483647;return seed/2147483647};
 const w=Math.ceil(m.width*1.12),h=Math.ceil(m.height*1.18),row=1+4*w;
 for(let i=0;i<3;i++){
  const b=Buffer.alloc(row*h),unit=m.height/2160;
  for(let k=0;k<[950,580,270][i];k++){
   const x=Math.floor(random()*w),y=Math.floor(random()*h),r=Math.max(.68,[.83,1.3,2.22][i]*unit),len=Math.max(4,[20,38,67][i]*unit*(.62+.7*random())),power=15+40*random();
   for(let dy=0;dy<len;dy++)for(let dx=-Math.ceil(r);dx<=Math.ceil(r);dx++){
    const j=((y+dy)%h)*row+1+4*((x+w+dx+Math.round(dy*.06))%w);
    b[j]=215;b[j+1]=235;b[j+2]=248;b[j+3]=Math.min(255,b[j+3]+Math.round(power*Math.exp(-dx*dx/(r*r))*Math.sin(Math.PI*dy/len)))
   }
  }
  const file=sub+'/Rain_'+i+'.png';png(inside(dir,file),w,h,6,b);m.rainSheets.push(file)
 }
};

