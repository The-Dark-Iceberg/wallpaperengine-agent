var d=app.activeDocument;
var actual=d.fullName.fsName;
if(actual!=new File(WP.root+"01_Photoshop/Artwork.psd").fsName&&actual!=new File(WP.root+"01_Photoshop/Split.psd").fsName)throw Error("Open this project's Artwork.psd or Split.psd");
var f=new File(WP.root+"90_Work/Checks/ps_"+new Date().getTime()+".png");
var dup=d.duplicate("Review",true);
try{var opt=new PNGSaveOptions();opt.compression=4;dup.saveAs(f,opt,true,Extension.LOWERCASE)}
finally{dup.close(SaveOptions.DONOTSAVECHANGES);app.activeDocument=d}
f.fsName;
