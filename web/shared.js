/* Dodge the X: shared data + drawing used by tv.html and phone.html */
(function(){
const DX={};

/* ---------- game modes ---------- */
const ic=(b)=>`<svg viewBox="0 0 64 64" aria-hidden="true">${b}</svg>`;
DX.MODES=[
  {id:'dodge',name:'Dodge the X',kind:'rounds',col:'#ff4fb8',desc:'X tiles slam down. Jump, duck and dive out of the way.',
   icon:ic('<rect x="8" y="8" width="48" height="48" rx="10" fill="#2b7bff"/><rect x="15" y="15" width="34" height="34" rx="7" fill="#d6e8ff"/><path d="M24 24l16 16M40 24L24 40" stroke="#ff4fb8" stroke-width="7" stroke-linecap="round"/>')},
  {id:'hole',name:'Hole in the Wall',kind:'rounds',col:'#ff7a2f',desc:'A wall rushes at you. Strike the pose to fit through the hole.',
   icon:ic('<rect x="4" y="6" width="56" height="52" rx="6" fill="#ff7a2f"/><circle cx="32" cy="18" r="6" fill="#0b3346"/><path d="M32 24v16M20 22l12 6 12-6M26 54l6-14 6 14" stroke="#0b3346" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>')},
  {id:'fruit',name:'Fruit Ninja',kind:'time',col:'#21c46b',desc:'Slice flying fruit with your hands. Never touch the bombs!',
   icon:ic('<circle cx="26" cy="36" r="18" fill="#21c46b"/><circle cx="26" cy="36" r="13" fill="#ff3b5c"/><path d="M14 14L54 50" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="48" cy="16" r="8" fill="#0f2233"/>')},
  {id:'freeze',name:'Freeze Dance',kind:'rounds',col:'#2bd4ff',desc:'Dance while the music plays. When it stops, FREEZE like a statue.',
   icon:ic('<rect x="10" y="10" width="44" height="44" rx="10" fill="#2bd4ff"/><path d="M32 16v32M18 24l28 16M46 24L18 40" stroke="#fff" stroke-width="5" stroke-linecap="round"/>')},
  {id:'copy',name:'Copy the Pose',kind:'rounds',col:'#a35cff',desc:'Copy the pose on screen before time runs out. Perfect = big points.',
   icon:ic('<circle cx="32" cy="14" r="7" fill="#a35cff"/><path d="M32 22v18M14 12l18 14 18-14M22 56l10-16 10 16" stroke="#a35cff" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" fill="none"/>')},
  {id:'mole',name:'Whack-a-Mole',kind:'time',col:'#b5651d',desc:'Moles pop up around you. Punch or kick them before they hide.',
   icon:ic('<ellipse cx="32" cy="50" rx="24" ry="8" fill="#5a3a1a"/><path d="M16 50c0-26 32-26 32 0z" fill="#b5651d"/><circle cx="26" cy="34" r="3" fill="#0f2233"/><circle cx="38" cy="34" r="3" fill="#0f2233"/><circle cx="32" cy="41" r="4" fill="#ff8fb1"/>')},
  {id:'goal',name:'Goalkeeper',kind:'time',col:'#ffc83d',desc:'Balls fly at you. Block them with your hands or feet.',
   icon:ic('<path d="M6 54V14h52v40" stroke="#fff" stroke-width="5" fill="none"/><circle cx="34" cy="34" r="13" fill="#ffc83d"/><path d="M34 21v26M21 34h26" stroke="#0f2233" stroke-width="3"/>')},
  {id:'lava',name:'Floor is Lava',kind:'rounds',col:'#ff3b1f',desc:'The floor turns to lava. Hop onto a safe tile in time.',
   icon:ic('<rect x="4" y="38" width="56" height="18" rx="4" fill="#ff3b1f"/><rect x="22" y="38" width="16" height="18" rx="3" fill="#21c46b"/><circle cx="30" cy="18" r="7" fill="#fff"/><path d="M30 25v8" stroke="#fff" stroke-width="5" stroke-linecap="round"/>')},
  {id:'boss',name:'Boss Battle',kind:'boss',col:'#0b8794',desc:'A giant monster attacks! Dodge its moves and punch its weak spots.',
   icon:ic('<path d="M10 54c0-30 10-42 22-42s22 12 22 42z" fill="#0b8794"/><path d="M16 18l6 10M48 18l-6 10" stroke="#ffc83d" stroke-width="5" stroke-linecap="round"/><circle cx="25" cy="34" r="5" fill="#fff"/><circle cx="39" cy="34" r="5" fill="#fff"/><path d="M22 46h20" stroke="#fff" stroke-width="4"/>')}
];
DX.mode=id=>DX.MODES.find(m=>m.id===id)||DX.MODES[0];

/* ---------- how a game is won (family modes) ---------- */
DX.RULES=[
  {id:'classic',name:'Classic',desc:'Highest score wins',groups:['solo','duo','party','teams']},
  {id:'coop',name:'Together',desc:'One team, shared hearts. Survive to the end',groups:['solo','duo','party']},
  {id:'last',name:'Last one standing',desc:'3 lives each. The last player left wins',groups:['duo','party']},
  {id:'relay',name:'Team relay',desc:'Red vs Blue. Teammates tag in and out during the game',groups:['teams']}
];
DX.rule=id=>DX.RULES.find(r=>r.id===id)||DX.RULES[0];
DX.okRule=(rule,group)=>DX.rule(rule).groups.includes(group)?rule:'classic';

/* ---------- themes ---------- */
DX.THEMES=[
  {id:'show',name:'Game Show',desc:'Spotlights, neon stage, big crowd energy',sw:['#07263a','#118a92','#ffb03d']},
  {id:'diwali',name:'Diwali Night',desc:'Diyas, lanterns and fireworks',sw:['#0b1033','#7a2a1c','#ffb22e']},
  {id:'holi',name:'Holi Splash',desc:'Colour powder flying everywhere',sw:['#fff4e8','#ff4fb8','#2bd4ff']},
  {id:'cricket',name:'Cricket Stadium',desc:'Floodlights, green field, roaring crowd',sw:['#0d3b1e','#2f8f3a','#f4f1d0']},
  {id:'space',name:'Neon Space',desc:'Planets, stars and laser lights',sw:['#02070f','#0d3a6a','#21e6c1']}
];
DX.theme=id=>DX.THEMES.find(m=>m.id===id)||DX.THEMES[0];

/* ---------- players ---------- */
DX.COLORS=[['#ff3b5c','#9e1230'],['#2b7bff','#123f99'],['#21c46b','#0f6b38'],['#ff9a1f','#9a5200']];
DX.SKINS=['#f6c9a0','#e0ac69','#c68642','#8d5524'];
DX.MASKS=[{id:'none',name:'None'},{id:'crown',name:'Crown'},{id:'shades',name:'Shades'},{id:'mustache',name:'Mustache'},{id:'cat',name:'Cat ears'},{id:'bunny',name:'Bunny ears'},{id:'party',name:'Party hat'},{id:'devil',name:'Devil horns'},{id:'flowers',name:'Flower crown'},
  {id:'halo',name:'Halo'},{id:'pirate',name:'Pirate'},{id:'wizard',name:'Wizard hat'},{id:'pagdi',name:'Pagdi'},{id:'phones',name:'Headphones'}];

/* ---------- progress: levels, unlocks, achievements, daily challenge ---------- */
DX.need=l=>75*l*(l-1);                       /* total XP needed to reach level l */
DX.levelOf=function(xp){xp=Math.max(0,+xp||0);let l=1;while(xp>=DX.need(l+1)&&l<99)l++;return{lvl:l,cur:xp-DX.need(l),span:DX.need(l+1)-DX.need(l),xp}};
DX.UNLOCKS=[{lvl:2,kind:'mask',id:'halo'},{lvl:3,kind:'mask',id:'pirate'},{lvl:4,kind:'theme',id:'space'},{lvl:5,kind:'mask',id:'wizard'},{lvl:6,kind:'mask',id:'pagdi'},{lvl:7,kind:'mask',id:'phones'}];
DX.lockLvl=(kind,id)=>{const u=DX.UNLOCKS.find(u=>u.kind===kind&&u.id===id);return u?u.lvl:1};
DX.ACH=[
  {id:'first',name:'Warming Up',desc:'Finish your first game'},
  {id:'win',name:'Champion',desc:'Win a game with 2 or more players'},
  {id:'flawless',name:'Untouchable',desc:'Finish Dodge, Hole, Lava or Boss without a single hit'},
  {id:'streak5',name:'On Fire',desc:'Get 5 safe rounds in a row'},
  {id:'perfect3',name:'Perfect Form',desc:'3 perfect fits or poses in one game'},
  {id:'combo',name:'Slice Master',desc:'Slice 3 fruits in one swipe'},
  {id:'boss',name:'Monster Slayer',desc:'Beat the boss'},
  {id:'statue',name:'Living Statue',desc:'Never move once in a whole Freeze Dance'},
  {id:'gold',name:'Golden Touch',desc:'Grab 3 golden things in one game'},
  {id:'all9',name:'Explorer',desc:'Play all 9 games'},
  {id:'party',name:'Full House',desc:'Play with 4 or more players'},
  {id:'daily',name:'Daily Hero',desc:'Beat a daily challenge'},
  {id:'daily3',name:'Habit Forming',desc:'Beat the daily challenge 3 days in a row'},
  {id:'xp1000',name:'Big Scorer',desc:'Earn 1000 XP in total'}
];
DX.DAILY_BASE={dodge:120,hole:100,fruit:90,freeze:80,copy:100,mole:75,goal:60,lava:100,boss:70};
DX.today=()=>{const d=new Date();return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
DX.daily=function(day){let h=2166136261;for(const ch of day){h^=ch.charCodeAt(0);h=Math.imul(h,16777619)>>>0}
  const m=DX.MODES[h%DX.MODES.length].id,diff=['chill','normal','normal','chaos'][(h>>>8)%4];
  const target=Math.round(DX.DAILY_BASE[m]*({chill:.85,normal:1,chaos:1.1}[diff])/5)*5;return{day,mode:m,diff,target}};

/* drawn star (fonts on TVs often miss the ★ glyph) */
DX.drawStar=function(c,x,y,r,fill,stroke,rot){c.save();c.translate(x,y);if(rot)c.rotate(rot);c.beginPath();
  for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,q=i%2?r*.45:r;c.lineTo(Math.cos(a)*q,Math.sin(a)*q)}c.closePath();
  c.fillStyle=fill||'#ffc83d';c.fill();if(stroke){c.lineWidth=Math.max(1.5,r*.14);c.strokeStyle=stroke;c.lineJoin='round';c.stroke()}c.restore()};

/* ---------- pose templates (units of body height; origin = floor under feet; screen-left = L) ---------- */
const B={hd:[0,-.9],shL:[-.1,-.79],shR:[.1,-.79],elL:[-.14,-.62],elR:[.14,-.62],wrL:[-.16,-.46],wrR:[.16,-.46],hpL:[-.06,-.5],hpR:[.06,-.5],knL:[-.07,-.26],knR:[.07,-.26],anL:[-.08,0],anR:[.08,0]};
const sym=(o,k,x,y)=>{o[k+'L']=[-x,y];o[k+'R']=[x,y]};
const mk=(f)=>{const o=Object.assign({},B);f(o);return o};
DX.POSES={
  stand:{name:'Stand',p:mk(()=>{})},
  y:{name:'Arms up!',p:mk(o=>{sym(o,'el',.19,-.95);sym(o,'wr',.27,-1.1)})},
  t:{name:'T-pose!',p:mk(o=>{sym(o,'el',.26,-.79);sym(o,'wr',.42,-.79)})},
  star:{name:'Star jump!',p:mk(o=>{sym(o,'el',.22,-.92);sym(o,'wr',.34,-1.04);sym(o,'kn',.15,-.26);sym(o,'an',.25,0)})},
  squat:{name:'Squat low!',p:mk(o=>{o.hd=[0,-.7];sym(o,'sh',.11,-.59);sym(o,'hp',.08,-.33);sym(o,'kn',.2,-.3);sym(o,'an',.12,0);sym(o,'el',.22,-.52);sym(o,'wr',.32,-.5)})},
  flamingo:{name:'Flamingo!',p:mk(o=>{sym(o,'el',.19,-.95);sym(o,'wr',.27,-1.1);o.knR=[.15,-.4];o.anR=[.07,-.25]})},
  disco:{name:'Disco!',p:mk(o=>{o.elR=[.18,-.95];o.wrR=[.29,-1.1];o.elL=[-.18,-.66];o.wrL=[-.3,-.52]})},
  muscle:{name:'Muscles!',p:mk(o=>{sym(o,'el',.22,-.8);sym(o,'wr',.22,-.97)})},
  hero:{name:'Superhero!',p:mk(o=>{sym(o,'el',.2,-.62);sym(o,'wr',.08,-.5);sym(o,'kn',.1,-.26);sym(o,'an',.13,0)})},
  teapot:{name:'Teapot!',p:mk(o=>{o.elL=[-.2,-.62];o.wrL=[-.08,-.5];o.elR=[.22,-.88];o.wrR=[.34,-.98]})}
};
DX.HOLE_POSES=['y','t','star','squat','flamingo','disco'];
DX.COPY_POSES=['y','t','star','squat','flamingo','disco','muscle','hero','teapot'];
/* template -> 33 mediapipe-style points in px; dance adds idle wiggle */
DX.posePts=function(p,cx,fy,h,dance,t){
  const P=(k,dx=0,dy=0)=>({x:cx+(p[k][0]+dx)*h,y:fy+(p[k][1]+dy)*h,v:1});
  const w=dance?Math.sin(t*6)*.025:0,b=dance?Math.abs(Math.sin(t*6))*.02:0;
  const q=new Array(33);
  const hd=P('hd',w*.6,-b);
  q[0]={x:hd.x,y:hd.y+h*.012,v:1};
  for(const j of [1,2,3])q[j]={x:hd.x-h*.025,y:hd.y,v:1};
  for(const j of [4,5,6])q[j]={x:hd.x+h*.025,y:hd.y,v:1};
  q[7]={x:hd.x-h*.06,y:hd.y,v:1};q[8]={x:hd.x+h*.06,y:hd.y,v:1};
  q[9]=q[10]={x:hd.x,y:hd.y+h*.04,v:1};
  q[11]=P('shL',w*.5,-b);q[12]=P('shR',w*.5,-b);
  q[13]=P('elL',w,dance?-Math.sin(t*6)*.04-b:0);q[14]=P('elR',w,dance?Math.sin(t*6)*.04-b:0);
  q[15]=P('wrL',w*1.2,dance?-Math.sin(t*6)*.07-b:0);q[16]=P('wrR',w*1.2,dance?Math.sin(t*6)*.07-b:0);
  for(const j of [17,19,21])q[j]=q[15];for(const j of [18,20,22])q[j]=q[16];
  q[23]=P('hpL',w*.3,-b*.5);q[24]=P('hpR',w*.3,-b*.5);
  q[25]=P('knL',0,-b*.3);q[26]=P('knR',0,-b*.3);
  q[27]=P('anL');q[28]=P('anR');
  q[29]=q[31]=q[27];q[30]=q[32]=q[28];
  return q;
};

/* ---------- drawing helpers ---------- */
DX.shade=function(hex,k){if(hex.length===4)hex='#'+hex[1]+hex[1]+hex[2]+hex[2]+hex[3]+hex[3];const n=parseInt(hex.slice(1),16);let r=n>>16,g=n>>8&255,b=n&255;
  const f=v=>Math.max(0,Math.min(255,Math.round(k<0?v*(1+k):v+(255-v)*k)));return '#'+((1<<24)+(f(r)<<16)+(f(g)<<8)+f(b)).toString(16).slice(1)};

DX.drawMask=function(c,id,hx,hy,r,ang,col){
  if(!id||id==='none')return;
  c.save();c.translate(hx,hy);c.rotate(ang||0);c.lineJoin='round';c.lineCap='round';
  const ol='#0f2233';c.lineWidth=Math.max(2,r*.07);c.strokeStyle=ol;
  if(id==='crown'){c.beginPath();c.moveTo(-r*.8,-r*.72);c.lineTo(-r*.8,-r*1.35);c.lineTo(-r*.4,-r*1.02);c.lineTo(0,-r*1.5);c.lineTo(r*.4,-r*1.02);c.lineTo(r*.8,-r*1.35);c.lineTo(r*.8,-r*.72);c.closePath();
    c.fillStyle='#ffc83d';c.fill();c.stroke();[[-.5,'#ff3b5c'],[0,'#2b7bff'],[.5,'#21c46b']].forEach(([x,k])=>{c.beginPath();c.arc(r*x,-r*.88,r*.1,0,6.3);c.fillStyle=k;c.fill()})}
  else if(id==='shades'){c.fillStyle='#14101f';[-1,1].forEach(s=>{c.beginPath();c.ellipse(s*r*.37,r*.04,r*.3,r*.21,0,0,6.3);c.fill()});
    c.beginPath();c.moveTo(-r*.08,r*.0);c.lineTo(r*.08,r*.0);c.lineWidth=r*.08;c.strokeStyle='#14101f';c.stroke();
    c.beginPath();c.moveTo(-r*.66,-r*.02);c.lineTo(-r*.95,-r*.1);c.moveTo(r*.66,-r*.02);c.lineTo(r*.95,-r*.1);c.stroke();
    c.fillStyle='rgba(255,255,255,.55)';[-1,1].forEach(s=>{c.beginPath();c.ellipse(s*r*.37-r*.1,-r*.04,r*.07,r*.04,-.5,0,6.3);c.fill()})}
  else if(id==='mustache'){c.fillStyle='#3b2412';c.beginPath();c.moveTo(0,r*.32);
    c.bezierCurveTo(-r*.2,r*.18,-r*.55,r*.22,-r*.62,r*.42);c.bezierCurveTo(-r*.45,r*.36,-r*.25,r*.48,0,r*.4);
    c.bezierCurveTo(r*.25,r*.48,r*.45,r*.36,r*.62,r*.42);c.bezierCurveTo(r*.55,r*.22,r*.2,r*.18,0,r*.32);c.fill()}
  else if(id==='cat'){[-1,1].forEach(s=>{c.beginPath();c.moveTo(s*r*.25,-r*.88);c.lineTo(s*r*.75,-r*1.45);c.lineTo(s*r*.88,-r*.55);c.closePath();c.fillStyle=col||'#ff9a1f';c.fill();c.stroke();
      c.beginPath();c.moveTo(s*r*.42,-r*.85);c.lineTo(s*r*.72,-r*1.2);c.lineTo(s*r*.78,-r*.7);c.closePath();c.fillStyle='#ffb3c8';c.fill()});
    c.lineWidth=Math.max(1.5,r*.035);[-1,1].forEach(s=>[-.08,.08].forEach(d=>{c.beginPath();c.moveTo(s*r*.25,r*(.3+d));c.lineTo(s*r*.85,r*(.25+d*2.5));c.stroke()}))}
  else if(id==='bunny'){[-1,1].forEach(s=>{c.save();c.translate(s*r*.38,-r*1.25);c.rotate(s*.18);c.beginPath();c.ellipse(0,0,r*.22,r*.62,0,0,6.3);c.fillStyle='#fff';c.fill();c.stroke();
      c.beginPath();c.ellipse(0,r*.04,r*.1,r*.42,0,0,6.3);c.fillStyle='#ffb3c8';c.fill();c.restore()})}
  else if(id==='party'){c.save();c.translate(r*.15,-r*.8);c.rotate(.2);c.beginPath();c.moveTo(-r*.5,0);c.lineTo(0,-r*1.2);c.lineTo(r*.5,0);c.closePath();
    c.fillStyle=col||'#ff4fb8';c.fill();c.save();c.clip();c.strokeStyle='#ffc83d';c.lineWidth=r*.14;for(let i=-3;i<3;i++){c.beginPath();c.moveTo(-r,i*r*.35);c.lineTo(r,i*r*.35-r*.5);c.stroke()}c.restore();
    c.strokeStyle=ol;c.lineWidth=Math.max(2,r*.07);c.stroke();c.beginPath();c.arc(0,-r*1.22,r*.16,0,6.3);c.fillStyle='#fff';c.fill();c.stroke();c.restore()}
  else if(id==='devil'){c.fillStyle='#e0182d';[-1,1].forEach(s=>{c.beginPath();c.moveTo(s*r*.3,-r*.82);c.quadraticCurveTo(s*r*.55,-r*1.25,s*r*.78,-r*1.42);c.quadraticCurveTo(s*r*.75,-r*1.0,s*r*.68,-r*.6);c.closePath();c.fill();c.stroke()})}
  else if(id==='flowers'){const cs=['#ff4fb8','#ffc83d','#fff','#a35cff','#ff7a2f'];for(let i=0;i<5;i++){const a=Math.PI*(1.12+i*.19),x=Math.cos(a)*r*.95,y=Math.sin(a)*r*.95;
      c.fillStyle=cs[i];for(let k=0;k<5;k++){c.beginPath();c.arc(x+Math.cos(k*1.256)*r*.12,y+Math.sin(k*1.256)*r*.12,r*.1,0,6.3);c.fill()}c.beginPath();c.arc(x,y,r*.07,0,6.3);c.fillStyle='#ff9a1f';c.fill()}
    c.beginPath();c.arc(0,0,r*.95,Math.PI*1.1,Math.PI*1.9);c.strokeStyle='#21a35a';c.lineWidth=r*.06;c.stroke()}
  else if(id==='halo'){c.beginPath();c.ellipse(0,-r*1.38,r*.62,r*.17,0,0,6.3);c.lineWidth=r*.2;c.strokeStyle='rgba(255,236,150,.35)';c.stroke();
    c.lineWidth=r*.11;c.strokeStyle='#ffd23f';c.stroke();c.lineWidth=r*.035;c.strokeStyle='#fff6c8';c.stroke()}
  else if(id==='pirate'){c.beginPath();c.moveTo(-r*1.12,-r*.62);c.quadraticCurveTo(-r*.7,-r*1.05,-r*.45,-r*1.2);c.quadraticCurveTo(0,-r*1.55,r*.45,-r*1.2);
    c.quadraticCurveTo(r*.7,-r*1.05,r*1.12,-r*.62);c.quadraticCurveTo(0,-r*.86,-r*1.12,-r*.62);c.closePath();c.fillStyle='#0f2233';c.fill();c.stroke();
    c.beginPath();c.moveTo(-r*.95,-r*.7);c.quadraticCurveTo(0,-r*.92,r*.95,-r*.7);c.strokeStyle='#ffc83d';c.lineWidth=r*.06;c.stroke();
    c.fillStyle='#fff';c.beginPath();c.arc(0,-r*1.12,r*.13,0,6.3);c.fill();c.fillRect(-r*.07,-r*1.02,r*.14,r*.07);
    c.strokeStyle='#14101f';c.lineWidth=r*.05;c.beginPath();c.moveTo(-r*.92,-r*.42);c.lineTo(r*.92,r*.12);c.stroke();
    c.fillStyle='#14101f';c.beginPath();c.ellipse(-r*.36,r*.02,r*.21,r*.19,0,0,6.3);c.fill()}
  else if(id==='wizard'){c.beginPath();c.moveTo(-r*.72,-r*.72);c.quadraticCurveTo(-r*.2,-r*1.4,r*.25,-r*2.15);c.quadraticCurveTo(r*.3,-r*1.4,r*.72,-r*.72);c.closePath();
    c.fillStyle='#5a2fc0';c.fill();c.stroke();c.beginPath();c.ellipse(0,-r*.74,r*1.02,r*.2,0,0,6.3);c.fillStyle='#4a12a8';c.fill();c.stroke();
    DX.drawStar(c,-r*.05,-r*1.2,r*.16,'#ffc83d');DX.drawStar(c,r*.2,-r*1.62,r*.1,'#fff')}
  else if(id==='pagdi'){c.beginPath();c.ellipse(0,-r*.72,r*1.05,r*.62,0,Math.PI,0);c.quadraticCurveTo(0,-r*.5,-r*1.05,-r*.72);c.closePath();
    c.fillStyle=col==='#2b7bff'?'#ff9a1f':'#ff7a2f';c.fill();c.stroke();c.save();c.clip();c.strokeStyle='rgba(255,214,90,.75)';c.lineWidth=r*.1;
    for(let k=0;k<4;k++){c.beginPath();c.ellipse(-r*.3+k*r*.25,-r*.95,r*.9,r*.28,-.5,0,Math.PI);c.stroke()}c.restore();
    c.beginPath();c.arc(0,-r*.98,r*.13,0,6.3);c.fillStyle='#21c46b';c.fill();c.lineWidth=Math.max(2,r*.05);c.strokeStyle='#ffc83d';c.stroke();
    c.beginPath();c.moveTo(0,-r*1.08);c.quadraticCurveTo(r*.25,-r*1.55,r*.05,-r*1.75);c.strokeStyle='#fff';c.lineWidth=r*.09;c.stroke()}
  else if(id==='phones'){c.beginPath();c.arc(0,-r*.05,r*1.1,Math.PI*1.08,Math.PI*1.92);c.lineWidth=r*.22;c.strokeStyle=ol;c.stroke();c.lineWidth=r*.13;c.strokeStyle=col||'#ff4fb8';c.stroke();
    [-1,1].forEach(s=>{c.beginPath();c.ellipse(s*r*1.0,r*.02,r*.24,r*.36,0,0,6.3);c.fillStyle='#2a2440';c.fill();c.lineWidth=Math.max(2,r*.07);c.strokeStyle=ol;c.stroke();
      c.beginPath();c.ellipse(s*r*1.04,r*.02,r*.12,r*.22,0,0,6.3);c.fillStyle=col||'#ff4fb8';c.fill()})}
  c.restore();
};

/* cartoon character. q = 33 points in px {x,y,v}. o: col,dark,skin,num,mask,face,t,seed,look,shield,iced,dbl,alpha */
DX.drawAvatar=function(c,q,o){
  /* premium athlete: lit from the top left, soft same-hue edges instead of thick ink outlines */
  const V=j=>q[j]&&q[j].v>.35,t=o.t||0;
  const d=(a,b)=>Math.hypot(q[a].x-q[b].x,q[a].y-q[b].y);
  const u=Math.max(V(11)&&V(12)?d(11,12):0,o.u||40,18);
  const A=o.alpha??1;c.save();c.globalAlpha=A;c.lineCap='round';c.lineJoin='round';
  const col=o.col,dk=o.dark,skin=o.skin||DX.SKINS[0],pants=DX.shade(dk,-.5),OL='rgba(10,6,22,.6)',skinD=DX.shade(skin,-.24),skinL=DX.shade(skin,.2);
  /* contact shadow on the floor */
  if(V(27)||V(28)){const fy=Math.max(V(27)?q[27].y:0,V(28)?q[28].y:0)+u*.16,fx=((V(27)?q[27].x:q[28].x)+(V(28)?q[28].x:q[27].x))/2;
    c.save();c.translate(fx,fy);c.scale(1,.2);const sg=c.createRadialGradient(0,0,0,0,0,u*1.15);sg.addColorStop(0,'rgba(0,0,0,.42)');sg.addColorStop(.6,'rgba(0,0,0,.18)');sg.addColorStop(1,'rgba(0,0,0,0)');
    c.fillStyle=sg;c.beginPath();c.arc(0,0,u*1.15,0,6.3);c.fill();c.restore()}
  /* limbs: dark core, lit side shifted towards the light, a thin specular line */
  const limb=(segs,w,fill)=>{const p=new Path2D();let any=false;for(const[a,b]of segs)if(V(a)&&V(b)){p.moveTo(q[a].x,q[a].y);p.lineTo(q[b].x,q[b].y);any=true}
    if(!any)return;c.strokeStyle=OL;c.lineWidth=w+3;c.stroke(p);c.strokeStyle=DX.shade(fill,-.3);c.lineWidth=w;c.stroke(p);
    c.save();c.translate(-w*.1,-w*.08);c.strokeStyle=fill;c.lineWidth=w*.68;c.stroke(p);
    if(!o.lite){c.translate(-w*.12,-w*.1);c.globalAlpha=A*.32;c.strokeStyle='#fff';c.lineWidth=w*.14;c.stroke(p)}c.restore()};
  /* legs + trainers */
  limb([[23,25],[25,27],[24,26],[26,28]],u*.42,pants);
  for(const j of [27,28])if(V(j)){const s=j===27?-1:1;c.save();c.translate(q[j].x+s*u*.06,q[j].y+u*.08);
    c.fillStyle='#14111c';c.beginPath();c.ellipse(0,u*.07,u*.3,u*.09,0,0,6.3);c.fill();
    const sg=c.createLinearGradient(0,-u*.16,0,u*.08);sg.addColorStop(0,'#ffffff');sg.addColorStop(1,'#aeb5c8');c.fillStyle=sg;
    c.beginPath();c.ellipse(0,u*.02,u*.27,u*.16,0,Math.PI,0);c.lineTo(u*.27,u*.06);c.lineTo(-u*.27,u*.06);c.closePath();c.fill();c.lineWidth=1.5;c.strokeStyle=OL;c.stroke();
    c.strokeStyle=col;c.lineWidth=u*.055;c.beginPath();c.moveTo(-u*.17,-u*.02);c.quadraticCurveTo(0,-u*.09,u*.15,-u*.06);c.stroke();c.restore()}
  /* torso: jersey with fabric shading */
  if(V(11)&&V(12)&&V(23)&&V(24)){
    const a=q[11],b=q[12],e=q[24],f=q[23],nx=(a.x+b.x)/2,ny=(a.y+b.y)/2,hx=(e.x+f.x)/2,hy=(e.y+f.y)/2;
    const sw=u*.16,P=new Path2D();
    P.moveTo(a.x-sw*.4,a.y);P.quadraticCurveTo(nx,ny-sw*.6,b.x+sw*.4,b.y);
    P.quadraticCurveTo(b.x+sw*.5,(b.y+e.y)/2,e.x+sw*.35,e.y);P.quadraticCurveTo(hx,hy+sw*.5,f.x-sw*.35,f.y);
    P.quadraticCurveTo(a.x-sw*.5,(a.y+f.y)/2,a.x-sw*.4,a.y);P.closePath();
    const g=c.createLinearGradient(nx,ny,hx,hy);g.addColorStop(0,DX.shade(col,.18));g.addColorStop(1,DX.shade(col,-.28));c.fillStyle=g;c.fill(P);
    const side=c.createLinearGradient(Math.min(a.x,b.x),0,Math.max(a.x,b.x),0);side.addColorStop(0,'rgba(255,255,255,.16)');side.addColorStop(.45,'rgba(255,255,255,0)');side.addColorStop(1,'rgba(0,0,0,.28)');
    c.fillStyle=side;c.fill(P);c.lineWidth=2.5;c.strokeStyle=OL;c.stroke(P);
    /* collar + side panels */
    c.strokeStyle=DX.shade(dk,-.2);c.lineWidth=u*.06;c.beginPath();c.moveTo(nx-u*.16,ny-u*.02);c.lineTo(nx,ny+u*.14);c.lineTo(nx+u*.16,ny-u*.02);c.stroke();
    c.fillStyle='rgba(255,255,255,.92)';c.font=`600 ${Math.round(u*.62)}px Teko,"Lilita One",sans-serif`;c.textAlign='center';c.textBaseline='middle';
    c.fillText(o.num||'',(nx+hx)/2,(ny+hy)/2+u*.1);
    if(V(0)){c.strokeStyle=skinD;c.lineWidth=u*.2;c.beginPath();c.moveTo(nx,ny);c.lineTo(nx+(q[0].x-nx)*.35,ny+(q[0].y-ny)*.35);c.stroke()}
  }
  /* arms: sleeves + forearms + hands */
  limb([[11,13],[12,14]],u*.3,col);
  limb([[13,15],[14,16]],u*.23,skin);
  for(const j of [15,16])if(V(j)){const x=q[j].x,y=q[j].y,r=u*.16,hg=c.createRadialGradient(x-r*.35,y-r*.35,r*.1,x,y,r);hg.addColorStop(0,skinL);hg.addColorStop(1,skinD);
    c.beginPath();c.arc(x,y,r,0,6.3);c.fillStyle=hg;c.fill();c.lineWidth=1.5;c.strokeStyle=OL;c.stroke()}
  /* head */
  if(V(0)){
    const ear=V(7)&&V(8);let hx=ear?(q[7].x+q[8].x)/2:q[0].x,hy=(ear?(q[7].y+q[8].y)/2:q[0].y)-u*.06;
    const r=Math.max(ear?d(7,8)*.78:0,u*.44);
    let ang=ear?Math.atan2(q[8].y-q[7].y,q[8].x-q[7].x):0;ang=Math.max(-.6,Math.min(.6,ang));
    const face=o.face||'idle',ink='#0f2233';
    c.save();c.translate(hx,hy);c.rotate(ang);
    if(face==='hit')c.rotate(Math.sin(t*30)*.12);
    for(const s of [-1,1]){c.beginPath();c.arc(s*r*.97,r*.08,r*.19,0,6.3);c.fillStyle=skinD;c.fill();c.beginPath();c.arc(s*r*.95,r*.08,r*.11,0,6.3);c.fillStyle=skin;c.fill()}
    const hg=c.createRadialGradient(-r*.35,-r*.42,r*.08,0,0,r*1.05);hg.addColorStop(0,skinL);hg.addColorStop(.65,skin);hg.addColorStop(1,skinD);
    c.beginPath();c.arc(0,0,r,0,6.3);c.fillStyle=hg;c.fill();c.lineWidth=2;c.strokeStyle=OL;c.stroke();
    /* hair */
    const hair=o.hair||'#2b1b12',hr=c.createLinearGradient(0,-r,0,-r*.2);hr.addColorStop(0,DX.shade(hair,.28));hr.addColorStop(1,hair);
    c.beginPath();c.arc(0,0,r*1.01,Math.PI*1.05,Math.PI*1.95);c.quadraticCurveTo(r*.3,-r*.55,-r*.1,-r*.62);c.quadraticCurveTo(-r*.6,-r*.5,-r*.99,-r*.2);c.closePath();
    c.fillStyle=hr;c.fill();
    c.globalAlpha=A*.25;c.strokeStyle='#fff';c.lineWidth=r*.06;c.beginPath();c.arc(0,0,r*.82,Math.PI*1.25,Math.PI*1.5);c.stroke();c.globalAlpha=A;
    c.fillStyle='rgba(255,90,110,.14)';for(const s of [-1,1]){c.beginPath();c.ellipse(s*r*.55,r*.32,r*.15,r*.09,0,0,6.3);c.fill()}
    /* eyes */
    const lk=o.look||{x:0,y:0},blink=((t+(o.seed||0))%3.7)<.13;
    c.strokeStyle=ink;c.lineWidth=Math.max(2,r*.065);
    for(const s of [-1,1]){const ex=s*r*.35,ey=r*.02;
      if(face==='hit'){const k=r*.12;c.beginPath();c.moveTo(ex-k,ey-k);c.lineTo(ex+k,ey+k);c.moveTo(ex+k,ey-k);c.lineTo(ex-k,ey+k);c.stroke()}
      else if(face==='happy'){c.beginPath();c.arc(ex,ey+r*.06,r*.13,Math.PI*1.1,Math.PI*1.9);c.stroke()}
      else if(blink||face==='frozen'){c.beginPath();c.moveTo(ex-r*.12,ey);c.lineTo(ex+r*.12,ey);c.stroke()}
      else{c.beginPath();c.ellipse(ex,ey,r*.14,r*.16,0,0,6.3);c.fillStyle='#fbfbff';c.fill();c.lineWidth=1.5;c.stroke();
        c.beginPath();c.arc(ex+lk.x*r*.06,ey+lk.y*r*.06+r*.02,r*.085,0,6.3);c.fillStyle='#2a1a12';c.fill();
        c.beginPath();c.arc(ex+lk.x*r*.06,ey+lk.y*r*.06+r*.02,r*.045,0,6.3);c.fillStyle=ink;c.fill();
        c.beginPath();c.arc(ex+lk.x*r*.06-r*.03,ey+lk.y*r*.06-r*.01,r*.025,0,6.3);c.fillStyle='#fff';c.fill();c.lineWidth=Math.max(2,r*.065)}
      c.beginPath();const by=ey-r*.29,tilt=face==='worried'?s*.12:face==='hit'?-s*.1:0;
      c.strokeStyle=DX.shade(hair,-.2);c.lineWidth=Math.max(2.5,r*.08);c.moveTo(ex-r*.14,by+tilt*r);c.lineTo(ex+r*.14,by-tilt*r);c.stroke();c.strokeStyle=ink;c.lineWidth=Math.max(2,r*.065)}
    /* nose + mouth */
    c.strokeStyle=skinD;c.lineWidth=Math.max(1.5,r*.05);c.beginPath();c.moveTo(0,r*.08);c.quadraticCurveTo(r*.07,r*.2,0,r*.24);c.stroke();c.strokeStyle=ink;c.lineWidth=Math.max(2,r*.06);
    c.beginPath();
    if(face==='hit'){c.ellipse(0,r*.5,r*.12,r*.15,0,0,6.3);c.fillStyle='#5a1020';c.fill();c.stroke()}
    else if(face==='happy'){c.moveTo(-r*.3,r*.38);c.quadraticCurveTo(0,r*.78,r*.3,r*.38);c.closePath();c.fillStyle='#5a1020';c.fill();c.stroke();c.fillStyle='#fff';c.fillRect(-r*.18,r*.39,r*.36,r*.07)}
    else if(face==='worried'){c.moveTo(-r*.18,r*.52);c.quadraticCurveTo(0,r*.4,r*.18,r*.52);c.stroke()}
    else if(face==='frozen'){c.moveTo(-r*.2,r*.48);c.lineTo(r*.2,r*.48);c.stroke()}
    else{c.arc(0,r*.3,r*.22,.22*Math.PI,.78*Math.PI);c.stroke()}
    c.restore();
    DX.drawMask(c,o.mask,hx,hy,r,ang,col);
    if(face==='hit'){for(let k=0;k<3;k++){const a=t*5+k*2.1;DX.drawStar(c,hx+Math.cos(a)*r*1.3,hy-r*1.25+Math.sin(a)*r*.3,r*.22,'#ffc83d','#0f2233',t*3)}}
    o._head={x:hx,y:hy,r};
  }
  /* power-up effects */
  if(o.shield&&V(11)&&V(12)){const cx=(q[11].x+q[12].x)/2,cy=(q[11].y+q[12].y)/2+u*.4,R=u*2.1;
    c.globalAlpha=(o.alpha??1)*(.55+.2*Math.sin(t*6));c.strokeStyle='#5ff4ff';c.lineWidth=6;c.beginPath();c.ellipse(cx,cy,R*.75,R*1.25,0,0,6.3);c.stroke();
    c.fillStyle='rgba(95,244,255,.12)';c.fill();c.globalAlpha=o.alpha??1}
  if(o.iced&&V(11)&&V(12)){const cx=(q[11].x+q[12].x)/2,cy=(q[11].y+q[12].y)/2+u*.4;
    c.fillStyle='rgba(170,230,255,.42)';c.strokeStyle='rgba(255,255,255,.85)';c.lineWidth=4;c.beginPath();c.roundRect?c.roundRect(cx-u*1.3,cy-u*2.4,u*2.6,u*4.6,u*.3):c.rect(cx-u*1.3,cy-u*2.4,u*2.6,u*4.6);c.fill();c.stroke()}
  c.restore();
  return o._head;
};

/* ---------- compact binary pose packets (phone -> TV) ----------
   16-byte header: 'D', version 1, pose count, 0, uint32 seq, float64 capture time (phone ms)
   then per pose 33 x (x,y,visibility) as int16 scaled by 10000 (landmarks may sit slightly outside 0..1) */
DX.PK_MAGIC=68;
DX.packPoses=function(seq,cap,list){const n=Math.min(2,list.length),buf=new ArrayBuffer(16+n*198),dv=new DataView(buf);
  dv.setUint8(0,DX.PK_MAGIC);dv.setUint8(1,1);dv.setUint8(2,n);dv.setUint32(4,seq>>>0,true);dv.setFloat64(8,cap,true);
  const a=new Int16Array(buf,16,n*99),cl=v=>Math.max(-32767,Math.min(32767,Math.round(v*10000)));let k=0;
  for(let p=0;p<n;p++)for(let j=0;j<33;j++){const q=list[p][j]||{x:0,y:0,visibility:0};a[k++]=cl(q.x);a[k++]=cl(q.y);a[k++]=cl(q.visibility??1)}
  return buf};
/* version 2 (used once the TV says it understands it): 33 x (x,y,z,visibility) int16, then shirt colour r,g,b (0..255, -1 = unknown) and one spare */
DX.packPoses2=function(seq,cap,list,cols){const n=Math.min(2,list.length),buf=new ArrayBuffer(16+n*272),dv=new DataView(buf);
  dv.setUint8(0,DX.PK_MAGIC);dv.setUint8(1,2);dv.setUint8(2,n);dv.setUint32(4,seq>>>0,true);dv.setFloat64(8,cap,true);
  const a=new Int16Array(buf,16,n*136),cl=v=>Math.max(-32767,Math.min(32767,Math.round(v*10000)));let k=0;
  for(let p=0;p<n;p++){for(let j=0;j<33;j++){const q=list[p][j]||{x:0,y:0,z:0,visibility:0};a[k++]=cl(q.x);a[k++]=cl(q.y);a[k++]=cl(q.z||0);a[k++]=cl(q.visibility??1)}
    const c=cols&&cols[p];for(let i=0;i<3;i++)a[k++]=c?Math.round(c[i]):-1;a[k++]=0}
  return buf};
DX.unpackPoses=function(buf){if(!(buf instanceof ArrayBuffer)||buf.byteLength<16)return null;const dv=new DataView(buf);
  const ver=dv.getUint8(1);if(dv.getUint8(0)!==DX.PK_MAGIC||(ver!==1&&ver!==2))return null;const n=Math.min(2,dv.getUint8(2));
  if(ver===2){if(buf.byteLength<16+n*272)return null;const a=new Int16Array(buf,16,n*136),list=[],cols=[];let k=0;
    for(let p=0;p<n;p++){const o=[];for(let j=0;j<33;j++){o.push({x:a[k]/10000,y:a[k+1]/10000,z:a[k+2]/10000,v:a[k+3]/10000});k+=4}list.push(o);cols.push(a[k]<0?null:[a[k]/255,a[k+1]/255,a[k+2]/255]);k+=4}
    return{seq:dv.getUint32(4,true),cap:dv.getFloat64(8,true),list,cols}}
  if(buf.byteLength<16+n*198)return null;
  const a=new Int16Array(buf,16,n*99),list=[];let k=0;
  for(let p=0;p<n;p++){const o=[];for(let j=0;j<33;j++){o.push({x:a[k]/10000,y:a[k+1]/10000,v:a[k+2]/10000});k+=3}list.push(o)}
  return{seq:dv.getUint32(4,true),cap:dv.getFloat64(8,true),list}};

/* ---------- small inline SVG icons for HTML (emoji look different on every TV) ---------- */
const sv=(b,vb)=>`<svg class="ico" viewBox="${vb||'0 0 24 24'}" aria-hidden="true">${b}</svg>`;
DX.ICON={
  crown:sv('<path d="M3 18h18l-1.5-10-4.5 4-3-7-3 7-4.5-4z" fill="#ffc83d" stroke="#0f2233" stroke-width="1.6" stroke-linejoin="round"/><circle cx="12" cy="14.5" r="1.4" fill="#ff3b5c"/>'),
  star:sv('<path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8z" fill="#ffc83d" stroke="#0f2233" stroke-width="1.5" stroke-linejoin="round"/>'),
  heart:sv('<path d="M12 21s-8-5.2-8-11a4.6 4.6 0 0 1 8-3 4.6 4.6 0 0 1 8 3c0 5.8-8 11-8 11z" fill="#ff3b5c" stroke="#fff" stroke-width="1.6"/>'),
  check:sv('<path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  lock:sv('<rect x="5" y="10.5" width="14" height="10" rx="2.5" fill="currentColor"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" fill="none" stroke="currentColor" stroke-width="2.4"/>'),
  tv:sv('<rect x="2.5" y="4" width="19" height="13" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M8 21h8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  phone:sv('<rect x="6.5" y="2.5" width="11" height="19" rx="2.5" fill="none" stroke="currentColor" stroke-width="2.2"/><circle cx="12" cy="18" r="1.2" fill="currentColor"/>'),
  cast:sv('<path d="M3 17a4 4 0 0 1 4 4M3 13a8 8 0 0 1 8 8M3 9a12 12 0 0 1 12 12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><path d="M7 5h12a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>'),
  trophy:sv('<path d="M7 4h10v5a5 5 0 0 1-10 0zM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4M12 14v4M8 21h8" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>'),
  medal:sv('<path d="M8 2.5l4 6 4-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="15" r="6" fill="#ffc83d" stroke="#0f2233" stroke-width="1.6"/>')
};

window.DX=DX;
})();
