// This code is run inside the bridge's undo group.
var p=app.project,m=WP.plan;
if(p.file||p.numItems||p.dirty||p.renderQueue.numItems)throw Error("Use a clean, empty project");
var dst=new File(WP.root+"03_AfterEffects/Scene.aep");
if(dst.exists)throw Error("Do not overwrite an existing AE project");
var c=p.items.addComp("Wallpaper_Master",m.width,m.height,1,m.seconds,m.fps);
var group=p.items.addFolder("Artwork"),effects="ADBE Effect Parade",total=m.fps*m.seconds;
function footage(f){
 var src=new File(WP.root+f);if(!src.exists)throw Error("Missing "+f);
 var ref=p.importFile(new ImportOptions(src));ref.parentFolder=group;return ref
}
function samples(prop,fn){
 var times=[],val=[],step=Math.max(1,Math.floor(m.fps/15));
 for(var i=0;i<total;i+=step){var t=i/m.fps;times.push(t);val.push(fn(t))}
 times.push(m.seconds);val.push(fn(0));prop.setValuesAtTimes(times,val)
}
var layers=[];
for(var j=0;j<m.layers.length;j++){
 var spec=m.layers[j],name=spec.id,l=c.layers.add(footage(spec.file)),pivot=spec.pivot;
 layers.push(l);l.name=name;l.outPoint=m.seconds;l.opacity.setValue(spec.opacity*100);
 if(spec.add)l.blendingMode=BlendingMode.ADD;
 l.anchorPoint.setValue([pivot[0]-spec.x,pivot[1]-spec.y]);l.position.setValue(pivot);
 if(!spec.motion)continue;
 var pose=function(t){return wpPose(spec,t,m.seconds,m.settings)};
 samples(l.position,function(t){var a=pose(t);return [pivot[0]+a[0],pivot[1]+a[1]]});
 samples(l.rotation,function(t){return pose(t)[2]});
 if(spec.field){
  var field=c.layers.add(footage(spec.field));field.moveToEnd();field.enabled=false;field.shy=true;field.locked=true;
  var e=l.property(effects).addProperty("ADBE Displacement Map");e.name="Flex";e.property(1).setValue(field.index);e.property(8).setValue(0);
  samples(e.property(3),function(t){return -pose(t)[3]});
  samples(e.property(5),function(t){return -pose(t)[4]})
 }
}
for(var k=0;k<m.rainSheets.length;k++){
 var rain=c.layers.add(footage(m.rainSheets[k]));rain.name="Rain - "+(k+1);rain.outPoint=m.seconds;
 rain.opacity.setValue(Math.min(100,m.settings.rain*.66));rain.blendingMode=BlendingMode.SCREEN;
 if(k<2&&layers.length>1)rain.moveAfter(layers[1]);
 var off=rain.property(effects).addProperty("ADBE Offset").property(1);
 var turns=Math.max(1,Math.round(m.seconds*[.52,.93,1.45][k]));
 samples(off,function(t){var u=t/m.seconds;return [rain.width/2+Math.sin(6*Math.PI*u)*rain.width*.009*m.settings.wind/100,rain.height*(.5+u*turns)]});
 // Offset is periodic in pixels. Do not rewind the last key through the entire texture.
 off.setValueAtTime(m.seconds,[rain.width/2,rain.height*(.5+turns)])
}
if(m.audio&&m.settings.volume){
 var snd=c.layers.add(footage(m.audio));snd.name="Stereo";snd.moveToEnd();
 var level=20*Math.log(m.settings.volume/100)/Math.LN10;snd.property("ADBE Audio Group").property("ADBE Audio Levels").setValue([level,level])
}
c.openInViewer();p.save(dst);return {compId:c.id,composition:c.name,frames:total,layers:c.numLayers};

