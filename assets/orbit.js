// A decorative three-dimensional network. Draw only when the viewport changes.
(()=>{
 const canvas=document.getElementById('orbit'),g=canvas.getContext('2d'),tau=Math.PI*2;
 let last='',timer;
 function render(){
 const W=canvas.clientWidth,H=canvas.clientHeight,s=Math.min(2.5,devicePixelRatio||1);
 if(!W||!H||last===[W,H,s].join())return;
 last=[W,H,s].join();canvas.width=W*s;canvas.height=H*s;
 const r=Math.min(.391*H,.276*W),cx=W*.519,cy=H*.494;
 g.setTransform(r*s,0,0,r*s,cx*s,cy*s);
 let seed=937413;
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
 function alpha(c,a){return 'rgba('+c+','+a+')'}
 function dot(x,y,w,c){g.fillStyle=c;g.beginPath();g.arc(x,y,w,0,tau);g.fill()}
 function haze(x,y,R,c,a){
  const rad=g.createRadialGradient(x,y,0,x,y,R);
  for(let [d,k] of [[0,1],[.12,.73],[.34,.3],[.65,.072],[1,0]])rad.addColorStop(d,alpha(c,k*a));
  dot(x,y,R,rad)
 }
 function color(x,y){
   const v=Math.max(0,Math.min(1,x*.53+y*.36+.51));
   return [73+Math.floor(54*v),236-Math.floor(72*v),207+Math.floor(48*v)].join()
 }
 const star=(x,y,w,c,l)=>{
   haze(x,y,w*6.3,c,l*.32);haze(x,y,w*3,c,l*.5);
   dot(x,y,w,alpha(c,l));dot(x-w*.12,y-w*.12,w*.62,alpha('231,255,255',l*.95));
 };
 const line=(x,y,X,Y,c,width)=>{g.beginPath();g.moveTo(x,y);g.lineTo(X,Y);g.strokeStyle=c;g.lineWidth=width/r;g.stroke()};
 haze(-.54,-.34,1.63,'14,190,161',.2);haze(.47,.43,1.67,'44,108,237',.22);
 for(let i=0;i<640;i++){
  let x=rnd()*3.9-1.95,y=rnd()*2.62-1.31,f=Math.max(0,Math.min(1,(x+1.87)*1.4));
  let a=rnd()**4*.7+.11;
  if(rnd()<.042)star(x,y,.006,color(x,y),f*a);
  else dot(x,y,rnd()*.003+.0007,alpha(color(x,y),f*a))
 }
 const ellipses=[[1.72,.428,-.39],[1.49,.745,.36],[1.24,.94,-.84],[1.12,.895,.91],[1.9,.545,.117]];
 function orbital(near){
  ellipses.forEach(([a,b,theta],j)=>{
   const point=t=>[a*Math.cos(t)*Math.cos(theta)-b*Math.sin(t)*Math.sin(theta),a*Math.cos(t)*Math.sin(theta)+b*Math.sin(t)*Math.cos(theta)];
   let t0=near?0:Math.PI;
   for(let i=0;i<128;i++){
    const [x,y]=point(t0+i*Math.PI/128),[X,Y]=point(t0+(i+1)*Math.PI/128);
    const opacity=(near?[.75,.38,.38,.28,.3]:[.4,.32,.24,.2,.23])[j];
    line(x,y,X,Y,alpha(color(x,y),opacity*Math.min(1,Math.max(0,(1.88-Math.abs(x))*1.55))),j?.8:1.15)
   }
   for(let n=0;n<4;n++){
    let [x,y]=point(t0+(n+.19+rnd()*.63)*Math.PI/4);
    if(Math.abs(x)<1.65)star(x,y,(n===1?.014:.007)*(.86+.4*rnd()),color(x,y),.8)
   }
  })
 }
 orbital(false);
 const bg=g.createRadialGradient(-.22,-.28,.02,0,0,1.04);
 bg.addColorStop(0,'#132e49ee');bg.addColorStop(.67,'#0a233be6');bg.addColorStop(.89,'#103757e0');bg.addColorStop(1,'#127a850f');dot(0,0,1,bg);
 function spherical(i,n,noise){
   let z=1-2*(i+.5)/n,a=i*2.399963+rnd()*noise,b=Math.sqrt(1-z*z);
   return [b*Math.cos(a),b*Math.sin(a),z]
 }
 let dots=Array.from({length:484},(_,i)=>spherical(i,484,.165));
 const n=dots.length;
 for(let i=n-1;i>=0;i--){
   const [x,y,z]=dots[i],c=color(x,y);
   let pts=dots.map(([u,v,t],k)=>[(x-u)**2+(y-v)**2+(z-t)**2,k]).sort((a,b)=>a[0]-b[0]);
   for(let [d,k] of pts.slice(1,8)){
    if(k<=i)continue;
    const [a,b,f]=dots[k],front=(f+z)/2;
    line(x,y,a,b,alpha(c,(front<-.12?.105:front<.25?.34:.34+rnd()*.32)*(d>.043?.46:1)),.55+rnd()*.43)
   }
 }
 for(let i=0;i<830;i++){
   const [x,y,z]=dots[Math.floor(rnd()*n)], [a,b,f]=dots[Math.floor(rnd()*n)];
   if(z<-.17||f<-.17||Math.hypot(x-a,y-b)>1.05)continue;
   line(x,y,a,b,alpha(color(x,y),rnd()*.25+.055),rnd()*.65+.24);
 }
 for(let i=0;i<4100;i++){
  const [x,y,z]=spherical(i,4100,.5),u=.96+.054*rnd();
  dot(x*u,y*u,.0011+.002*rnd(),alpha(color(x,y),rnd()*.55*(z<0?.3:1)))
 }
 for(let i=n-1;i>=0;i--){
   let [x,y,z]=dots[i],c=color(x,y);
   if(z<-.12)dot(x,y,.004,alpha(c,.28));
   else if(rnd()<.29)star(x,y,.006+rnd()*.006,c,.67+rnd()*.32);
   else dot(x,y,.0025+.005*rnd(),alpha(c,.7+rnd()*.3))
 }
 const hubs=[];
 for(const [x,y,z] of dots){
  if(z<.08||hubs.some(([a,b])=>Math.hypot(a-x,b-y)<.305)||rnd()>.5)continue;
  hubs.push([x,y,z]);
 }
 for(let i=0;i<hubs.length;i++){
  const [x,y,z]=hubs[i],c=color(x,y);
  for(let [a,b,f] of hubs.slice(i+1)){
   if(Math.hypot(x-a,y-b)<.66)line(x,y,a,b,alpha(c,.54),.95)
  }
  const w=(i%4===1?.027:.016)+.004*rnd();
  haze(x,y,.145,c,.31);
  star(x,y,w,c,1)
 }
 orbital(true);
 for(let i=0;i<35;i++){
   let a=rnd()*tau,x=Math.cos(a)*(1.05+rnd()*.44),y=Math.sin(a)*(1.04+rnd()*.15);
   const c=color(x,y);
   if(Math.abs(x)<1.66){line(x,y,x*.72,y*.72,alpha(c,.19),.68);star(x,y,.005+rnd()*.005,c,.8)}
 }
 }
 new ResizeObserver(()=>{clearTimeout(timer);timer=setTimeout(render,90)}).observe(canvas);
 render()
})();
