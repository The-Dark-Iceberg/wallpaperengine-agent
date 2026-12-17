// Optional deterministic foreground effect. All coordinates are source pixels.
// Replace for bespoke effects. poses[layerId] = [dx,dy,degrees,bendX,bendY].
function effects(g,t,d,W,H,options,poses){
 if(!options.rain)return;
 const phase=t/d,unit=H/2160;
 let seed=2375;
 function next(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
 g.lineCap='round';
 for(let band=0;band<3;band++){
   let speed=[.52,.93,1.45][band],density=[850,510,195][band];
   for(let i=0;i<density;i++){
     let base=next(),y=((next()+phase*Math.max(1,Math.round(d*speed*(.84+next()*.32))))%1)*(H+160*unit)-80*unit;
     let len=[20,38,67][band]*unit*(.6+next()*.65);
     let a=(.06+.055*Math.sin(phase*Math.PI*6+band*.5))*options.wind/100;
     let x=(base*1.45-.22)*W+(y-H/2)*a;
     g.strokeStyle='rgba(215,235,248,'+(options.rain/100*(.035+next()*.12))+')';
     g.lineWidth=[.95,1.8,2.6][band]*unit;g.beginPath();g.moveTo(x,y);g.lineTo(x-a*len,y-len);g.stroke();
   }
 }
}

