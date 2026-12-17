var p=app.project,dst=new File(WP.root+"05_Master/Master.mov"),src=new File(WP.root+"03_AfterEffects/Scene.aep"),c=null,q=p.renderQueue;
if(!p.file||p.file.fsName!=src.fsName||p.dirty||q.numItems||dst.exists)throw Error("Check saved project, output name and render queue");
for(var i=1;i<=p.numItems;i++){
 var x=p.item(i);if(x instanceof CompItem&&x.name=="Wallpaper_Master"){
  if(c)throw Error("Multiple master comps");c=x
 }
}
if(!c)throw Error("Missing master");
var job=q.items.add(c);
try{
 var om=job.outputModule(1);om.applyTemplate(WP.module);om=job.outputModule(1);om.file=dst;
 job.timeSpanStart=0;job.timeSpanDuration=c.duration;q.render();
 if(job.status!=RQItemStatus.DONE||!dst.exists)throw Error("Render incomplete. Inspect the output and template");
}finally{if(!q.rendering)job.remove()}
p.save();return {path:dst.fsName,frames:Math.round(c.duration*c.frameRate)};
