// Work only on a duplicate. A top-level layer or group per planned ID.
var d=app.activeDocument,src=new File(WP.root+"01_Photoshop/"+(WP.plan.psd||"Artwork.psd"));
if(!d.saved||d.fullName.fsName!=src.fsName)throw Error("Open the saved artwork PSD");
var m=WP.plan,selected=[],i,j;
if(d.width.as("px")!=m.width||d.height.as("px")!=m.height)throw Error("Check canvas");
for(i=0;i<m.layers.length;i++){
 var l=m.layers[i],index=-1;
 if((l.x||0)!=0||(l.y||0)!=0)throw Error("Automatic export is full-canvas only");
 for(j=0;j<d.layers.length;j++)if(d.layers[j].name==l.id){
   if(index!=-1)throw Error("Duplicate layer "+l.id);index=j;
 }
 if(index<0)throw Error("Missing top-level layer "+l.id);
 selected.push(index);
}
var dup=d.duplicate("IsolatedLayers"),o=new PNGSaveOptions();o.compression=4;
try{
 for(j=0;j<dup.layers.length;j++)if(dup.layers[j].visible)dup.layers[j].visible=false;
 for(i=0;i<m.layers.length;i++){
  dup.layers[selected[i]].visible=true;
  var t=dup.duplicate("Output",true);
  try{
   if(t.bitsPerChannel!=BitsPerChannelType.EIGHT)t.bitsPerChannel=BitsPerChannelType.EIGHT;
   t.saveAs(new File(WP.root+m.layers[i].file),o,true,Extension.LOWERCASE);
  }finally{t.close(SaveOptions.DONOTSAVECHANGES)}
  dup.layers[selected[i]].visible=false;
 }
}finally{dup.close(SaveOptions.DONOTSAVECHANGES);app.activeDocument=d}
selected.length;
