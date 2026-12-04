import * as THREE from 'three';
import {FBXLoader} from 'three/addons/loaders/FBXLoader.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {makeChain,LAMPORTS} from './chain.js';
import {CONFIG} from './config.js';
{
const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=(n,d=2)=>{if(d===0)return Number(n.toFixed(4)).toLocaleString('en-US',{maximumFractionDigits:4})+' SOL';const a=Math.abs(n),k=a>=1000?2:a>=10?3:4;return n.toLocaleString('en-US',{minimumFractionDigits:k,maximumFractionDigits:k})+' SOL';};
const SPECIES=[
{id:'panda',file:'Panda',name:'Bambu',rar:'Common',type:'Forest',col:'#9aa3b5',h:1.25,blurb:'Naps most of the day and still earns its keep.'},
{id:'cactus',file:'Cactus',name:'Prickle',rar:'Common',type:'Desert',col:'#5fc46a',h:1.3,blurb:'Stores sunshine all day and blooms when it is happy.'},
{id:'crab',file:'Crab',name:'Snapper',rar:'Common',type:'Water',col:'#f0685a',h:1.0,blurb:'Collects shiny things and never lets go of a coin.'},
{id:'deer',file:'Deer',name:'Fawnix',rar:'Common',type:'Forest',col:'#b98a5a',h:1.35,blurb:'Shy at first, loyal for life.'},
{id:'chicken',file:'Chicken',name:'Peeper',rar:'Common',type:'Sky',col:'#f2c230',h:1.0,blurb:'Small, loud, and first up every morning.'},
{id:'pig',file:'Pig',name:'Truffle',rar:'Common',type:'Earth',col:'#c98ad0',h:1.05,blurb:'Can sniff out a coin buried a mile away.'},
{id:'yeti',file:'Yeti',name:'Frostle',rar:'Rare',type:'Ice',col:'#58b8e8',h:1.45,blurb:'Came down from the peaks looking for warmer company.'},
{id:'ghost',file:'Ghost',name:'Wisp',rar:'Rare',type:'Spirit',col:'#c9cfe0',h:1.4,blurb:'Friendly, a little nosy, and very good at guarding vaults.'},
{id:'alien',file:'Alien',name:'Tentoo',rar:'Rare',type:'Cosmic',col:'#9a62e0',h:1.3,blurb:'Fell from the stars and decided to stay.'},
{id:'gdemon',file:'GreenDemon',name:'Grumble',rar:'Rare',type:'Earth',col:'#3fbf8a',h:1.4,blurb:'Looks grumpy. Is actually delighted to see you.'},
{id:'mushroom',file:'Mushroom',name:'Sporo',rar:'Rare',type:'Forest',col:'#d9705a',h:1.2,blurb:'Grows a little every time it rains.'},
{id:'penguin',file:'Penguin',name:'Waddle',rar:'Rare',type:'Ice',col:'#8a93a8',h:1.1,blurb:'Slides everywhere it can and walks only when it must.'},
{id:'bee',file:'Bee',name:'Buzzle',rar:'Rare',type:'Sky',col:'#f2c230',h:1.0,fly:1,blurb:'Busy from sunrise to sunset and proud of it.'},
{id:'demon',file:'Demon',name:'Embro',rar:'Epic',type:'Fire',col:'#f0503c',h:1.5,blurb:'Its horns glow hotter the more it has saved up.'},
{id:'cyclops',file:'Cyclops',name:'Monoko',rar:'Epic',type:'Earth',col:'#e0a04a',h:1.6,blurb:'One eye, always on your earnings.'},
{id:'alientall',file:'Alien_Tall',name:'Lanko',rar:'Epic',type:'Cosmic',col:'#3fb8c0',h:1.65,blurb:'Three eyes, so it never misses a thing.'},
{id:'bat',file:'Bat',name:'Nocta',rar:'Epic',type:'Spirit',col:'#6a6f8a',h:1.1,fly:1,blurb:'Keeps watch over your team all night.'},
{id:'tree',file:'Tree',name:'Barkley',rar:'Epic',type:'Forest',col:'#8a6a4a',h:1.65,blurb:'Older than the meadow and in no hurry at all.'},
{id:'dragon',file:'YellowDragon',name:'Zapwing',rar:'Legendary',type:'Sky',col:'#ffc83a',h:1.2,fly:1,blurb:'A tiny dragon with a very large opinion of itself.'},
{id:'cthulhu',file:'Cthulhu',name:'Tidelord',rar:'Legendary',type:'Water',col:'#4aa87a',h:1.3,fly:1,blurb:'Rose from the deep and brought the tide with it.'},
{id:'skull',file:'Skull',name:'Skully',rar:'Legendary',type:'Spirit',col:'#d9cf9a',h:1.35,blurb:'Ancient, cheerful, and impossible to scare.'}];
const SP=Object.fromEntries(SPECIES.map(s=>[s.id,s]));
const RAR={Common:{col:'#8fe0a0'},Rare:{col:'#8cc4ff'},Epic:{col:'#cfa6ff'},Legendary:{col:'#ffd35a'}};
const PRICE={Common:.1,Rare:1,Epic:3,Legendary:10};const worth=r=>PRICE[r];
// LIVE: a program address is set, so the game uses the real Solana program instead of pretend SOL.
const LIVE=!!CONFIG.programId,KEY=LIVE?'pv18live':'pv18';
let HOLD=30,SELLFEE=.05; // days a stake is locked; the fee on withdrawing (the live game reads both from the program)
const SPEED=LIVE?1:600,MAXSHOW=4; // the demo clock runs 600 times fast; the meadow shows the 4 most powerful creatures
const GDAY=86400000/SPEED; // one game day, in real milliseconds
const def=()=>({bal:0,wal:25,earned:0,pend:0,next:10,mons:[{u:1,sp:'panda',dep:.1,lv:1,on:true,xp:0,at:Date.now()-31*GDAY},{u:2,sp:'yeti',dep:1,lv:1,on:true,xp:0,at:Date.now()-12*GDAY}],seen:{panda:1,yeti:1},t:Date.now()});
let st;try{st=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!st||!st.mons)st=def();
if(!LIVE&&st.wal==null){st.wal=st.bal;st.bal=0;}
st.mons.forEach(m=>{m.on=m.dep>0;}); // no team to pick: every creature with power earns // older saves had one demo balance: it becomes the demo wallet
if(LIVE)st=Object.assign(def(),{bal:0,mons:[],seen:{},pend:0,earned:0,auto:false},{wallet:st.wallet||null,intro:st.intro||0});
const save=()=>{st.mons.forEach(m=>{m.on=m.dep>0;});st.t=Date.now();try{localStorage.setItem(KEY,JSON.stringify(LIVE?{wallet:st.wallet,intro:st.intro,mons:[],t:st.t}:st))}catch(e){}};
const counts=m=>m.dep>0&&m.dep>=(m.base!=null?m.base:PRICE[SP[m.sp].rar])-1e-9,rateCount=()=>Math.max(st.mons.filter(counts).length,st.mons.some(m=>m.dep>0)?1:0); // below the price it was bought at a creature still earns but does not count
const TIER=[0,.005,.01,.015,.025],teamRate=(n=rateCount())=>TIER[Math.min(4,n)],daily=m=>m.on?m.dep*teamRate():0,totalDaily=()=>st.mons.reduce((s,m)=>s+daily(m),0);
const lvOf=m=>Math.max(1,Math.floor(m.dep/priceOf(SP[m.sp])+1e-6));
const MILE=[5,25,100],stage=m=>MILE.filter(x=>m.dep>=x).length,nextMile=m=>MILE.find(x=>m.dep<x),STAGE=['','Bronze','Silver','Gold'],SCOL=['','#d08a4a','#c9d2e3','#ffc83a'];
// Each buy or power-up is its own stake ("part") locked for HOLD days. `at` is when its lock started;
// every stake runs its own timer from the moment it was made.
const lotsOf=m=>{if(!m.lots)m.lots=m.dep>0?[{a:m.dep,at:m.at||Date.now()}]:[];return m.lots;},isReady=l=>Date.now()-l.at>=HOLD*GDAY,daysLeft=l=>Math.max(1,Math.ceil(HOLD-(Date.now()-l.at)/GDAY));
const readyAmt=m=>lotsOf(m).filter(isReady).reduce((x,l)=>x+l.a,0),nextLot=m=>lotsOf(m).filter(l=>!isReady(l)).sort((a,b)=>a.at-b.at)[0]||null;
const addLot=(m,x)=>{lotsOf(m).push({a:x,at:Date.now()});m.dep+=x;m.at=Date.now();m.lv=lvOf(m);};
const growLots=(m,x)=>{const L=lotsOf(m),tot=L.reduce((y,l)=>y+l.a,0);if(tot<=0)return;L.forEach(l=>{l.a+=x*l.a/tot;});m.dep+=x;m.lv=lvOf(m);}; // reinvest: each stake gets back what it earned, dates unchanged
const funds=()=>st.bal+(st.wal||0),pay=p=>{const f=Math.min(st.bal,p);st.bal-=f;st.wal=(st.wal||0)-(p-f);}; // Pocket first, then the wallet
function unlock(m){const x=readyAmt(m);if(x<=0)return 0;m.lots=lotsOf(m).filter(l=>!isReady(l));m.dep=Math.max(0,m.dep-x);if(m.dep<1e-9){m.dep=0;m.on=false;}m.lv=lvOf(m);st.bal+=x;return x;}
const MAX_LOTS=32; // the program's limit on separate stakes in one creature
function upgrade(m,n,amt){const p=amt!=null?amt:priceOf(SP[m.sp])*n;if(funds()<p){toast('Not enough SOL in your Pocket and wallet');return false;}if(lotsOf(m).length>=MAX_LOTS){toast(SP[m.sp].name+' already holds '+MAX_LOTS+' separate stakes. Unlock one first.');return false;}if(LIVE){const id=m.sp,sid=spIdx(id);liveDo(()=>[chain.ix.addValue(me(),sid,lam(p),Math.min(liveInfo.balLam,lam(p)),myRef())],()=>{SFX.up();const n2=st.mons.find(x=>x.sp===id);toast(SP[id].name+' powered up to '+fmt(n2?n2.dep:0,0)+'. What you added unlocks in '+HOLD+' days.');if(open==='mon'&&n2)monSheet(n2.u);else if(open==='shop')shopSheet();},'wallet');return false;}const s0=stage(m),was0=m.dep<=0;pay(p);addLot(m,p);if(was0){m.on=true;if(typeof syncActors==='function')syncActors();}save();paint();SFX.up();const a=actors.find(a=>a.m===m);if(a){a.busy=2;play(a,'dance');}toast(stage(m)>s0?SP[m.sp].name+' evolved to '+STAGE[stage(m)]+'! It is a new look and does not change earnings.':SP[m.sp].name+' powered up to '+fmt(m.dep,0)+'. What you added unlocks in '+HOLD+' days.');return true;}
const onCount=()=>st.mons.filter(m=>m.on).length; // how many creatures have power (all of them earn)
const addToTeam=amt=>{const on=st.mons.filter(m=>m.on),tot=on.reduce((s,m)=>s+m.dep,0);if(!tot)return false;on.forEach(m=>growLots(m,amt*m.dep/tot));st.reinv=(st.reinv||0)+amt;return true;};
const accrue=sec=>{const all=Math.max(0,sec)*SPEED/86400,days=all;if(st.auto){const days=all;const r=teamRate(),gain=st.mons.reduce((s,m)=>s+(m.on?m.dep*(Math.exp(r*days)-1):0),0),x=st.pend+gain;if(x>0&&addToTeam(x)){st.earned+=x;st.pend=0;}}else st.pend+=Math.max(0,totalDaily()*days);};
if(!LIVE){const away=Math.min(7*86400/SPEED,Math.max(0,(Date.now()-(st.t||Date.now()))/1000));accrue(away);} // demo: time away counts for at most 7 game days
let tt;function toast(s){const e=$('toast');e.textContent=s;e.style.visibility='visible';clearTimeout(tt);tt=setTimeout(()=>e.style.visibility='hidden',2800);}
const tg=(t,c)=>'<span class="tg" style="background:'+c+'">'+esc(t)+'</span>';
// audio
let AC=null;function ac(){if(!AC){try{AC=new (window.AudioContext||window.webkitAudioContext)()}catch(e){}}if(AC&&AC.state==='suspended')AC.resume();return AC;}
function tone(f,d=.12,type='sine',v=.1,when=0){const a=ac();if(!a)return;const t=a.currentTime+when,o=a.createOscillator(),g=a.createGain();o.type=type;o.frequency.setValueAtTime(f,t);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.01);g.gain.exponentialRampToValueAtTime(.0001,t+d);o.connect(g).connect(a.destination);o.start(t);o.stop(t+d+.02);}
const SFX={tap:()=>tone(660,.07,'triangle',.07),open:()=>{tone(520,.08,'triangle',.07);tone(780,.1,'triangle',.07,.06);},coin:()=>[988,1319,1568,1976].forEach((f,i)=>tone(f,.12,'square',.045,i*.05)),appear:()=>{tone(392,.12,'square',.06);tone(587,.18,'square',.06,.1);},throw:()=>tone(300,.3,'sawtooth',.05),wob:()=>tone(220,.08,'square',.06),fail:()=>tone(180,.3,'sawtooth',.07),hatch:()=>[523,659,784,1047,1319,1568].forEach((f,i)=>tone(f,.22,'triangle',.1,i*.08)),up:()=>[784,1047].forEach((f,i)=>tone(f,.18,'triangle',.08,i*.1))};
// renderer + scene
const cv=$('cv');const R=new THREE.WebGLRenderer({canvas:cv,antialias:true,preserveDrawingBuffer:location.hash==='#test'});R.setPixelRatio(Math.min(devicePixelRatio,2));
R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.1;
const S=new THREE.Scene();{const c=document.createElement('canvas');c.width=2;c.height=512;const x=c.getContext('2d'),g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#2f8cf0');g.addColorStop(.5,'#7cc4ff');g.addColorStop(.8,'#d2eeff');g.addColorStop(1,'#fff3d6');x.fillStyle=g;x.fillRect(0,0,2,512);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;S.background=t;}
S.add(new THREE.HemisphereLight('#dff0ff','#7fae5a',1.5));
const sun=new THREE.DirectionalLight('#fff3dc',2.6);sun.position.set(8,14,9);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:1,far:40});sun.shadow.bias=-.0005;sun.shadow.normalBias=.03;S.add(sun);
const C=new THREE.PerspectiveCamera(34,1,.1,300);
function rs(){const w=cv.clientWidth,h=cv.clientHeight;R.setSize(w,h,false);C.aspect=w/h;C.updateProjectionMatrix();}
const prog=(p,t)=>{const b=$('lb');if(!b)return;b.style.width=p+'%';if(t)$('lt').textContent=t;};
const STD=(c,o)=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.85},o||{}));
const b64=s=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return u;};
// nature
const NAT={},wind={value:0};
async function loadNat(names){const L=new GLTFLoader();await Promise.all(names.map(async n=>{const j=await (await fetch('nat/'+n+'.json')).json();(j.buffers||[]).forEach(b=>{if(b.uri&&b.uri.startsWith('data:'))b.uri=URL.createObjectURL(new Blob([b64(b.uri.slice(b.uri.indexOf(',')+1))]));});
const g=await new Promise((res,rej)=>L.parse(JSON.stringify(j),'nat/',res,rej));g.scene.updateMatrixWorld(true);const parts=[];g.scene.traverse(o=>{if(o.isMesh){const geo=o.geometry.clone();geo.applyMatrix4(o.matrixWorld);o.material.roughness=1;o.material.metalness=0;parts.push({geo,mat:o.material});}});NAT[n]={parts,h:Math.max(.05,new THREE.Box3().setFromObject(g.scene).max.y)};}));}
function windify(m,h,amp){if(m.userData.w)return;m.userData.w=1;m.onBeforeCompile=sh=>{sh.uniforms.uT=wind;sh.vertexShader='uniform float uT;\n'+sh.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nfloat wk=clamp(position.y/'+h.toFixed(3)+',0.,1.);wk*=wk;\n#ifdef USE_INSTANCING\nvec4 wp=instanceMatrix*vec4(0.,0.,0.,1.);\n#else\nvec4 wp=vec4(0.);\n#endif\ntransformed.x+=sin(uT*1.6+wp.x*.6+wp.z*.4)*'+amp.toFixed(3)+'*wk;transformed.z+=cos(uT*1.25+wp.z*.5)*'+(amp*.6).toFixed(3)+'*wk;');};}
function scatter(name,list,opt={}){const A=NAT[name];if(!A||!list.length)return;const d=new THREE.Object3D();A.parts.forEach(p=>{if(opt.wind)windify(p.mat,A.h,opt.wind*A.h);const im=new THREE.InstancedMesh(p.geo,p.mat,list.length);list.forEach(([x,z,s,r],i)=>{d.position.set(x,0,z);d.rotation.set(0,r||0,0);d.scale.setScalar(s);d.updateMatrix();im.setMatrixAt(i,d.matrix);});im.castShadow=!!opt.cast;im.receiveShadow=true;im.frustumCulled=false;S.add(im);});}
// world (on the ground)
const IR=6.5,POND=[-4.4,-2.4,1.7],WP=[5.2,-2.4];
const free=(x,z,pad=0)=>Math.hypot(x,z)<IR-pad&&z<4.2&&Math.hypot(x-POND[0],z-POND[1])>POND[2]+.6+pad&&Math.hypot(x-WP[0],z-WP[1])>2.9+pad;
const clouds=[];
function buildWorld(){S.fog=new THREE.Fog('#d6ecfa',42,170);
let s=5;const rnd=()=>{s=s*16807%2147483647;return s/2147483647;};
const gr=new THREE.Mesh(new THREE.CircleGeometry(220,80),STD('#62b446'));gr.rotation.x=-Math.PI/2;gr.receiveShadow=true;S.add(gr);
for(let i=0;i<26;i++){const a=rnd()*6.283,r=4+rnd()*70,m=new THREE.Mesh(new THREE.CircleGeometry(3+rnd()*7,24),STD(i%2?'#58a93e':'#6fbf50'));m.rotation.x=-Math.PI/2;m.position.set(Math.cos(a)*r,.004+i*.0004,Math.sin(a)*r-10);m.receiveShadow=true;S.add(m);}
[[-90,-150,70,26,'#8fb7d6'],[10,-175,95,34,'#9cc2dd'],[110,-150,80,28,'#8fb7d6'],[-45,-105,50,13,'#69b06a'],[55,-110,58,15,'#72b872'],[-130,-80,50,14,'#72b872'],[140,-70,52,15,'#69b06a']].forEach(([x,z,r,h,c])=>{const m=new THREE.Mesh(new THREE.SphereGeometry(1,32,16),STD(c,{roughness:1}));m.position.set(x,-h*.25,z);m.scale.set(r,h,r*.6);S.add(m);});
const pond=new THREE.Mesh(new THREE.CircleGeometry(POND[2],40),new THREE.MeshPhysicalMaterial({color:'#4fc3f0',roughness:.15,clearcoat:1}));pond.rotation.x=-Math.PI/2;pond.position.set(POND[0],.03,POND[1]);S.add(pond);
const rim=new THREE.Mesh(new THREE.TorusGeometry(POND[2],.16,8,40),STD('#d9c79a'));rim.rotation.x=Math.PI/2;rim.position.set(POND[0],.03,POND[1]);S.add(rim);
const patch=new THREE.Mesh(new THREE.CircleGeometry(2.9,32),STD('#3f8f30'));patch.rotation.x=-Math.PI/2;patch.position.set(WP[0],.02,WP[1]);patch.receiveShadow=true;S.add(patch);
const okp=(x,z)=>Math.hypot(x-POND[0],z-POND[1])>POND[2]+.35;
const disc=(n,R,cz,f)=>{const L=[];let t=0;while(L.length<n&&t++<n*40){const a=rnd()*6.283,r=R*Math.sqrt(rnd()),x=Math.cos(a)*r,z=Math.sin(a)*r+cz;if(okp(x,z)&&(!f||f(x,z)))L.push([x,z,0,rnd()*6.283]);}return L;};
const sz=(L,a,b)=>L.map(([x,z,_,r])=>[x,z,a+(b-a)*rnd(),r]);
scatter('Grass_Common_Short',sz(disc(3400,17,-3),.14,.25),{wind:.16});scatter('Grass_Wispy_Short',sz(disc(160,16,-3),.22,.34),{wind:.18});
scatter('Clover_1',sz(disc(80,13,-2),.35,.5),{});scatter('Flower_3_Group',sz(disc(46,15,-3),.3,.42),{wind:.1});scatter('Flower_4_Group',sz(disc(40,15,-3),.28,.38),{wind:.1});
const tall=[];for(let i=0;i<260;i++){const a=rnd()*6.283,r=2.8*Math.sqrt(rnd());const dx=Math.cos(a)*r,dz=Math.sin(a)*r;if(r<1.1||(dz>0&&Math.abs(dx)<1.7))continue;tall.push([WP[0]+dx,WP[1]+dz,.42+rnd()*.25,rnd()*6.283]);}
scatter('Grass_Common_Tall',tall.filter((_,i)=>i%4),{wind:.2});scatter('Grass_Wispy_Tall',tall.filter((_,i)=>i%4==0),{wind:.22});
[[-18,-14,3.2],[16,-18,3.6],[-2,-24,4]].forEach(([px,pz,pr])=>{const L=[];for(let i=0;i<110;i++){const a=rnd()*6.283,r=pr*Math.sqrt(rnd());L.push([px+Math.cos(a)*r,pz+Math.sin(a)*r,.45+rnd()*.25,rnd()*6.283]);}scatter('Grass_Common_Tall',L,{wind:.2});});
scatter('Mushroom_Common',[[-6.5,2.6,.8,1],[1.2,-7,.7,2],[8.4,1.5,.7,4]],{cast:1});
const T=[[],[],[]];[[-8,-6,.62],[8.6,-7.5,.58],[-11,1.5,.6],[11.5,2,.55],[.5,-10.5,.6],[-4.5,-13,.66],[5,-14,.6],[-14,-9,.7],[14,-12,.66],[-9,6.5,.5],[10,7,.5]].forEach(([x,z,k],i)=>T[i%3].push([x,z,k,rnd()*6.283]));
for(let i=0;i<54;i++){const a=Math.PI+(rnd()-.5)*Math.PI*1.5,r=18+rnd()*46;T[i%3].push([Math.sin(a)*r*1.2,Math.cos(a)*r-6,.6+rnd()*.4,rnd()*6.283]);}
scatter('CommonTree_1',T[0],{cast:1,wind:.012});scatter('CommonTree_3',T[1],{cast:1,wind:.012});scatter('CommonTree_5',T[2],{cast:1,wind:.012});
scatter('Bush_Common_Flowers',[[7.4,-.4,.7,1],[-2.2,-7.2,.65,3],[-9.5,-2,.7,2],[12,-5,.8,5]],{cast:1});scatter('Bush_Common',[[-7,-4.2,.6,2],[2.6,-8,.6,1],[8.2,-5,.65,4],[-12.5,-6,.8,3]],{cast:1});
scatter('Rock_Medium_1',[[-2,-4.2,.3,1],[8.2,3.4,.22,3],[-13,-3,.5,2]],{cast:1});scatter('Rock_Medium_2',[[-7.2,4.4,.25,2],[3.2,-5.4,.2,4],[13,-8,.5,1]],{cast:1});
const cm=new THREE.MeshStandardMaterial({color:'#fff',roughness:1,emissive:'#fff',emissiveIntensity:.35,fog:false});
[[-50,26,-90,5],[30,32,-110,6.5],[-10,22,-70,4],[70,24,-80,4.5],[-90,30,-100,6],[110,34,-120,7]].forEach(([x,y,z,sc])=>{const g=new THREE.Group();g.position.set(x,y,z);g.scale.setScalar(sc);[[0,0,0,1.3],[1.5,-.2,0,1],[-1.4,-.3,0,1.05],[.5,.55,.2,1]].forEach(([a,b,c,r])=>{const q=new THREE.Mesh(new THREE.SphereGeometry(r,16,12),cm);q.position.set(a,b,c);q.scale.y=.7;g.add(q);});S.add(g);clouds.push(g);});
}
// creatures
const BASE={},portraits={};
const loading={};
function loadMon(id){if(BASE[id])return Promise.resolve();if(loading[id])return loading[id];const s=SP[id],L=new FBXLoader(),TL=new THREE.TextureLoader();
return loading[id]=Promise.all([fetch('mon/'+s.file+'.txt').then(r=>r.text()),TL.loadAsync('mon/'+s.file+'.png')]).then(([txt,tex])=>{tex.colorSpace=THREE.SRGBColorSpace;const o=L.parse(b64(txt).buffer,'mon/');const mat=new THREE.MeshStandardMaterial({map:tex,roughness:.75,emissive:'#ffffff',emissiveMap:tex,emissiveIntensity:.1});
o.traverse(m=>{if(m.isMesh){m.material=mat;m.castShadow=true;m.frustumCulled=false;}});const b=new THREE.Box3().setFromObject(o);const k=s.h*1.25/(b.max.y-b.min.y);const clip=re=>o.animations.find(a=>re.test(a.name));const idle=clip(/Idle$/)||clip(/Flying$/)||o.animations[0];
BASE[id]={o,k,y0:-b.min.y*k,clips:{idle,walk:clip(/Walk$/)||clip(/Flying$/)||idle,jump:clip(/Jump$/)||clip(/Flying$/)||idle,dance:clip(/Dance$/)||clip(/Bite_Front$/)||clip(/Flying$/)||idle}};});}
async function loadMons(){const ids=[...new Set(st.mons.map(m=>m.sp))];let n=0;await Promise.all(ids.map(id=>loadMon(id).then(()=>prog(30+Math.round(++n/ids.length*60)))));}
SPECIES.forEach(s=>portraits[s.id]='por/'+s.id+'.png');
function makeMon(id){const B=BASE[id],inner=SkeletonUtils.clone(B.o);inner.scale.multiplyScalar(B.k);inner.position.y=B.y0;const g=new THREE.Group();g.add(inner);const mx=new THREE.AnimationMixer(inner);const acts={};for(const k in B.clips)if(B.clips[k])acts[k]=mx.clipAction(B.clips[k]);return {g,mx,acts,cur:null};}
function play(a,name,fade=.25){const n=a.acts[name];if(!n||a.cur===n)return;n.reset().fadeIn(fade).play();if(a.cur)a.cur.fadeOut(fade);a.cur=n;}
function makePortraits(){const c=document.createElement('canvas');c.width=c.height=320;const r=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true,preserveDrawingBuffer:true});r.setClearColor(0,0);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.15;
const ps=new THREE.Scene();ps.add(new THREE.HemisphereLight('#fff','#b0a890',1.9));const d=new THREE.DirectionalLight('#fff',2.2);d.position.set(3,5,6);ps.add(d);const cam=new THREE.PerspectiveCamera(28,1,.1,50);
SPECIES.forEach(s=>{const a=makeMon(s.id);play(a,'idle',0);a.mx.update(.4);a.g.rotation.y=.35;ps.add(a.g);a.g.updateMatrixWorld(true);cam.position.set(0,s.h*.7,s.h*4+.7);cam.lookAt(0,s.h*.62,0);r.render(ps,cam);portraits[s.id]=c.toDataURL();ps.remove(a.g);});r.dispose();}
// actors on island
const actors=[];
const spot=()=>{for(let i=0;i<60;i++){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*(IR-1.4),x=Math.cos(a)*r,z=Math.sin(a)*r;if(free(x,z,.4)&&!actors.some(a=>Math.hypot(a.tgt[0]-x,a.tgt[1]-z)<1.8))return [x,z];}return [0,2];};
function syncActors(){const want=st.mons.filter(m=>m.on).sort((a,b)=>b.dep-a.dep).slice(0,MAXSHOW);
for(let i=actors.length-1;i>=0;i--)if(!want.includes(actors[i].m)){S.remove(actors[i].g);if(actors[i].ring)S.remove(actors[i].ring);actors.splice(i,1);}
want.forEach(m=>{if(actors.some(a=>a.m===m))return;const a=makeMon(m.sp);a.m=m;const [x,z]=spot();a.g.position.set(x,0,z);a.g.rotation.y=Math.random()*6;a.tgt=[x,z];a.wait=1+Math.random()*3;a.busy=0;S.add(a.g);play(a,'idle',0);actors.push(a);});}
// fx
const fx=[],coinG=new THREE.CylinderGeometry(.13,.13,.04,18),coinM=new THREE.MeshStandardMaterial({color:'#ffd84a',metalness:.85,roughness:.25,emissive:'#7a5200',emissiveIntensity:.35});
function coinBurst(p,n=10){for(let i=0;i<n;i++){const c=new THREE.Mesh(coinG,coinM);c.position.set(p.x,1.1,p.z);S.add(c);fx.push({m:c,v:new THREE.Vector3((Math.random()-.5)*3,5+Math.random()*3,(Math.random()-.5)*3),t:-i*.02});}}
// hud
let shownBal=st.bal;
function paint(){$('wLab').textContent='Pocket';{const d=totalDaily();$('rate').textContent='+'+fmt(d)+' / day';}$('monS').textContent=st.mons.length+' owned';$('bCol').classList.toggle('auto',!!st.auto);$('bRe').style.display=st.auto?'none':'';$('colL').textContent=st.auto?'Reinvest':'Collect';}
// ---- live mode: the real Solana program ----
let chain=null,conn=null,txBusy=false,liveInfo={rewards:0,registered:false,float:0,balLam:0,sessExp:0,ref:null,refCfg:null},lastAcc=Date.now();
// A key kept on this device may collect, reinvest and unlock for up to 7 days, so those need no wallet popup.
// It can never buy, power up or withdraw: anything that moves SOL in or out of the wallet is signed by the wallet.
// The permission is set up inside the player's first wallet-approved action, so there is no separate step.
const SESSION_SECS=7*86400,FLOAT=.005;let sess=null,sessOk=false;
const sessId=()=>'pvsess:'+me();
function sessLoad(){sess=null;try{const j=JSON.parse(localStorage.getItem(sessId())||'null');if(j&&j.sk)sess={kp:chain.keys.from(j.sk)};}catch(e){}}
function sessNew(){sess={kp:chain.keys.make()};try{localStorage.setItem(sessId(),JSON.stringify({sk:Array.from(sess.kp.secretKey)}));}catch(e){}}
function sessEnd(){if(!sess||!chain||!st.wallet)return;const kp=sess.kp,o=me();try{localStorage.removeItem(sessId());}catch(e){}sess=null;sessOk=false;chain.endAndSweep(conn,kp,o).catch(e=>console.log(e));}
// Referrals. An invite link carries ?ref=<wallet address>. The invited player names that wallet once, and a share of
// each stake they open (5% to 15%, by the size of the stake) goes to it, out of their own stake.
const REFT={minStake:.1,bounds:[65,130,650,1300],bps:[500,700,800,1000,1500]}; // demo tiers, in SOL
let refBy=null,invOk=false,invFor='';try{const q=new URLSearchParams(location.search).get('ref');if(q&&/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(q))localStorage.setItem('pvref',q);refBy=localStorage.getItem('pvref');}catch(e){}
const RF=()=>LIVE&&liveInfo.ref&&liveInfo.ref.hasReferrer?liveInfo.ref.referrer:null; // who invited me, once recorded
const wantRef=()=>LIVE&&!liveInfo.ref&&liveInfo.refCfg&&invOk&&refBy&&st.wallet&&refBy!==me();
const refTiers=()=>{const c=LIVE&&liveInfo.refCfg?{minStake:liveInfo.refCfg.minStake/LAMPORTS,bounds:liveInfo.refCfg.bounds.map(b=>b/LAMPORTS),bps:liveInfo.refCfg.bps}:REFT;return c;};
const refPct=x=>{const c=refTiers();return x<c.minStake?0:c.bps[c.bounds.filter(b=>x>b).length]/100;};
const cutOf=x=>(RF()||wantRef())?x*refPct(x)/100:0; // what comes off a stake of x SOL for the friend who invited me
const lam=x=>Math.round(x*LAMPORTS),spIdx=id=>SPECIES.findIndex(s=>s.id===id),me=()=>st.wallet.addr;
function loadScript(src){return new Promise((res,rej)=>{const s=document.createElement('script');s.src=src;s.onload=res;s.onerror=()=>rej(new Error('Could not load '+src));document.head.appendChild(s);});}
async function liveInit(){if(chain)return;if(globalThis.__PV_CHAIN){chain=globalThis.__PV_CHAIN;conn={};return;}if(!globalThis.solanaWeb3)await loadScript('https://cdn.jsdelivr.net/npm/@solana/web3.js@1.98.4/lib/index.iife.min.js');chain=makeChain(globalThis.solanaWeb3,CONFIG);conn=new globalThis.solanaWeb3.Connection(CONFIG.rpcUrl,'confirmed');}
async function liveSync(){if(!LIVE||!st.wallet||st.wallet.kind!=='sol')return;await liveInit();const who=me();if(!sess)sessLoad();const dk=sess&&sess.kp.publicKey,s=await chain.fetchState(conn,who,SPECIES.length,dk);if(!st.wallet||me()!==who)return;
s.config.tiersBps.forEach((b,i)=>TIER[i+1]=b/1e4);HOLD=s.config.holdSecs/86400;SELLFEE=s.config.sellFeeBps/1e4;
s.species.forEach(x=>{const sp=SPECIES[x.id];if(sp)LIVEPRICE[sp.id]=x.price/LAMPORTS;});
st.bal=s.gameBalance/LAMPORTS;st.wal=s.balance/LAMPORTS;{const wb=s.balance/LAMPORTS;st.wallet=Object.assign({},st.wallet,{bal:wb>=100?wb.toFixed(2):wb.toFixed(4),balErr:0});}
st.mons=s.creatures.filter(c=>SPECIES[c.id]).map(c=>({u:c.id+1,sp:SPECIES[c.id].id,dep:c.value/LAMPORTS,base:c.basePrice/LAMPORTS,on:c.value>0,at:Date.now(),lv:1,xp:0,lots:c.lots.map(l=>({a:l.amount/LAMPORTS,at:l.readyAt*1000-HOLD*GDAY}))}));
st.mons.forEach(m=>{st.seen[m.sp]=1;m.lv=lvOf(m);});
st.pend=s.player?chain.pendingNow(s.config,s.player,s.creatures,Date.now()/1000)/LAMPORTS:0;st.earned=s.player?s.player.totalEarned/LAMPORTS:0;
lastAcc=Date.now();
liveInfo={rewards:s.rewardsSpendable/LAMPORTS,registered:!!s.player,float:(s.deviceLamports||0)/LAMPORTS,balLam:s.gameBalance,sessExp:s.player?s.player.sessionExpires:0,sessKey:s.player?s.player.sessionKey.toBase58():'',ref:s.ref||null,refCfg:s.refConfig||null};
if(!s.ref&&refBy&&refBy!==who&&invFor!==refBy){invFor=refBy;try{invOk=!!(await conn.getAccountInfo(chain.pdas.ref(refBy)));}catch(e){invOk=false;}}
sessOk=!!(dk&&s.player&&s.player.sessionKey.toBase58()===dk.toBase58()&&s.player.sessionExpires>Date.now()/1000+30&&(s.deviceLamports||0)>=2e5);
await loadMons();syncActors();paint();}
// mode 'wallet': the wallet signs (anything that moves SOL in or out of it). Otherwise the device key signs when it
// is allowed to, and the wallet when it is not. A wallet-signed transaction also registers a new player, records who
// invited them, and renews the device permission when that is needed, so none of those is ever a separate approval.
const setupIxs=()=>{const o=me(),out=[];if(!liveInfo.registered)out.push(chain.ix.register(o));if(wantRef())out.push(chain.ix.openReferrals(o,refBy));if(!sess)sessNew();const k=sess.kp.publicKey,live=liveInfo.sessKey===k.toBase58()&&liveInfo.sessExp>Date.now()/1000+3600;if(!live)out.push(chain.ix.startSession(o,k,SESSION_SECS));if(liveInfo.float<FLOAT*.6)out.push(chain.ix.fund(o,k,lam(FLOAT-liveInfo.float)));return out;};
const myRef=()=>RF()||(wantRef()?refBy:null),myIds=()=>st.mons.map(m=>spIdx(m.sp));
async function liveDo(makeIxs,done,mode){if(txBusy){toast('Still working on the last one…');return;}const useKey=mode!=='wallet'&&sessOk;
if(!useKey&&!prov){toast('Open your wallet and connect again');return;}txBusy=true;toast(useKey?'Working…':'Confirm in your wallet…');
try{await liveInit();if(!useKey)await liveSync();if(useKey)await chain.sendWithKey(conn,sess.kp,makeIxs(sess.kp.publicKey));else await chain.send(conn,prov,me(),[...setupIxs(),...makeIxs(me())]);await liveSync();if(done)done();}catch(e){console.log(e);const why=chain?chain.explain(e):'That did not go through. Please try again.';
if(useKey&&/permission|Not enough SOL to pay/i.test(why)&&prov){sessOk=false;txBusy=false;return liveDo(makeIxs,done,'wallet');} // the device permission ran out, or its fee SOL did: ask the wallet, which also renews and refills it
toast(why);liveSync().catch(()=>{});}txBusy=false;}
const refPend=()=>LIVE?(liveInfo.ref?liveInfo.ref.pending/LAMPORTS:0):(st.refPend||0);
function inviteSheet(){const c=refTiers(),has=LIVE?!!liveInfo.ref:true,addr=st.wallet?st.wallet.addr:'',link=location.origin+location.pathname+'?ref='+addr;
const friends=LIVE?(liveInfo.ref?liveInfo.ref.friends:0):(st.refN||0),pend=refPend(),tot=LIVE?(liveInfo.ref?liveInfo.ref.total/LAMPORTS:0):(st.refTot||0);
const lo=[c.minStake,...c.bounds],nf=n=>n.toLocaleString('en-US'),tier=c.bps.map((b,i)=>'<div><b>'+b/100+'%</b><i>'+(i<4?(i?nf(lo[i])+' – '+nf(c.bounds[i]):'Up to '+nf(c.bounds[0])):nf(c.bounds[3])+'+')+'</i></div>').join('');
show(head('Invite friends','You earn a share each time a friend buys or adds value')+
(has?'<div class="acct" style="grid-template-columns:1fr 1fr 1fr"><div><small>Friends joined</small><b>'+friends+'</b></div><div><small>Waiting to claim</small><b style="color:var(--green)">'+fmt(pend)+'</b></div><div><small>Earned so far</small><b>'+fmt(tot)+'</b></div></div>'
+'<button class="btn gold" data-refclaim '+(pend>0?'':'disabled')+'>'+(pend>0?'Claim '+fmt(pend):'Nothing to claim yet')+'</button>'
+'<p class="lab">Your invite link</p><div class="dep"><div id="refLink" style="font-weight:700;font-size:14px;word-break:break-all;-webkit-user-select:all;user-select:all">'+esc(link)+'</div></div><button class="btn" data-refcopy>Copy link</button>'
:(liveInfo.refCfg?'<button class="btn gold" data-refopen>Get my invite link</button><p class="fine">One approval in your wallet sets up your invite link. It costs a small network deposit.</p>':'<p class="fine">Invites are not switched on yet.</p>'))
+'<p class="lab">Your share, by purchase size in SOL</p><div class="tiers ref5">'+tier+'</div>'
,'invite');}
const LIVEPRICE={};const priceOf=sp=>LIVE&&LIVEPRICE[sp.id]!=null?LIVEPRICE[sp.id]:PRICE[sp.rar];
function payFx(){SFX.coin();actors.forEach(a=>{if(a.m.on){coinBurst(a.g.position);a.busy=2.2;play(a,'dance');}});}
function collect(){ac();if(st.auto){orbSheet();return;}if(st.pend<.000001){toast('Nothing to collect yet. Your creatures earn all day.');SFX.tap();return;}
if(LIVE){if(liveInfo.rewards<=0){toast('The rewards pool is empty right now. Your earnings are safe and waiting.');return;}const e0=st.earned;liveDo(()=>[chain.ix.collect(me(),myIds())],()=>{toast('+'+fmt(Math.max(0,st.earned-e0))+' collected into your Pocket');payFx();},'any');return;}const amt=st.pend;st.bal+=amt;st.earned+=amt;st.pend=0;toast('+'+fmt(amt)+' collected into your Pocket');payFx();save();paint();}
function reinvest(){ac();if(st.pend<.000001){toast('Nothing to reinvest yet. Your creatures earn all day.');SFX.tap();return;}
if(LIVE){if(liveInfo.rewards<=0){toast('The rewards pool is empty right now. Your earnings are safe and waiting.');return;}const e0=st.earned;liveDo(k=>[chain.ix.reinvest(me(),myIds(),k)],()=>{toast(fmt(Math.max(0,st.earned-e0))+' reinvested. Your creatures are stronger and your unlock dates are the same.');payFx();});return;}const amt=st.pend;if(!addToTeam(amt)){toast('Power up a creature first, then reinvest.');return;}st.earned+=amt;st.pend=0;toast(fmt(amt)+' reinvested. Your creatures are stronger and your unlock dates are the same.');payFx();save();paint();if(typeof syncActors==='function')syncActors();}
function orbSheet(){ac();SFX.open();show(head('Reinvesting automatically','Earnings keep being added to your team’s value, even while you are away')+'<div class="acct"><div><small>Reinvested so far</small><b>'+fmt(st.reinv||0)+'</b></div><div><small>Earning a day</small><b style="color:var(--green)">+'+fmt(totalDaily())+'</b></div></div><button class="btn" data-auto>Stop reinvesting automatically</button>','orb');}
$('bCol').onclick=collect;$('bRe').onclick=reinvest;
// sheets
const sheet=$('sheet'),shade=$('shade');let open=null;
let backTo=null;
function show(html,kind){sheet.innerHTML=html;sheet.classList.add('on');shade.classList.add('on');sheet.scrollTop=0;open=kind;}
function hide(){backTo=null;sheet.classList.remove('on');shade.classList.remove('on');open=null;}
shade.onclick=()=>{SFX.tap();hide();};
const head=(t,p)=>'<div class="sh">'+(backTo?'<button class="x bk" data-back aria-label="Back">‹</button>':'')+'<div style="flex:1"><h2>'+esc(t)+'</h2>'+(p?'<p>'+p+'</p>':'')+'</div><button class="x" data-x aria-label="Close">✕</button></div>';
const bonusBox=()=>{const n=Math.min(4,rateCount());return '<div class="tiers">'+[1,2,3,4].map(i=>'<div class="'+(i===n?'cur':'')+'"><small>'+(i===4?'4 or more':i+' owned')+'</small><b>'+(+(TIER[i]*100).toFixed(2))+'%</b></div>').join('')+'</div><p class="tnote">4 or more: 2% + 0.5% for a full team</p><p class="next">'+(n<4?'Next: '+(n?'own another creature':'buy a creature')+' to earn '+(+(TIER[n+1]*100).toFixed(2))+'% a day.':'You earn the top rate, '+(+(TIER[4]*100).toFixed(2))+'% a day, on every creature you own.')+'</p>';};
// What is locked in a creature: how much is ready now, what unlocks next, and the full list behind "See all".
function lockBox(m){const L=lotsOf(m).slice().sort((a,b)=>a.at-b.at),r=readyAmt(m),nx=nextLot(m),dd=l=>{const d=daysLeft(l);return 'in '+d+' day'+(d===1?'':'s');};
return '<div class="dep"><small style="color:var(--sub);font-weight:800">LOCKED FOR '+HOLD+' DAYS</small><div class="lk"><div><small>Ready to unlock</small><b'+(r>0?' class="e"':'')+'>'+fmt(r,0)+'</b></div><div><small>Next to unlock</small><b>'+(nx?fmt(nx.a,0)+' <i>'+dd(nx)+'</i>':'–')+'</b></div></div>'
+'<button class="btn gold" data-unlock style="margin-top:8px" '+(r>0?'':'disabled')+'>'+(r>0?'Unlock '+fmt(r,0):'Nothing to unlock yet')+'</button>'
+(L.length>1?'<details class="lots"><summary>See all '+L.length+' amounts</summary>'+L.map(l=>'<div><span>'+fmt(l.a,0)+'</span><span'+(isReady(l)?' class="e"':'')+'>'+(isReady(l)?'Ready':'Unlocks '+dd(l))+'</span></div>').join('')+'</details>':'')
+'<p class="fine" style="margin-top:8px">Everything you put into a creature is locked for '+HOLD+' days. After that you can unlock it into your Pocket for free. It keeps earning until you do.</p></div>';}
function withdrawSheet(){const x=st.bal,fee=x*SELLFEE;show(head('Withdraw','From your Pocket to your wallet')+'<div class="dep"><div class="ln"><span>In your Pocket</span><span>'+fmt(x)+'</span></div><div class="ln sub"><span>5% withdrawal fee</span><span>−'+fmt(fee)+'</span></div><div class="ln big2"><span>You receive</span><span class="e">'+fmt(x-fee)+'</span></div><p class="fine" style="margin-top:8px">This is the only fee in the game. Spending your Pocket in the shop or on power-ups is free.</p></div><button class="btn gold" data-wdrgo '+(x>1e-9?'':'disabled')+'>'+(x>1e-9?'Withdraw '+fmt(x-fee)+' to my wallet':'Your Pocket is empty')+'</button>','wdr');}
// Rarity tabs, so the shop and the creatures list are short pages and not one long list.
const RARS=['Common','Rare','Epic','Legendary'];let shopTab='Common',listTab='All';
const tabs=(attr,cur,items)=>'<div class="tabs" role="tablist">'+items.map(([k,label,n])=>'<button role="tab" class="tab'+(k===cur?' on':'')+'" '+attr+'="'+k+'" style="'+(RAR[k]?'--tc:'+RAR[k].col:'')+'">'+label+(n!=null?'<i>'+n+'</i>':'')+'</button>').join('')+'</div>';
function monList(){backTo=null;const row=m=>{const s=SP[m.sp];return '<button class="row" data-mon="'+m.u+'" style="--c:'+s.col+'"><span class="pt"><img alt="" src="'+portraits[m.sp]+'"></span><span><b>'+esc(s.name)+'</b><small>'+s.rar+(stage(m)?' · '+STAGE[stage(m)]:'')+' · '+fmt(m.dep,0)+'</small></span><span class="y'+(m.on?'':' off')+'">'+(m.on?'+'+fmt(daily(m))+'<i>a day</i>':m.dep>0?'Resting':'Empty')+(m.dep>0&&!counts(m)?'<i class="rdy">Not counting</i>':'')+(readyAmt(m)>0?'<i class="rdy">Ready to unlock</i>':'')+'</span></button>';};
const all=st.mons.slice().sort((a,b)=>b.dep-a.dep),has=RARS.filter(r=>all.some(m=>SP[m.sp].rar===r));if(listTab!=='All'&&!has.includes(listTab))listTab='All';
const shown=listTab==='All'?all:all.filter(m=>SP[m.sp].rar===listTab),keep=sheet.scrollTop,was=open==='list';
// "All" is grouped under rarity headings; a rarity tab shows just that group
const body=listTab==='All'&&has.length>1?has.map(r=>'<p class="lab grp" style="--tc:'+RAR[r].col+'">'+r+'</p>'+all.filter(m=>SP[m.sp].rar===r).map(row).join('')).join(''):shown.map(row).join('');
show(head('Your creatures','Every creature with power earns. More creatures means a higher rate for all of them.')+bonusBox()+'<p class="lab">'+all.length+' creature'+(all.length===1?'':'s')+' · '+all.filter(counts).length+' counting toward your rate</p>'+(has.length>1?tabs('data-ltab',listTab,[['All','All',all.length],...has.map(r=>[r,r,all.filter(m=>SP[m.sp].rar===r).length])]):'')+body,'list');if(was)sheet.scrollTop=keep;}
let curMon=null;
function monSheet(u){const m=st.mons.find(x=>x.u===u);if(!m)return;curMon=u;backTo='list';const s=SP[m.sp],n=rateCount(),pr=priceOf(s);
show(head(s.name,esc(s.blurb))+'<div class="hero" style="--c:'+s.col+'"><div class="pt"><img alt="'+esc(s.name)+'" src="'+portraits[m.sp]+'"></div><div><div>'+tg(s.rar,RAR[s.rar].col)+' '+tg(s.type,'#e9e6f7')+' '+tg(m.on?'Earning':m.dep>0?'Resting':'Empty',m.on?'#bff0c8':'#e3e0f1')+'</div><div style="font-weight:900;font-size:26px;margin-top:8px">Power '+fmt(m.dep,0)+'</div><small style="color:var(--sub);font-weight:700">'+(stage(m)?STAGE[stage(m)]+' · ':'')+(nextMile(m)?'Turns '+STAGE[stage(m)+1]+' at '+fmt(nextMile(m),0):'Top look')+'</small></div></div>'
+'<div class="dep"><small style="color:var(--sub);font-weight:800">'+(m.on?'EARNING':'EMPTY · POWER IT UP TO EARN')+'</small><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="big e">+'+fmt(daily(m))+'</span><span style="font-weight:800;color:var(--sub)">a day'+(m.on?' · your rate is '+(+(teamRate()*100).toFixed(2))+'%':'')+'</span></div>'+(!counts(m)?'<p class="warn">'+(m.dep>0?'This creature has less power than its shop price ('+fmt(m.base!=null?m.base:pr,0)+'). It still earns, but it is not counted when working out your rate. ':'It has no power, so it is not earning. ')+'Add '+fmt((m.base!=null?m.base:pr)-m.dep,0)+' or more and it counts again.</p>':'')+'</div>'
+lockBox(m)+'<div class="dep"><small style="color:var(--sub);font-weight:800">POWER UP</small><div class="steps" style="grid-template-columns:1fr 1fr;margin-top:8px"><button class="btn gold" data-up="1" '+(funds()<pr?'disabled':'')+'>Add '+fmt(pr,0)+'</button><button class="btn gold" data-up="10" '+(funds()<pr*10?'disabled':'')+'>Add '+fmt(pr*10,0)+'</button></div><div style="display:flex;gap:8px;margin-top:8px"><input id="upAmt" type="number" inputmode="decimal" min="0" step="any" placeholder="Other amount in SOL" style="flex:1;min-width:0;padding:14px 16px;border-radius:16px;border:2px solid #d9d6f0;background:#fff;font:inherit;font-weight:700;font-size:16px;color:#14112a"><button class="btn" data-upx style="width:auto;padding:0 22px;margin:0">Add</button></div><p class="fine" style="margin-top:8px">Adds to this creature’s power so it earns more. What you add is locked for '+HOLD+' days from today. It does not change when your earlier amounts unlock.</p></div>'
,'mon');}
function shopSheet(){const own=id=>st.mons.filter(m=>m.sp===id).length;show(head('Creature shop',(RF()||wantRef())?'A friend invited you. You get the full power you pay for, and the game pays them a share.':'What you pay becomes the creature’s power, locked for 30 days. More power earns more.')+tabs('data-stab',shopTab,RARS.map(r=>[r,r,fmt(priceOf(SPECIES.find(x=>x.rar===r)),0)]))+'<div class="cards">'+SPECIES.filter(s=>s.rar===shopTab).map(s=>{const n=own(s.id),p=priceOf(s);return '<div class="cc" style="--c:'+s.col+'"><div class="art"><img alt="'+esc(s.name)+'" src="'+portraits[s.id]+'"><span class="rib" style="background:'+RAR[s.rar].col+'">'+s.rar+'</span>'+(n?'<span class="own">Owned · '+fmt(st.mons.find(m=>m.sp===s.id).dep,0)+'</span>':'')+'</div><div class="cb"><b>'+esc(s.name)+'</b><small>'+esc(s.type)+' type</small><button class="btn gold" data-buy="'+s.id+'" '+(funds()<p?'disabled':'')+'>'+(n?'Add '+fmt(p,0):'Buy · '+fmt(p,0))+'</button></div></div>';}).join('')+'</div><p class="fine">Paid from your Pocket first, then your wallet. You can power up a creature you own as many times as you like.</p>','shop');}
let buying=false;async function buy(id){const sp=SP[id],p=priceOf(sp);const ex=st.mons.find(m=>m.sp===id);if(ex){if(upgrade(ex,1))shopSheet();return;}if(funds()<p){toast('Not enough SOL in your Pocket and wallet');return;}if(LIVE){const sid=spIdx(id),fresh=!st.seen[id];liveDo(()=>[chain.ix.buy(me(),sid,Math.min(liveInfo.balLam,lam(p)),myRef())],()=>{const m=st.mons.find(x=>x.sp===id);if(!m)return;hide();SFX.hatch();const a=actors.find(a=>a.m===m);if(a){a.busy=2.5;play(a,'dance');}reveal(sp,m,fresh);},'wallet');return;}
if(buying)return;buying=true;toast(sp.name+' is on its way…');try{await loadMon(id);}catch(e){buying=false;toast('Could not load '+sp.name+'. Try again.');return;}buying=false;pay(p);const fresh=!st.seen[id];st.seen[id]=1;const m={u:st.next++,sp:id,dep:0,lv:1,on:false,xp:0,at:Date.now(),lots:[]};addLot(m,worth(sp.rar));st.mons.push(m);save();paint();hide();SFX.hatch();syncActors();const a=actors.find(a=>a.m===m);if(a){a.busy=2.5;play(a,'dance');}
reveal(sp,m,fresh);}
function reveal(sp,m,fresh){const id=sp.id;const rv=$('reveal');rv.style.setProperty('--c',sp.col);$('rImg').src=portraits[id];$('rImg').alt=sp.name;$('rName').textContent=sp.name;$('rSub').textContent='Your '+rateCount()+' creature'+(rateCount()===1?'':'s')+' now earn '+(+(teamRate()*100).toFixed(2))+'% a day.';$('rGo').textContent='See '+sp.name;$('rGo').onclick=()=>{rv.classList.remove('on');monSheet(m.u);};rv.classList.add('on');}
// Solana wallet connection: reads an address and balance only. Never asks for keys, signatures or payments.
const short=a=>a.length>12?a.slice(0,4)+'…'+a.slice(-4):a;
const RPC='https://api.mainnet-beta.solana.com';
function solWallets(){const L=[];const add=(name,p)=>{if(p&&typeof p.connect==='function'&&!L.some(x=>x.p===p))L.push({name,p});};try{add('Phantom',window.phantom&&window.phantom.solana);add('Solflare',window.solflare);add('Backpack',window.backpack&&(window.backpack.solana||window.backpack));const s=window.solana;if(s)add(s.isPhantom?'Phantom':s.isSolflare?'Solflare':'Solana wallet',s);}catch(e){}return L;}
let prov=null;
const wBal=w=>!w?'':w.kind==='demo'?'Demo wallet':w.bal!=null?w.bal+' SOL':short(w.addr);
async function readBal(){const w=st.wallet;if(!w||w.kind!=='sol')return;if(LIVE){if(!txBusy)liveSync().catch(()=>{});return;}try{const r=await fetch(RPC,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({jsonrpc:'2.0',id:1,method:'getBalance',params:[w.addr]})});const j=await r.json();if(!st.wallet||st.wallet.addr!==w.addr||!j.result)throw 0;const v=j.result.value/1e9;st.wallet=Object.assign({},st.wallet,{bal:v>=100?v.toFixed(2):v.toFixed(4),balErr:0});}catch(e){if(st.wallet&&st.wallet.addr===w.addr)st.wallet=Object.assign({},st.wallet,{balErr:1});}save();paint();if(open==='wallet')walletSheet();}
const gated=()=>!st.wallet&&location.hash!=='#test';
// Stats bar: launch date, value locked, earnings paid, players, version. Live numbers come from the program's own
// accounts. In the demo they are this browser's pretend numbers and are labelled as a demo.
let statsCache=null,statsAt=0;
async function loadStats(){if(!LIVE){const dep=st.mons.reduce((s,m)=>s+m.dep,0);return {locked:dep,paid:(st.earned||0)+(st.refTot||0),players:1,demo:1};}
if(statsCache&&Date.now()-statsAt<60000)return statsCache;await liveInit();const s=await chain.fetchStats(conn);statsCache={locked:s.locked/LAMPORTS,paid:s.paid==null?null:s.paid/LAMPORTS,players:s.players};statsAt=Date.now();return statsCache;}
const statsHtml=s=>{const c=(k,v)=>'<div><small>'+k+'</small><b>'+v+'</b></div>',n=x=>x==null?'–':fmt(x,0);
return '<div class="stats">'+c('Launch date',esc(CONFIG.launchDate||'Not launched yet'))+c('Total value locked',s?n(s.locked):'…')+c('Total payouts made',s?n(s.paid):'…')+c('Active users',s?(s.players==null?'–':s.players):'…')+c('Current version',esc(CONFIG.version||''))+'</div>'+(s&&s.demo?'<small class="fine" style="display:block;text-align:center;margin-top:6px;color:inherit;opacity:.75">Demo numbers from this browser only</small>':LIVE?'<small class="fine" style="display:block;text-align:center;margin-top:6px;color:inherit;opacity:.75">Read from the program on Solana '+esc(CONFIG.network)+'</small>':'');};
function fillStats(){const el=document.querySelectorAll('[data-stats]');if(!el.length)return;loadStats().then(s=>el.forEach(e=>e.innerHTML=statsHtml(s)),()=>el.forEach(e=>e.innerHTML=statsHtml({locked:null,paid:null,players:null})));}
function statsSheet(){show(head('Game stats',LIVE?'Live totals for the whole game':'What the whole game would show')+'<div data-stats class="inl">'+statsHtml(null)+'</div>','stats');fillStats();}
function renderGate(){const on=gated();document.body.classList.toggle('gate',on);if(!on)return;const L=solWallets();$('gate').innerHTML='<div><span class="corb"></span><h1>Pocket Vault</h1><p>Collect creatures. Raise them. Earn every day.</p>'+L.map((x,i)=>'<button class="btn gold" data-wsol="'+i+'">Connect '+esc(x.name)+'</button>').join('')+(!L.length&&LIVE?'<div class="nw">No Solana wallet found in this browser. Open this page in a browser with a Solana wallet such as Phantom, or in your wallet app’s built-in browser.</div>':'')+(LIVE?'':'<button class="btn '+(L.length?'ghost':'gold')+'" data-wdemo>'+(L.length?'Try with a demo wallet':'Play the demo')+'</button>')+(!L.length&&!LIVE?'<div class="nw soft">Have a Solana wallet like Phantom? Open this page in its browser to connect it.</div>':'')+'<div data-stats>'+statsHtml(null)+'</div><small>'+(LIVE?'Runs on Solana ('+esc(CONFIG.network)+'). Buying, powering up and withdrawing ask your wallet. Collecting, reinvesting and unlocking do not. The game never asks for your keys or recovery phrase.':'Runs on Solana. Connecting only reads your wallet address and balance. It never moves money and never asks for your keys or recovery phrase.')+'</small></div>';fillStats();}
function setWallet(w){const was=gated();if(LIVE&&st.wallet&&(!w||w.addr!==st.wallet.addr)){if(!w)sessEnd();sess=null;sessOk=false;}st.wallet=w;save();paint();renderGate();if(!w){hide();if(LIVE){st.mons=[];st.pend=0;st.bal=0;syncActors();paint();}}else{if(was&&!st.intro)intro();if(LIVE&&w.kind==='sol')liveSync().catch(e=>{console.log(e);toast(e&&/not been set up/.test(e.message)?e.message:'Could not load your creatures. Check your connection.');});}}
const demoWallet=()=>{const first=!st.intro;setWallet({kind:'demo',addr:'demo',net:'Demo'});SFX.up();if(!first)toast('Demo wallet connected');};
function watch(p){if(!p||p.__pv||!p.on)return;p.__pv=1;try{p.on('accountChanged',pk=>{if(!st.wallet||st.wallet.kind!=='sol')return;if(pk){setWallet(Object.assign({},st.wallet,{addr:pk.toString(),bal:null}));readBal();}else setWallet(null);});p.on('disconnect',()=>{if(st.wallet&&st.wallet.kind==='sol')setWallet(null);});}catch(e){}}
async function connectSol(i){const x=solWallets()[i||0];if(!x){toast('No Solana wallet found in this browser');return;}try{const r=await x.p.connect();const pk=(r&&r.publicKey)||x.p.publicKey;if(!pk){toast('No account was shared');return;}prov=x.p;watch(prov);setWallet({kind:'sol',addr:pk.toString(),net:'Solana',name:x.name});SFX.up();toast('Wallet connected');if(open==='wallet')walletSheet();readBal();}catch(e){toast(e&&e.code===4001?'You cancelled the connection':'Could not connect. Check your wallet and try again.');}}
function disconnect(){try{const p=prov||(solWallets()[0]||{}).p;if(st.wallet&&st.wallet.kind==='sol'&&p&&p.disconnect)p.disconnect();}catch(e){}setWallet(null);toast('Wallet disconnected');}
function walletSheet(){const w=st.wallet;if(w){show(head('Wallet connected',w.kind==='demo'?'Demo wallet':esc((w.name?w.name+' · ':'')+'Solana'))+'<div class="dep"><small style="color:var(--sub);font-weight:800">'+(w.kind==='demo'?'DEMO WALLET':'ADDRESS')+'</small><div class="addr">'+esc(w.kind==='demo'?'No real wallet attached':w.addr)+'</div></div>'+(w.kind==='demo'?'':'<div class="dep"><small style="color:var(--sub);font-weight:800">WALLET BALANCE</small><div class="big" style="font-size:28px">'+(w.bal!=null?esc(w.bal)+' SOL':w.balErr?'Not available here':'Reading…')+'</div><p class="fine" style="margin-top:6px">'+(w.bal==null&&w.balErr?'This page could not reach the Solana network to read your balance.':''+(LIVE?'This is the SOL in your wallet. Your Pocket is separate: it holds what you have collected and unlocked, and you withdraw it from the menu.':'Read from the Solana network. The game still uses demo SOL and sends no transactions.')+'')+'</p></div>')+(w.kind==='demo'?'':'<button class="btn" data-copy style="margin-bottom:8px">Copy address</button>')+'<button class="btn" data-wdis>Disconnect</button><p class="fine">'+(LIVE?'Disconnecting ends this device’s permission to play. The game never asks for your keys or recovery phrase.':'This is a demo. Connecting only reads your wallet address and balance. It never moves money and never asks for your keys or recovery phrase.')+'</p>','wallet');return;}
const L=solWallets();show(head('Connect wallet','Pocket Vault runs on Solana')+L.map((x,i)=>'<button class="row2" data-wsol="'+i+'"><span>'+esc(x.name)+'</span><small>Found in this browser</small></button>').join('')+(!L.length?'<div class="dep"><b>No Solana wallet found in this browser</b><p class="fine" style="margin-top:4px">Open this page in a browser with a Solana wallet such as Phantom, or in your wallet app’s built-in browser. You can also carry on with a demo wallet.</p></div>':'')+'<button class="row2" data-wdemo><span>Demo wallet</span><small>Try it without a real wallet</small></button><p class="fine">Connecting only reads your wallet address and balance. It never moves money and never asks for your keys or recovery phrase.</p>','wallet');}
function accountSheet(){backTo=null;const dep=st.mons.reduce((s,m)=>s+m.dep,0);show(head(st.wallet?(st.wallet.kind==='demo'?'Demo player':esc(short(st.wallet.addr))):'Player',st.wallet?(st.wallet.kind==='demo'?'Demo wallet connected':'Wallet connected'+(st.wallet.bal!=null?' · holds '+esc(st.wallet.bal)+' SOL':'')):'No wallet connected')+'<button class="btn '+(st.wallet?'':'vio')+'" '+(st.wallet?'data-wdis':'data-wallet')+' style="margin-bottom:10px">'+(st.wallet?'Disconnect':'Connect wallet')+'</button>'+'<div class="acct"><div><small>Pocket</small><b>'+fmt(st.bal)+'</b></div><div><small>Wallet</small><b>'+fmt(st.wal||0)+'</b></div><div><small>Staked in creatures</small><b>'+fmt(dep,0)+'</b></div><div><small>Earning a day</small><b style="color:var(--green)">+'+fmt(totalDaily())+'</b></div></div>'+('<button class="row2" data-wdr><span>Withdraw</span><small>'+(st.bal>1e-9?fmt(st.bal)+' in your Pocket':'Pocket to wallet, 5% fee')+'</small></button>')
+bonusBox()+'<button class="row2" data-invite><span>Invite friends</span><small>'+(refPend()>0?fmt(refPend())+' to claim':'Earn 5% to 15%')+'</small></button>'+(LIVE?'':'<button class="row2" data-auto><span>Auto reinvest</span><small><em class="pill'+(st.auto?' on':'')+'">'+(st.auto?'On':'Off')+'</em></small></button>')+'<button class="row2" data-stats-open><span>Game stats</span><small>Players and payouts</small></button><button class="row2" data-help><span>How it works</span><small>Five simple rules</small></button>'+(LIVE?'':'<button class="row2" data-reset><span>Reset demo</span><small>Start over</small></button>')+'','acct');}
function helpSheet(){show(head('How it works','Five simple rules')+'<div class="help"><div><b>1. Buy and power up</b>What you pay for a creature becomes its power. You can power it up with any amount, any time. Each payment is locked for 30 days from the day you make it.</div><div><b>2. Every creature earns every day</b>The more creatures you own, the higher the rate for all of them: 0.5% of their power a day with 1 creature, 1% with 2, 1.5% with 3 and 2.5% with 4 or more. A creature counts while its power is at least its shop price.</div><div><b>3. Collect or reinvest</b>Tap the gold coin to collect earnings into your Pocket, or tap Reinvest to feed them back into your creatures so they earn more. Reinvesting never changes your unlock dates.'+(LIVE?'':' You can turn on auto reinvest in the menu.')+'</div><div><b>4. Unlock after 30 days</b>When a payment has been in for 30 days it is ready. Unlock it and it moves to your Pocket. Until you do, it keeps earning.</div><div><b>5. Withdraw</b>Your Pocket can be spent in the game for free, or withdrawn to your wallet. Withdrawing has a 5% fee, the only fee in the game.</div><p class="fine">'+(LIVE?'Earnings are paid from the rewards pool, so they depend on that pool being funded.':'Demo SOL, not real. The clock runs fast here: a day takes about two and a half minutes.')+'</p>','help');}
$('rOk').onclick=()=>$('reveal').classList.remove('on');
sheet.addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b||b.disabled)return;SFX.tap();if(b.hasAttribute('data-back')){if(backTo==='list')monList();else accountSheet();return;}if(open==='acct'&&['invite','statsOpen','help','fund'].some(k=>k in b.dataset))backTo='acct';
if(b.hasAttribute('data-x')){hide();return;}if(b.hasAttribute('data-stats-open')){SFX.open();statsSheet();return;}if(b.hasAttribute('data-invite')){SFX.open();inviteSheet();return;}
if(b.hasAttribute('data-refcopy')){const el=$('refLink'),t=el?el.textContent:'';try{navigator.clipboard.writeText(t).then(()=>toast('Link copied'),()=>toast('Press and hold the link to copy it'));}catch(e){toast('Press and hold the link to copy it');}return;}
if(b.hasAttribute('data-refopen')){liveDo(()=>[...(liveInfo.registered?[]:[chain.ix.register(me())]),chain.ix.openReferrals(me(),wantRef()?refBy:null)],()=>{SFX.up();toast('Your invite link is ready');inviteSheet();},'wallet');return;}
if(b.hasAttribute('data-refclaim')){if(LIVE){const x=refPend();liveDo(()=>[chain.ix.claimReferral(me())],()=>{SFX.coin();toast(fmt(x)+' added to your Pocket');inviteSheet();},'any');}else{const x=st.refPend||0;if(x>0){st.bal+=x;st.refPend=0;save();SFX.coin();payFx();toast(fmt(x)+' claimed');inviteSheet();}}return;}if(b.hasAttribute('data-wallet')){walletSheet();return;}if(b.hasAttribute('data-wsol')){connectSol(+b.dataset.wsol);return;}if(b.hasAttribute('data-wdemo')){demoWallet();walletSheet();return;}if(b.hasAttribute('data-wdis')){disconnect();return;}if(b.hasAttribute('data-copy')){try{navigator.clipboard.writeText(st.wallet.addr).then(()=>toast('Address copied'),()=>toast('Could not copy'));}catch(e){toast('Could not copy');}return;}if(b.hasAttribute('data-collect')){hide();collect();return;}if(b.hasAttribute('data-reinvest')){hide();reinvest();return;}if(b.hasAttribute('data-auto')){if(LIVE){toast('Automatic reinvesting is not available yet');return;}if(!st.auto&&!onCount()){toast('Power up a creature first.');return;}st.auto=!st.auto;save();paint();toast(st.auto?'Reinvesting automatically is on':'Reinvesting automatically is off');if(open==='acct')accountSheet();else hide();return;}if(b.dataset.mon){monSheet(+b.dataset.mon);return;}if(b.hasAttribute('data-shop')){shopSheet();return;}if(b.hasAttribute('data-help')){helpSheet();return;}
if(b.hasAttribute('data-reset')){const keepW=st.wallet;st=def();st.wallet=keepW;st.intro=1;save();hide();loadMons().then(()=>{syncActors();shownBal=st.bal;paint();toast('Demo reset');});return;}
if(b.dataset.buy){buy(b.dataset.buy);return;}
if(b.hasAttribute('data-upx')){const m=st.mons.find(x=>x.u===curMon),v=parseFloat(($('upAmt')||{}).value);if(!m)return;if(!(v>0)){toast('Type an amount in SOL first');return;}if(upgrade(m,0,Math.round(v*1e6)/1e6))monSheet(m.u);return;}
if(b.dataset.up){const m=st.mons.find(x=>x.u===curMon);if(m&&upgrade(m,+b.dataset.up))monSheet(m.u);return;}
if(b.hasAttribute('data-unlock')){const m=st.mons.find(x=>x.u===curMon);if(!m)return;if(LIVE){const id=m.sp,sid=spIdx(id),x0=readyAmt(m);if(x0<=0)return;liveDo(k=>[chain.ix.unlock(me(),sid,k)],()=>{SFX.coin();toast(fmt(x0,0)+' unlocked into your Pocket');const n2=st.mons.find(q=>q.sp===id);if(n2)monSheet(n2.u);});return;}const x=unlock(m);if(x>0){save();syncActors();paint();SFX.coin();toast(fmt(x,0)+' unlocked into your Pocket');}monSheet(m.u);return;}
if(b.dataset.stab){shopTab=b.dataset.stab;shopSheet();return;}if(b.dataset.ltab){listTab=b.dataset.ltab;monList();return;}
if(b.hasAttribute('data-wdr')){backTo='acct';withdrawSheet();return;}
if(b.hasAttribute('data-wdrgo')){const x=st.bal;if(x<=1e-9)return;if(LIVE){let got0=0;liveDo(()=>{got0=liveInfo.balLam/LAMPORTS*(1-SELLFEE);return [chain.ix.withdraw(me(),liveInfo.balLam)];},()=>{SFX.coin();toast(fmt(got0)+' sent to your wallet');accountSheet();},'wallet');return;}const got=x*(1-SELLFEE);st.wal=(st.wal||0)+got;st.bal=0;save();paint();SFX.coin();toast(fmt(got)+' sent to your wallet');accountSheet();return;}
});
$('bShop').onclick=()=>{ac();SFX.open();shopSheet();};$('bMon').onclick=()=>{ac();SFX.open();monList();};$('acct').onclick=()=>{ac();SFX.open();accountSheet();};$('gate').addEventListener('click',ev=>{const b=ev.target.closest('button');if(!b)return;ac();SFX.tap();if(b.hasAttribute('data-wsol'))connectSol(+b.dataset.wsol);else if(b.hasAttribute('data-wdemo'))demoWallet();});
addEventListener('keydown',e=>{if(e.key==='Escape'){hide();$('reveal').classList.remove('on');}});
function intro(){const S3=[['Buy creatures','Every creature you own earns SOL every day.','Shop'],['Collect more creatures','Every creature earns. More creatures means a higher rate for all of them, up to 2.5% a day with 4 or more.','Creatures'],['Collect when you like','Earnings keep building until you tap the gold coin. They go to your Pocket, which you can spend in the game or withdraw.','Collect']];let i=0;const el=$('intro');const draw=()=>{el.innerHTML='<div><div class="dots">'+S3.map((_,k)=>'<i class="'+(k===i?'on':'')+'"></i>').join('')+'</div><h2>'+S3[i][0]+'</h2><p>'+S3[i][1]+'</p><button class="btn gold">'+(i<2?'Next':'Start playing')+'</button></div>';el.querySelector('button').onclick=()=>{ac();SFX.tap();if(++i>2){el.classList.remove('on');st.intro=1;save();}else draw();};};draw();el.classList.add('on');}
// tap creatures
const v=new THREE.Vector3();const scr=(p,dy)=>{v.set(p.x,p.y+dy,p.z).project(C);return [(v.x*.5+.5)*cv.clientWidth,(-v.y*.5+.5)*cv.clientHeight];};
cv.addEventListener('pointerdown',e=>{ac();if(open||document.body.classList.contains('gate'))return;let best=null,bd=70;actors.forEach(a=>{const [x,y]=scr(a.g.position,SP[a.m.sp].h*.9);const d=Math.hypot(x-e.clientX,y-e.clientY);if(d<bd){bd=d;best=a;}});
if(best){SFX.open();best.busy=1;play(best,'jump');monSheet(best.m.u);}});
// tags
const tagEl=[];const placed=[];function tag(i,html,x,y,cls){if(i===0)placed.length=0;x=Math.max(76,Math.min(cv.clientWidth-76,x));for(let k=0;k<5;k++){if(placed.some(p=>Math.abs(p[0]-x)<150&&Math.abs(p[1]-y)<30))y-=30;else break;}placed.push([x,y]);let t=tagEl[i];if(!t){t=document.createElement('div');$('tags').appendChild(t);tagEl[i]=t;}if(t._h!==html){t.innerHTML=html;t._h=html;}t.className=cls||'';t.style.left=x+'px';t.style.top=y+'px';t.style.display='block';}
// loop
const camP=new THREE.Vector3(0,5,14),camL=new THREE.Vector3(0,1,-1);const clock=new THREE.Clock();let T=0,uiT=0,saveT=0,eggT=0;
function step(){const rdt=clock.getDelta(),dt=Math.min(.05,rdt);T+=dt;wind.value=T;
{const now=Date.now();accrue((now-lastAcc)/1000);lastAcc=now;}
const zf=Math.max(1,Math.pow(1.25/C.aspect,.7));
v.set(Math.sin(T*.12)*1.2,4.6*zf,13.5*zf);camP.lerp(v,1-Math.pow(.002,dt));v.set(0,1.1,-1);camL.lerp(v,1-Math.pow(.002,dt));
C.position.copy(camP);C.lookAt(camL);
let ti=0;const sh=open||$('reveal').classList.contains('on')||document.body.classList.contains('gate');
actors.forEach(a=>{const g=a.g,s=SP[a.m.sp];a.mx.update(dt);const sg=stage(a.m);g.scale.setScalar([1,1.18,1.36,1.6][sg]);if(sg&&a.sg!==sg){if(a.ring)S.remove(a.ring);a.ring=new THREE.Mesh(new THREE.RingGeometry(.75,1,40),new THREE.MeshBasicMaterial({color:SCOL[sg],transparent:true,opacity:.85,side:THREE.DoubleSide}));a.ring.rotation.x=-Math.PI/2;S.add(a.ring);a.sg=sg;}if(a.ring){a.ring.position.set(g.position.x,.05,g.position.z);a.ring.scale.setScalar(g.scale.x*(1+Math.sin(T*3)*.05));a.ring.rotation.z=T*.6;}
if(a.busy>0){a.busy-=dt;if(a.busy<=0)play(a,'idle');}else{a.wait-=dt;const dx=a.tgt[0]-g.position.x,dz=a.tgt[1]-g.position.z,d=Math.hypot(dx,dz);
if(d>.08&&a.wait<=0){play(a,'walk');const sp=1.1*dt;g.position.x+=dx/d*Math.min(d,sp);g.position.z+=dz/d*Math.min(d,sp);let da=Math.atan2(dx,dz)-g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));g.rotation.y+=da*Math.min(1,dt*8);}
else{play(a,'idle');let da=Math.atan2(camP.x-g.position.x,camP.z-g.position.z)-g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));g.rotation.y+=da*Math.min(1,dt*4);if(a.wait<=0){a.tgt=spot();a.wait=3+Math.random()*6;}}}
g.position.y=s.fly?1.3+Math.sin(T*2+a.m.u)*.15:0;
if(!sh){const [x,y]=scr(g.position,s.h*1.25*g.scale.x+.3);tag(ti++,esc(s.name)+' <i>+'+fmt(daily(a.m))+'</i>',x,y);}});
for(let i=ti;i<tagEl.length;i++)tagEl[i].style.display='none';
clouds.forEach(c=>{c.position.x+=dt*.5;if(c.position.x>140)c.position.x=-140;});
for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t+=dt;if(f.t<0)continue;f.v.y-=13*dt;f.m.position.addScaledVector(f.v,dt);f.m.rotation.x+=dt*10;f.m.rotation.z+=dt*7;if(f.t>1.3){S.remove(f.m);fx.splice(i,1);}}
shownBal+=(st.bal-shownBal)*Math.min(1,dt*6);if(Math.abs(st.bal-shownBal)<.00005)shownBal=st.bal;$('bal').textContent=shownBal>=1e6?(shownBal/1e6).toFixed(2)+'M SOL':fmt(shownBal);
uiT+=dt;if(uiT>.2){uiT=0;$('pend').textContent=st.auto?'on':fmt(st.pend,st.pend<10?3:2);$('bCol').classList.toggle('ready',st.pend>=.0005&&!st.auto);paint();}
saveT+=dt;if(saveT>5){saveT=0;save();}
R.render(S,C);requestAnimationFrame(step);}
// boot
(async()=>{try{prog(8,'Growing the meadow…');await loadNat(['CommonTree_1','CommonTree_3','CommonTree_5','Bush_Common_Flowers','Bush_Common','Rock_Medium_1','Rock_Medium_2','Flower_3_Group','Flower_4_Group','Grass_Common_Short','Grass_Wispy_Short','Mushroom_Common','Clover_1','Grass_Common_Tall','Grass_Wispy_Tall']);buildWorld();
prog(20,'Waking up your creatures…');await loadMons();
syncActors();rs();addEventListener('resize',rs);paint();prog(100);$('load').remove();step();window.__ready=1;window.__por=portraits;window.__live=LIVE;window.__dbg={get st(){return st},buy,monSheet,shopSheet,accountSheet,walletSheet,collect,reinvest,orbSheet};
if(st.wallet&&st.wallet.kind!=='sol'&&st.wallet.kind!=='demo')st.wallet=null;renderGate();(async()=>{const w=st.wallet;if(!w||w.kind!=='sol')return;const L=solWallets(),x=L.find(x=>x.name===w.name)||L[0];if(!x){setWallet(null);return;}try{const r=await x.p.connect({onlyIfTrusted:true});const pk=(r&&r.publicKey)||x.p.publicKey;if(!pk)throw 0;prov=x.p;watch(prov);if(pk.toString()!==w.addr)setWallet(Object.assign({},w,{addr:pk.toString(),bal:null}));else if(LIVE)liveSync().catch(e=>console.log(e));readBal();}catch(e){setWallet(null);}})();setInterval(readBal,30000);if(gated()){}else if(!st.intro&&(location.hash!=='#test')){intro();}else if(st.pend>.0005)toast('Your creatures earned '+fmt(st.pend,2)+' while you were away');
}catch(err){$('lt').textContent='Something went wrong loading the game.';console.log('ERR',err);window.__err=String(err&&err.stack||err);}})();
}
