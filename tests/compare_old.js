/* old 2.1 filter against the new one: same fast hand, same uneven Wi-Fi */
const K=require('../web/track.js'),ASP=16/9;let seed=5;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647};
const oe=(F,v,t)=>{const dt=Math.max(.004,t-F.t),ad=1/(1+1/(6.283*dt)),dx=(v-F.x)/dt;F.dx+=ad*(dx-F.dx);const cut=1.6+.9*Math.abs(F.dx),a=1/(1+1/(6.283*cut*dt));F.x+=a*(v-F.x);F.t=t};
for(const [nm,w,am] of [['fast hand',7,.18],['side step',3,.1]]){seed=5;const f=t=>.5+am*Math.sin(t*w),b=K.newBody();let F=null,ev=[],lastArr=0;
  for(let i=0;i<300;i++){const t=i/30,arr=Math.max(lastArr+.001,t+.05+R()*.05);lastArr=arr;ev.push({t,arr,x:f(t)+(R()-.5)*.004})}
  let k=0,eo=0,eh=0,en=0,n=0;for(let now=1;now<9.5;now+=1/60){while(ev[k]&&ev[k].arr<=now){const e=ev[k++],p=[];for(let j=0;j<33;j++)p[j]={x:e.x,y:.5,z:0,v:1};K.update(b,{p},e.t,ASP);if(!F)F={x:e.x,dx:0,t:e.arr};else oe(F,e.x,e.arr)}
    const lead=.057,old=F.x+F.dx*Math.min(now-F.t+lead,.14),nw=K.predict(b,now-b.t)[nm==='fast hand'?15:11].x;eo+=Math.abs(old-f(now));eh+=Math.abs(F.x-f(now));en+=Math.abs(nw-f(now));n++}
  const c=v=>(v/n*ASP*100).toFixed(1)+'%';console.log(nm+': average error (of screen height)  2.1 drawn '+c(eo)+'  2.1 hit-check '+c(eh)+'  new (drawn = hit-check) '+c(en))}
