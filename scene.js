import * as T from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const stage=document.getElementById('stage'),toggle=document.getElementById('toggle');
const opened=new Set();let turnNo=0,stop,night=new Date().getHours()<6||new Date().getHours()>=18; // follows the visitor's clock until they press the button
const show=()=>{stop?.();stage.replaceChildren();document.documentElement.classList.toggle('night',night);toggle.textContent=night?'\u2600\uFE0E Day':'\u263E Night';toggle.setAttribute('aria-label',night?'Day theme':'Night theme');stop=start(night?THEMES.night:THEMES.day)};
// No 3D: show the plain links instead
const nav=document.querySelector('nav'),fail=e=>{nav.hidden=false;stage.remove();toggle.remove();play.remove();console.error(e)};
toggle.onclick=()=>{night=!night;try{show()}catch(e){fail(e)}};
// What I say, one line per turn. A line stops once the visitor has opened that item.
const LINES=[['','Click the items\nto find out more!'],['notebook','My papers are in\nthe yellow book.'],['analyzer','My R package is in\nthe grey case.'],['laptop','My code is on\nthe laptop.'],['mailbox','Find me on LinkedIn:\nthe red mailbox!']];
// Play and pause. The scene starts paused for visitors who asked their device for less motion.
const play=document.getElementById('play');let paused=matchMedia('(prefers-reduced-motion: reduce)').matches,clock=paused?8500:0; // clock: milliseconds played so far
const icon=()=>{play.innerHTML=`<svg viewBox="0 0 16 16" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="${paused?'M3 1l11 7-11 7z':'M3 1h4v14H3zM9 1h4v14H9z'}"/></svg>`;play.setAttribute('aria-label',paused?'Play animation':'Pause animation')};
play.onclick=()=>{paused=!paused;icon()};icon();

// Each theme colours the plants, water, objects and light. Page colours are in index.html.
const THEMES={
 day:{wet:'#808785',leaf:['#4f8a5b','#77a86b','#38694b'],back:'#2f5a46',mist:'#a9c4ac',far:'#7fa28a',trunk:'#6e5a4a',root:'#8a7260',mud:['#6a6b6a','#5e605f','#767776'],soil:'#4a4b4b',grass:['#8fae62','#a9c077','#789a55'],water:'#5e9c93',op:.62,wood:['#b99870','#957653'],crate:['#c79f68','#9a7646'],mail:['#c9543f','#dc7560'],book:['#e3b04b','#c48f2f'],bloom:['#ffffff','#f3dc8a'],sun:['#fff4dc',2.3],sky:['#eef6ee','#8a8a70',1.8],lamp:0},
 night:{wet:'#3f5763',leaf:['#2f6b55','#3f8763','#214d43'],back:'#173a35',mist:'#2f6a68',far:'#1f4a4a',trunk:'#5a4335',root:'#765742',mud:['#54575a','#494c50','#606367'],soil:'#3c3f43',grass:['#4f7f4a','#669655','#3f6a42'],water:'#1f7f8c',op:.62,wood:['#9a6a3f','#73492a'],crate:['#a9743f','#7a4d28'],mail:['#c4452f','#df6547'],book:['#e9a92f','#bd7f1e'],bloom:['#ffe9a0','#9fe8dc'],sun:['#b9ccff',1.5],sky:['#9ab4d8','#6a5442',1.75],lamp:120}};

function start(C){
const R=new T.WebGLRenderer({antialias:true,alpha:true});
R.setPixelRatio(Math.min(devicePixelRatio,2));R.shadowMap.enabled=true;
const cv=R.domElement;cv.setAttribute('aria-hidden','true');stage.append(cv);
const scene=new T.Scene();

// ---- Drawing with cubes. One cube = 1 unit; x = right, y = up, z = towards the lower left of the screen.
const layer=(x=0,y=0,z=0,kind='')=>({cells:new Map(),x,y,z,glass:kind==='glass',glow:kind==='glow'});
const key=(x,y,z)=>(x+512)+(y+512)*1024+(z+512)*1048576;
let L,ox=0,oy=0,oz=0; // current layer and origin
const on=(l,x=0,y=0,z=0)=>{L=l;ox=x;oy=y;oz=z};
const dot=(x,y,z,c)=>{x=Math.round(x)+ox;y=Math.round(y)+oy;z=Math.round(z)+oz;if(Math.abs(x)>HALF||Math.abs(z)>HALF)return; // cut clean at the island edge
 c?L.cells.set(key(x,y,z),[x,y,z,c]):L.cells.delete(key(x,y,z))};
const fill=(x0,x1,y0,y1,z0,z1,c)=>{for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)dot(x,y,z,c)}; // both ends included
const both=(x0,x1,...a)=>{fill(x0,x1,...a);fill(-x1,-x0,...a)}; // the same on the left and right side
const rnd=(x,y,z)=>{const h=Math.sin(x*12.9898+y*78.233+z*37.719)*43758.5453;return h-Math.floor(h)}; // fixed "random" number for each cube
const blob=(x,y,z,rx,ry,rz,c)=>{for(let i=-rx;i<=rx;i++)for(let j=-ry;j<=ry;j++)for(let k=-rz;k<=rz;k++){const d=(i/rx)**2+(j/ry)**2+(k/rz)**2;if(d<=1-.22*rnd(x+i,y+j,z+k))dot(x+i,y+j,z+k,c)}};
const rope=(pts,c)=>{const q=new T.CatmullRomCurve3(pts.map(p=>new T.Vector3(...p)));for(let i=0;i<=300;i++){const p=q.getPoint(i/300);dot(p.x,p.y,p.z,c)}};

const HALF=38,MX=-4,MZ=22,DECK=5; // MX, MZ: where I stand; DECK: height of the boardwalk
const arm=layer(MX+7,16,MZ); // parts that move on their own
const land=layer(),head=layer(MX,20,MZ),water=layer(0,0,0,'glass'),glow=layer(0,0,0,'glow'),glints=layer();
const pick=(a,r)=>a[Math.floor(r*a.length)];

// Ground: a creek winds through mudflats, and the forest edge is flooded. Water surface is y = 0.
const creek=z=>-7+9*Math.sin(z/15+.1),level=(x,z)=>{
 const c=Math.abs(x-creek(z))-(10+2*Math.sin(z/7)),edge=Math.min(x,z)+HALF; // distance to creek bank and to the forest wall
 const bump=Math.sin(x/5+z/9)+Math.sin(z/6-x/11);return Math.max(-4,Math.min(2,Math.round(Math.min(c*.55,(edge-13)*.4)+bump*.5)))};
on(land);
for(let x=-HALF;x<=HALF;x++)for(let z=-HALF;z<=HALF;z++){const h=level(x,z),r=rnd(x,1,z),side=Math.max(Math.abs(x),Math.abs(z))===HALF;
 for(let y=side?-13:h-5;y<h;y++)dot(x,y,z,y<h-3?(rnd(x,y,z)>.94?C.mud[0]:C.soil):pick(C.mud,rnd(x,y,z)));
 if(h>=0&&rnd(Math.floor(x/3),6,Math.floor(z/2))>.86)dot(x,h-1,z,C.wet);
 on(water);for(let y=h;y<0;y++)dot(x,y,z,C.water);if(h<-1&&rnd(Math.floor(x/5),4,z)>.95){on(glints);dot(x,-1,z,'#ffffff')}on(land);
 if(h>=1&&x<13&&Math.hypot(x+24,z-28)>15){ // air roots of the mangroves
  if(r>.96)fill(x,x,h,h+1+Math.floor(rnd(x,5,z)*3),z,z,C.root)}}

// Forest walls along the two back sides: far trees in haze, then trunks on prop roots, then leaves
for(const w of [(u,y,d)=>[d-HALF,y,u],(u,y,d)=>[u,y,d-HALF]]){const put=(u,y,d,c)=>dot(...w(u,y,d),c);
 const flip=w(1,0,0)[0]===-HALF?0:50;
 for(let u=-HALF;u<=HALF;u++){const top=40+Math.round(2*Math.sin(u/4+flip)+2*rnd(u,9,flip)),low=27+Math.round(2*Math.sin(u/3+flip));
  for(let y=-3;y<=top;y++){put(u,y,0,y>low?(rnd(u,y,flip)>.8?C.leaf[2]:C.back):y<5+2*rnd(u,2,flip)?C.back:C.mist);
   if(y<=low&&(u+HALF+flip)%6<2)put(u,y,1,C.far)}}
 for(let i=0;i<5;i++){const u=-29+i*15+Math.round(3*rnd(i,1,flip)),d=5+Math.round(2*rnd(i,2,flip)),lean=Math.round(3*rnd(i,3,flip)-1.5);
  for(let y=11;y<36;y++)for(const a of [0,1])for(const b of [0,1])put(u+a+Math.round(lean*(y-11)/20),y,d+b,rnd(u,Math.floor(y/2),a)>.8?C.root:C.trunk);
  for(const [a,b,h] of [[-1,.2,13],[1,.2,14],[-.5,1,12],[.6,1,15],[0,1.2,10]])rope([[0,h,0],[a*4,h-2,b*3],[a*6,h-7,b*5],[a*7,-4,b*5.5]].map(([p,y,q])=>w(u+p,y,d+q)),C.root);
  for(const [a,y,b,p,q,c] of [[0,36,1,9,6,0],[-6,33,2,6,5,2],[6,32,3,6,4,1],[2,40,0,7,4,1],[-2,31,5,5,3,0]]){const at=w(u+a+lean,y,d+b);blob(...at,p,q,p,C.leaf[c])}}}

// Boardwalk on posts
for(let z=-29;z<=35;z++)for(let x=14;x<=36;x++)if(z%4)dot(x,DECK-1,z,rnd(x>>3,Math.floor(z/4),3)>.5?C.wood[0]:C.wood[1]);
for(let z=-28;z<=34;z+=15)for(const x of [15,35])fill(x,x+1,-3,DECK-2,z,z+1,C.wood[1]);
for(const x of [15,35])fill(x,x,DECK-2,DECK-2,-29,35,C.wood[1]);
// Two lanterns on posts; they shine in the darker themes
const lamps=[[-36,36,-2],[35,-29,DECK]];
for(const [x,z,y] of lamps){on(land,x,y,z);fill(0,0,0,9,0,0,C.wood[1]);fill(-1,1,10,10,-1,1,'#2b2c30');fill(-1,1,14,14,-1,1,'#2b2c30');dot(0,15,0,'#2b2c30');on(glow,x,y,z);fill(-1,1,11,13,-1,1,C.lamp?'#ffc65c':'#fff1c4')}

// Two fiddler crabs on the mud
for(const [x,z] of [[-19,18],[-30,12]]){on(land,x,Math.max(0,level(x,z)),z);fill(-1,1,1,1,0,1,C.mail[0]);both(2,2,0,0,0,1,C.mail[0]);fill(2,3,1,2,2,2,'#fff1dc')}

// LI-COR trace gas analyzer: grey hard case with handle, latches, label and ports on its side
on(land,26,DECK,22);const g1='#8b939b',g2='#737b84',g3='#a1a9b0';
fill(-9,9,0,13,-3,3,g1);for(const x of [-9,9])for(const y of [0,13])fill(x,x,y,y,-3,3,null);fill(-9,9,1,12,0,0,g2);fill(-9,9,13,13,0,0,g2);
fill(-7,7,2,11,4,4,g3);both(5,6,9,13,4,4,g2);both(5,6,11,11,5,5,g2);both(5,6,0,2,4,4,g2);
const ink='#22262b';fill(-7,0,7,7,4,4,ink);fill(-7,-7,7,9,4,4,ink);fill(-5,-5,7,9,4,4,ink);fill(-3,-2,9,9,4,4,ink);fill(0,0,7,9,4,4,ink);
fill(1,6,3,5,4,4,'#22262b');fill(2,5,4,4,4,4,'#eef2f4');
both(3,3,14,15,0,0,'#33383e');fill(-3,3,16,16,0,0,'#24282d');fill(-2,2,16,16,0,0,'#3d434a');
fill(10,10,9,11,-2,2,'#2a2e33');for(const z of [-1,1])fill(11,12,10,10,z,z,'#dfe5e8');dot(10,7,-1,'#24282d');dot(10,7,1,'#dfe5e8');for(const z of [-2,0,2])fill(9,9,2,4,z,z,'#3a4047');

// Desk with the laptop on the left and the field notebook on the right
on(land,25,DECK,-14);fill(-12,12,8,8,-6,6,C.crate[0]);for(let x=-12;x<=12;x+=6)fill(x,x,8,8,-6,6,C.crate[1]);fill(-11,11,6,7,-5,5,C.crate[1]);both(10,11,0,5,4,5,C.crate[1]);both(10,11,0,5,-5,-4,C.crate[1]);
on(land,20,DECK,-14);const al='#a3a7ac';fill(-7,6,9,9,-5,5,al);fill(-6,5,9,9,-3,1,'#17181a');for(let x=-6;x<=5;x++)for(let z=-3;z<=0;z++)if((x+z)%2)dot(x,9,z,'#2c2e32');fill(-3,2,9,9,3,5,'#b9bdc1');fill(-7,6,10,19,-5,-5,al); // MacBook Pro; its screen is drawn below

// Mailbox
on(land,-1,Math.max(-1,level(-1,-9)),-9);fill(-1,1,0,10,-1,1,C.wood[1]);fill(-4,4,11,16,-6,6,C.mail[0]);fill(-3,3,17,17,-6,6,C.mail[0]);fill(-2,2,18,18,-6,6,C.mail[1]);
fill(-3,3,12,16,6,6,C.mail[1]);fill(-2,2,14,14,6,6,'#2b2322');fill(5,5,13,17,0,0,'#2b2322');fill(5,5,17,20,0,4,C.book[0]);

on(land,31,DECK,-14);
fill(-4,4,9,9,-4,3,C.book[1]);fill(-3,4,10,10,-3,3,'#fbf6e6');fill(-4,4,11,11,-4,3,C.book[0]);fill(-4,-4,9,11,-4,3,C.book[1]);fill(3,3,9,11,-4,3,'#34363d');fill(-2,1,11,11,-2,0,'#fffaf0');fill(-1,0,11,11,-1,-1,'#8b8f98');
fill(-4,2,9,9,5,5,'#2f7fc4');dot(3,9,5,'#e9c79a');dot(4,9,5,'#33363d');

// Me: black cap, blue mirrored sunglasses on the cap, open black jacket over green chest waders with black boots
on(land,MX,-3,MZ);const jk='#33373f',jd='#282b32',skin='#ffd0aa',wd='#4c7a3f',ws='#3c6433',strap='#8a8a4a';
fill(-6,6,0,2,-3,4,null);both(1,5,0,1,-2,4,'#17181b');both(1,4,2,4,-2,2,'#1f2126');
both(1,5,5,6,-3,3,wd);both(1,5,7,10,-2,3,wd);both(2,4,6,6,3,3,ws);both(3,5,8,8,3,3,ws);fill(0,0,9,10,-2,2,ws);
fill(-5,5,11,20,-3,3,jk);fill(-6,6,11,14,-3,3,wd);fill(-6,6,11,11,-3,3,ws);fill(-4,4,11,18,4,4,wd);fill(-4,4,18,18,4,4,ws);both(5,5,11,15,4,4,wd);fill(-4,4,15,17,-4,-4,wd);
both(3,4,19,20,4,4,strap);both(3,4,21,21,-4,3,strap);both(3,4,18,20,-4,-4,strap);both(3,4,19,19,5,5,'#1b1c1f');fill(1,3,16,16,5,5,'#241f26');fill(2,2,16,16,5,5,'#c98a4a');fill(0,0,19,20,3,3,'#8b929b');
fill(-8,-7,12,19,-1,2,jk);both(6,6,15,19,-1,2,jk);fill(-8,-7,12,12,-1,2,jd);both(6,7,20,20,-1,2,jk);fill(-8,-6,10,11,-1,2,skin);
on(arm);fill(0,1,-7,0,-1,2,jk);fill(0,1,-7,-7,-1,2,jd);fill(-1,1,-9,-8,-1,2,skin); // the arm that waves
on(land,MX,-3,MZ);
fill(-5,5,22,22,-5,2,'#434852');fill(-5,5,20,21,-5,-4,'#434852');fill(-2,2,21,22,2,3,skin);
on(head);const cap='#2a2d34';
fill(-7,7,0,10,-6,6,skin);fill(-7,7,2,10,-6,-2,'#1d1b1f');both(7,7,4,10,-6,1,'#1d1b1f');fill(-6,6,0,1,-6,-3,'#1d1b1f');both(8,8,3,5,0,1,skin);both(7,7,0,0,-6,6,null);both(7,7,0,10,6,6,null);both(7,7,0,10,-6,-6,null);
both(2,4,3,5,6,6,'#1c1a1f');both(3,3,5,5,6,6,'#ffffff');fill(-1,1,1,1,6,6,'#b9563f');both(5,6,2,2,6,6,'#f0a08a');fill(-6,6,7,7,6,6,'#1d1b1f');
fill(-8,8,8,12,-7,7,cap);fill(-7,7,13,14,-6,6,cap);fill(-5,5,15,15,-4,4,cap);dot(0,16,0,cap);both(8,8,8,12,7,7,null);both(8,8,8,12,-7,-7,null);
fill(-6,6,8,8,8,9,'#474c57');both(6,6,8,8,9,9,null);
fill(-7,7,10,13,8,8,'#14151a');both(1,6,10,12,8,8,'#1f7ff0');both(5,6,10,10,8,8,'#1259c4');fill(2,3,12,12,8,8,'#a9e2ff');fill(-5,-4,12,12,8,8,'#a9e2ff');fill(1,1,11,11,8,8,'#62b8ff');fill(-6,-6,11,11,8,8,'#62b8ff');both(9,9,12,12,-2,7,'#14151a');both(8,8,12,12,7,8,'#14151a');

// My husky, sitting on the mud bank beside me
const DX=-24,DZ=28,DY=2,fur='#fbf6ee',cream='#f1e2cf',coat='#2c313b',ash='#6f7884',steelC='#c9d2d8';
const dogHead=layer(DX,DY+12,DZ+1),jaw=layer(0,1,4),tail=layer(DX+3,DY,DZ-7);
on(land,DX,0,DZ);for(const [R,y] of [[13,0],[11,1]])for(let x=-R;x<=R;x++)for(let z=-R;z<=R;z++)if(x*x+z*z<R*R-R*8*rnd(x,y,z)/4)dot(x,y,z,pick(C.mud,rnd(x,y,z)));
on(land,DX,DY,DZ);
const saddle=(x,y,z)=>z<=-4&&y>1||y>=5&&z<=-1&&Math.abs(x)>=3,shade=(x,y,z)=>saddle(x,y,z)?coat:(saddle(x,y,z-1)||saddle(x,y+1,z))&&rnd(x,y,z)>.4?ash:fur;
const body=(x0,x1,y0,y1,z0,z1)=>{for(let x=x0;x<=x1;x++)for(let y=y0;y<=y1;y++)for(let z=z0;z<=z1;z++)dot(x,y,z,shade(x,y,z))};
body(-5,5,0,5,-7,0);body(-4,4,1,8,-6,2);body(-4,4,4,10,-4,3);body(-3,3,5,9,4,4);both(5,5,0,5,-7,-7,null);
both(2,4,0,5,3,4,fur);both(2,4,0,1,5,6,fur);both(5,6,0,1,-3,3,fur);both(3,3,0,0,6,6,ash);fill(-1,1,3,5,4,4,cream);
fill(-3,3,11,11,-3,3,cream);fill(-4,4,10,11,-4,4,'#5f7785');fill(-3,-2,9,10,5,5,steelC);fill(-3,-3,7,8,5,5,'#7d929e');fill(1,1,8,9,5,5,steelC);
on(dogHead);
for(let x=-5;x<=5;x++)for(let y=0;y<=8;y++)for(let z=-5;z<=4;z++){const a=Math.abs(x);if(a===5&&(z===-5||z===4||y===8||y===0))continue;
 dot(x,y,z,z<=-4&&y>1||y>=5&&z<=1&&a>=2||y>=7&&(z<=3&&a>=2||a>=3)||a===5&&y>=4&&z<=2?coat:y<=1?cream:fur)}
both(3,5,9,10,-2,0,fur);both(3,4,11,11,-2,0,fur);both(4,4,12,12,-1,0,fur);both(5,5,9,10,-2,-1,coat);both(3,4,9,11,-2,-2,coat);both(4,4,9,11,0,0,'#e9b3aa');both(4,4,13,13,-1,-1,ash);
both(2,3,5,5,4,4,'#7fc8f8');both(2,3,6,6,4,4,'#20252e');both(4,4,5,5,4,4,'#20252e');dot(-2,5,4,'#3f7fb4');dot(2,5,4,'#3f7fb4');
fill(-2,2,2,4,5,8,fur);fill(-1,1,4,4,8,9,'#17191e');fill(-1,1,3,3,9,9,'#17191e');dot(1,3,9,'#d99a98');both(2,2,2,2,7,8,ash);
fill(-2,2,1,1,5,7,'#33262b');both(3,3,1,2,4,5,'#33262b');
on(jaw);fill(-2,2,-1,-1,1,3,fur);fill(-1,1,0,0,1,5,'#ee8d97');fill(-1,1,-1,-1,5,5,'#ee8d97');dot(0,-1,5,'#dc7480');dot(0,-2,5,'#ee8d97');
on(tail);fill(-1,1,0,2,-3,1,coat);fill(0,3,0,2,-5,-3,coat);fill(3,6,0,2,-5,-3,coat);fill(5,7,0,3,-4,0,ash);fill(5,7,0,3,0,2,fur);fill(5,6,1,2,3,3,fur);

// Fish in the creek, drawn along x
const fish=[-20,-2,4].map((z,i)=>{const f=layer();on(f);fill(-2,3,0,0,0,1,'#ffe0b8');fill(-2,3,1,1,0,1,'#f2934a');fill(2,2,1,1,0,1,'#20252e');fill(-1,1,2,2,0,0,'#d9732f');fill(-3,-3,0,1,0,0,'#d9732f');fill(-4,-4,-1,2,0,0,'#d9732f');return {f,z,a:i*2}});

// ---- Turn the cubes into one mesh per layer: only visible faces, with soft dark corners where cubes meet
const FACES=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
const build=l=>{const pos=[],nor=[],col=[],c=new T.Color(),has=p=>l.cells.has(key(...p));
 for(const [x,y,z,hex] of l.cells.values()){const v=[x,y,z];c.set(hex).multiplyScalar(l.glass?1:.95+.1*rnd(x,y,z));
  for(const f of FACES){const n=v.map((a,i)=>a+f[i]);if(has(n))continue;
   const ax=f.findIndex(Boolean),u=(ax+1)%3,w=(ax+2)%3;
   const Q=[[0,0],[1,0],[1,1],[0,1]].map(([a,b])=>{const p=[...v];p[ax]+=f[ax]>0?1:0;p[u]+=a;p[w]+=b;
    const s=[...n],t=[...n];s[u]+=a*2-1;t[w]+=b*2-1;const d=[...s];d[w]+=b*2-1;const S=has(s),U=has(t);
    return [p,l.glass?1:[1,.86,.74,.62][S&&U?3:S+U+has(d)]]});
   if(f[ax]<0)Q.reverse();
   for(const i of [0,1,2,0,2,3]){const [p,a]=Q[i];pos.push(p[0]-.5,p[1],p[2]-.5);nor.push(...f);col.push(c.r*a,c.g*a,c.b*a)}}}
 const g=new T.BufferGeometry();for(const [k,a] of Object.entries({position:pos,normal:nor,color:col}))g.setAttribute(k,new T.Float32BufferAttribute(a,3));
 const m=new T.Mesh(g,l.glow?new T.MeshBasicMaterial({vertexColors:true}):new T.MeshLambertMaterial({vertexColors:true,transparent:l.glass,opacity:l.glass?C.op:1,depthWrite:!l.glass}));
 m.position.set(l.x,l.y,l.z);m.castShadow=!l.glass&&!l.glow;m.receiveShadow=true;scene.add(m);return m};
build(land);const headMesh=build(head);headMesh.receiveShadow=false; // keeps the brim's shadow off the face
build(water);build(glow);const dogHeadMesh=build(dogHead),tailMesh=build(tail);dogHeadMesh.receiveShadow=false;
const jawMesh=build(jaw);dogHeadMesh.add(jawMesh);const glintMesh=build(glints);glintMesh.castShadow=false;
const flies=C.lamp?Array.from({length:14},(_,i)=>{const f=layer(0,0,0,'glow');on(f);dot(0,0,0,'#ffe28a');const m=build(f);m.scale.setScalar(.8);return {m,x:-24+rnd(i,1,1)*50,y:9+rnd(i,2,1)*16,z:-24+rnd(i,3,1)*50}}):[],lights=[];for(const o of fish)o.mesh=build(o.f);
const armMesh=build(arm);
// leaves fall only under the trees, so they never cross the objects
const falling=C.lamp?[]:Array.from({length:16},(_,i)=>{const f=layer();on(f);dot(0,0,0,C.leaf[i%2]);dot(1,0,0,C.leaf[i%2]);return {m:build(f),...(i%2?{x:-28+rnd(i,1,1)*60,z:-35+rnd(i,3,1)*6}:{x:-35+rnd(i,3,1)*6,z:-28+rnd(i,1,1)*60}),a:rnd(i,2,1)}});

// ---- Laptop screen: types R code, waits with a blinking cursor, and starts again every 9 seconds
const px=document.createElement('canvas');px.width=70;px.height=48;const g2d=px.getContext('2d'),tex=new T.CanvasTexture(px);tex.colorSpace=T.SRGBColorSpace;tex.magFilter=T.NearestFilter;tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;
const lcd=new T.Mesh(new T.PlaneGeometry(13.4,9.4),new T.MeshBasicMaterial({map:tex}));lcd.position.set(19.5,DECK+15,-18.45);scene.add(lcd);
const CODE=[[0,7,'#c792ea',5,'#8fe8b8'],[0,4,'#6fc3f0',2,'#eaf5f4',12,'#f2c14e'],[],[0,5,'#6fc3f0',2,'#eaf5f4',9,'#8fe8b8'],[3,8,'#eaf5f4',5,'#f28b6f'],[3,6,'#eaf5f4',9,'#f2c14e'],[0,2,'#eaf5f4'],[],[0,4,'#c792ea',10,'#8fe8b8']];
let frame=-1;
const type=ms=>{const f=Math.floor(ms/80);if(f===frame)return;frame=f;const box=(x,y,w,h,c)=>{g2d.fillStyle=c;g2d.fillRect(x,y,w,h)};
 box(0,0,70,48,'#050506');box(2,2,66,44,'#1b2230');box(29,0,12,4,'#050506'); // black edge and notch
 let left=f,x=5,y=7;
 for(const [indent,...parts] of CODE){x=5+(indent||0)*2;for(let i=0;i<parts.length&&left>0;i+=2){const n=Math.min(left,parts[i]);box(x,y,n*2,2,parts[i+1]);x+=n*2+2;left-=parts[i]}if(left<=0)break;y+=4}
 if(left<=0||f%6<4)box(x,Math.min(y,39)-1,2,4,'#ffffff'); // cursor: steady while typing, blinking after
 tex.needsUpdate=true};

// ---- Light and camera (no perspective, like a classic game map)
const sun=new T.DirectionalLight(...C.sun);sun.position.set(18,95,72);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-65,right:65,top:65,bottom:-65,near:1,far:260});sun.shadow.normalBias=.4;sun.shadow.radius=3;
scene.add(sun,new T.HemisphereLight(...C.sky));
if(C.lamp)for(const [x,y,z,c,k] of [...lamps.map(([x,z,y])=>[x+2,y+13,z+2,'#ffae4a',1]),[20,DECK+17,-7,'#8fe0d0',.35]]){const p=new T.PointLight(c,C.lamp*k,70,1.2);p.position.set(x,y,z);scene.add(p);lights.push([p,p.intensity])}
const cam=new T.OrthographicCamera(-1,1,1,-1,1,600),AZ=Math.PI/4;
cam.position.set(Math.sin(AZ)*200,150,Math.cos(AZ)*200);
const ctl=new OrbitControls(cam,cv);ctl.enableDamping=true;ctl.enableZoom=ctl.enablePan=false;
Object.assign(ctl,{minPolarAngle:.75,maxPolarAngle:1.35,minAzimuthAngle:AZ-.45,maxAzimuthAngle:AZ+.3});
cv.style.touchAction='pan-y pinch-zoom'; // a vertical swipe scrolls the page, a sideways one turns the island
let W,H;const v=new T.Vector3();
const size=()=>{if(W===stage.clientWidth&&H===stage.clientHeight)return;W=stage.clientWidth;H=stage.clientHeight;R.setSize(W,H);
 const h=Math.max(57,57*H/W),mid=11;Object.assign(cam,{left:-h*W/H,right:h*W/H,top:h+mid,bottom:-h+mid});cam.updateProjectionMatrix();R.render(scene,cam)};
size();const ro=new ResizeObserver(size);ro.observe(stage);

// Labels and clicks: each object opens the same link as the plain list in index.html, which only shows without WebGL. Boxes are [from, to] corners around each object.
const links=[['mailbox',[-6,0,-16],[6,21,-2]],['laptop',[12,DECK+8,-20],[26,26,-8]],['analyzer',[16,5,18],[39,22,27],[32,24,18]],['notebook',[26,DECK+4,-21],[39,19,-5],[32,DECK-1,-6]]].map(([name,a,b,spot])=>{ // spot: label position, if not above the object

 const tag=document.querySelector(`nav a[data-object=${name}]`).cloneNode(true);tag.className='tag';tag.addEventListener('click',()=>opened.add(name));stage.append(tag);
 const area=new T.Box3(new T.Vector3(...a),new T.Vector3(...b)),at=area.getCenter(new T.Vector3());at.y=b[1]+2;if(spot)at.set(...spot);return {name,tag,area,at}});
const ray=new T.Raycaster(),hit=e=>{const r=cv.getBoundingClientRect();
 ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2),cam);
 return [...links,dog].map(l=>[l,ray.ray.intersectBox(l.area,v)?.distanceTo(ray.ray.origin)]).filter(q=>q[1]).sort((a,b)=>a[1]-b[1])[0]?.[0]}; // the one nearest the viewer
const dog={area:new T.Box3(new T.Vector3(DX-6,DY,DZ-9),new T.Vector3(DX+9,DY+26,DZ+11)),at:new T.Vector3(DX,DY+27,DZ)};
const bubble=document.createElement('div');bubble.className='tag bubble';bubble.textContent='Woof!';bubble.hidden=true;bubble.setAttribute('aria-hidden','true');stage.append(bubble);
const hint=document.createElement('div');hint.className='tag bubble';hint.hidden=true;hint.setAttribute('aria-hidden','true');stage.append(hint);const hintAt=new T.Vector3(MX,44,MZ); // above my cap
let turn=.45,barkAt=-1e4,before=0,last=performance.now();const born=last;
let down=null,line=null,dirty=true;
cv.addEventListener('webglcontextlost',()=>{if(cv.isConnected)nav.hidden=false});cv.addEventListener('webglcontextrestored',()=>{nav.hidden=dirty=true});
cv.addEventListener('pointerdown',e=>down=[e.clientX,e.clientY,e.pointerType==='touch'?15:6]); // a finger slides more than a mouse
cv.addEventListener('click',e=>{if(down&&Math.hypot(e.clientX-down[0],e.clientY-down[1])<down[2]){const o=hit(e);if(o===dog)barkAt=performance.now();else if(o)o.tag.click()}});
cv.addEventListener('pointermove',e=>{if(!e.buttons)cv.style.cursor=hit(e)?'pointer':'grab'});

function draw(now){
 if(!paused)clock+=Math.min(now-last,100);if(now-last>500)dirty=true;last=now; // redraw after the page was hidden
 const t=clock,turnOf=(now-born)%18000; // I speak for 5 of every 18 seconds; he barks only when clicked
 if(!line||turnOf<before){const left=LINES.filter(([n])=>n?!opened.has(n):!opened.size);line=left[turnNo++%left.length]||['done'];hint.textContent=line[1]||''}before=turnOf;
 const since=now-barkAt,barking=since>=0&&since<1250;
 bubble.hidden=!barking;hint.hidden=!line[1]||opened.has(line[0])||(!line[0]&&opened.size>0)||barking||turnOf<2000||turnOf>7000||paused&&now-born>18000;
 type(t%9000);
 const open=barking?Math.abs(Math.sin(since/1250*Math.PI*3)):0; // three barks
 headMesh.rotation.y=.5+Math.sin(t/1500)*.28;
 const p=t%8000-800,up=p<0||p>3000?0:Math.min(1,p/450,(3000-p)/450);armMesh.rotation.set(0,up*.75,up*(2.2+.35*Math.sin(p/120))); // waves every 8 seconds
 falling.forEach(({m,x,z,a},i)=>{const q=(t/9000+a)%1;m.position.set(x+Math.sin(t/700+i)*3,34*(1-q),z+Math.cos(t/900+i)*2);m.rotation.set(t/600+i,t/800,0);m.scale.setScalar(Math.min(1,q*8,(1-q)*8)+.001)});
 for(const {mesh,z,a} of fish){const q=t/2600+a,p=z+7*Math.sin(q),dir=Math.cos(q)>0?1:-1;const j=(t/5000+a/6)%1/.2,air=j<1?Math.sin(j*Math.PI):0;mesh.position.set(creek(p),-1.6+air*10,p);mesh.rotation.set(0,-dir*Math.PI/2,j<1?Math.cos(j*Math.PI)*.8:0)} // each fish jumps every 5 seconds
 const look=Math.tanh(3*Math.sin(t/1100)); // -1 = his right, 1 = his left; holds each side before turning
 const turnBy=(barking?.7:.45+look*.75)-turn;turn+=turnBy*.12; // faces the visitor while barking
 dogHeadMesh.position.set(DX,DY+12+open*2.5,DZ+1+open*2);jawMesh.rotation.x=.05+open*.95;dogHeadMesh.rotation.set(-.05-open*.5,turn,Math.sin(t/3100)*.07);tailMesh.rotation.y=Math.sin(t/110)*.38; // he looks around and wags
 glintMesh.position.set(Math.sin(t/1500)*3.5,.06,Math.sin(t/3900)*1.5);
 flies.forEach(({m,x,y,z},i)=>{const q=t/2500+i*2;m.position.set(x+Math.sin(q)*5,y+Math.sin(q*1.7)*3,z+Math.cos(q*.8)*5);m.scale.setScalar(.8*Math.min(1,Math.max(0,(Math.sin(q*2.3)+.5)*3))+.001)});
 lights.forEach(([p,k],i)=>p.intensity=k*(.94+.06*Math.sin(t/130+i*2)*Math.sin(t/310)));
 if(ctl.update()||!paused||dirty||barking||Math.abs(turnBy)>.002){R.render(scene,cam);dirty=barking} // paused: draw only when something changed, to save battery
 for(const l of [...links,{tag:bubble,at:dog.at},{tag:hint,at:hintAt}]){v.copy(l.at).project(cam);l.tag.style.transform=`translate(${(v.x+1)*W/2}px,${(1-v.y)*H/2}px) translate(-50%,-100%)${l.tag===bubble?` scale(${1+open*.35})`:''}`}
}
const io=new IntersectionObserver(([e])=>R.setAnimationLoop(e.isIntersecting?draw:null));io.observe(stage);
return ()=>{io.disconnect();R.setAnimationLoop(null);ro.disconnect();ctl.dispose();R.dispose();R.forceContextLoss()};
}

try{show();nav.hidden=true}catch(e){fail(e)}
