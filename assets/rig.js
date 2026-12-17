// ES3, shared by After Effects and the browser. All positions are source pixels.
function wpPose(layer,t,d,settings){
 var m=layer.motion||{},p=6.283185307179586*t/d,wind=settings.wind/100;
 var gain=(m.control?settings[m.control]/100:1)*(m.wind?wind:1);
 var a=p*(m.cycles||1)+(m.phase||0);
 var v=(Math.sin(a)+.22*Math.sin(a*2+.41)+.091*Math.sin(p*3+1.38))*.77*gain;
 var follow=(Math.sin(a-.38)+.24*Math.sin(2*a-.49)+.09*Math.sin(p*3+.8))*.75*gain;
 return [(m.x||0)*v,(m.y||0)*v,(m.angle||0)*v,(m.bendX||0)*follow,(m.bendY||0)*follow];
}

