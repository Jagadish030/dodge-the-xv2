/* Dodge the X 3D stage (three.js). tv.html talks to it through window.DX3D.
   The camera is fixed so that the "play plane" fills the screen exactly: screen point (x,y) in 0..1 always lands on
   the same pixel in 3D and in the 2D effects layer on top, so what you see is what the hit checks use.
   Every frame the game calls DX3D.begin(), then the draw functions below, then DX3D.render().
   Those calls are also written to a short tape, which is what the instant replay plays back from other angles. */
import * as THREE from './vendor/three.module.min.js';
const V3=THREE.Vector3,S=2.4,D=3.6,EY=S/2,FLOOR=.1,PI=Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),lerp=(a,b,k)=>a+(b-a)*k;
const rnd=(()=>{let s=7;return()=>{s=(s*16807)%2147483647;return s/2147483647}})();
const G={on:false,tier:2,asp:16/9,plane:0,k:{},ms:0};
let R=null,scene,cam,arena=null,arenaId='',key,rim,hemi,spark,env=null,T=0,CV=null,PW=1,PH=1;

/* ---------- small helpers ---------- */
const col=c=>new THREE.Color(c);
function canvas(w,h,f){const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);return c}
function tex(w,h,f,rep){const t=new THREE.CanvasTexture(typeof w==='number'?canvas(w,h,f):w);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;if(rep){t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rep[0],rep[1])}return t}
const M4=(x=0,y=0,z=0,rx=0,ry=0,rz=0,sx=1,sy=sx,sz=sx)=>new THREE.Matrix4().compose(new V3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new V3(sx,sy,sz));
/* join parts [geometry, matrix, colour] into one mesh so a whole character costs one or two draw calls */
function merge(parts){const P=[],N=[],C=[],U=[];
  for(const [g0,m,c] of parts){const g=g0.index?g0.toNonIndexed():g0.clone();if(m)g.applyMatrix4(m);const p=g.attributes.position,n=g.attributes.normal,u=g.attributes.uv,cc=g.attributes.color,q=col(c||'#fff'),flip=m&&m.determinant()<0;
    for(let i=0;i<p.count;i++){const k=flip?i-(i%3)+[0,2,1][i%3]:i;P.push(p.getX(k),p.getY(k),p.getZ(k));N.push(n.getX(k),n.getY(k),n.getZ(k));U.push(u?u.getX(k):0,u?u.getY(k):0);if(cc)C.push(cc.getX(k)*q.r,cc.getY(k)*q.g,cc.getZ(k)*q.b);else C.push(q.r,q.g,q.b)}}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('color',new THREE.Float32BufferAttribute(C,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));return g}
const sph=(a=16,b=12)=>new THREE.SphereGeometry(1,a,b),cyl=(a,b,h,s=16)=>new THREE.CylinderGeometry(a,b,h,s),box=(x,y,z)=>new THREE.BoxGeometry(x,y,z),cone=(r,h,s=12)=>new THREE.ConeGeometry(r,h,s),tor=(r,t,a=10,b=28,arc=PI*2)=>new THREE.TorusGeometry(r,t,a,b,arc);
const std=o=>new THREE.MeshStandardMaterial(Object.assign({roughness:.65,metalness:0},o));
const vcol=o=>std(Object.assign({vertexColors:true},o));
const glow=(c,o)=>new THREE.MeshBasicMaterial(Object.assign({color:c,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,fog:false},o));
function roundBox(w,h,d,r=.08){const s=new THREE.Shape(),x=-w/2,y=-h/2;s.moveTo(x+r,y);s.lineTo(x+w-r,y);s.quadraticCurveTo(x+w,y,x+w,y+r);s.lineTo(x+w,y+h-r);s.quadraticCurveTo(x+w,y+h,x+w-r,y+h);s.lineTo(x+r,y+h);s.quadraticCurveTo(x,y+h,x,y+h-r);s.lineTo(x,y+r);s.quadraticCurveTo(x,y,x+r,y);
  const b=Math.min(r*.5,d*.25),g=new THREE.ExtrudeGeometry(s,{depth:d-2*b,bevelEnabled:true,bevelThickness:b,bevelSize:b,bevelOffset:-b,bevelSegments:2,curveSegments:4});g.translate(0,0,-(d-2*b)/2);return g}
/* soft round glow picture used by sprites */
let glowTex=null;const glowT=()=>glowTex||(glowTex=tex(64,64,g=>{const q=g.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(255,255,255,1)');q.addColorStop(.35,'rgba(255,255,255,.45)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,64,64)}));
const halo=(c,s,o=1)=>{const p=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT(),color:c,transparent:true,opacity:o,blending:THREE.AdditiveBlending,depthWrite:false,fog:false}));p.scale.setScalar(s);return p};

/* ---------- screen <-> world ---------- */
const wx=x=>(x-.5)*G.asp*S,wy=y=>(1-y)*S;
/* world point whose picture is at screen (x,y), dz behind (-) or in front (+) of the play plane; f = size factor there */
function at(x,y,dz=0){const z=G.plane+dz,f=(D-z)/D;return{x:wx(x)*f,y:EY+(wy(y)-EY)*f,z,f}}
/* a thing that flies in a straight line from far away and arrives at screen (x,y) on the play plane */
const fly=(x,y,dz)=>{const p=at(x,y,0);p.z+=dz;return p};
G.at=at;

/* ---------- pools: objects are reused from frame to frame ---------- */
const POOL=new Map();
function get(k,make){let p=POOL.get(k);if(!p)POOL.set(k,p={a:[],n:0});let o=p.a[p.n];if(!o){o=make();o.traverse(m=>{if(m.isMesh&&!m.userData.noShadow&&!(m.material&&m.material.transparent))m.castShadow=true});p.a.push(o);scene.add(o)}p.n++;o.visible=true;return o}
function closePools(){for(const p of POOL.values())for(let i=p.n;i<p.a.length;i++)p.a[i].visible=false}

/* ================= athletes ================= */
/* a tube whose rings are placed every frame: skin and cloth bend smoothly at elbows and knees, no visible joints */
class Tubes{
  constructor(defs,uv){this.defs=defs;let nv=0,ni=0;for(const d of defs){d.o=nv;nv+=d.rings*(d.segs+1);ni+=(d.rings-1)*d.segs*6}
    this.p=new Float32Array(nv*3);this.n=new Float32Array(nv*3);const ix=[];for(const d of defs)for(let r=0;r<d.rings-1;r++)for(let s=0;s<d.segs;s++){const a=d.o+r*(d.segs+1)+s,b=a+d.segs+1;ix.push(a,b,a+1,b,b+1,a+1)}
    const g=this.g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(this.p,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('normal',new THREE.BufferAttribute(this.n,3).setUsage(THREE.DynamicDrawUsage));
    if(uv)g.setAttribute('uv',new THREE.BufferAttribute(uv,2));else{this.c=new Float32Array(nv*3);g.setAttribute('color',new THREE.BufferAttribute(this.c,3))}g.setIndex(ix)}
  ring(d,r,c,u,v,ru,rv){let k=(d.o+r*(d.segs+1))*3;for(let s=0;s<=d.segs;s++){const a=s/d.segs*PI*2,co=Math.cos(a),si=Math.sin(a);const p=this.p,n=this.n;
      p[k]=c.x+u.x*ru*co+v.x*rv*si;p[k+1]=c.y+u.y*ru*co+v.y*rv*si;p[k+2]=c.z+u.z*ru*co+v.z*rv*si;
      const e=co/ru,f=si/rv,x=u.x*e+v.x*f,y=u.y*e+v.y*f,z=u.z*e+v.z*f,l=Math.hypot(x,y,z)||1;n[k]=x/l;n[k+1]=y/l;n[k+2]=z/l;k+=3}}
  paint(d,r,q){let k=(d.o+r*(d.segs+1))*3;for(let s=0;s<=d.segs;s++){this.c[k]=q.r;this.c[k+1]=q.g;this.c[k+2]=q.b;k+=3}}
  done(){this.g.attributes.position.needsUpdate=true;this.g.attributes.normal.needsUpdate=true}
}
/* [position along the limb, thickness in body heights, part] : a repeated position makes a crisp hem */
const ARM=[[0,.030,0],[.1,.037,0],[.24,.036,0],[.36,.034,0],[.36,.0275,1],[.44,.026,1],[.5,.0245,1],[.56,.0255,1],[.66,.027,1],[.8,.022,1],[.92,.0175,1],[1,.0165,1]];
const LEG=[[0,.052,0],[.1,.058,0],[.24,.053,0],[.38,.049,0],[.38,.042,1],[.46,.036,1],[.52,.034,1],[.6,.037,1],[.7,.038,1],[.7,.040,2],[.8,.033,2],[.92,.025,2],[1,.023,2]];
const TRUNK=[[-.16,.052,.050],[-.07,.090,.068],[.04,.094,.070],[.2,.078,.060],[.4,.076,.056],[.6,.088,.062],[.78,.097,.064],[.9,.099,.058],[1,.088,.046],[1.06,.056,.036],[1.1,.034,.030],[1.24,.031,.030],[1.42,.031,.030]];
const v=()=>new V3();
const HEADG=()=>{const sk=sph(26,20),p=sk.attributes.position;for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const lo=Math.max(0,-y);x*=.8*(1-.24*Math.pow(lo,1.4));z*=.93;if(lo>0&&z>0)z*=1-.1*lo;if(z>0&&y>.0&&y<.32)z*=1-.03*(1-Math.abs(x)/.8);y*=y<0?1.1:1;p.setXYZ(i,x,y,z)}sk.computeVertexNormals();return sk};
let GEO=null;
function geo(){if(GEO)return GEO;const sk=HEADG(),hair=sk.toNonIndexed(),p=hair.attributes.position,keep=[];
  for(let t=0;t<p.count;t+=3){let cy=0,cz=0,cx=0;for(let k=0;k<3;k++){cx+=p.getX(t+k)/3;cy+=p.getY(t+k)/3;cz+=p.getZ(t+k)/3}if(cy>.5*cz+.08+.12*Math.max(0,.5-Math.abs(cx))*(cz>0?1:0)){for(let k=0;k<3;k++){const x=p.getX(t+k),y=p.getY(t+k),z=p.getZ(t+k),n=1.055+.018*Math.sin(x*31+z*17)+.05*Math.max(0,y-.4);keep.push(x*n,y*n+.01,z*n)}}}
  const hg=new THREE.BufferGeometry();hg.setAttribute('position',new THREE.Float32BufferAttribute(keep,3));hg.computeVertexNormals();
  const eye=sph(12,10);
  const head=(skin,hairC)=>{const dk=col(skin).multiplyScalar(.82);return merge([[sk,null,skin],[hg,null,hairC],[sph(10,8),M4(0,-.1,.93,0,0,0,.105,.19,.15),skin],[sph(8,6),M4(-.06,-.2,.94,0,0,0,.06,.05,.08),dk],[sph(8,6),M4(.06,-.2,.94,0,0,0,.06,.05,.08),dk],
    [sph(10,8),M4(-.8,-.04,-.04,0,-.3,.1,.075,.19,.13),skin],[sph(10,8),M4(.8,-.04,-.04,0,.3,-.1,.075,.19,.13),skin]])};
  const eyes=merge([[eye,M4(-.29,.08,.765,0,0,0,.15,.115,.09),'#f4f3f0'],[eye,M4(.29,.08,.765,0,0,0,.15,.115,.09),'#f4f3f0'],[eye,M4(-.285,.08,.838,0,0,0,.072,.076,.024),'#3a2415'],[eye,M4(.285,.08,.838,0,0,0,.072,.076,.024),'#3a2415'],[eye,M4(-.283,.08,.858,0,0,0,.036,.038,.012),'#060404'],[eye,M4(.283,.08,.858,0,0,0,.036,.038,.012),'#060404'],[eye,M4(-.263,.108,.868,0,0,0,.017),'#ffffff'],[eye,M4(.303,.108,.868,0,0,0,.017),'#ffffff']]);
  const brow=merge([[sph(10,6),M4(-.3,0,0,0,-.25,.06,.17,.032,.04),'#fff'],[sph(10,6),M4(.3,0,0,0,.25,-.06,.17,.032,.04),'#fff']]);
  const mouth=merge([[sph(14,8),M4(0,.012,0,0,0,0,.2,.035,.05),'#b05a50'],[sph(14,8),M4(0,-.022,0,0,0,0,.17,.042,.055),'#c46a5e']]),open=merge([[sph(14,10),M4(0,0,0,0,0,0,.2,.11,.05),'#4a0f14'],[sph(10,6),M4(0,.062,.02,0,0,0,.15,.03,.035),'#ffffff']]);
  /* open hand: palm, four fingers, thumb. y = fingers, z = back of the hand to the viewer */
  const fin=(x,l,a)=>[new THREE.CapsuleGeometry(.105,l,3,8),M4(x,.62+l/2,0,0,0,a),'#fff'];
  const hand=merge([[sph(12,10),M4(0,.28,0,0,0,0,.42,.48,.19),'#fff'],fin(-.3,.42,.1),fin(-.1,.55,.03),fin(.11,.52,-.03),fin(.3,.36,-.12),[new THREE.CapsuleGeometry(.12,.36,3,8),M4(.5,.34,.05,0,0,-.75),'#fff']]);
  /* trainer: z = toe */
  const up=sph(18,12),q=up.attributes.position;for(let i=0;i<q.count;i++){let x=q.getX(i),y=q.getY(i),z=q.getZ(i);if(y<-.2)y=-.2;if(z>0)y*=1-.45*z;x*=1-.14*Math.max(0,-z);q.setXYZ(i,x*.42,y*.55,z)}up.computeVertexNormals();
  const so=cyl(1,1,.16,20);const shoe=c=>merge([[up,M4(0,.1,.2),'#eef1f6'],[so,M4(0,-.08,.2,0,0,0,.45,1,1.03),'#ffffff'],[so,M4(0,-.16,.2,0,0,0,.44,.4,1.01),'#1c1e26'],[cyl(.33,.4,.3,14),M4(0,.38,-.32),'#20232c'],[tor(.42,.06,6,20,PI),M4(0,.02,.12,0,0,0,1.02,1.05,2.6),c],[box(.3,.05,.5),M4(0,.4,.32,.42),'#d5dae4']]);
  return GEO={head,eyes,brow,mouth,open,hand,shoe}}
const TILES={};
function jersey(L){const t=tex(256,256,(g,w,h)=>{const c=L.col,d=L.dark,gr=g.createLinearGradient(0,0,0,h);gr.addColorStop(0,DX.shade(c,.06));gr.addColorStop(1,DX.shade(c,-.12));g.fillStyle=gr;g.fillRect(0,0,w,h);
  g.fillStyle='rgba(0,0,0,.07)';for(let y=0;y<h;y+=5)for(let x=(y%2)*2;x<w;x+=5)g.fillRect(x,y,2,2);
  g.fillStyle=d;for(const x of [0,.25,.75])g.fillRect((x*w-9+w)%w,0,18,h);g.fillStyle='rgba(255,255,255,.85)';for(const x of [.25,.75]){g.fillRect(x*w-12,0,2.5,h);g.fillRect(x*w+10,0,2.5,h)}
  g.fillStyle=DX.shade(d,-.35);g.fillRect(0,h*.86,w,h*.14);g.fillStyle='rgba(255,255,255,.8)';g.fillRect(0,h*.855,w,2.5);g.fillStyle='#fff';g.fillRect(0,0,w,h*.105);g.fillStyle=skinOf(L);g.fillRect(0,0,w,h*.07);
  g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';g.font='600 92px Teko,"Arial Narrow",sans-serif';for(const x of [.5,0,1]){g.lineWidth=6;g.strokeStyle='rgba(0,0,0,.35)';g.strokeText(L.num||'',x*w,h*.45);g.fillText(L.num||'',x*w,h*.45)}});t.wrapS=THREE.RepeatWrapping;return t}
const skinOf=L=>DX.shade(L.skin,-.1);
/* the 14 dress-up items, in head-radius units */
function maskMesh(id,c){const P=[],a=(g,m,k)=>P.push([g,m,k]);let em=null;
  if(id==='crown'){a(cyl(.8,.76,.3,24),M4(0,.88,0),'#ffc83d');for(let k=0;k<8;k++){const t=k/8*PI*2;a(cone(.16,.42,6),M4(Math.sin(t)*.7,1.2,Math.cos(t)*.7),'#ffc83d');a(sph(8,6),M4(Math.sin(t)*.79,.9,Math.cos(t)*.79,0,0,0,.075),['#ff3b5c','#2b7bff','#21c46b'][k%3])}}
  else if(id==='shades'){for(const s of [-1,1]){a(sph(14,10),M4(s*.32,.07,.86,0,s*.25,0,.27,.18,.06),'#0c0c12');a(box(.05,.05,.95),M4(s*.8,.12,.35,0,s*.05),'#0c0c12')}a(box(.16,.05,.05),M4(0,.12,.93),'#0c0c12')}
  else if(id==='mustache'){for(const s of [-1,1]){a(sph(12,8),M4(s*.15,-.3,.9,0,0,s*-.25,.2,.075,.08),'#2b1a0e');a(sph(10,8),M4(s*.36,-.27,.82,0,0,s*.5,.12,.04,.05),'#2b1a0e')}}
  else if(id==='cat'||id==='devil'||id==='bunny'){for(const s of [-1,1]){if(id==='cat'){a(cone(.3,.62,4),M4(s*.5,1.08,0,0,.78,s*-.3),c);a(cone(.18,.42,4),M4(s*.5,1.04,.1,0,.78,s*-.3),'#ffb3c8')}
      else if(id==='devil'){a(cone(.2,.4,10),M4(s*.42,1.02,.15,0,0,s*-.35),'#c8102e');a(cone(.13,.42,10),M4(s*.58,1.3,.15,0,0,s*.12),'#e0182d')}
      else{a(sph(12,10),M4(s*.32,1.52,0,0,0,s*-.14,.2,.66,.12),'#f7f4f2');a(sph(12,10),M4(s*.32,1.5,.07,0,0,s*-.14,.11,.48,.08),'#ffb3c8')}}
    if(id!=='devil')a(tor(.83,.045,6,24,PI),M4(0,.12,0,0,0,0),'#22202c')}
  else if(id==='party'){a(cone(.5,1.15,20),M4(.1,1.42,0,0,0,-.12),c);a(sph(10,8),M4(.17,2,0,0,0,0,.14),'#fff');for(let k=0;k<9;k++){const t=k*2.4,y=.95+k*.09,r=.46-.043*k;a(sph(6,5),M4(.05+Math.sin(t)*r+k*.012,y,Math.cos(t)*r,0,0,0,.06),k%2?'#ffc83d':'#fff')}}
  else if(id==='flowers'){a(tor(.82,.05,6,28),M4(0,.55,0,PI/2-.15),'#1f8a4a');for(let k=0;k<9;k++){const t=k/9*PI*2,x=Math.sin(t)*.84,z=Math.cos(t)*.86,cc=['#ff4fb8','#ffc83d','#ffffff','#a35cff','#ff7a2f'][k%5];for(let n=0;n<5;n++){const q=n*1.257;a(sph(6,5),M4(x+Math.cos(q)*.1,.58+Math.sin(q)*.1+(z>0?.1:0),z,0,0,0,.085),cc)}a(sph(6,5),M4(x*1.06,.58+(z>0?.1:0),z*1.08,0,0,0,.05),'#ff9a1f')}}
  else if(id==='halo'){a(tor(.6,.07,8,32),M4(0,1.45,0,PI/2-.2),'#ffe27a');em='#ffcf40'}
  else if(id==='pirate'){a(sph(20,10),M4(0,.62,0,0,0,0,.92,.5,.98),'#15131c');for(const s of [-1,1])a(sph(18,8),M4(0,.72,s*.62,s*.75,0,0,1.18,.5,.09),'#15131c');a(tor(1.02,.035,6,30,PI),M4(0,.55,.86,-.3),'#ffc83d');a(sph(10,8),M4(0,.92,.88,0,0,0,.13),'#f4f4f0');a(sph(12,8),M4(-.3,.08,.86,0,0,0,.2,.17,.06),'#0c0c12')}
  else if(id==='wizard'){a(cyl(1.25,1.25,.06,28),M4(0,.6,0,-.08),'#3b1590');a(cone(.78,1.6,22),M4(0,1.42,0,-.06,0,.08),'#5a2fc0');a(tor(.76,.07,6,26),M4(0,.7,0,PI/2),'#ffc83d');for(let k=0;k<6;k++)a(sph(6,5),M4(Math.sin(k*1.7)*(.5-.05*k),1+.2*k,Math.abs(Math.cos(k*1.7))*(.55-.06*k)+.05,0,0,0,.06),'#ffe27a')}
  else if(id==='pagdi'){const o=c==='#2b7bff'?'#ff9a1f':'#e8541c';a(sph(22,14),M4(0,.62,-.02,0,0,0,.94,.62,1.0),o);for(let k=0;k<5;k++)a(tor(.86-.05*k,.13,8,28),M4(0,.5+k*.13,0,PI/2+(k%2?.16:-.16),0,k*.4),DX.shade(o,k%2?.12:-.1));a(sph(10,8),M4(0,.88,.92,0,0,0,.12),'#21c46b');a(tor(.13,.03,6,16),M4(0,.88,.96),'#ffc83d');a(cone(.09,.6,8),M4(.04,1.32,.8,-.1),'#fff')}
  else if(id==='phones'){a(tor(.98,.075,8,28,PI),M4(0,.05,0),'#22202c');for(const s of [-1,1]){a(cyl(.32,.32,.2,18),M4(s*.92,-.02,-.02,0,0,PI/2),'#1a1822');a(cyl(.24,.24,.22,18),M4(s*.96,-.02,-.02,0,0,PI/2),c)}}
  else return null;
  const m=new THREE.Mesh(merge(P),vcol({roughness:.45,metalness:['crown'].includes(id)?.6:.05,emissive:em||'#000',emissiveIntensity:em?.9:0}));return m}

const _u=v(),_w=v(),_t=v(),_c=v(),_a=v(),_b=v(),_f=v(),_m=new THREE.Matrix4(),_q=new THREE.Quaternion();
class Athlete{
  constructor(){const g=geo();this.root=new THREE.Group();scene.add(this.root);this.key='';
    this.limb=new Tubes([ARM,ARM,LEG,LEG].map(a=>({rings:a.length,segs:12})));const seg=22,uv=new Float32Array(TRUNK.length*(seg+1)*2);let k=0;for(const r of TRUNK)for(let s=0;s<=seg;s++){uv[k++]=.75-s/seg;uv[k++]=(r[0]+.13)/1.23}
    this.trunk=new Tubes([{rings:TRUNK.length,segs:seg}],uv);
    this.mL=vcol({roughness:.72});this.mT=std({roughness:.78});this.mH=vcol({roughness:.6});this.mS=std({roughness:.6});this.mE=vcol({roughness:.25});this.mB=std({roughness:.9});this.mShoe=vcol({roughness:.5});this.mats=[this.mL,this.mT,this.mH,this.mS,this.mE,this.mB,this.mShoe];
    const M=(gg,m,p)=>{const o=new THREE.Mesh(gg,m);o.castShadow=true;o.frustumCulled=false;(p||this.root).add(o);return o};
    M(this.limb.g,this.mL);M(this.trunk.g,this.mT);this.head=new THREE.Group();this.root.add(this.head);this.eyes=M(g.eyes,this.mE,this.head);this.brow=M(g.brow,this.mB,this.head);this.mouth=M(g.mouth,this.mE,this.head);this.open=M(g.open,this.mE,this.head);this.mouth.position.set(0,-.43,.78);this.open.position.set(0,-.45,.785);
    this.hands=[0,1].map(()=>M(g.hand,this.mS));this.shoes=[0,1].map(()=>M(g.head('#fff','#fff'),this.mShoe));
    this.blob=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({map:tex(64,64,c=>{const q=c.createRadialGradient(32,32,0,32,32,32);q.addColorStop(0,'rgba(0,0,0,.75)');q.addColorStop(1,'rgba(0,0,0,0)');c.fillStyle=q;c.fillRect(0,0,64,64)}),transparent:true,depthWrite:false}));this.blob.rotation.x=-PI/2;this.root.add(this.blob);
    this.shield=new THREE.Mesh(sph(24,18),glow('#5ff4ff',{opacity:.22}));this.root.add(this.shield);this.ice=new THREE.Mesh(roundBox(1,1,.7,.08),std({color:'#bfeaff',transparent:true,opacity:.4,roughness:.08,metalness:.1}));this.root.add(this.ice);
    this.J=Array.from({length:33},v);this.hq=new THREE.Quaternion();this.hT=-9}
  dress(L){const k=[L.col,L.dark,L.skin,L.hair,L.num,L.mask].join('|');if(k===this.key)return;this.key=k;const g=geo(),sk=skinOf(L);
    if(this.mT.map)this.mT.map.dispose();this.mT.map=jersey(L);this.mT.needsUpdate=true;this.mS.color.set(sk);this.mB.color.set(DX.shade(L.hair||'#2b1b12',-.1));
    if(this.face){this.head.remove(this.face);this.face.geometry.dispose()}this.face=new THREE.Mesh(g.head(sk,L.hair||'#2b1b12'),this.mH);this.face.castShadow=true;this.head.add(this.face);
    if(this.mask){this.head.remove(this.mask);this.mask.geometry.dispose();this.mask.material.dispose()}this.mask=maskMesh(L.mask,L.col);if(this.mask){this.mask.castShadow=true;this.head.add(this.mask)}
    const sg=g.shoe(L.col);this.shoes.forEach(s=>s.geometry=sg);
    const cl=[col(L.col),col(sk)],lg=[col(DX.shade(L.dark,-.35)),col(sk),col('#f2f4f8')];this.limb.defs.forEach((d,i)=>{const P=i<2?ARM:LEG;for(let r=0;r<d.rings;r++)this.limb.paint(d,r,(i<2?cl:lg)[P[r][2]])});this.limb.g.attributes.color.needsUpdate=true}
  /* bend a limb A-B-C through its joint with a rounded corner */
  bend(d,P,A,B,C,h,front,out){const l1=A.distanceTo(B),l2=B.distanceTo(C),w=.13,n=P.length,pt=(t,o)=>{if(t<=.5-w)return o.lerpVectors(A,B,t*2);if(t>=.5+w)return o.lerpVectors(B,C,t*2-1);const k=(t-.5+w)/(2*w);_a.lerpVectors(A,B,1-2*w);_b.lerpVectors(B,C,2*w);return o.set(0,0,0).addScaledVector(_a,(1-k)*(1-k)).addScaledVector(B,2*k*(1-k)).addScaledVector(_b,k*k)};
    _u.copy(front);const p0=this.q0||(this.q0=v()),p1=this.q1||(this.q1=v());
    for(let r=0;r<n;r++){const t=P[r][0];pt(t,_c);pt(Math.max(0,t-.03),p0);pt(Math.min(1,t+.03),p1);_t.subVectors(p1,p0);if(_t.lengthSq()<1e-9)_t.set(0,-1,0);_t.normalize();
      _u.addScaledVector(_t,-_u.dot(_t));if(_u.lengthSq()<1e-6)_u.set(_t.y,-_t.x,.1);_u.normalize();_w.crossVectors(_t,_u);const q=P[r][1]*h;this.limb.ring(d,r,_c,_u,_w,q,q)}}
  /* J: 33 joints in world space, h: body height in world units */
  pose(J,h,o,vis){const t=T;
    const hip=this.hip||(this.hip=v()),sh=this.sh||(this.sh=v()),ax=this.ax||(this.ax=v()),bx=this.bx||(this.bx=v()),up=this.up||(this.up=v()),fr=this.fr||(this.fr=v());
    hip.addVectors(J[23],J[24]).multiplyScalar(.5);sh.addVectors(J[11],J[12]).multiplyScalar(.5);up.subVectors(sh,hip);const tl=up.length()||1;up.divideScalar(tl);
    ax.subVectors(J[24],J[23]);bx.subVectors(J[12],J[11]);const sw=bx.length();ax.addScaledVector(up,-ax.dot(up));bx.addScaledVector(up,-bx.dot(up)*.6);if(ax.lengthSq()<1e-6)ax.set(1,0,0);if(bx.lengthSq()<1e-6)bx.copy(ax);ax.normalize();bx.normalize();
    fr.crossVectors(bx,up).normalize();const wide=clamp(sw/(h*.2),.82,1.3);
    const d=this.trunk.defs[0];TRUNK.forEach((r,i)=>{const k=clamp(r[0],0,1);_u.lerpVectors(ax,bx,k).normalize();_w.crossVectors(_u,up).normalize();_c.copy(hip).addScaledVector(up,r[0]*tl).addScaledVector(_w,Math.sin(k*PI)*h*.008);const b=1+.012*Math.sin(t*2.2+(o.seed||0))*(k>.5&&k<.95?1:0);this.trunk.ring(d,i,_c,_u,_w,r[1]*h*(k>.55?wide:lerp(1,wide,.4)),r[2]*h*b)});this.trunk.done();
    /* limbs start a little inside the trunk so no gap can open at shoulders and hips */
    const A=this.A||(this.A=v()),B2=this.B2||(this.B2=v());
    const D4=this.limb.defs;for(let s=0;s<2;s++){A.copy(J[11+s]).lerp(sh,.12);A.addScaledVector(up,-h*.012);B2.copy(J[13+s]);if(!vis[13+s])B2.copy(A).addScaledVector(up,-h*.17);const C=this.C||(this.C=v());C.copy(J[15+s]);if(!vis[15+s])C.copy(B2).addScaledVector(up,-h*.15);this.bend(D4[s],ARM,A,B2,C,h,fr);
      const hd=this.hands[s];_t.subVectors(J[19+s],J[15+s]);_f.subVectors(C,B2).normalize();if(_t.length()<h*.02||!vis[19+s])_t.copy(_f);else _t.normalize().lerp(_f,.5);_t.normalize();_u.crossVectors(_t,fr);if(_u.lengthSq()<1e-4)_u.copy(bx);_u.normalize();_w.crossVectors(_u,_t);_m.makeBasis(_u,_t,_w);hd.quaternion.setFromRotationMatrix(_m);hd.position.copy(C);const q=h*.055;hd.scale.set(s?-q:q,q,q)}
    for(let s=0;s<2;s++){A.copy(J[23+s]).lerp(hip,-.12);B2.copy(J[25+s]);if(!vis[25+s])B2.copy(A).addScaledVector(up,-h*.24);const C=this.C;C.copy(J[27+s]);if(!vis[27+s])C.copy(B2).add(_t.set(0,-h*.23,0));this.bend(D4[2+s],LEG,A,B2,C,h,fr);
      const sho=this.shoes[s];_t.subVectors(J[31+s],J[29+s]);const flat=C.y-(FLOOR+h*.03)<h*.05;if(_t.length()<h*.03||!vis[31+s])_t.copy(fr).addScaledVector(bx,(s?1:-1)*.35);_t.normalize();_t.lerp(_f.copy(fr).addScaledVector(bx,(s?1:-1)*.3),.55);if(flat)_t.y=0;_t.normalize();_u.set(0,1,0).addScaledVector(_t,-_t.y).normalize();_w.crossVectors(_u,_t).normalize();_m.makeBasis(_w,_u,_t);sho.quaternion.slerp(_q.setFromRotationMatrix(_m),.35);
      sho.position.copy(C);sho.position.y=Math.max(FLOOR+h*.014,C.y-h*.026);sho.scale.setScalar(h*.068)}
    this.limb.done();
    /* head: turns, tilts and nods with ears and nose; eased so it never twitches */
    const hr=h*.066,e=_c;if(vis[7]&&vis[8])e.addVectors(J[7],J[8]).multiplyScalar(.5);else e.copy(J[0]).addScaledVector(fr,-hr*.8);
    _u.subVectors(J[8],J[7]);if(!vis[7]||!vis[8]||_u.lengthSq()<1e-6)_u.copy(bx);_u.normalize().lerp(bx,.25).normalize();_t.copy(up).lerp(_f.set(0,1,0),.6);_t.addScaledVector(_u,-_t.dot(_u)).normalize();_w.crossVectors(_u,_t).normalize();
    const nod=vis[0]?clamp((J[0].y-e.y)/hr+.12,-.7,.7):0;_m.makeBasis(_u,_t,_w);_q.setFromRotationMatrix(_m).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-nod*.6,0,o.face==='hit'?Math.sin(t*30)*.12:0)));
    if(t-this.hT>.3||t<this.hT)this.hq.copy(_q);else this.hq.slerp(_q,1-Math.exp(-(t-this.hT)*16));this.hT=t;this.head.quaternion.copy(this.hq);
    /* keep the neck believable: the head sits on the shoulders */
    const nk=_a.subVectors(e,sh),nl=nk.length(),want=clamp(nl,h*.105,h*.165);nk.multiplyScalar(want/(nl||1));this.head.position.copy(sh).add(nk);this.head.scale.setScalar(hr);
    const f=o.face||'idle',bl=((t+(o.seed||0))%3.7)<.12||f==='frozen';this.eyes.scale.y=bl?.12:f==='happy'?.86:f==='hit'?1.25:1;this.eyes.position.y=bl?.07:f==='happy'?.022:f==='hit'?-.02:0;
    this.brow.position.set(0,f==='worried'||f==='hit'?.35:f==='happy'?.33:.28,.83);const op=f==='happy'||f==='hit';this.open.visible=op;this.mouth.visible=!op;this.open.scale.set(f==='hit'?.6:1.15,f==='hit'?1.35:.95,1);
    this.blob.position.set(hip.x,FLOOR+.004,(J[27].z+J[28].z)/2-.02);const air=clamp((Math.min(J[27].y,J[28].y)-FLOOR-h*.04)/(h*.25),0,1);this.blob.scale.set(h*(.42+.15*air),h*.24,1);this.blob.material.opacity=(1-.6*air)*(o.alpha??1)*(R.shadowMap.enabled?.55:1);
    this.shield.visible=!!o.shield;if(o.shield){this.shield.position.copy(hip).addScaledVector(up,h*.03);this.shield.scale.set(h*.33,h*.6,h*.33);this.shield.material.opacity=.16+.08*Math.sin(t*6)}
    this.ice.visible=!!o.iced;if(o.iced){this.ice.position.copy(hip);this.ice.scale.set(h*.5,h*1.12,h*.45)}
    const al=o.alpha??1;for(const m of this.mats){const tr=al<.99;if(m.transparent!==tr){m.transparent=tr;m.needsUpdate=true}m.opacity=al}
    const hot=o.fire?.22+.1*Math.sin(t*9):o.hurt?.5:0;this.mT.emissive.set(o.fire?'#ff6a10':'#ff2030');this.mT.emissiveIntensity=hot;this.mL.emissive.set(o.fire?'#ff6a10':'#ff2030');this.mL.emissiveIntensity=hot*.6}
}
const ATH=[];const ath=i=>ATH[i]||(ATH[i]=new Athlete());
const vis=new Array(33);
/* idx: which person (keeps their clothes ready), p: 33 screen points with depth, o: {look,face,ht,floor,...} */
function player(idx,p,L,o){const a=ath(idx);a.dress(L);a.used=1;const ht=o.ht||.72,fs=clamp((o.floor||.93)+.03*ht,.55,1.02),m=clamp((EY-FLOOR)/Math.max(.01,EY-wy(fs)),.86,1.75);G.k[idx]=m;
  const h=ht*S*m,sq=o.sq||0,py=o.floor||.93,px=(p[23].x+p[24].x)/2;let hz=(p[23].z+p[24].z)/2||0;
  for(let j=0;j<33;j++){const q=p[j];vis[j]=q.v>.3;const x=sq?px+(q.x-px)*(1+sq):q.x,y=sq?py+(q.y-py)*(1-sq):q.y,zj=clamp(-((q.z||0)-hz)*G.asp*S*m*.6,-.5*h*.6,.5*h*.6),f=m-zj/D;a.J[j].set(wx(x)*f,EY+(wy(y)-EY)*f,D-D*m+zj)}
  if(!vis[7]){a.J[7].copy(a.J[0])}if(!vis[8]){a.J[8].copy(a.J[0])}
  a.pose(a.J,h,o,vis);return m}

/* ================= game objects ================= */
const steel=()=>TILES.steel||(TILES.steel=std({color:'#59627a',roughness:.38,metalness:.75}));
/* X blocks: up to 110 of each kind, drawn in one go */
const BK={};
function blocks(kind){let b=BK[kind];if(b)return b;const boss=kind[0]==='b',hot=kind==='hit'||kind==='bossHit',m1=std({color:hot?'#a01428':boss?'#3a1220':'#4b5367',roughness:.36,metalness:.7,emissive:hot?'#ff2030':'#000',emissiveIntensity:hot?.55:0}),t=tex(G.tiles[kind]),m2=std({map:t,roughness:.42,metalness:.35,emissive:'#fff',emissiveMap:t,emissiveIntensity:hot?.55:.16,transparent:false,alphaTest:.3});
  const f=new THREE.PlaneGeometry(.97,.97);f.translate(0,0,.303);b={a:new THREE.InstancedMesh(roundBox(1,1,.6,.13),m1,110),f:new THREE.InstancedMesh(f,m2,110),n:0};b.a.castShadow=true;for(const i of [b.a,b.f]){i.frustumCulled=false;i.count=0;scene.add(i)}return BK[kind]=b}
function put(kind,x,y,z,s,rz){const b=blocks(kind);if(b.n>=110)return;_m.compose(_c.set(x,y,z),_q.setFromEuler(new THREE.Euler(0,0,rz||0)),_a.set(s,s,s));b.a.setMatrixAt(b.n,_m);b.f.setMatrixAt(b.n,_m);b.n++}
/* a hazard box covering screen rect (x,y,w,h); ts = block size; far: 1 = just launched, 0 = arrived */
function block(x,y,w,h,ts,kind,far,sc=1){const W=G.asp,s=Math.min(w*W,h,ts)*.94,nc=Math.max(1,Math.floor(w*W/s)),nr=Math.max(1,Math.floor(h/s)),gx=nc>1?(w*W-s)/(nc-1):0,gy=nr>1?(h-s)/(nr-1):0;
  for(let r=0;r<nr;r++)for(let k=0;k<nc;k++){const cx=x+(nc>1?(k*gx+s/2)/W:w/2),cy=y+(nr>1?r*gy+s/2:h/2),p=fly(cx,cy,-far*11.5);put(kind,p.x,p.y+Math.sin(far*PI)*.5,p.z,s*S*p.f*sc,far*1.6*((r+k)%2?1:-1))}}
function roller(x,y,r,ang){const o=get('roller',()=>{const P=[[cyl(1,1,2.6,28),M4(0,0,0,PI/2),'#5a6378'],[cyl(1.03,1.03,.3,28),M4(0,0,.95,PI/2),'#ffb21e'],[cyl(1.03,1.03,.3,28),M4(0,0,-.95,PI/2),'#ffb21e'],[cyl(.3,.3,2.9,14),M4(0,0,0,PI/2),'#1c202b']];
    for(let k=0;k<10;k++)for(let z=-1;z<=1;z++){const a=k*.628+(z?.3:0);P.push([cone(.13,.42,8),M4(Math.cos(a)*1.14,Math.sin(a)*1.14,z*.55,0,0,a-PI/2),'#d6dbe6'])}return new THREE.Mesh(merge(P),vcol({roughness:.35,metalness:.7}))});const p=at(x,y);o.position.set(p.x,p.y,p.z);o.scale.setScalar(r*S*p.f);o.rotation.z=-ang}
function disc(x,y,r,ang){const o=get('disc',()=>{const g=new THREE.Group(),P=[[cyl(.62,.62,.16,28),null,'#2a3040'],[cyl(.3,.3,.3,18),null,'#8f98ad'],[tor(.72,.07,8,36),M4(0,0,0,PI/2),'#737d94']];for(let k=0;k<14;k++){const a=k/14*PI*2;P.push([cone(.13,.4,4),M4(Math.cos(a)*.9,0,Math.sin(a)*.9,0,-a,-PI/2),'#dfe4ee'])}g.add(new THREE.Mesh(merge(P),vcol({roughness:.25,metalness:.85})));const t=new THREE.Mesh(tor(.74,.05,8,40),new THREE.MeshBasicMaterial({color:'#ff3355'}));t.rotation.x=PI/2;g.add(t,halo('#ff2f55',3.4,.7));return g});const p=at(x,y);o.position.set(p.x,p.y,p.z);o.scale.setScalar(r*S*p.f);o.rotation.set(.5,ang,0,'XYZ')}
/* wall with a hole: the cut-out picture stacked in slices, so the hole has real thickness */
let WT=null;
function wall(cv,dz,alpha,xo){if(!WT||WT.cv!==cv){if(WT)WT.t.dispose();const t=tex(cv);t.generateMipmaps=false;t.minFilter=THREE.LinearFilter;WT={cv,t}}
  const n=G.tier>1?7:G.tier?5:3,o=get('wall',()=>{const g=new THREE.Group();for(let k=0;k<7;k++){const m=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshLambertMaterial({alphaTest:.5,transparent:true}));m.userData.noShadow=true;g.add(m)}return g});
  const p=at(.5+(xo||0),.5,0),w=G.asp*S*p.f,h=S*p.f;o.position.set(p.x,p.y,p.z+dz);o.children.forEach((m,k)=>{m.visible=k<n;if(m.material.map!==WT.t){m.material.map=WT.t;m.material.needsUpdate=true}m.position.z=-.34*k/(n-1);m.scale.set(w,h,1);m.renderOrder=20-k;m.material.opacity=alpha;const c=k?.42-.1*k/n:1;m.material.color.setRGB(c,c,c);m.material.depthWrite=alpha>.6})}
/* fruit */
const FR={};
function fruitGeo(ty){if(FR[ty])return FR[ty];const st='#4a2f14',lf='#2f9a3c',leaf=(x,y,r)=>[sph(10,6),M4(x,y,0,0,.3,r,.3,.03,.13),lf];let P,mat;
  if(ty==='melon'){const t=tex(256,128,(g,w,h)=>{g.fillStyle='#3f9a3f';g.fillRect(0,0,w,h);for(let k=0;k<11;k++){const x=k/11*w;g.fillStyle='#1c5a24';g.beginPath();g.moveTo(x-6,0);for(let y=0;y<=h;y+=8)g.lineTo(x-7-rnd()*4,y);for(let y=h;y>=0;y-=8)g.lineTo(x+7+rnd()*4,y);g.fill()}});return FR[ty]={g:sph(26,18),m:std({map:t,roughness:.35}),r:'#1f6a2a',f:'#ff4560',s:1}}
  if(ty==='orange'){P=[[sph(22,16),null,'#ff8a14'],[cyl(.07,.1,.08,8),M4(0,.99,0),st],leaf(.24,1.05,.35)];mat={roughness:.5}}
  else if(ty==='apple'||ty==='gold'){const s=sph(24,18),p=s.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),q=Math.hypot(x,z);p.setXYZ(i,x*(1.02+.08*y),y*.93-.22*Math.exp(-q*q*9)*Math.sign(y),z*(1.02+.08*y))}s.computeVertexNormals();const a=ty==='gold'?'#ffc22e':'#d11a2a';P=[[s,null,a],[cyl(.035,.05,.42,8),M4(.03,.92,0,0,0,-.2),st],leaf(.28,1.02,.3)];mat=ty==='gold'?{roughness:.18,metalness:.85,emissive:'#7a4a00',emissiveIntensity:.5}:{roughness:.28}}
  else if(ty==='mango'){const s=sph(22,16),p=s.attributes.position,c=[];for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i);p.setXYZ(i,x*.8+.12*y*y,y*1.06,z*.7);const k=clamp(.5+.5*x+.2*y,0,1),q=col('#ffb41f').lerp(col('#e0431c'),k*.75);c.push(q.r,q.g,q.b)}s.setAttribute('color',new THREE.Float32BufferAttribute(c,3));s.computeVertexNormals();P=[[s,null,'#fff'],[cyl(.05,.07,.2,8),M4(.12,1.1,0),st]];mat={roughness:.4}}
  else if(ty==='banana'){const cu=new THREE.QuadraticBezierCurve3(new V3(-1,.25,0),new V3(0,-.95,0),new V3(1,.25,0)),t=new THREE.TubeGeometry(cu,18,.27,9,false),p=t.attributes.position;for(let i=0;i<p.count;i++){const k=Math.floor(i/10)/18,c=cu.getPoint(k),f=Math.pow(Math.sin(PI*(k*.86+.07)),.55);p.setXYZ(i,c.x+(p.getX(i)-c.x)*f,c.y+(p.getY(i)-c.y)*f,(p.getZ(i))*f)}t.computeVertexNormals();P=[[t,null,'#ffd42a'],[cyl(.07,.1,.22,7),M4(-1.03,.32,0,0,0,.5),'#6a4a14'],[sph(8,6),M4(1,.26,0,0,0,0,.09),'#4a3410']];mat={roughness:.45,emissive:'#5a4000',emissiveIntensity:.35}}
  else{P=[[sph(22,16),null,'#23252e'],[cyl(.26,.3,.24,14),M4(0,.98,0),'#4a4f5e'],[cyl(.045,.045,.5,6),M4(.12,1.25,0,0,0,-.45),'#c9a26b'],[tor(1.005,.045,6,36),M4(0,0,0,PI/2),'#d8283a']];mat={roughness:.32,metalness:.55}}
  const f={orange:['#e87a10','#ffb04a'],apple:['#b01522','#fff0c8'],gold:['#d79a1a','#fff0b0'],mango:['#e08a1a','#ffc835'],banana:['#d8ae20','#fff2b8'],bomb:['#222','#222']}[ty];return FR[ty]={g:merge(P),m:vcol(mat),r:f[0],f:f[1]}}
function fruit(ty,x,y,r,rot,dz){const F=fruitGeo(ty),o=get('f_'+ty,()=>{const g=new THREE.Group(),m=new THREE.Mesh(F.g,F.m);g.add(m);if(ty==='bomb'){const h=halo('#ff9a30',1.6);h.position.set(.24,1.5,0);g.add(h)}if(ty==='banana'||ty==='gold')g.add(halo('#ffd040',4,.45));return g});const p=at(x,y,dz||0);o.position.set(p.x,p.y,p.z);o.scale.setScalar(r*S*p.f);o.rotation.set(rot*.6,rot*.8,-rot)}
function half(ty,x,y,r,rot,side,life){const F=fruitGeo(ty),o=get('h_'+ty,()=>{const g=new THREE.Group();g.add(new THREE.Mesh(new THREE.SphereGeometry(1,22,10,0,PI*2,0,PI/2),F.m.map?F.m:std({color:F.r,roughness:.4})));const t=tex(128,128,c=>{c.fillStyle=F.r;c.fillRect(0,0,128,128);const q=c.createRadialGradient(64,64,4,64,64,58);q.addColorStop(0,DX.shade(F.f,.35));q.addColorStop(.85,F.f);q.addColorStop(1,'#f6ffe0');c.fillStyle=q;c.beginPath();c.arc(64,64,58,0,7);c.fill();if(ty==='melon'){c.fillStyle='#1a0f0c';for(let k=0;k<11;k++){const a=k/11*6.28,d=k%2?26:38;c.beginPath();c.ellipse(64+Math.cos(a)*d,64+Math.sin(a)*d,2.6,4.6,a+1.57,0,7);c.fill()}}
      else if(ty==='orange'){c.strokeStyle='rgba(255,255,255,.75)';c.lineWidth=2.5;for(let k=0;k<9;k++){const a=k/9*6.28;c.beginPath();c.moveTo(64,64);c.lineTo(64+Math.cos(a)*54,64+Math.sin(a)*54);c.stroke()}}});const d=new THREE.Mesh(new THREE.CircleGeometry(.995,26),std({map:t,roughness:.3}));d.rotation.x=PI/2;g.add(d);return g});
  const p=at(x,y,.05);o.position.set(p.x,p.y,p.z);const s=r*S*p.f*clamp(life*3,0,1);o.scale.setScalar(s);o.rotation.set(side?-1.0:PI-1.0,rot*.7,-rot+(side?0:PI),'ZXY')}
/* moles on floating islands */
function mole(ty,x,y,r,up,wh,own){const o=get('m_'+ty,()=>{const g=new THREE.Group(),fur={mole:'#7a5232',gold:'#e8b030',spiky:'#656b7c',king:'#5b3a8a'}[ty],lt=DX.shade(fur,.4);
    const isl=[[cyl(1.55,1.35,.3,18),M4(0,-.12,0),'#4f9a3a'],[cone(1.36,1.3,12),M4(0,-.9,0,PI),'#5b3d22'],[tor(1.1,.2,8,22),M4(0,.06,0,PI/2),'#6b4526'],[cyl(1.02,1.02,.06,20),M4(0,.06,0),'#120a05']];for(let k=0;k<16;k++){const a=k*.393+.2;isl.push([cone(.06,.32,4),M4(Math.cos(a)*1.42,.12,Math.sin(a)*1.42,0,a,.2*(k%3-1)),k%2?'#62b548':'#3f8a30'])}
    g.add(new THREE.Mesh(merge(isl),vcol({roughness:.95})));
    const b=[[sph(22,16),M4(0,.75,0,0,0,0,.8,1.12,.74),fur],[sph(14,10),M4(0,.62,.32,0,0,0,.52,.72,.48),lt],[sph(14,10),M4(0,1.08,.62,0,0,0,.32,.23,.26),lt],[sph(10,8),M4(0,1.17,.88,0,0,0,.13,.1,.1),'#ff7f9c'],[box(.1,.15,.05),M4(-.06,.9,.8),'#fffaf0'],[box(.1,.15,.05),M4(.06,.9,.8),'#fffaf0']];
    for(const s of [-1,1]){b.push([sph(10,8),M4(s*.27,1.4,.6,0,0,0,.095,.115,.07),'#0b0806'],[sph(6,5),M4(s*.25,1.44,.665,0,0,0,.03),'#fff'],[sph(10,8),M4(s*.55,1.66,-.05,0,0,0,.18,.2,.09),fur],[sph(10,8),M4(s*.68,.42,.52,.3,0,s*.3,.2,.3,.16),'#e8a0a4']);for(let k=-1;k<2;k++)b.push([cone(.04,.14,5),M4(s*.68+k*.1,.68,.62),'#f7eee2'])}
    if(ty==='spiky')for(let k=0;k<9;k++){const a=PI*(.02+k*.12);b.push([cone(.13,.6,7),M4(Math.cos(a)*.86,.95+Math.sin(a)*1.02,-.12,0,0,a-PI/2),'#dfe3ec'])}
    if(ty==='gold'||ty==='king'){b.push([cyl(.46,.42,.18,16),M4(0,1.84,0),'#ffd040']);for(let k=0;k<6;k++)b.push([cone(.11,.28,5),M4(Math.sin(k*1.05)*.4,2.02,Math.cos(k*1.05)*.4),'#ffd040'])}
    const m=new THREE.Mesh(merge(b),vcol({roughness:ty==='gold'?.3:.85,metalness:ty==='gold'?.5:0}));m.name='b';g.add(m);const rg=new THREE.Mesh(tor(1.62,.05,6,36),new THREE.MeshBasicMaterial({color:'#fff'}));rg.rotation.x=PI/2;rg.name='r';rg.userData.noShadow=true;g.add(rg);return g});
  const p=at(x,y,.1),b=o.children[1];o.position.set(p.x,p.y+Math.sin(T*2+x*9)*.012,p.z);o.scale.setScalar(r*S*p.f*.92);o.rotation.x=.42;b.visible=up>.02;b.position.y=-1.9*(1-up);b.scale.set(wh?1.25:1,wh?.5:1,wh?1.25:1);o.children[2].material.color.set(own)}
/* footballs */
const BM={};
function ballMat(k){if(BM[k])return BM[k];const c={std:['#f6f7fa','#16181f'],gold:['#ffcf3f','#7a4a00'],power:['#ff8a2a','#5a1004'],cricket:['#b5121f','#fff'],super:['#3ad0ff','#08304a']}[k];
  const t=tex(512,256,(g,w,h)=>{g.fillStyle=c[0];g.fillRect(0,0,w,h);if(k==='cricket'){g.fillStyle='#fff';for(const y of [-14,-7,7,14])for(let x=0;x<w;x+=10)g.fillRect(x,h/2+y,6,2.5);return}
    /* the 12 dark panels of a football, placed at icosahedron corners */
    const p=(lat,lon)=>{g.beginPath();for(let a=0;a<5;a++){const q=a*1.257+(lat>0?-PI/2:PI/2),la=lat+Math.sin(q)*.3,lo=lon+Math.cos(q)*.3/Math.max(.25,Math.cos(lat));g.lineTo((lo/6.283+1)%1*w,(.5-la/PI)*h)}g.closePath();g.fill()};g.fillStyle=c[1];for(let i=0;i<5;i++){p(.4636,.4+i*1.2566);p(-.4636,1.03+i*1.2566)}g.fillRect(0,0,w,h*.075);g.fillRect(0,h*.925,w,h*.075);g.strokeStyle='rgba(0,0,0,.16)';g.lineWidth=2;for(let i=0;i<10;i++){g.beginPath();g.moveTo((i*.1+.03)*w,h*.33);g.lineTo((i*.1+.08)*w,h*.67);g.stroke()}});
  return BM[k]=std({map:t,roughness:.38,emissive:k==='std'||k==='cricket'?'#000':c[0],emissiveIntensity:.25})}
let SPH=null;
function ball(k,x,y,r,rot,dz,far){const o=get('ball_'+k,()=>{const g=new THREE.Group();g.add(new THREE.Mesh(SPH||(SPH=sph(24,18)),ballMat(k)));if(k==='power')g.add(halo('#ff7a1f',4.6,.8));if(k==='super')g.add(halo('#3ad0ff',4,.6));return g});const p=far?fly(x,y,dz):at(x,y,dz||0);o.position.set(p.x,p.y,p.z);o.scale.setScalar(r*S*p.f);o.children[0].rotation.set(rot,rot*.4,0)}
function goal(){const o=get('goal',()=>{const w=.92*G.asp*S,h=2.05,m=[[cyl(.045,.045,h,14),M4(-w/2,h/2,0),'#fff'],[cyl(.045,.045,h,14),M4(w/2,h/2,0),'#fff'],[cyl(.045,.045,w,14),M4(0,h,0,0,0,PI/2),'#fff']];const g=new THREE.Group();g.add(new THREE.Mesh(merge(m),vcol({roughness:.35})));return g});const f=(D-(G.plane-.5))/D;o.position.set(0,FLOOR,G.plane-.5);o.scale.setScalar(f)}
/* lava floor: safe[] per tile, molten[] per tile, heat 0..1 */
let LM=null;
function lava(n,yb,safe,molten,heat,shk,rub){const o=get('lava',()=>{LM=new THREE.ShaderMaterial({uniforms:{t:{value:0}},vertexShader:'varying vec2 u;void main(){u=(modelMatrix*vec4(position,1.)).xz;gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(position,1.);}',
      fragmentShader:'precision mediump float;varying vec2 u;uniform float t;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*4375.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}void main(){vec2 p=u*2.2;float a=n(p+vec2(t*.25,-t*.12)),b=n(p*2.1-vec2(t*.18,t*.3)+a);float k=a*.6+b*.5;vec3 c=mix(vec3(.16,.015,.005),vec3(1.,.24,.02),smoothstep(.32,.62,k));c=mix(c,vec3(1.,.86,.35),smoothstep(.68,.95,k));gl_FragColor=vec4(c*1.25,1.);\n#include <colorspace_fragment>\n}'});
      const g=new THREE.Group(),p=new THREE.Mesh(new THREE.PlaneGeometry(1,1),LM);p.rotation.x=-PI/2;p.userData.noShadow=true;g.add(p);
      const st=tex(256,256,(c,w,h)=>{c.fillStyle='#8d939e';c.fillRect(0,0,w,h);for(let i=0;i<900;i++){c.fillStyle=`rgba(${rnd()>.5?'255,255,255':'0,0,0'},${rnd()*.09})`;c.fillRect(rnd()*w,rnd()*h,2+rnd()*9,2+rnd()*5)}c.strokeStyle='rgba(20,22,28,.5)';c.lineWidth=2;for(let i=0;i<5;i++){let x=rnd()*w,y=rnd()*h;c.beginPath();c.moveTo(x,y);for(let k=0;k<5;k++){x+=(rnd()-.5)*70;y+=(rnd()-.5)*70;c.lineTo(x,y)}c.stroke()}});
      for(let k=0;k<9;k++){const m=new THREE.Mesh(roundBox(.95,.96,.3,.04),std({map:st,roughness:.85}));m.rotation.x=-PI/2;m.receiveShadow=true;g.add(m)}for(let k=0;k<9;k++){const r=new THREE.Mesh(roundBox(.97,.98,.02,.05),glow('#4dff90',{opacity:.5}));r.rotation.x=-PI/2;g.add(r)}return g});
  LM.uniforms.t.value=T;const w=G.asp*S*1.0,z0=G.plane-.1,dp=1.7,tw=w/n*(D-z0)/D;o.position.set(0,0,0);o.children[0].position.set(0,FLOOR+.012,z0-1);o.children[0].scale.set(w*2.2,8,1);
  for(let k=0;k<9;k++){const m=o.children[1+k],r=o.children[10+k],on=k<n&&!molten[k];m.visible=on;r.visible=on&&!!safe[k];if(!on)continue;const x=(k+.5-n/2)*tw+(shk===k?Math.sin(T*60)*.02:0);m.position.set(x,FLOOR-.09,z0);m.scale.set(tw,dp,1);const s=!!safe[k];m.material.color.set(s?'#c9d6cf':'#8a7a74');m.material.emissive.set(s?'#1d8a48':'#ff3a08');m.material.emissiveIntensity=s?.28+.1*Math.sin(T*5):(.08+heat*.55*(.65+.35*Math.sin(T*(6+heat*12)+k)));
    r.position.set(x,FLOOR+.07,z0);r.scale.set(tw,dp,1);r.material.opacity=.3+.15*Math.sin(T*5)}}
/* glowing pickups and targets */
const ORB={weak:['#ffb43a','#ff3f9a'],fire:['#ffd070','#ff4a10'],star:['#ffd23f','#ffb000'],ruby:['#ff4a6a','#ff1f4f'],shield:['#5ff4ff','#20b8d8'],slow:['#b58aff','#7a3cff'],dbl:['#ffd860','#ffa800'],ice:['#d4f4ff','#6acbff'],heart:['#ff6a80','#ff1f3f'],core:['#ff7a22','#ff3a08']};
function orb(k,x,y,r,s=1,dz=0,far){const c=ORB[k]||ORB.weak,o=get('o_'+k,()=>{const g=new THREE.Group();let q;
    if(k==='star'){const sh=new THREE.Shape();for(let i=0;i<10;i++){const a=i*PI/5+PI/2,e=i%2?.45:1;sh[i?'lineTo':'moveTo'](Math.cos(a)*e,Math.sin(a)*e)}q=new THREE.ExtrudeGeometry(sh,{depth:.22,bevelEnabled:true,bevelThickness:.12,bevelSize:.1,bevelSegments:2});q.translate(0,0,-.11)}
    else if(k==='ruby')q=new THREE.OctahedronGeometry(1,0);
    else if(k==='heart'){const h=new THREE.Shape();h.moveTo(0,-.9);h.bezierCurveTo(-1.5,.1,-.9,1.1,0,.45);h.bezierCurveTo(.9,1.1,1.5,.1,0,-.9);q=new THREE.ExtrudeGeometry(h,{depth:.3,bevelEnabled:true,bevelThickness:.14,bevelSize:.1,bevelSegments:2});q.translate(0,0,-.15)}
    else q=sph(20,14);
    g.add(new THREE.Mesh(q,std({color:c[0],emissive:c[1],emissiveIntensity:k==='fire'?1.2:.75,roughness:.2,metalness:k==='star'?.6:.1})));g.add(halo(c[1],k==='fire'?5:3.6,.75));if(['weak','core'].includes(k)){const t=new THREE.Mesh(tor(1.35,.06,8,36),new THREE.MeshBasicMaterial({color:'#fff'}));g.add(t)}return g});
  const p=far?fly(x,y,dz):at(x,y,dz);o.position.set(p.x,p.y,p.z);o.scale.setScalar(r*S*p.f*s*.8);o.children[0].rotation.y=['star','ruby','heart'].includes(k)?T*2:0;if(o.children[2])o.children[2].rotation.set(Math.sin(T*3)*.6,T*2.4,0)}
function disco(){const o=get('disco',()=>{const g=new THREE.Group(),t=tex(256,128,(c,w,h)=>{for(let y=0;y<16;y++)for(let x=0;x<32;x++){const l=40+rnd()*60;c.fillStyle=`hsl(220,14%,${l}%)`;c.fillRect(x*8+.7,y*8+.7,6.6,6.6)}});g.add(new THREE.Mesh(sph(32,20),std({map:t,roughness:.12,metalness:.95})));g.add(new THREE.Mesh(cyl(.03,.03,6,6),M=>0));g.children[1].material=steel();g.children[1].position.y=4;g.add(halo('#ffffff',3,.35));
    for(let k=0;k<6;k++){const m=new THREE.Mesh(cone(.9,9,20),glow(['#ff4fb8','#2bd4ff','#ffc83d'][k%3],{opacity:.07,side:THREE.DoubleSide}));m.geometry.translate(0,-4.5,0);m.userData.k=k;g.add(m)}return g});const p=at(.5,.17,-1.6);o.position.set(p.x,p.y,p.z);o.scale.setScalar(.2);o.children[0].rotation.y=T*.9;o.children.slice(3).forEach((m,k)=>{m.scale.setScalar(4.2);m.rotation.set(-.2+Math.sin(T*1.1+k)*.35,0,Math.sin(T*.8+k*1.05)*1.0)})}

/* ---------- the boss ---------- */
function boss(b){const o=get('boss',()=>{const g=new THREE.Group(),bd=new THREE.IcosahedronGeometry(1,5),p=bd.attributes.position,c=[];
    for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i);const n=.05*Math.sin(x*9+y*4)*Math.sin(z*8-y*5)+.035*Math.sin(x*17+z*13)*Math.sin(y*15),br=.12*Math.exp(-((y-.36)**2)/.012)*(z>0?z:0),q=1+n+br;const k=clamp(.55+.5*y+n*5,.18,1.1);p.setXYZ(i,x*q*1.08,y*q*(y<0?.95:1),z*q);c.push(k,k,k)}bd.setAttribute('color',new THREE.Float32BufferAttribute(c,3));bd.computeVertexNormals();
    const skin=vcol({color:'#7a3cff',roughness:.55,flatShading:false}),body=new THREE.Mesh(bd,skin);g.add(body);
    const bone=[];for(const s of [-1,1])for(let k=0;k<9;k++){const t=k/9;bone.push([cyl(.17*(1-t*.95),.19*(1-t*.9),.17,12),M4(s*(.5+.42*Math.sin(t*1.7)),.72+t*.95,-.05+t*.22,.1,0,-s*(.75-t*1.15)),k%2?'#d9caa4':'#b8a47a'])}
    for(let k=0;k<7;k++){const a=(k-3)*.2;bone.push([cone(.062,.2,7),M4(Math.sin(a)*.62,-.2,.8*Math.cos(a)+.07,PI),'#f2e9d0']);if(k%2)bone.push([cone(.055,.17,7),M4(Math.sin(a)*.58,-.52,.78*Math.cos(a)+.04),'#f2e9d0'])}for(let k=0;k<6;k++)bone.push([cone(.1,.36,7),M4(0,1.0-k*.05-k*k*.035,-.25-k*.17,-.35-k*.25),'#b8a47a']);
    g.add(new THREE.Mesh(merge(bone),vcol({roughness:.5})));
    const mo=new THREE.Mesh(sph(20,14),new THREE.MeshBasicMaterial({color:'#2a0208'}));mo.position.set(0,-.36,.56);g.add(mo);const fire=halo('#ff6a1f',1.5,.9);fire.position.set(0,-.36,1.02);g.add(fire);
    const ey=new THREE.Group();for(const s of [-1,1]){const e=new THREE.Mesh(sph(16,12),std({color:'#ffd23f',emissive:'#ff9a10',emissiveIntensity:1.5,roughness:.2}));e.position.set(s*.38,.2,.84);e.scale.set(.18,.15,.12);ey.add(e);const u=new THREE.Mesh(sph(10,8),new THREE.MeshBasicMaterial({color:'#0a0206'}));u.position.set(s*.38,.2,.955);u.scale.set(.03,.11,.02);ey.add(u);const h=halo('#ffb030',.95,.7);h.position.set(s*.38,.2,1);ey.add(h);const l=new THREE.Mesh(roundBox(.5,.13,.2,.05),skin);l.position.set(s*.36,.42,.88);l.rotation.z=s*.38;ey.add(l)}g.add(ey);
    const arm=s=>{const a=new THREE.Group(),P=[[sph(14,10),M4(0,-.12,0,0,0,0,.24,.38,.24),'#aaa'],[sph(16,12),M4(0,-.62,.12,0,0,0,.33,.32,.3),'#fff']];a.add(new THREE.Mesh(merge(P),skin));const cl=[];for(let k=-1.5;k<2;k++)cl.push([cone(.075,.4,8),M4(k*.15,-.98,.26,PI-.4),'#efe6d2']);a.add(new THREE.Mesh(merge(cl),vcol({roughness:.4})));a.position.set(s*1.12,.18,.12);return a};g.add(arm(-1),arm(1));return g});
  const p=at(b.x,b.y,-1.4),c=o.children,R0=b.R*S*p.f;o.position.set(p.x,p.y,p.z);o.scale.setScalar(R0*(b.alpha<1?Math.max(.01,b.alpha):1));o.rotation.set(b.tilt||0,b.tx*.35,b.hurt?Math.sin(T*50)*.1:Math.sin(T*1.3)*.03);
  const sk=c[0].material;sk.color.set(b.hurt?'#ffffff':b.rage?'#d42434':'#7a3cff');sk.emissive.set(b.hurt?'#ff80a0':b.rage?'#7a0505':'#1a0550');sk.emissiveIntensity=b.hurt?.7:b.rage?.4+.2*Math.sin(T*8):.5;
  c[2].scale.set(.46,.09+.24*b.open,.42);c[3].material.opacity=b.open*(.65+.35*Math.sin(T*18));c[3].scale.setScalar(.5+1.3*b.open);for(const e of c[4].children)if(e.isMesh&&e.material.emissive&&e.material!==sk)e.material.emissive.set(b.rage||b.angry?'#ff2a08':'#ff9a10');
  c[5].rotation.set(-.5-b.arm*1.5,0,-.35+Math.sin(T*3)*.12);c[6].rotation.set(-.5-b.arm*1.5,0,.35-Math.sin(T*3+1)*.12)}
/* mini boss: a flying steel X */
function drone(b){const o=get('drone',()=>{const g=new THREE.Group(),P=[];for(const s of [-1,1]){P.push([roundBox(.5,2.7,.42,.1),M4(0,0,0,0,0,s*PI/4),'#59627a'],[roundBox(.24,2.5,.5,.06),M4(0,0,0,0,0,s*PI/4),'#ffb21e'])}P.push([tor(.78,.13,10,36),M4(0,0,.12),'#8c96ac'],[cyl(.62,.7,.6,26),M4(0,0,0,PI/2),'#262b38']);for(const [x,y] of [[-1,-1],[1,-1],[-1,1],[1,1]])P.push([cyl(.2,.28,.34,14),M4(x*.92,y*.92-.1,0),'#1c202b']);g.add(new THREE.Mesh(merge(P),vcol({roughness:.32,metalness:.75})));
    const e=new THREE.Mesh(sph(20,14),std({color:'#ffb0a0',emissive:'#ff2a3a',emissiveIntensity:1.6}));e.position.z=.3;e.scale.set(.46,.46,.26);g.add(e,halo('#ff2f45',2.8,.8));for(const [x,y] of [[-1,-1],[1,-1]]){const h=halo('#58c8ff',.9,.8);h.position.set(x*.92,y*.92-.45,0);g.add(h)}return g});
  const p=at(b.x,b.y,-1.1);o.position.set(p.x,p.y,p.z);o.scale.setScalar(b.r*S*p.f*Math.max(.01,b.s??1));o.rotation.set(Math.sin(T*1.7)*.12,Math.sin(T*1.1)*.35,b.hurt?Math.sin(T*45)*.2:b.spin||0);const e=o.children[1];e.material.emissive.set(b.open?'#ffc030':'#ff2a3a');e.scale.setScalar(.4+.08*Math.sin(T*(b.open?14:5)));e.scale.z=.26;o.children[2].material.color.set(b.open?'#ffc030':'#ff2f45')}

/* ================= arenas ================= */
function crowdTex(tint,cols){return tex(512,256,(g,w,h)=>{g.fillStyle=tint;g.fillRect(0,0,w,h);const sk=['#f0c49a','#d8a066','#b87a42','#8a5226'];for(let r=0;r<7;r++){const y=22+r*36,off=(r%2)*9;g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,y+22,w,9);for(let x=off;x<w;x+=18){const j=rnd()*4,c=cols[Math.floor(rnd()*cols.length)];g.globalAlpha=.55+rnd()*.45;g.fillStyle=c;g.beginPath();g.ellipse(x+9,y+17-j,8,11,0,0,7);g.fill();if(rnd()>.72){g.lineWidth=4;g.strokeStyle=c;g.beginPath();g.moveTo(x+4,y+10-j);g.lineTo(x+1,y-9-j);g.moveTo(x+14,y+10-j);g.lineTo(x+17,y-9-j);g.stroke()}g.fillStyle=sk[Math.floor(rnd()*4)];g.beginPath();g.arc(x+9,y+2-j,5.4,0,7);g.fill();g.fillStyle='#17100c';g.beginPath();g.arc(x+9,y+.4-j,5.6,PI,0);g.fill()}}g.globalAlpha=1},[1,1])}
const sky=(st,r=70)=>{const m=new THREE.Mesh(new THREE.SphereGeometry(r,24,16),new THREE.MeshBasicMaterial({side:THREE.BackSide,fog:false,depthWrite:false,map:tex(8,256,(g,w,h)=>{const q=g.createLinearGradient(0,0,0,h);st.forEach(([k,c])=>q.addColorStop(k,c));g.fillStyle=q;g.fillRect(0,0,w,h)})}));m.renderOrder=-10;return m};
const floorM=(t,o)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(60,60),std(Object.assign({map:t,roughness:.55},o)));m.rotation.x=-PI/2;m.position.set(0,FLOOR,-20);m.receiveShadow=true;return m};
const pts=(n,f,c,s)=>{const p=[],q=[];for(let i=0;i<n;i++){const a=f(i);p.push(a[0],a[1],a[2]);const k=col(a[3]||c);q.push(k.r,k.g,k.b)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(q,3));return new THREE.Points(g,new THREE.PointsMaterial({size:s,map:glowT(),vertexColors:true,transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,fog:false}))};
const stand=(t,w,h,d,x,y,z,ry)=>{const g=new THREE.Group(),m=new THREE.Mesh(new THREE.PlaneGeometry(w,Math.hypot(h,d)),new THREE.MeshLambertMaterial({map:t,emissive:'#fff',emissiveMap:t,emissiveIntensity:.32}));const q=m.geometry.attributes.uv;for(let i=0;i<q.count;i++)q.setX(i,q.getX(i)*w/8);m.rotation.x=-Math.atan2(d,h);g.add(m);g.position.set(x,y,z);g.rotation.y=ry;return g};
const AR={
  show(A,L){A.add(sky([[0,'#030a12'],[.42,'#0a2c40'],[.52,'#12606e'],[1,'#030a12']]));
    A.add(floorM(tex(1024,1024,(g,w)=>{g.fillStyle='#0a1c28';g.fillRect(0,0,w,w);const cx=w/2,cy=w*.835;g.lineWidth=5;for(let r=1;r<9;r++){g.strokeStyle=r%2?'rgba(255,176,61,.6)':'rgba(43,184,216,.5)';g.beginPath();g.arc(cx,cy,r*34,0,7);g.stroke()}g.strokeStyle='rgba(255,255,255,.09)';g.lineWidth=2;for(let k=0;k<=32;k++){g.beginPath();g.moveTo(k*32,0);g.lineTo(k*32,w);g.moveTo(0,k*32);g.lineTo(w,k*32);g.stroke()}}),{roughness:.22,metalness:.35}));
    const led=tex(1024,256,(g,w,h)=>{g.fillStyle='#062231';g.fillRect(0,0,w,h);for(let k=0;k<8;k++){const x=k*128+64;g.strokeStyle=k%2?'#ffb03d':'#23b5cf';g.lineWidth=20;g.lineCap='round';g.beginPath();g.moveTo(x-34,h/2-34);g.lineTo(x+34,h/2+34);g.moveTo(x+34,h/2-34);g.lineTo(x-34,h/2+34);g.stroke()}g.fillStyle='rgba(0,0,0,.35)';for(let y=0;y<h;y+=6)g.fillRect(0,y,w,2);for(let x=0;x<w;x+=6)g.fillRect(x,0,2,h)},[1,1]);
    const wl=new THREE.Mesh(new THREE.CylinderGeometry(15,15,5,40,1,true,PI*.72,PI*.56),new THREE.MeshBasicMaterial({map:led,side:THREE.BackSide,color:'#4c5260'}));wl.position.set(0,3.4,1);A.add(wl);L.push(()=>{led.offset.x=T*.012});
    const ct=crowdTex('#081822',['#ff6a5a','#2f8fd8','#ffc83d','#1fa79a','#e8eef4']);for(const s of [-1,1]){const c=stand(ct,13,3,2.6,s*7.4,1.6,-5.5,-s*1.05);A.add(c);L.push(()=>{c.position.y=1.6+Math.abs(Math.sin(T*3+s))*.05})}
    const P=[];for(const z of [-3,-7])for(let k=-7;k<=7;k++){P.push([box(1,.06,.06),M4(k,4.35,z),'#6b7288'],[box(1,.06,.06),M4(k,4.7,z),'#6b7288'],[box(.05,.5,.05),M4(k,4.52,z,0,0,k%2?.7:-.7),'#4a5064']);if(k%2)P.push([cyl(.13,.17,.3,12),M4(k,4.1,z,.4),'#1b1d28'])}A.add(new THREE.Mesh(merge(P),vcol({metalness:.6,roughness:.4})));
    [-5,-3,-1,1,3,5].forEach((x,k)=>{const m=new THREE.Mesh(new THREE.ConeGeometry(1.1,8,24,1,true),glow(['#ffb03d','#2bb8d8','#ffe0a0'][k%3],{opacity:.085,side:THREE.DoubleSide}));m.geometry.translate(0,-4,0);m.position.set(x,4.2,-4);A.add(m);const h=halo(['#ffb03d','#2bb8d8','#ffe0a0'][k%3],1);h.position.set(x,4.1,-3.8);A.add(h);L.push(()=>m.rotation.set(.35+Math.sin(T*.7+k)*.2,0,Math.sin(T*.9+k*1.3)*.45))})},
  diwali(A,L){A.add(sky([[0,'#03061c'],[.42,'#0e1a48'],[.52,'#6a2c22'],[1,'#120510']]));
    A.add(floorM(tex(1024,1024,(g,w)=>{g.fillStyle='#4a2418';g.fillRect(0,0,w,w);for(let y=0;y<w;y+=64)for(let x=0;x<w;x+=64){g.fillStyle=`rgba(${rnd()>.5?'255,190,120':'20,5,0'},${rnd()*.09})`;g.fillRect(x+1,y+1,62,62)}const cx=w/2,cy=w*.83,cs=['#ff4fb8','#ffc83d','#21c46b','#2bd4ff','#ff7a2f','#fff'];for(let r=6;r>0;r--)for(let k=0;k<8+r*4;k++){const a=k/(8+r*4)*6.283,d=r*18;g.save();g.translate(cx+Math.cos(a)*d,cy+Math.sin(a)*d);g.rotate(a);g.fillStyle=cs[(r+k%2)%6];g.beginPath();g.ellipse(0,0,13,6.5,0,0,7);g.fill();g.restore()}g.fillStyle='#fff';g.beginPath();g.arc(cx,cy,9,0,7);g.fill()}),{roughness:.5}));
    const pal=tex(1024,512,(g,w,h)=>{g.fillStyle='#7a3a20';g.fillRect(0,0,w,h);for(let k=0;k<8;k++){const x=k*128;const q=g.createLinearGradient(0,h*.35,0,h);q.addColorStop(0,'#ffcf70');q.addColorStop(1,'#c05a14');g.fillStyle='#4f2010';g.beginPath();g.moveTo(x+14,h);g.lineTo(x+14,h*.5);g.quadraticCurveTo(x+22,h*.33,x+64,h*.24);g.quadraticCurveTo(x+106,h*.33,x+114,h*.5);g.lineTo(x+114,h);g.fill();g.fillStyle=q;g.beginPath();g.moveTo(x+24,h);g.lineTo(x+24,h*.53);g.quadraticCurveTo(x+32,h*.38,x+64,h*.3);g.quadraticCurveTo(x+96,h*.38,x+104,h*.53);g.lineTo(x+104,h);g.fill();g.fillStyle='#e0a040';g.fillRect(x+5,h*.2,5,h);g.fillRect(x+118,h*.2,5,h)}g.fillStyle='#e8b050';g.fillRect(0,h*.16,w,9);g.fillRect(0,h*.04,w,6);for(let x=0;x<w;x+=32){g.fillStyle='#ffd070';g.beginPath();g.arc(x+16,h*.1,8,0,7);g.fill()}});
    const wl=new THREE.Mesh(new THREE.CylinderGeometry(14,14,6,40,1,true,PI*.66,PI*.68),new THREE.MeshLambertMaterial({map:pal,side:THREE.BackSide,emissive:'#fff',emissiveMap:pal,emissiveIntensity:.55}));wl.position.set(0,3,1);A.add(wl);
    const dome=[];for(const [x,s] of [[-7,1],[0,1.5],[7,1]])dome.push([sph(20,14),M4(x,6.1,-11.5,0,0,0,1.5*s,1.35*s,1.5*s),'#c87a30'],[cone(.16*s,1.2*s,10),M4(x,6.1+1.8*s,-11.5),'#ffd070']);A.add(new THREE.Mesh(merge(dome),vcol({roughness:.4,metalness:.3,emissive:'#5a2408',emissiveIntensity:.6})));
    A.add(pts(150,i=>{const r=i%3,k=(i/150)*2-1;return[k*8,4.1-r*.35-.5*Math.cos(k*9),-3-r*2.2,['#ffc83d','#ff4fb8','#5ad8ff'][i%3]]},'#fff',.24));
    const D1=[],fl=[];for(let k=0;k<15;k++){const x=(k-7)*.62,z=-2.3-Math.abs(k-7)*.05;D1.push([new THREE.SphereGeometry(.12,14,8,0,PI*2,PI/2,PI/2),M4(x,FLOOR+.12,z,0,0,0,1,1,1),'#b8602a']);fl.push([x,FLOOR+.2,z,'#ffb040'])}A.add(new THREE.Mesh(merge(D1),vcol({side:THREE.DoubleSide})));const f=pts(15,i=>fl[i],'#fff',.42);A.add(f);L.push(()=>f.material.size=.4+.05*Math.sin(T*17)+.03*Math.sin(T*31));
    for(let k=0;k<9;k++){const g=new THREE.Group(),c=['#ff7a2f','#ffc83d','#ff4fb8'][k%3];g.add(new THREE.Mesh(cyl(.17,.12,.34,8),std({color:c,emissive:c,emissiveIntensity:1})),halo(c,1.2,.6));A.add(g);L.push(()=>g.position.set((k-4)*1.8+Math.sin(T*.3+k)*.3,2.7+((k*.7+T*.08)%2.4),-6-k%3))}},
  holi(A,L){A.add(sky([[0,'#4aa8e8'],[.45,'#b8e2f8'],[.52,'#ffe9d0'],[1,'#ffd8c0']]));const cs=['#ff4fb8','#ffc83d','#2bd4ff','#21c46b','#a35cff','#ff7a2f'];
    A.add(floorM(tex(1024,1024,(g,w)=>{g.fillStyle='#e8d5bd';g.fillRect(0,0,w,w);g.strokeStyle='rgba(120,90,60,.22)';g.lineWidth=2;for(let k=0;k<=24;k++){g.beginPath();g.moveTo(k*43,0);g.lineTo(k*43,w);g.moveTo(0,k*43);g.lineTo(w,k*43);g.stroke()}for(let i=0;i<150;i++){const x=rnd()*w,y=rnd()*w,r=14+rnd()*56,c=cs[i%6],q=g.createRadialGradient(x,y,0,x,y,r);q.addColorStop(0,c+'cc');q.addColorStop(.6,c+'66');q.addColorStop(1,c+'00');g.fillStyle=q;g.beginPath();g.arc(x,y,r,0,7);g.fill()}}),{roughness:.9}));
    const hs=[];const wn=[];[[-8,3.6,'#ff8a70'],[-4.6,4.4,'#ffd070'],[-1.2,3.8,'#7ad0c0'],[2.4,4.7,'#ff9ac0'],[6,3.7,'#90b8ff'],[9.4,4.3,'#ffc890']].forEach(([x,h,c],k)=>{hs.push([box(3.3,h,2),M4(x,h/2+FLOOR,-10),c],[box(3.5,.16,2.2),M4(x,h+FLOOR,-10),'#fff6ea'],[box(1.2,.1,.6),M4(x,h*.52,-8.8),'#fff6ea']);for(const dx of [-.85,.85])for(const y of [.35,.72]){hs.push([box(.72,.95,.08),M4(x+dx,h*y+FLOOR,-8.98),'#fff6ea'],[box(.54,.78,.1),M4(x+dx,h*y+FLOOR,-8.97),'#3a5a7a'])}});A.add(new THREE.Mesh(merge(hs),vcol({roughness:.85})));
    const bt=[];for(let r=0;r<3;r++)for(let k=0;k<26;k++){const u=k/25*2-1;bt.push([new THREE.ConeGeometry(.15,.34,3),M4(u*7.5,3.75-r*.12-.55*(1-u*u),-3-r*1.7,PI,0,0,1,1,.15),cs[(k+r)%6]])}A.add(new THREE.Mesh(merge(bt),new THREE.MeshBasicMaterial({vertexColors:true})));
    for(let k=0;k<12;k++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:glowT(),color:cs[k%6],transparent:true,opacity:.5,depthWrite:false}));A.add(s);L.push(()=>{const q=(T*.07+k*.083)%1;s.position.set(((k*2.7)%13)-6.5+Math.sin(T*.3+k),.3+q*3.2,-3.5-(k%4)*1.3);s.scale.setScalar(1.2+q*2.6);s.material.opacity=.55*Math.sin(q*PI)})}
    const ct=crowdTex('#caa98a',cs);for(const s of [-1,1])A.add(stand(ct,9,2.1,1.6,s*7,1.1,-6,-s*1.1))},
  cricket(A,L){A.add(sky([[0,'#02040f'],[.4,'#0a1a3c'],[.52,'#1d3a68'],[1,'#0a2010']]));
    A.add(floorM(tex(1024,1024,(g,w)=>{for(let k=0;k<16;k++){g.fillStyle=k%2?'#2f8a34':'#277a2c';g.fillRect(k*64,0,64,w)}for(let i=0;i<9000;i++){g.fillStyle=rnd()>.5?'rgba(255,255,200,.05)':'rgba(0,30,0,.08)';g.fillRect(rnd()*w,rnd()*w,1.5,4)}g.fillStyle='#c9ab74';g.fillRect(w/2-28,w*.6,56,w*.34);g.strokeStyle='#fff';g.lineWidth=3;g.beginPath();g.moveTo(w/2-34,w*.63);g.lineTo(w/2+34,w*.63);g.moveTo(w/2-34,w*.9);g.lineTo(w/2+34,w*.9);g.stroke();g.lineWidth=5;g.beginPath();g.ellipse(w/2,w*.78,w*.3,w*.42,0,0,7);g.stroke()}),{roughness:.95}));
    const ct=crowdTex('#101a30',['#2b7bff','#2b7bff','#ff9a1f','#ffffff','#21c46b','#ff3b5c']);for(let k=-3;k<=3;k++){const a=k*.4,c=stand(ct,8.4,4.2,4,Math.sin(a)*19,3.1,4-Math.cos(a)*21,-a);A.add(c);L.push(()=>{c.position.y=3.1+Math.max(0,Math.sin(T*2.2-k*.8))*.16})}
    const bd=tex(1024,64,(g,w,h)=>{['#0b2a6a','#a01020','#0b5a30','#6a3a00'].forEach((c,k)=>{g.fillStyle=c;g.fillRect(k*256,0,256,h);g.fillStyle='#fff';g.font='600 46px Teko,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('DODGE THE X',k*256+128,h/2+4)})});const b=new THREE.Mesh(new THREE.CylinderGeometry(18.5,18.5,.8,48,1,true,PI*.6,PI*.8),new THREE.MeshBasicMaterial({map:bd,side:THREE.BackSide,color:'#ccc'}));bd.wrapS=THREE.RepeatWrapping;bd.repeat.x=-3;b.position.set(0,.5,2);A.add(b);
    const tw=[];for(const s of [-1,1]){tw.push([cyl(.12,.2,9,8),M4(s*9.5,4.5,-13),'#8a93a8'],[box(2.6,1.5,.2),M4(s*9.5,9.2,-13,.2),'#aab2c4']);for(let y=0;y<3;y++)for(let x=0;x<5;x++){const h=halo('#eaf4ff',1.1);h.position.set(s*9.5+(x-2)*.5,8.75+y*.45,-12.8);A.add(h)}const h=halo('#cfe4ff',9,.35);h.position.set(s*9.5,9.2,-12.6);A.add(h)}tw.push([cyl(.02,.02,.75,8),M4(-.12,.45,-9),'#f4e3b0'],[cyl(.02,.02,.75,8),M4(0,.45,-9),'#f4e3b0'],[cyl(.02,.02,.75,8),M4(.12,.45,-9),'#f4e3b0']);A.add(new THREE.Mesh(merge(tw),vcol({roughness:.5})));
    const fl=pts(60,()=>[(rnd()-.5)*30,2+rnd()*5,-15-rnd()*2],'#fff',.5);A.add(fl);L.push(()=>fl.material.opacity=Math.random()<.4?1:.25)},
  space(A,L){A.add(sky([[0,'#01040a'],[.4,'#061226'],[.55,'#0c3458'],[1,'#01040a']]));const st=pts(520,()=>{const a=rnd()*6.283,e=rnd()*1.2-.15,r=50;return[Math.cos(a)*Math.cos(e)*r,Math.sin(e)*r,-Math.abs(Math.sin(a)*Math.cos(e)*r)-6,['#fff','#bfe8ff','#ffd0f0'][Math.floor(rnd()*3)]]},'#fff',.6);A.add(st);
    A.add(floorM(tex(1024,1024,(g,w)=>{g.fillStyle='#0c0f22';g.fillRect(0,0,w,w);const s=34;for(let r=0;r<36;r++)for(let c=0;c<20;c++){const x=c*s*1.732+(r%2)*s*.866,y=r*s*.86;g.beginPath();for(let k=0;k<6;k++)g.lineTo(x+Math.cos(k*1.047+.524)*s*.46,y+Math.sin(k*1.047+.524)*s*.46);g.closePath();g.fillStyle=`rgb(${22+rnd()*12},${28+rnd()*12},${54+rnd()*20})`;g.fill();if(rnd()>.93){g.strokeStyle='#21e6c1';g.lineWidth=3;g.stroke()}}const cy=w*.835;for(const [r,c] of [[70,'#21e6c1'],[150,'#a35cff'],[156,'#a35cff']]){g.strokeStyle=c;g.lineWidth=5;g.beginPath();g.arc(w/2,cy,r,0,7);g.stroke()}}),{roughness:.3,metalness:.6}));
    const pl=new THREE.Mesh(sph(40,28),std({roughness:.8,map:tex(512,256,(g,w,h)=>{for(let y=0;y<h;y+=2){const k=.5+.5*Math.sin(y*.07+Math.sin(y*.21)*1.4);g.fillStyle=`rgb(${150+k*90},${60+k*70},${160+k*60})`;g.fillRect(0,y,w,2)}})}));pl.scale.setScalar(4.2);pl.position.set(9,8.5,-24);A.add(pl);const rg=new THREE.Mesh(new THREE.RingGeometry(5.4,8,60),new THREE.MeshBasicMaterial({color:'#7af0e0',transparent:true,opacity:.35,side:THREE.DoubleSide}));rg.position.copy(pl.position);rg.rotation.set(1.25,.35,0);A.add(rg);L.push(()=>pl.rotation.y=T*.04);
    const mo=new THREE.Mesh(new THREE.IcosahedronGeometry(1.3,2),std({color:'#8a8fa8',flatShading:true,roughness:1}));mo.position.set(-10,7,-20);A.add(mo);for(const [x,y,c,s] of [[-8,5,'#7a3cff',16],[6,3.5,'#ff4fb8',13],[0,7,'#21a6e6',18]]){const h=halo(c,s,.16);h.position.set(x,y,-30);A.add(h)}
    const P=[];for(let k=-6;k<=6;k++){P.push([box(.12,.9,.12),M4(k*1.25,.5,-7),'#59627a'],[box(1.25,.06,.06),M4(k*1.25,.95,-7),'#21e6c1'],[box(1.25,.05,.05),M4(k*1.25,.6,-7),'#a35cff'])}A.add(new THREE.Mesh(merge(P),vcol({roughness:.4,metalness:.3,emissive:'#1a6a60',emissiveIntensity:.5})));
    for(let k=0;k<9;k++){const m=new THREE.Mesh(new THREE.DodecahedronGeometry(.3+rnd()*.5,0),std({color:'#5d5a70',flatShading:true,roughness:1})),x=(k-4)*2.6,y=2.4+rnd()*3,z=-9-rnd()*5;A.add(m);L.push(()=>{m.position.set(x+Math.sin(T*.1+k)*.6,y+Math.sin(T*.25+k)*.3,z);m.rotation.set(T*.1*k*.3,T*.15,0)})}}
};
const LIT={show:['#fff1e0',2.6,'#ffb468',2.2,'#8cc4dc','#16323e',1.35,'#0a2433'],diwali:['#ffd9a0',2.5,'#ff8a30',2.2,'#8a88b8','#5a2408',1.2,'#1c1426'],holi:['#fff4e2',3.0,'#ffffff',1.1,'#cfeaff','#e8b890',1.7,'#ffe2cc'],cricket:['#fff2de',2.9,'#d4e2ff',1.7,'#d6e0f0','#4a6a3a',1.2,'#13284a'],space:['#fff0e0',2.6,'#8fdcf0',1.5,'#b4c8e8','#2a3a52',1.25,'#071428']};
let life=[];
G.theme=id=>{if(!AR[id])id='show';if(id===arenaId||!R)return;arenaId=id;if(arena){scene.remove(arena);arena.traverse(m=>{if(m.geometry&&m.geometry!==SPH)m.geometry.dispose();if(m.material){if(m.material.map&&m.material.map!==glowTex)m.material.map.dispose();m.material.dispose()}})}
  life=[];arena=new THREE.Group();AR[id](arena,life);scene.add(arena);const l=LIT[id];key.color.set(l[0]);key.intensity=l[1];rim.color.set(l[2]);rim.intensity=l[3];hemi.color.set(l[4]);hemi.groundColor.set(l[5]);hemi.intensity=l[6];scene.fog=new THREE.Fog(l[7],14,id==='space'?60:46)};

/* ---------- winners' stage ---------- */
function podium(list,t){const o=get('podium',()=>{const g=new THREE.Group();for(let k=0;k<3;k++){const m=new THREE.Mesh(roundBox(1,1,1,.05),std({roughness:.35,metalness:.2}));m.receiveShadow=true;g.add(m);const n=new THREE.Mesh(new THREE.PlaneGeometry(.5,.5),new THREE.MeshBasicMaterial({transparent:true,map:tex(128,128,c=>{c.fillStyle='#fff';c.font='600 130px Teko,sans-serif';c.textAlign='center';c.textBaseline='middle';c.fillText(k+1,64,74)})}));g.add(n)}for(let k=0;k<3;k++){const m=new THREE.Mesh(new THREE.ConeGeometry(1.1,6,28,1,true),glow('#fff2c0',{opacity:.1,side:THREE.DoubleSide}));m.geometry.translate(0,-3,0);g.add(m)}return g});
  const ord=list.length>1?[0,-1,1]:[0],hs=[.72,.48,.32];o.children.forEach(c=>c.visible=false);
  list.slice(0,3).forEach((w,k)=>{const x=ord[k]*1.12*(list.length===2?.8:1)+(list.length===2?.45:0),h=hs[Math.min(2,(w.rank||k+1)-1)],m=o.children[k*2],n=o.children[k*2+1],c=o.children[6+k],pop=clamp(t*1.4-k*.25,0,1),hh=h*(1-Math.pow(1-pop,3));
    m.visible=true;m.position.set(x,FLOOR+hh/2,-.2);m.scale.set(1,Math.max(.01,hh),.9);m.material.color.set(w.col);const tie=list.some((q,j)=>j!==k&&(q.rank||j+1)===(w.rank||k+1));n.visible=pop>.8&&!tie;n.position.set(x,FLOOR+hh*.5,.262);n.scale.setScalar(Math.min(1,h*1.5));if((w.rank||1)===1){c.visible=true;c.position.set(x,5.6,-.2)}
    const a=ath(20+k);a.dress(w.look);a.used=1;cheer(a,x,FLOOR+hh,-.2,1.28,t+k*.7,(w.rank||1)===1?'win':k===1?'clap':'wave',w.seed||k)})}
/* celebration moves, made straight in 3D: jump and fist pump, clap, wave */
const Pt=[];function cheer(a,x,y,z,h,t,kind,seed){const J=a.J,s=(j,dx,dy,dz)=>J[j].set(x+dx*h,y+dy*h,z+(dz||0)*h),b=Math.sin(t*5),up=kind==='win'?Math.max(0,Math.sin(t*5.2))*.13:Math.abs(b)*.015,sw=Math.sin(t*2.6)*.02,kn=kind==='win'?.02*(1-up*6):.01;
  s(27,-.085,.03+up);s(28,.085,.03+up);s(29,-.085,.01+up,-.03);s(30,.085,.01+up,-.03);s(31,-.1,.01+up,.09);s(32,.1,.01+up,.09);s(25,-.085,.27+up*.95,.03+kn*2);s(26,.085,.27+up*.95,.03+kn*2);s(23,-.06+sw,.5+up);s(24,.06+sw,.5+up);s(11,-.1+sw*1.4,.8+up,-.01);s(12,.1+sw*1.4,.8+up,-.01);
  if(kind==='win'){const p=Math.sin(t*10.4)*.03;s(13,-.17,.93+up,.02);s(15,-.2,1.08+up+p,.03);s(14,.17,.93+up,.02);s(16,.2,1.08+up-p,.03)}
  else if(kind==='clap'){const c=.035+.05*Math.abs(Math.sin(t*9));s(13,-.16,.66,.08);s(15,-c,.76,.2);s(14,.16,.66,.08);s(16,c,.76,.2)}
  else if(kind==='idle'){s(13,-.14,.64,-.02);s(15,-.13,.48,.03);s(14,.14,.64,-.02);s(16,.13,.48,.03)}
  else{const w=Math.sin(t*8)*.07;s(13,-.13,.63,0);s(15,-.12,.48,.05);s(14,.19,.87,.02);s(16,.2+w,1.03,.05)}
  for(const [i,w,e] of [[19,15,13],[20,16,14]]){J[i].copy(J[w]).addScaledVector(_c.subVectors(J[w],J[e]),.3)}
  s(0,sw*2,.925+up,.07);s(7,-.05+sw*2,.93+up,0);s(8,.05+sw*2,.93+up,0);vis.fill(true);a.pose(J,h,{face:'happy',seed},vis);a.blob.position.y=y+.006}

/* ================= frame ================= */
const REC=['player','block','roller','disc','wall','fruit','half','mole','ball','goal','lava','orb','disco','boss','drone'],FN={player,block,roller,disc,wall,fruit,half,mole,ball,goal,lava,orb,disco,boss,drone};
let log=[],TAPE=[],lastRec=-9;
for(const k of REC)G[k]=(...a)=>{log.push([k,a]);return FN[k](...a)};
G.podium=podium;G.wallDirty=()=>{if(WT)WT.t.needsUpdate=true};
/* where a world point lands on the screen (0..1), after the last render */
G.project=(x,y,z)=>{const v=_c.set(x,y,z).project(cam);return v.z>1?null:{x:v.x*.5+.5,y:.5-v.y*.5}};
G.podiumHead=(k,n,rank)=>{const ord=n>1?[0,-1,1]:[0],x=ord[k]*1.12*(n===2?.8:1)+(n===2?.45:0);return G.project(x,FLOOR+[.72,.48,.32][Math.min(2,rank-1)]+1.5,-.2)};
/* the lobby: everybody who plays, standing in a row and warming up */
G.lineup=(list,t)=>{const n=list.length,gap=.74;list.forEach((p,k)=>{const a=ath(20+k);a.dress(p.look);a.used=1;const e=(t*.35+k*.37)%3;cheer(a,(k-(n-1)/2)*gap,FLOOR,0,1.3,t+k*.8,e<1?'wave':e<2?'clap':'idle',k)})};
/* a camera that puts that row inside a given rectangle of the screen (0..1) */
G.lobbyView=(x,y,w,h,n,sw)=>{const t=2*EY/D,z=Math.max(1.55/(h*t),(n*.74+.3)/(w*t*G.asp)),cx=x+w/2-.5,cy=y+h/2-.5;return{x:-cx*z*t*G.asp+sw,y:.78+cy*z*t,z,tx:-cx*z*t*G.asp,ty:.78+cy*z*t,tz:0}};
G.begin=t=>{T=t;log=[];for(const p of POOL.values())p.n=0;for(const k in BK)BK[k].n=0;for(const a of ATH)if(a)a.used=0};
/* keep the last 4 seconds, 30 pictures a second */
G.record=t=>{if(t-lastRec<.03)return;lastRec=t;TAPE.push({t,L:log,p:G.plane});while(TAPE.length&&t-TAPE[0].t>4)TAPE.shift()};
G.clip=(a,b)=>TAPE.filter(f=>f.t>=a&&f.t<=b);
G.play=(clip,t)=>{let i=0;while(i<clip.length-1&&clip[i+1].t<=t)i++;const f=clip[i];if(!f)return;G.plane=f.p;const n=clip[i+1],k=n?clamp((t-f.t)/(n.t-f.t),0,1):0;
  for(const c of f.L){let a=c[1];if(c[0]==='player'&&n&&k>0){const m=n.L.find(q=>q[0]==='player'&&q[1][0]===a[0]);if(m)a=[a[0],a[1].map((q,j)=>{const r=m[1][1][j];return{x:lerp(q.x,r.x,k),y:lerp(q.y,r.y,k),z:lerp(q.z||0,r.z||0,k),v:q.v}}),a[2],a[3]]}FN[c[0]](...a)}};
let FL={k:0};
G.flash=(x,y,c,i)=>{if(!G.on)return;const p=at(x,y,.7);spark.position.set(p.x,p.y,p.z);spark.color.set(c);FL.k=i||1};
/* view: null = the game camera; {x,y,z,tx,ty,tz} = replay or winners' camera. live = the room video is behind, so draw no arena */
G.render=(dt,view,live)=>{if(!R)return;FL.k=Math.max(0,FL.k-dt*4);spark.intensity=FL.k*14;closePools();for(const k in BK){const b=BK[k];b.a.count=b.f.count=b.n;if(b.n){b.a.instanceMatrix.needsUpdate=true;b.f.instanceMatrix.needsUpdate=true}}
  for(const a of ATH)if(a)a.root.visible=!!a.used;arena.visible=!live;if(!live)for(const f of life)f();
  if(view){cam.position.set(view.x,view.y,view.z);cam.lookAt(view.tx,view.ty,view.tz)}else{cam.position.set(0,EY,D);cam.quaternion.identity()}
  R.render(scene,cam)};
G.size=(w,h,pr)=>{if(!R)return;G.asp=w/h;PW=Math.max(2,Math.round(w*pr));PH=Math.max(2,Math.round(h*pr));R.setPixelRatio(1);R.setSize(PW,PH,false);cam.aspect=G.asp;cam.fov=2*Math.atan(EY/D)*180/PI;cam.updateProjectionMatrix()};
G.setTier=q=>{G.tier=q;if(!R)return;const s=q>1;if(R.shadowMap.enabled!==s){R.shadowMap.enabled=s;key.castShadow=s;scene.traverse(m=>{if(m.material&&!Array.isArray(m.material))m.material.needsUpdate=true})}};
/* how long one real picture takes on this TV, in milliseconds (waits for the graphics chip to finish) */
G.bench=n=>{const gl=R.getContext(),b=new Uint8Array(4),t0=performance.now();for(let k=0;k<n;k++){G.render(.016);gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,b)}return G.ms=(performance.now()-t0)/n};
G.calls=()=>({calls:R.info.render.calls,tris:R.info.render.triangles});
G.init=(cv,tiles)=>{CV=cv;G.tiles=tiles;try{R=new THREE.WebGLRenderer({canvas:cv,antialias:true,alpha:true,powerPreference:'high-performance'})}catch(e){R=null;return false}
  R.outputColorSpace=THREE.SRGBColorSpace;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.12;R.shadowMap.type=THREE.PCFShadowMap;R.setClearColor(0,0);
  scene=new THREE.Scene();cam=new THREE.PerspectiveCamera(37,16/9,.05,120);
  key=new THREE.DirectionalLight('#fff',2.6);key.position.set(-2.6,5.2,4.2);key.target.position.set(0,.6,-.5);key.shadow.mapSize.set(1024,1024);const c=key.shadow.camera;c.left=-3.6;c.right=3.6;c.top=3.2;c.bottom=-2.4;c.near=.5;c.far=14;key.shadow.bias=-.0012;key.shadow.normalBias=.02;
  rim=new THREE.DirectionalLight('#fff',2);rim.position.set(3,3.4,-4);hemi=new THREE.HemisphereLight('#fff','#222',1);spark=new THREE.PointLight('#fff',0,7,1.6);scene.add(key,key.target,rim,hemi,spark);
  /* a tiny studio for reflections on steel, gold and glass */
  try{const e=new THREE.Scene(),add=(c,x,y,z,sx,sy)=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(sx,sy),new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide}));m.position.set(x,y,z);m.lookAt(0,0,0);e.add(m)};e.background=col('#20222e');add('#ffffff',0,6,2,7,3);add('#c8d8ff',-6,2,3,2,5);add('#ffd8c0',6,1,2,2,5);add('#666a80',0,-5,0,12,12);const g=new THREE.PMREMGenerator(R);env=g.fromScene(e,.04).texture;scene.environment=env;scene.environmentIntensity=.55;g.dispose()}catch(e){}
  cv.addEventListener('webglcontextlost',e=>{e.preventDefault();G.on=false;G.lost=true});G.ready=true;return true};
G.scene=()=>scene;window.DX3D=G;dispatchEvent(new Event('dx3d'));
