// Cut each declared part from the same cleaned Plate. Keep a union alpha for repaint.
var src=app.activeDocument,m=WP.plan,original=new File(WP.root+"01_Photoshop/Artwork.psd");
if(!src.saved||src.fullName.fsName!=original.fsName)throw Error("Open and save Artwork.psd first");
var d=src.duplicate("Split_check"),s=d.selection,old=app.preferences.rulerUnits;
var ct=charIDToTypeID;
function mask(){
 var a=new ActionDescriptor(),b=new ActionReference();a.putClass(ct("Nw  "),ct("Chnl"));
 b.putEnumerated(ct("Chnl"),ct("Chnl"),ct("Msk "));a.putReference(ct("At  "),b);
 a.putEnumerated(ct("Usng"),ct("UsrM"),ct("RvlS"));executeAction(ct("Mk  "),a,DialogModes.NO)
}
function trace(outlines){
 var paths=[];
 for(var i=0;i<outlines.length;i++){
  var p=new SubPathInfo(),pts=[];p.closed=true;p.operation=i?ShapeOperation.SHAPESUBTRACT:ShapeOperation.SHAPEADD;
  for(var j=0;j<outlines[i].length;j++){
   var v=outlines[i][j],q=new PathPointInfo();q.kind=PointKind.CORNERPOINT;
   q.anchor=[v[0],v[1]];q.leftDirection=v.length==6?[v[2],v[3]]:q.anchor;q.rightDirection=v.length==6?[v[4],v[5]]:q.anchor;
   pts.push(q);
  }
  p.entireSubPath=pts;paths.push(p);
 }
 var path=d.pathItems.add("Cut_outline",paths);path.makeSelection(0,true,SelectionType.REPLACE);path.remove()
}
function loadMask(path){
 var f=new File(WP.root+path);
 for(var i=0;i<app.documents.length;i++){
  var name="";try{name=app.documents[i].fullName.fsName}catch(e){}
  if(name===f.fsName)throw Error("Mask already open "+path)
 }
 var tmp=app.open(f);
 try{
  if(tmp.width.as("px")!=m.width||tmp.height.as("px")!=m.height)throw Error("Mask size mismatch");
  tmp.channels[0].duplicate(d);
 }finally{tmp.close(SaveOptions.DONOTSAVECHANGES);app.activeDocument=d}
 var a=d.channels[d.channels.length-1];s.load(a);a.remove();d.activeChannels=d.componentChannels;
}
var exported=0;
try{
 app.preferences.rulerUnits=Units.PIXELS;
 var base=d.artLayers.getByName("Plate"),union=d.channels.add();union.name="Repaint_area";d.activeChannels=d.componentChannels;
 for(var j=1;j<m.layers.length;j++){
  var part=m.layers[j];if(!part.outlines&&!part.mask)continue;
  for(var k=0;k<d.layers.length;k++)if(d.layers[k].name==part.id)throw Error("Existing "+part.id);
  var l=base.duplicate();l.name=part.id;l.move(d,ElementPlacement.PLACEATBEGINNING);d.activeLayer=l;
  if(part.mask)loadMask(part.mask);else trace(part.outlines);
  if(part.feather>0)s.feather(part.feather);
  s.store(union,exported?SelectionType.EXTEND:SelectionType.REPLACE);
  mask();s.deselect();d.activeChannels=d.componentChannels;exported++;
 }
 if(!exported)throw Error("No outlines or masks");
 d.activeLayer=base;
 var dst=new File(WP.root+"01_Photoshop/Split.psd"),saveOpt=new PhotoshopSaveOptions();saveOpt.layers=true;saveOpt.alphaChannels=true;
 d.saveAs(dst,saveOpt,false,Extension.LOWERCASE);
} catch(err){d.close(SaveOptions.DONOTSAVECHANGES);throw err}
finally{app.preferences.rulerUnits=old}
exported;
