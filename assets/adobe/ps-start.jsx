// Import a copy without touching any document already open.
var f=new File(WP.root+WP.plan.source),dst=new File(WP.root+"01_Photoshop/Artwork.psd");
if(dst.exists)throw Error("Existing PSD");
for(var i=0;i<app.documents.length;i++){
 var p=null;try{p=app.documents[i].fullName.fsName}catch(e){}
 if(p==f.fsName)throw Error("Source is already open. Duplicate its document first.");
}
var input=app.open(f),d=input.duplicate("Artwork");
input.close(SaveOptions.DONOTSAVECHANGES);app.activeDocument=d;
if(d.mode!=DocumentMode.RGB)d.changeMode(ChangeMode.RGB);
if(d.width.as("px")!=WP.plan.width||d.height.as("px")!=WP.plan.height)throw Error("Check orientation");
var ref=d.activeLayer;if(ref.isBackgroundLayer)ref.isBackgroundLayer=false;
ref.name="Source_reference";var base=ref.duplicate();base.name="Plate";ref.visible=false;ref.allLocked=true;
d.activeLayer=base;
var o=new PhotoshopSaveOptions();o.layers=true;d.saveAs(dst,o,false,Extension.LOWERCASE);
d.name;
