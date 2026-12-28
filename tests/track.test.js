/* node tests/track.test.js : checks for the tracking engine (no browser needed) */
const K=require('../web/track.js'),ASP=16/9;let bad=0;
const ok=(n,c,x)=>{console.log((c?'ok   ':'FAIL ')+n+(x!=null?'  ['+x+']':''));if(!c)bad++};
let seed=1;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},G=()=>(R()+R()+R()+R()-2)*.7;
/* a standing person: cx centre, fy floor, h height */
function body(cx,fy,h,o={}){const X=u=>cx+u*h/ASP,p=[];for(let j=0;j<33;j++)p[j]={x:cx,y:fy-.9*h,z:0,v:1};
  const S=(j,x,y)=>p[j]={x:X(x),y:fy+y*h,z:0,v:1};
  S(7,-.05,-.9);S(8,.05,-.9);S(11,-.1,-.79);S(12,.1,-.79);S(13,-.14,-.62);S(14,.14,-.62);S(15,-.16,-.46);S(16,.16,-.46);S(23,-.06,-.5);S(24,.06,-.5);S(25,-.07,-.26);S(26,.07,-.26);S(27,-.08,-.03);S(28,.08,-.03);
  for(const [a,b] of [[17,15],[19,15],[21,15],[18,16],[20,16],[22,16],[29,27],[31,27],[30,28],[32,28]])p[a]={...p[b]};if(o.f)o.f(p,S);return p}
const nz=(p,s)=>p.map(q=>({...q,x:q.x+G()*s/ASP,y:q.y+G()*s}));

/* 1. uneven Wi-Fi: speeds use the capture clock, so arrival jitter changes nothing */
{const b=K.newBody();let e=0,n=0;for(let i=0;i<90;i++){const t=i/30;K.update(b,{p:body(.3+.2*t/3*1.0,.95,.72)},t,ASP);if(i>20){e+=Math.abs(b.F[11].dx-.2/3);n++}}ok('steady walk speed is right',e/n<.004,(e/n).toFixed(5))}
/* 2. fast hand: the drawn hand keeps up */
{const b=K.newBody();let e=0,m=0,n=0;const hx=t=>.5+.18*Math.sin(t*7);for(let i=0;i<120;i++){const t=i/30;K.update(b,{p:nz(body(.5,.95,.72,{f:(p,S)=>{p[15]={x:hx(t),y:.45,z:0,v:1}}}),.002)},t,ASP);if(i>20){const q=K.predict(b,.06)[15];const d=Math.abs(q.x-hx(t+.06))*ASP;e+=d;m=Math.max(m,d);n++}}
 ok('fast hand: average error under 4% of screen height',e/n<.04,(e/n).toFixed(4)+' max '+m.toFixed(3))}
/* 3. standing still: body and feet do not shake */
{const b=K.newBody();const xs=[],hs=[];for(let i=0;i<150;i++){const t=i/30;K.update(b,{p:nz(body(.5,.95,.72),.005)},t,ASP);if(i>60){const q=K.predict(b,.06);xs.push(q[27].y);hs.push(q[0].y)}}
 const sd=a=>{const m=a.reduce((x,y)=>x+y)/a.length;return Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length)};ok('planted foot is steady',sd(xs)<.0012,sd(xs).toFixed(5));ok('still head is steady',sd(hs)<.0035,sd(hs).toFixed(5))}
/* 4. a jump is seen quickly even though feet were pinned */
{const b=K.newBody();let seen=null;for(let i=0;i<60;i++){const t=i/30,j=t>1?Math.max(0,.12*Math.sin((t-1)*Math.PI/.45)):0;if(t>1.45)break;K.update(b,{p:body(.5,.95-j,.72)},t,ASP);const q=K.predict(b,.05);if(seen==null&&t>1&&.9284-q[27].y>.035)seen=t-1}ok('jump detected within 0.14 s',seen!=null&&seen<.14,seen)}
/* 5. a sudden stop does not overshoot */
{const b=K.newBody();let o=0;for(let i=0;i<75;i++){const t=i/30,x=t<1?.3+.35*t:.65;K.update(b,{p:body(x,.95,.72)},t,ASP);if(t>=1)o=Math.max(o,(K.predict(b,.08)[0].x-.65)*ASP)}ok('stop overshoot under 4%',o<.04,o.toFixed(4))}
/* 6. one-frame glitch is ignored */
{const b=K.newBody();let m=0;for(let i=0;i<40;i++){const p=body(.5,.95,.72);if(i===25)p[16]={x:.95,y:.05,z:0,v:.9};K.update(b,{p},i/30,ASP);if(i>=25)m=Math.max(m,Math.abs(K.predict(b,.05)[16].x-p[23].x-.09))}ok('wrist glitch ignored',m<.06,m.toFixed(3))}
/* 7. hidden forearm: stays with the body for a moment and is still solid, then fades */
{const b=K.newBody();let v3=0,v9=0,x3=0;for(let i=0;i<75;i++){const t=i/30,cx=.4+.05*t,p=body(cx,.95,.72);if(t>=1){p[15].v=.05;p[15].x=.9;p[19].v=.05}K.update(b,{p},t,ASP);const q=K.predict(b,.03);if(Math.abs(t-1.2)<.01){v3=q[15].v;x3=Math.abs(q[15].x-(cx-.16*.72/ASP))}if(Math.abs(t-2.2)<.01)v9=q[15].v}
 ok('hidden wrist estimated for a moment',v3>.3&&x3*ASP<.35,v3.toFixed(2)+' off '+(x3*ASP).toFixed(2));ok('hidden wrist fades out later',v9<.3,v9.toFixed(2))}
/* 8. two players walk through each other, tracker order is random: nobody swaps */
for(const [nm,same] of [['different shirts',false],['same shirts, different height',true]]){let wrong=0,trials=0;for(let s=0;s<20;s++){seed=100+s;const A=K.newBody(),B=K.newBody(),id=K.newId();let last=null;
  for(let i=0;i<150;i++){const t=i/30,xa=.25+.5*Math.min(1,Math.max(0,(t-1)/2)),xb=.75-.5*Math.min(1,Math.max(0,(t-1)/2));const pa={p:nz(body(xa,.95,.76),.004),col:same?null:[.8,.1,.1],who:0},pb={p:nz(body(xb,.93,same?.56:.7),.004),col:same?null:[.1,.2,.8],who:1};
    let L=R()<.5?[pa,pb]:[pb,pa];if(Math.abs(xa-xb)<.07)L=[R()<.5?pa:pb];const o=K.assign(L,[A,B],t,ASP,id);o.forEach((q,k)=>{if(q){K.update(k?B:A,q,t,ASP);if(t>4)last=last||[],last[k]=q.who}})}
  trials++;if(!last||last[0]!==0||last[1]!==1)wrong++}ok('crossing over, '+nm,wrong===0,wrong+' of '+trials+' swapped')}
/* 9. solo: a stranger walking past does not steal the player */
{const A=K.newBody(),id=K.newId();let stole=0;for(let i=0;i<150;i++){const t=i/30,me={p:body(.5,.95,.72),col:[.8,.1,.1],who:0},st={p:body(-.1+t*.25,.85,.5),col:[.1,.5,.1],who:1};const hide=t>2&&t<2.6;const o=K.assign(hide?[st]:R()<.5?[me,st]:[st,me],[A],t,ASP,id);if(o[0]){if(o[0].who)stole++;else K.update(A,o[0],t,ASP)}}ok('solo player is not stolen',stole===0,stole)}
/* 10. solid body: a small box in the middle of the forearm or thigh is a hit */
{const p=body(.5,.95,.72),c=K.caps(p,.72,ASP),mid=(a,b)=>({x:(p[a].x+p[b].x)/2,y:(p[a].y+p[b].y)/2});for(const [n,a,b] of [['forearm',13,15],['thigh',23,25],['shin',26,28]]){const m=mid(a,b),bx={x:m.x-.004,y:m.y-.006,w:.008,h:.012};ok(n+' is solid',K.gap(c,bx,ASP,'all')<0)}
 ok('clear air is not a hit',K.gap(c,{x:.05,y:.1,w:.1,h:.17},ASP,'all')>.1);ok('head-only test ignores legs',K.gap(c,{x:.4,y:.8,w:.2,h:.2},ASP,'head')>0)}
/* 11. a fast hand between two frames still touches the target in the middle */
{const a=body(.5,.95,.72),b=body(.5,.95,.72);a[15]={x:.4,y:.4,z:0,v:1};b[15]={x:.55,y:.4,z:0,v:1};ok('sweep catches fast hands',K.sweep(a,b,[15],.47,.4,.04,ASP)&&!K.sweep(a,b,[15],.47,.6,.04,ASP))}
console.log(bad?bad+' FAILED':'all passed');process.exit(bad?1:0);
