/* Dodge the X body tracking, used by tv.html (and by tests/track.test.js in Node).
   Coordinates: x is a fraction of the screen width, y a fraction of the screen height, both 0..1.
   "asp" is width / height. Lengths and speeds are measured in screen heights, so x is scaled by asp first.
   All filtering runs on the phone's own capture clock (seconds): uneven Wi-Fi cannot distort speeds. */
(function(root){
'use strict';
const K={};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;

/* per-joint tuning: [steadiness at rest, how fast it opens up with speed, fastest believable speed] */
const HEAD=[1.6,2.2,6],BODY=[1.6,2.4,5],ELBOW=[2.2,3.2,9],HAND=[2.8,4.2,15],KNEE=[1.5,3,8],FOOT=[1.2,3.4,9];
const CLS=[];for(let j=0;j<33;j++)CLS[j]=j<11?HEAD:j===11||j===12||j===23||j===24?BODY:j===13||j===14?ELBOW:j<23?HAND:j===25||j===26?KNEE:FOOT;
/* a hidden joint is estimated from the joint it hangs from */
const PARENT={13:11,15:13,17:15,19:15,21:15,14:12,16:14,18:16,20:16,22:16,25:23,27:25,29:27,31:27,26:24,28:26,30:28,32:28};
const ORDER=[0,1,2,3,4,5,6,7,8,9,10,11,12,23,24,13,14,25,26,15,16,27,28,17,18,19,20,21,22,29,30,31,32];
const HIDE_T=.8,LOST_RESET=.8;

K.center=p=>({x:(p[11].x+p[12].x+p[23].x+p[24].x)/4,y:(p[11].y+p[12].y+p[23].y+p[24].y)/4});
/* torso length: does not change when arms or legs move */
K.size=(p,asp)=>Math.hypot(((p[11].x+p[12].x)-(p[23].x+p[24].x))/2*asp,((p[11].y+p[12].y)-(p[23].y+p[24].y))/2);

K.newBody=()=>({F:null,t:-9,c:null,vx:0,vy:0,size:0,col:null,foot:[null,null],rest:null});

function joint(q,t){return{x:q.x,y:q.y,z:q.z||0,rx:q.x,ry:q.y,dx:0,dy:0,v:q.v,rv:q.v,t,bad:0,hid:q.v<.3?HIDE_T:0,ox:0,oy:0,cut:2}}
/* one new camera frame for one person. t = capture time in seconds on the phone's clock */
K.update=function(b,pose,t,asp){
  const p=pose.p;
  if(!b.F||t-b.t>LOST_RESET||t<b.t-.5){b.F=p.map(q=>joint(q,t));b.foot=[null,null];b.t=t;b.vx=b.vy=0}
  else{
    if(t<=b.t)return false;
    const dt=clamp(t-b.t,.004,.25);b.t=t;
    for(const j of ORDER){
      const F=b.F[j],q=p[j],C=CLS[j],par=PARENT[j]!=null?b.F[PARENT[j]]:null;let x=q.x,y=q.y,v=q.v;
      /* hidden limb: keep the last seen shape for a moment, moving with the body, then trust the guess less and less */
      if(q.v<.3&&par&&par.v>.3){F.hid+=dt;const k=clamp(F.hid/HIDE_T,0,1);
        if(k<1){x=lerp(par.x+F.ox,q.x,k*k);y=lerp(par.y+F.oy,q.y,k*k);v=Math.max(q.v,Math.min(F.lastV||0,.62)*(1-k))}}
      else if(q.v>=.3)F.hid=0;
      /* a one-frame glitch (joint teleports) is ignored; if the next frame agrees, it was real */
      const ex=F.x+F.dx*dt,ey=F.y+F.dy*dt,jump=Math.hypot((x-ex)*asp,y-ey);
      if(jump>C[2]*dt+.05&&F.bad<1){F.bad++;F.x+=F.dx*dt*.5;F.y+=F.dy*dt*.5;F.rx=F.x;F.ry=F.y;F.dx*=.6;F.dy*=.6;continue}
      if(F.bad&&jump>C[2]*dt+.05){F.x=F.rx=x;F.y=F.ry=y;F.dx=F.dy=0;F.bad=0;F.v+=(v-F.v)*.5;continue}
      F.bad=0;
      const trust=clamp((v-.15)/.35,.2,1),dc=j>=13&&j<=22?9:2.6,ad=1/(1+1/(6.283*dc*dt));
      F.dx+=ad*((x-F.rx)/dt-F.dx);F.dy+=ad*((y-F.ry)/dt-F.dy);F.rx=x;F.ry=y;
      const cut=C[0]+C[1]*Math.hypot(F.dx*asp,F.dy),a=trust/(1+1/(6.283*cut*dt));F.cut=cut;
      F.x+=a*(x-F.x);F.y+=a*(y-F.y);F.z+=((q.z||0)-F.z)*(1/(1+1/(6.283*1.1*dt)));
      F.v+=(v-F.v)*.5;F.rv=q.v;
      if(q.v>=.45&&par){F.ox=F.x-par.x;F.oy=F.y-par.y;F.lastV=F.v}
    }
    /* planted feet: once a foot is still it is pinned to the floor until it really moves */
    for(let k=0;k<2;k++){const F=b.F[27+k],sp=Math.hypot(F.dx*asp,F.dy);let L=b.foot[k];
      if(!L)L=b.foot[k]={x:F.x,y:F.y,still:0,w:0};
      if(L.w>0||L.still>.12){const d=Math.hypot((F.x-L.x)*asp,F.y-L.y);
        if(d>.02||sp>.45){L.still=0;L.on=false}else{L.on=true;L.x+=(F.x-L.x)*dt*.8;L.y+=(F.y-L.y)*dt*.8}}
      if(!L.on){L.still=sp<.14&&F.v>.4?L.still+dt:0;if(L.w<=0){L.x=F.x;L.y=F.y}}
      L.w=clamp(L.w+(L.on?dt*7:-dt*12),0,1)}
  }
  const c=K.center(b.F);if(b.c&&b.F[11].t!==t){const d=.25;b.vx+=((b.F[11].dx+b.F[12].dx+b.F[23].dx+b.F[24].dx)/4-b.vx)*d;b.vy+=((b.F[11].dy+b.F[12].dy+b.F[23].dy+b.F[24].dy)/4-b.vy)*d}
  b.c=c;return true};

/* where the body is "h" seconds after its last camera frame. Velocity fades out, so a stop does not overshoot. */
const TAU=.085,TAUH=.2;
K.predict=function(b,h){
  h=clamp(h,0,.2);const F=b.F,o=new Array(33);if(!F)return null;
  for(let j=0;j<33;j++){const f=F[j],sp=Math.hypot(f.dx*1.6,f.dy),g=clamp((sp-.05)/.2,0,1),T=j>=13&&j<=22?TAUH:TAU,lag=Math.min(.035,.159/f.cut*.9),k=T*(1-Math.exp(-(h+lag)/T))*g;
    o[j]={x:f.x+f.dx*k,y:f.y+f.dy*k,z:f.z,v:f.v}}
  for(let k=0;k<2;k++){const L=b.foot[k];if(!L||L.w<=0)continue;const a=o[27+k],dx=(L.x-a.x)*L.w,dy=(L.y-a.y)*L.w;for(const j of [27+k,29+k,31+k]){o[j].x+=dx;o[j].y+=dy}}
  return o};

/* ---------- who is who ----------
   cost of saying "this pose is that player": distance from where they were heading, body size and shirt colour */
const colD=(a,b)=>a&&b?Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]):0;
const heading=(b,t)=>{const k=clamp(t-b.t,0,.35);return{x:b.c.x+b.vx*k,y:b.c.y+b.vy*k}};
const posCost=(q,b,t,asp)=>{const h=heading(b,t);return Math.min(3,Math.hypot((q.c.x-h.x)*asp,q.c.y-h.y)/.3)};
const sigCost=(q,b)=>{let s=0;if(b.size>0&&q.size>0)s+=Math.min(1,Math.abs(Math.log(q.size/b.size))*1.3);if(b.col&&q.col)s+=Math.min(1.6,colD(q.col,b.col)*3.2);return s};
function learn(b,q,fast){if(!b.size)b.size=q.size;else b.size+=(q.size-b.size)*(fast?.1:.03);if(q.col){if(!b.col)b.col=q.col.slice();else for(let k=0;k<3;k++)b.col[k]+=(q.col[k]-b.col[k])*(fast?.1:.03)}}
K.newId=()=>({ev:0});
/* poses: [{p,col}] ; bodies: [b0,b1?] ; returns the pose for each body (or null) */
K.assign=function(poses,bodies,t,asp,id){
  let P=poses.map(o=>({o,p:o.p,col:o.col||null,c:K.center(o.p),size:K.size(o.p,asp)}));
  /* the tracker sometimes reports the same person twice */
  if(P.length===2){let d=0;for(const j of [0,11,12,23,24])d+=Math.hypot((P[0].p[j].x-P[1].p[j].x)*asp,P[0].p[j].y-P[1].p[j].y);if(d/5<.035)P.length=1}
  const n=bodies.length,out=new Array(n).fill(null),fresh=b=>b.c&&t-b.t<1.5;
  if(!P.length)return out;
  if(n===1){const b=bodies[0];
    if(fresh(b)){P.sort((a,c)=>posCost(a,b,t,asp)+sigCost(a,b)-posCost(c,b,t,asp)-sigCost(c,b));const q=P[0];
      const pc=posCost(q,b,t,asp),sc=sigCost(q,b);if(pc+sc*.6>2.4||(sc>1.2&&pc>.25)||sc>1.7)return out;out[0]=q.o;learn(b,q)}
    else{P.sort((a,c)=>(Math.abs(a.c.x-.5)-a.size)-(Math.abs(c.c.x-.5)-c.size));out[0]=P[0].o;bodies[0].size=0;bodies[0].col=null;learn(bodies[0],P[0],true)}
    return out}
  const [A,B]=bodies;
  if(P.length>=2){let q=P[0],r=P[1];const both=fresh(A)&&fresh(B);
    if(!both){if(fresh(A)||fresh(B)){const b=fresh(A)?A:B,c0=posCost(q,b,t,asp)+sigCost(q,b),c1=posCost(r,b,t,asp)+sigCost(r,b);if((b===A)!==(c0<=c1))[q,r]=[r,q]}
      else if(A.size&&B.size&&A.col&&B.col&&Math.abs(sigCost(q,A)+sigCost(r,B)-sigCost(q,B)-sigCost(r,A))>.5){if(sigCost(q,A)+sigCost(r,B)>sigCost(q,B)+sigCost(r,A))[q,r]=[r,q]}
      else if(q.c.x>r.c.x)[q,r]=[r,q]}
    else{if(posCost(q,A,t,asp)+posCost(r,B,t,asp)>posCost(q,B,t,asp)+posCost(r,A,t,asp))[q,r]=[r,q];
      /* after two players cross, shirt colour and size may say we have them the wrong way round: collect evidence, then swap */
      const e=(sigCost(q,A)+sigCost(r,B))-(sigCost(q,B)+sigCost(r,A));id.ev=clamp(id.ev*.93+(Math.abs(e)>.25?e:0),-4,4);
      if(id.ev>2.2){[q,r]=[r,q];id.ev=0;A.t=B.t=-9}}
    out[0]=q.o;out[1]=r.o;const apart=Math.abs(q.c.x-r.c.x)*asp>.3;if(apart&&id.ev<.4){learn(A,q,!A.col);learn(B,r,!B.col)}
    return out}
  const q=P[0];let k;
  if(fresh(A)||fresh(B)){const ca=fresh(A)?posCost(q,A,t,asp)+sigCost(q,A):2.2+(A.size?sigCost(q,A)*.5:0),cb=fresh(B)?posCost(q,B,t,asp)+sigCost(q,B):2.2+(B.size?sigCost(q,B)*.5:0);k=ca<=cb?0:1}
  else if(A.col&&B.col&&q.col&&Math.abs(sigCost(q,A)-sigCost(q,B))>.3)k=sigCost(q,A)<sigCost(q,B)?0:1;
  else k=q.c.x<.5?0:1;
  out[k]=q.o;return out};

/* ---------- the solid body: head, trunk, arms, legs and feet as thick segments (in screen heights) ---------- */
const FORGIVE=.8;
K.caps=function(p,ht,asp){
  const P=j=>({x:p[j].x*asp,y:p[j].y}),V=j=>p[j].v>.3,m=(a,b)=>({x:(p[a].x+p[b].x)/2*asp,y:(p[a].y+p[b].y)/2}),C=[],add=(g,a,b,r)=>C.push({g,a,b,r:r*ht*FORGIVE});
  if(V(0)){const e=V(7)&&V(8)?m(7,8):P(0);add('head',{x:e.x,y:e.y-.02*ht},{x:e.x,y:e.y+.02*ht},.062)}
  if(V(11)&&V(12)&&V(23)&&V(24)){const s=m(11,12),h=m(23,24);add('torso',{x:s.x,y:s.y+.03*ht},h,.078);add('torso',P(11),P(12),.035);add('torso',P(23),P(24),.04)}
  for(const [a,b,g,r] of [[11,13,'arm',.03],[13,15,'arm',.025],[12,14,'arm',.03],[14,16,'arm',.025],[23,25,'leg',.045],[25,27,'leg',.034],[24,26,'leg',.045],[26,28,'leg',.034]])if(V(a)&&V(b))add(g,P(a),P(b),r);
  for(const [w,i] of [[15,19],[16,20]])if(V(w)){const a=P(w),b=V(i)?P(i):a;add('hand',a,b,.03)}
  for(const [a,t] of [[27,31],[28,32]])if(V(a)){const q=P(a),z=V(t)?P(t):q;add('foot',q,z,.028)}
  return C};
K.segPt=function(px,py,a,b){const vx=b.x-a.x,vy=b.y-a.y,l=vx*vx+vy*vy,k=l?clamp(((px-a.x)*vx+(py-a.y)*vy)/l,0,1):0;return Math.hypot(px-a.x-vx*k,py-a.y-vy*k)};
/* distance from a segment to a rectangle (0 when they touch) */
K.segRect=function(a,b,x0,y0,x1,y1){
  let t0=0,t1=1;const dx=b.x-a.x,dy=b.y-a.y;let hit=true;
  for(const [p,q] of [[-dx,a.x-x0],[dx,x1-a.x],[-dy,a.y-y0],[dy,y1-a.y]]){if(p===0){if(q<0){hit=false;break}}else{const r=q/p;if(p<0){if(r>t1){hit=false;break}if(r>t0)t0=r}else{if(r<t0){hit=false;break}if(r<t1)t1=r}}}
  if(hit)return 0;
  const pr=q=>Math.hypot(Math.max(x0-q.x,0,q.x-x1),Math.max(y0-q.y,0,q.y-y1));
  return Math.min(pr(a),pr(b),K.segPt(x0,y0,a,b),K.segPt(x1,y0,a,b),K.segPt(x0,y1,a,b),K.segPt(x1,y1,a,b))};
const GROUP={all:null,head:{head:1},torso:{head:1,torso:1},hands:{hand:1,arm:1},legs:{leg:1,foot:1},body:{head:1,torso:1,leg:1}};
/* smallest gap between the body and a box (box in 0..1 screen units). Negative = overlapping by that much. */
K.gap=function(caps,box,asp,group){const G=GROUP[group];let g=9;const x0=box.x*asp,x1=(box.x+box.w)*asp,y0=box.y,y1=box.y+box.h;
  for(const c of caps){if(G&&!G[c.g])continue;const d=K.segRect(c.a,c.b,x0,y0,x1,y1)-c.r;if(d<g)g=d}return g};
/* does a hand (or foot) that moved from pose "o" to pose "p" sweep over a round target? */
K.sweep=function(o,p,joints,x,y,r,asp){const c={x:x*asp,y};for(const j of joints){if(p[j].v<=.35)continue;const b={x:p[j].x*asp,y:p[j].y},a=o&&o[j].v>.35?{x:o[j].x*asp,y:o[j].y}:b;
    const far=Math.hypot(a.x-b.x,a.y-b.y)>.45;if(K.segPt(c.x,c.y,far?b:a,b)<r)return true}return false};
/* lowest point of the shoe for an ankle joint */
K.sole=(p,j,ht)=>p[j].y+.03*ht;

if(typeof module!=='undefined'&&module.exports)module.exports=K;else root.DXK=K;
})(typeof window!=='undefined'?window:this);
