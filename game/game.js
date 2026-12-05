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
{id:'flower',rar:'Common',type:'Grass',col:'#ff8fb8',blurb:'Starts as a tiny bud and opens up as it grows.',forms:[['Bud','Bud',.95],['Bloom','Bloom',1.25],['Blossom','Blossom',1.5]]},
{id:'bomb',rar:'Common',type:'Blast',col:'#6f7fa8',blurb:'Fizzes with excitement every time you collect.',forms:[['Bomb','Bomb',1],['SnowBomb','Snow Bomb',1.25],['PoisonBomb','Poison Bomb',1.45]]},
{id:'fairy',rar:'Rare',type:'Sun',col:'#ffc83a',blurb:'Soaks up sunshine all day and turns it into SOL.',forms:[['SunBlossom','Sun Blossom',1],['SunflowerFairy','Sunflower Fairy',1.3],['SunfloraPixie','Sunflora Pixie',1.5]]},
{id:'crab',rar:'Rare',type:'Water',col:'#f0685a',blurb:'Hides in its shell until it is ready to be king.',forms:[['Shell','Shell',.9],['Spike','Spike',1.2],['HermitKing','Hermit King',1.6]]},
{id:'wolf',rar:'Epic',type:'Forest',col:'#7c8db5',blurb:'A loyal pup that grows up to lead the pack.',forms:[['WolfPup','Wolf Pup',1],['Wolf','Wolf',1.35],['Werewolf','Werewolf',1.75]]},
{id:'snake',rar:'Epic',type:'Poison',col:'#8fd14f',blurb:'Quiet, patient, and always coiled around your earnings.',forms:[['Snakelet','Snakelet',.9],['Snake','Snake',1.25],['SnakeNaga','Snake Naga',1.75]]},
{id:'dragon',rar:'Legendary',type:'Fire',col:'#ff7a2f',blurb:'A spark today, an inferno one day.',forms:[['DragonSpark','Dragon Spark',1.05],['DragonFire','Dragon Fire',1.45],['DragonInferno','Dragon Inferno',1.9]]},
// Pack 03. New lines go at the end: a creature's place in this list is its number in the program.
{id:'dog',rar:'Common',type:'Loyal',col:'#e0a866',blurb:'Happiest when you come back to collect.',forms:[['DogPup','Dog Pup',.95],['DogBark','Dog Bark',1.25],['DogBowwow','Dog Bowwow',1.6]]},
{id:'mole',rar:'Common',type:'Earth',col:'#b08a6a',blurb:'Digs up a little something every day.',forms:[['Burrow','Burrow',.9],['MoleRat','Mole Rat',1.2],['MoleRatKing','Mole Rat King',1.55]]},
{id:'cactus',rar:'Common',type:'Desert',col:'#5fc46a',blurb:'Stores sunshine all day and grows a little prickly.',forms:[['Cacti','Cacti',.9],['Cactus','Cactus',1.25],['CactusBoss','Cactus Boss',1.65]]},
{id:'cat',rar:'Rare',type:'Electric',col:'#ffd84a',blurb:'Full of spark and always first to the coins.',forms:[['CatMeow','Cat Meow',.95],['CatLightning','Cat Lightning',1.25],['CatBolt','Cat Bolt',1.55]]},
// Four of the original creatures, kept by request. Each has one model (an older FBX file), so its later forms are the same
// body with a new colour, add-ons (crest, spikes, horns or crown) and a glowing aura. `move` gives each its own way of moving.
{id:'peeper',rar:'Common',type:'Sky',col:'#f2c230',old:1,move:'waddle',blurb:'Small, loud, and first up every morning.',forms:[['Chicken','Peeper',1],['Chicken','Peepwing',1.2,{por:'Chicken2',hue:28,sat:3.2,deco:'crest',acc:'#ff5a1f'}],['Chicken','Stormbeak',1.45,{por:'Chicken3',hue:200,sat:3,deco:'crest',acc:'#ffe14a',big:1,aura:'#7fd0ff',glow:'#4ab0ff'}]]},
{id:'snapper',rar:'Common',type:'Water',col:'#f0685a',old:1,move:'scuttle',blurb:'Collects shiny things and never lets go of a coin.',forms:[['Crab','Snapper',1],['Crab','Pincher',1.2,{por:'Crab2',hue:185,sat:2.6,deco:'spikes',acc:'#fff2d0'}],['Crab','King Snapper',1.45,{por:'Crab3',hue:350,sat:3.4,deco:'crown',aura:'#ffd35a'}]]},
{id:'nocta',rar:'Epic',type:'Spirit',col:'#6a6f8a',old:1,fly:1,move:'fly',blurb:'Keeps watch over your team all night.',forms:[['Bat','Nocta',1.1],['Bat','Noctwing',1.3,{por:'Bat2',hue:265,sat:2.4,deco:'horns',acc:'#ffd35a',dy:.05}],['Bat','Nightlord',1.55,{por:'Bat3',hue:285,sat:3.2,deco:'crown',big:1,aura:'#b07aff',glow:'#b07aff',dy:.05}]]},
{id:'skully',rar:'Legendary',type:'Spirit',col:'#d9cf9a',old:1,move:'float',blurb:'Ancient, cheerful, and impossible to scare.',forms:[['Skull','Skully',1.35],['Skull','Skullord',1.55,{por:'Skull2',hue:125,sat:2.2,deco:'horns',acc:'#1f2a24',glow:'#6aff8a'}],['Skull','Skull King',1.8,{por:'Skull3',hue:275,sat:1.6,deco:'crown',glow:'#c08aff',aura:'#b06aff'}]]}];
SPECIES.forEach(s=>{s.name=s.forms[0][1];});
const SP=Object.fromEntries(SPECIES.map(s=>[s.id,s]));
const RAR={Common:{col:'#8fe0a0'},Rare:{col:'#8cc4ff'},Epic:{col:'#cfa6ff'},Legendary:{col:'#ffd35a'}};
const PRICE={Common:.1,Rare:1,Epic:3,Legendary:10};const worth=r=>PRICE[r];
// LIVE: a program address is set, so the game uses the real Solana program instead of pretend SOL.
const LIVE=!!CONFIG.programId,KEY=LIVE?'pv19live':'pv19';
const HOLD=21,SELLFEE=.05; // days a stake is locked; the fee on withdrawing. Both are fixed in the program
const SPEED=LIVE?1:600,MAXSHOW=4; // the demo clock runs 600 times fast; the meadow shows the 4 most powerful creatures
const GDAY=86400000/SPEED; // one game day, in real milliseconds
const def=()=>({bal:0,wal:25,earned:0,pend:0,next:10,mons:[{u:1,sp:'flower',dep:.1,lv:1,on:true,xp:0,at:Date.now()-31*GDAY},{u:2,sp:'crab',dep:1,lv:1,on:true,xp:0,at:Date.now()-12*GDAY}],seen:{flower:1,crab:1},t:Date.now()});
let st;try{st=JSON.parse(localStorage.getItem(KEY))}catch(e){}
if(!st||!st.mons)st=def();
st.mons=st.mons.filter(m=>SP[m.sp]); // drop creatures that are no longer in the game
if(!LIVE&&st.wal==null){st.wal=st.bal;st.bal=0;}
st.mons.forEach(m=>{m.on=m.dep>0;}); // no team to pick: every creature with power earns // older saves had one demo balance: it becomes the demo wallet
if(LIVE)st=Object.assign(def(),{bal:0,mons:[],seen:{},pend:0,earned:0,auto:false},{wallet:st.wallet||null,intro:st.intro||0});
const save=()=>{st.mons.forEach(m=>{m.on=m.dep>0;});st.t=Date.now();try{localStorage.setItem(KEY,JSON.stringify(LIVE?{wallet:st.wallet,intro:st.intro,mons:[],t:st.t}:st))}catch(e){}};
const counts=m=>m.dep>0&&m.dep>=(m.base!=null?m.base:PRICE[SP[m.sp].rar])-1e-9,rateCount=()=>Math.max(st.mons.filter(counts).length,st.mons.some(m=>m.dep>0)?1:0); // below the price it was bought at a creature still earns but does not count
const TIER=[0,.005,.01,.015,.025],teamRate=(n=rateCount())=>TIER[Math.min(4,n)],daily=m=>m.on?m.dep*teamRate():0,totalDaily=()=>st.mons.reduce((s,m)=>s+daily(m),0);
const lvOf=m=>Math.max(1,Math.floor(m.dep/priceOf(SP[m.sp])+1e-6));
// Evolution: a creature changes form at 5x and 20x the price it was bought at. Looks only; earnings do not change.
const EVO=[5,20],baseOf=m=>m.base!=null?m.base:priceOf(SP[m.sp]);
const formOf=m=>Math.min(SP[m.sp].forms.length-1,m.dep>=EVO[1]*baseOf(m)-1e-9?2:m.dep>=EVO[0]*baseOf(m)-1e-9?1:0),nextEvo=m=>{const f=formOf(m);return f<SP[m.sp].forms.length-1?EVO[f]*baseOf(m):null;};
const F=(id,f)=>{const x=SP[id].forms[f];return {file:x[0],name:x[1],h:x[2],look:x[3]||null,pic:(x[3]&&x[3].por)||x[0]};},monName=m=>F(m.sp,formOf(m)).name,por=(id,f=0)=>'por/'+F(id,f).pic+'.png';
// Each buy or power-up is its own stake ("part") locked for HOLD days. `at` is when its lock started;
// every stake runs its own timer from the moment it was made.
const lotsOf=m=>{if(!m.lots)m.lots=m.dep>0?[{a:m.dep,at:m.at||Date.now()}]:[];return m.lots;},isReady=l=>Date.now()-l.at>=HOLD*GDAY,daysLeft=l=>Math.max(1,Math.ceil(HOLD-(Date.now()-l.at)/GDAY));
const readyAmt=m=>lotsOf(m).filter(isReady).reduce((x,l)=>x+l.a,0),nextLot=m=>lotsOf(m).filter(l=>!isReady(l)).sort((a,b)=>a.at-b.at)[0]||null;
const addLot=(m,x)=>{lotsOf(m).push({a:x,at:Date.now()});m.dep+=x;m.at=Date.now();m.lv=lvOf(m);};
const growLots=(m,x)=>{const L=lotsOf(m),tot=L.reduce((y,l)=>y+l.a,0);if(tot<=0)return;L.forEach(l=>{l.a+=x*l.a/tot;});m.dep+=x;m.lv=lvOf(m);}; // reinvest: each stake gets back what it earned, dates unchanged
const funds=()=>st.bal+(st.wal||0),pay=p=>{const f=Math.min(st.bal,p);st.bal-=f;st.wal=(st.wal||0)-(p-f);}; // Pocket first, then the wallet
function unlock(m){const x=readyAmt(m);if(x<=0)return 0;m.lots=lotsOf(m).filter(l=>!isReady(l));m.dep=Math.max(0,m.dep-x);if(m.dep<1e-9){m.dep=0;m.on=false;}m.lv=lvOf(m);st.bal+=x;return x;}
const MAX_LOTS=32; // the program's limit on separate stakes in one creature
function upgrade(m,n,amt){const p=amt!=null?amt:priceOf(SP[m.sp])*n;if(funds()<p){toast('Not enough SOL in your Pocket and wallet');return false;}if(lotsOf(m).length>=MAX_LOTS){toast(SP[m.sp].name+' already holds '+MAX_LOTS+' separate stakes. Unlock one first.');return false;}if(LIVE){const id=m.sp,sid=spIdx(id);liveDo(()=>[chain.ix.addValue(me(),sid,lam(p),Math.min(liveInfo.balLam,lam(p)),myRef())],()=>{SFX.up();const n2=st.mons.find(x=>x.sp===id);toast((n2?monName(n2):SP[id].name)+' powered up to '+fmt(n2?n2.dep:0,0)+'. What you added unlocks in '+HOLD+' days.');if(open==='mon'&&n2)monSheet(n2.u);else if(open==='shop')shopSheet();},'wallet');return false;}const f0=formOf(m),was0=m.dep<=0;pay(p);addLot(m,p);if(was0){m.on=true;if(typeof syncActors==='function')syncActors();}save();paint();SFX.up();const a=actors.find(a=>a.m===m);if(a){a.busy=2;play(a,'dance');}if(formOf(m)>f0)evoToast(m,f0);else toast(monName(m)+' powered up to '+fmt(m.dep,0)+'. What you added unlocks in '+HOLD+' days.');return true;}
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
// Creature models: one file per form (a GLB, base64 in a .txt), with its texture and, for some, a glow texture.
const BASE={},loading={},GLL=new GLTFLoader(),GLOW=new Set(['Bud','Bomb','DragonInferno','PoisonBomb','SnakeNaga','Snake','Snakelet','Werewolf','DogPup','DogBark','DogBowwow','CactusBoss','CatMeow','CatLightning','CatBolt']); // forms that have a glow texture (mon/<Form>_em.png)
function loadForm(id,f){const key=id+':'+f;if(BASE[key])return Promise.resolve();if(loading[key])return loading[key];
return loading[key]=loadFormOnce(id,f,key).catch(e=>{delete loading[key];throw e;});} // a failed load is forgotten so it is tried again later
function loadFormOnce(id,f,key){const fm=F(id,f),TL=new THREE.TextureLoader();
if(SP[id].old&&f>0)return loadForm(id,0).then(()=>{const B=BASE[id+':0'],r=fm.h/F(id,0).h;BASE[key]=Object.assign({},B,{k:B.k*r,y0:B.y0*r,top:B.top*r,look:fm.look,h:fm.h});});
const tex=n=>TL.loadAsync('mon/'+n+'.png').then(t=>{t.colorSpace=THREE.SRGBColorSpace;return t;});
const old=SP[id].old,parse=txt=>old?(o=>({scene:o,animations:o.animations.map(c=>{const n=c.clone(),k=[['idle',/Idle$/],['walk',/Walk$/],['jump',/Jump$/],['happy',/Dance$/]].find(([,re])=>re.test(c.name));if(k)n.name=k[0];else if(/Flying$/.test(c.name))n.name='idle';return n;})}))(new FBXLoader().parse(b64(txt).buffer,'mon/'))
:new Promise((res,rej)=>GLL.parse(b64(txt).buffer,'',res,rej));
return Promise.all([fetch('mon/'+fm.file+'.txt').then(r=>{if(!r.ok)throw new Error('Could not load '+fm.file);return r.text();}),tex(fm.file),GLOW.has(fm.file)?tex(fm.file+'_em'):null])
.then(([txt,map,em])=>Promise.resolve(parse(txt)).then(g=>[g,map,em])).then(([g,map,em])=>{const o=g.scene;
const skin=new THREE.MeshStandardMaterial({map,roughness:.7,emissive:'#ffffff',emissiveMap:em||map,emissiveIntensity:em?.9:.12}),glass=new THREE.MeshPhysicalMaterial({color:'#b8ffb0',transparent:true,opacity:.45,roughness:.05,clearcoat:1});
o.traverse(m=>{if(m.isMesh){m.material=/glass/i.test(m.name)?glass:skin;m.castShadow=true;m.frustumCulled=false;}});o.updateMatrixWorld(true);
const clip=n=>g.animations.find(a=>a.name===n),idle=clip('idle')||g.animations[0],box=()=>{o.traverse(m=>{if(m.isSkinnedMesh)m.boundingBox=null;});o.updateMatrixWorld(true);return new THREE.Box3().setFromObject(o);};
// Measure in the idle pose: flying forms hover well above where they rest, so size them as they look in play and keep a small hover.
const rest=box(),mx=new THREE.AnimationMixer(o);mx.clipAction(idle).play();mx.update(.3);const b=box();mx.stopAllAction();mx.uncacheRoot(o);
const k=fm.h*1.25/(b.max.y-b.min.y),y0=-b.min.y*k+Math.min(.45,Math.max(0,(b.min.y-rest.min.y)*k));
BASE[key]={o,k,y0,top:y0+b.max.y*k,h:fm.h,look:fm.look,clips:{idle,walk:clip('walk')||idle,jump:clip('jump')||clip('happy')||idle,dance:clip('happy')||clip('jump')||idle}};});}
const loadMon=id=>loadForm(id,0);
async function loadMons(){const keys=[...new Set(st.mons.map(m=>m.sp+':'+formOf(m)))];let n=0;await Promise.all(keys.map(k=>{const [id,f]=k.split(':');return loadForm(id,+f).catch(e=>console.log('model not loaded',k,e)).then(()=>prog(30+Math.round(++n/keys.length*60)));}));}
function makeMon(key){const B=BASE[key],inner=SkeletonUtils.clone(B.o);inner.scale.multiplyScalar(B.k);inner.position.y=B.y0;const g=new THREE.Group(),pv=new THREE.Group();pv.add(inner);g.add(pv);const mx=new THREE.AnimationMixer(inner);const acts={};for(const k in B.clips)if(B.clips[k])acts[k]=mx.clipAction(B.clips[k]);
const a={g,pv,mx,acts,cur:null};if(B.look)dress(a,inner,B);return a;}
// The look of an evolved original creature: tinted skin, an add-on that rides on top of its head, and an aura at its feet.
const GOLD=new THREE.MeshStandardMaterial({color:'#ffcf3a',metalness:.8,roughness:.25,emissive:'#7a4a00',emissiveIntensity:.35});
function dress(a,inner,B){const L=B.look,u=B.h/1.2;
inner.traverse(m=>{if(m.isMesh){const t=recolour(m.material.map,L);m.material=m.material.clone();m.material.map=t;m.material.emissiveMap=t;if(L.glow){m.material.emissive=new THREE.Color(L.glow);m.material.emissiveIntensity=.3;}}});
const d=new THREE.Group(),acc=new THREE.MeshStandardMaterial({color:L.acc||'#ffd35a',roughness:.5}),cone=(r,h,mat,x,y,z,rx=0,rz=0)=>{const c=new THREE.Mesh(new THREE.ConeGeometry(r,h,10),mat);c.position.set(x,y+h/2,z);c.rotation.set(rx,0,rz);c.castShadow=true;d.add(c);};
if(L.deco==='crest')[-1,0,1].forEach(i=>cone(.06,.26+(i?0:.08),acc,i*.07,-.04,-.02*Math.abs(i),-.25,-i*.45));
if(L.deco==='horns')[-1,1].forEach(i=>cone(.06,.3,acc,i*.16,-.08,0,-.2,-i*.55));
if(L.deco==='spikes')[-2,-1,0,1,2].forEach(i=>cone(.05,.18,acc,i*.1,-.06,-.04,-.3,-i*.3));
if(L.deco==='crown'){const ring=new THREE.Mesh(new THREE.CylinderGeometry(.2,.22,.12,20,1,true),GOLD);ring.position.y=.02;ring.material.side=THREE.DoubleSide;d.add(ring);for(let i=0;i<5;i++){const t=i/5*Math.PI*2;cone(.045,.13,GOLD,Math.sin(t)*.2,.06,Math.cos(t)*.2);}const gem=new THREE.Mesh(new THREE.OctahedronGeometry(.045),new THREE.MeshStandardMaterial({color:'#ff3a7a',emissive:'#ff3a7a',emissiveIntensity:.6}));gem.position.set(0,.09,.21);d.add(gem);}
d.scale.setScalar(u*1.6*(L.big?1.3:1));a.g.add(d);a.deco=d;a.look=L;a.head=inner.getObjectByName('Head3_end')||inner.getObjectByName('Head3');
if(L.aura){const au=new THREE.Group(),c=new THREE.Color(L.aura);const disc=new THREE.Mesh(new THREE.CircleGeometry(.7*u,40),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.28,depthWrite:false}));disc.rotation.x=-Math.PI/2;disc.position.y=.04;au.add(disc);
const ring=new THREE.Mesh(new THREE.TorusGeometry(.62*u,.025,8,48),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.8}));ring.rotation.x=-Math.PI/2;ring.position.y=.05;au.add(ring);
for(let i=0;i<6;i++){const sp=new THREE.Mesh(new THREE.OctahedronGeometry(.05),new THREE.MeshBasicMaterial({color:c}));sp.userData.i=i;au.add(sp);}a.g.add(au);a.aura=au;}
placeDeco(a,0);}
const _hv=new THREE.Vector3(),RECOL={};
// Recolour a texture to a new hue while keeping its shading (sepia first so even grey textures take the colour).
function recolour(map,L){const k=map.uuid+L.hue+':'+L.sat;if(RECOL[k])return RECOL[k];const im=map.image,c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d');
x.filter='sepia(1) saturate('+L.sat+') hue-rotate('+(L.hue-38)+'deg)';x.drawImage(im,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.flipY=map.flipY;return RECOL[k]=t;}
function placeDeco(a,t){if(a.deco&&a.head){a.g.updateMatrixWorld(true);a.head.getWorldPosition(_hv);a.g.worldToLocal(_hv);a.deco.position.copy(_hv);a.deco.position.y+=((a.look&&a.look.dy)||-.2)*a.deco.scale.x;}
if(a.aura){a.aura.position.y=-a.g.position.y;a.aura.children.forEach(c=>{if(c.userData.i==null)return;const k=c.userData.i/6*Math.PI*2+t*1.2;c.position.set(Math.cos(k)*.6,.3+Math.sin(t*2+c.userData.i)*.25+.25,Math.sin(k)*.6);c.rotation.y=t*3;});a.aura.children[1].rotation.z=t*.6;}}
function play(a,name,fade=.25){const n=a.acts[name];if(!n||a.cur===n)return;n.reset().fadeIn(fade).play();if(a.cur)a.cur.fadeOut(fade);a.cur=n;}
async function drawPortraits(){const c=document.createElement('canvas');c.width=c.height=320;const r=new THREE.WebGLRenderer({canvas:c,antialias:true,alpha:true,preserveDrawingBuffer:true});r.setClearColor(0,0);r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.15;
const ps=new THREE.Scene();ps.add(new THREE.HemisphereLight('#fff','#b0a890',1.9));const d=new THREE.DirectionalLight('#fff',2.2);d.position.set(3,5,6);ps.add(d);const cam=new THREE.PerspectiveCamera(28,1,.1,80),out={};
for(const s of SPECIES)for(let f=0;f<s.forms.length;f++){await loadForm(s.id,f);const a=makeMon(s.id+':'+f);play(a,'idle',0);a.mx.update(.4);a.g.rotation.y=.4;ps.add(a.g);a.g.updateMatrixWorld(true);placeDeco(a,.8);
a.g.traverse(m=>{if(m.isSkinnedMesh)m.boundingBox=null;});const b=new THREE.Box3().setFromObject(a.g),ctr=b.getCenter(new THREE.Vector3()),sz=b.getSize(new THREE.Vector3()),R=Math.max(sz.y,sz.x*.95)*.62;cam.position.set(ctr.x,ctr.y+R*.25,ctr.z+R/Math.tan(14*Math.PI/180));cam.lookAt(ctr);r.render(ps,cam);out[F(s.id,f).pic]=c.toDataURL();ps.remove(a.g);}
r.dispose();return out;}
// actors on island
const actors=[];
const spot=()=>{for(let i=0;i<60;i++){const a=Math.random()*6.283,r=Math.sqrt(Math.random())*(IR-1.4),x=Math.cos(a)*r,z=Math.sin(a)*r;if(free(x,z,.4)&&!actors.some(a=>Math.hypot(a.tgt[0]-x,a.tgt[1]-z)<1.8))return [x,z];}return [0,2];};
function syncActors(){const want=st.mons.filter(m=>m.on).sort((a,b)=>b.dep-a.dep).slice(0,MAXSHOW);
for(let i=actors.length-1;i>=0;i--)if(!want.includes(actors[i].m)){S.remove(actors[i].g);actors.splice(i,1);}
want.forEach(m=>{if(actors.some(a=>a.m===m))return;const f=formOf(m),key=m.sp+':'+f;if(!BASE[key]){loadForm(m.sp,f).then(syncActors,e=>console.log(e));return;}const a=makeMon(key);a.m=m;a.f=f;const [x,z]=spot();a.g.position.set(x,0,z);a.g.rotation.y=Math.random()*6;a.tgt=[x,z];a.wait=1+Math.random()*3;a.busy=0;S.add(a.g);play(a,'idle',0);actors.push(a);});}
let evoSaid='';
function evoToast(m,f0){const k=m.u+':'+formOf(m);if(evoSaid===k)return;evoSaid=k;toast(F(m.sp,f0).name+' evolved into '+monName(m)+'!');}
function evolve(a,f){const n=makeMon(a.m.sp+':'+f),old=a.g,f0=a.f;n.g.position.copy(old.position);n.g.rotation.y=old.rotation.y;S.remove(old);S.add(n.g);Object.assign(a,{g:n.g,pv:n.pv,mx:n.mx,acts:n.acts,deco:n.deco||null,head:n.head||null,aura:n.aura||null,cur:null,f,evo:0,pop:f>f0?1:0,busy:2.4});play(a,'dance',0);if(f>f0){evoFx(n.g.position);SFX.hatch();evoToast(a.m,f0);}}
// fx
const fx=[],coinG=new THREE.CylinderGeometry(.13,.13,.04,18),coinM=new THREE.MeshStandardMaterial({color:'#ffd84a',metalness:.85,roughness:.25,emissive:'#7a5200',emissiveIntensity:.35});
const sparkG=new THREE.OctahedronGeometry(.1),sparkM=new THREE.MeshBasicMaterial({color:'#fff4a8'});
function evoFx(p){for(let i=0;i<24;i++){const c=new THREE.Mesh(sparkG,sparkM),a=Math.random()*6.283,v=2+Math.random()*2.5;c.position.set(p.x,.9,p.z);S.add(c);fx.push({m:c,v:new THREE.Vector3(Math.cos(a)*v,4+Math.random()*4,Math.sin(a)*v),t:-i*.012});}
const r=new THREE.Mesh(new THREE.RingGeometry(.55,.85,48),new THREE.MeshBasicMaterial({color:'#fff3a0',transparent:true,side:THREE.DoubleSide}));r.rotation.x=-Math.PI/2;r.position.set(p.x,.06,p.z);S.add(r);fx.push({m:r,ring:1,t:0});}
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
s.config.tiersBps.forEach((b,i)=>TIER[i+1]=b/1e4);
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
function show(html,kind){sheet.innerHTML=html;sheet.classList.toggle('wide',kind==='shop');sheet.classList.add('on');shade.classList.add('on');sheet.scrollTop=0;open=kind;fitSheet();sheet.querySelectorAll('img').forEach(i=>{if(!i.complete)i.addEventListener('load',fitSheet,{once:true});});}
// On wider screens the card is centred and scaled down until it fits the screen height, so it never needs scrolling.
function fitSheet(){if(innerWidth<700){sheet.style.removeProperty('--fit');return;}sheet.style.setProperty('--fit',1);const h=sheet.scrollHeight;sheet.style.setProperty('--fit',Math.max(.5,Math.min(1,innerHeight*.94/h)).toFixed(3));}
addEventListener('resize',()=>{if(open)fitSheet();});sheet.addEventListener('toggle',fitSheet,true);if(window.ResizeObserver)new ResizeObserver(()=>{if(open)fitSheet();}).observe(sheet);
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
function monList(){backTo=null;const row=m=>{const s=SP[m.sp];return '<button class="row" data-mon="'+m.u+'" style="--c:'+s.col+'"><span class="pt"><img alt="" src="'+por(m.sp,formOf(m))+'"></span><span><b>'+esc(monName(m))+'</b><small>'+s.rar+' · '+fmt(m.dep,0)+'</small></span><span class="y'+(m.on?'':' off')+'">'+(m.on?'+'+fmt(daily(m))+'<i>a day</i>':m.dep>0?'Resting':'Empty')+(m.dep>0&&!counts(m)?'<i class="rdy">Not counting</i>':'')+(readyAmt(m)>0?'<i class="rdy">Ready to unlock</i>':'')+'</span></button>';};
const all=st.mons.slice().sort((a,b)=>b.dep-a.dep),has=RARS.filter(r=>all.some(m=>SP[m.sp].rar===r));if(listTab!=='All'&&!has.includes(listTab))listTab='All';
const shown=listTab==='All'?all:all.filter(m=>SP[m.sp].rar===listTab),keep=sheet.scrollTop,was=open==='list';
// "All" is grouped under rarity headings; a rarity tab shows just that group
const body=listTab==='All'&&has.length>1?has.map(r=>'<p class="lab grp" style="--tc:'+RAR[r].col+'">'+r+'</p>'+all.filter(m=>SP[m.sp].rar===r).map(row).join('')).join(''):shown.map(row).join('');
show(head('Your creatures','Every creature with power earns. More creatures means a higher rate for all of them.')+bonusBox()+'<p class="lab">'+all.length+' creature'+(all.length===1?'':'s')+' · '+all.filter(counts).length+' counting toward your rate</p>'+(has.length>1?tabs('data-ltab',listTab,[['All','All',all.length],...has.map(r=>[r,r,all.filter(m=>SP[m.sp].rar===r).length])]):'')+body,'list');if(was)sheet.scrollTop=keep;}
let curMon=null;
function monSheet(u){const m=st.mons.find(x=>x.u===u);if(!m)return;curMon=u;backTo='list';const s=SP[m.sp],n=rateCount(),pr=priceOf(s);
const fo=formOf(m),ne=nextEvo(m),evo=s.forms.length<2?'':'<div class="evo">'+[0,1,2].map(i=>'<div class="'+(i===fo?'on':i>fo?'later':'')+'"><img alt="" src="'+por(m.sp,i)+'"><b>'+esc(F(m.sp,i).name)+'</b><small>'+(i===fo?'Now':i?'At '+fmt(EVO[i-1]*baseOf(m),0):'Start')+'</small></div>').join('<i>›</i>')+'</div>';
show(head(monName(m),esc(s.blurb))+'<div class="hero" style="--c:'+s.col+'"><div class="pt"><img alt="'+esc(monName(m))+'" src="'+por(m.sp,fo)+'"></div><div><div>'+tg(s.rar,RAR[s.rar].col)+' '+tg(s.type,'#e9e6f7')+' '+tg(m.on?'Earning':m.dep>0?'Resting':'Empty',m.on?'#bff0c8':'#e3e0f1')+'</div><div style="font-weight:900;font-size:26px;margin-top:8px">Power '+fmt(m.dep,0)+'</div><small style="color:var(--sub);font-weight:700">'+(ne?'Evolves into '+esc(F(m.sp,fo+1).name)+' at '+fmt(ne,0)+' power':s.forms.length<2?'Does not evolve':'Fully evolved')+'</small></div></div>'+evo
+'<div class="dep"><small style="color:var(--sub);font-weight:800">'+(m.on?'EARNING':'EMPTY · POWER IT UP TO EARN')+'</small><div style="display:flex;justify-content:space-between;align-items:baseline;gap:10px;flex-wrap:wrap"><span class="big e">+'+fmt(daily(m))+'</span><span style="font-weight:800;color:var(--sub)">a day'+(m.on?' · your rate is '+(+(teamRate()*100).toFixed(2))+'%':'')+'</span></div>'+(!counts(m)?'<p class="warn">'+(m.dep>0?'This creature has less power than its shop price ('+fmt(m.base!=null?m.base:pr,0)+'). It still earns, but it is not counted when working out your rate. ':'It has no power, so it is not earning. ')+'Add '+fmt((m.base!=null?m.base:pr)-m.dep,0)+' or more and it counts again.</p>':'')+'</div>'
+lockBox(m)+'<div class="dep"><small style="color:var(--sub);font-weight:800">POWER UP</small><div class="steps" style="grid-template-columns:1fr 1fr;margin-top:8px"><button class="btn gold" data-up="1" '+(funds()<pr?'disabled':'')+'>Add '+fmt(pr,0)+'</button><button class="btn gold" data-up="10" '+(funds()<pr*10?'disabled':'')+'>Add '+fmt(pr*10,0)+'</button></div><div style="display:flex;gap:8px;margin-top:8px"><input id="upAmt" type="number" inputmode="decimal" min="0" step="any" placeholder="Other amount in SOL" style="flex:1;min-width:0;padding:14px 16px;border-radius:16px;border:2px solid #d9d6f0;background:#fff;font:inherit;font-weight:700;font-size:16px;color:#14112a"><button class="btn" data-upx style="width:auto;padding:0 22px;margin:0">Add</button></div><p class="fine" style="margin-top:8px">Adds to this creature’s power so it earns more. What you add is locked for '+HOLD+' days from today. It does not change when your earlier amounts unlock.</p></div>'
,'mon');}
function shopSheet(){const own=id=>st.mons.filter(m=>m.sp===id).length;show(head('Creature shop',(RF()||wantRef())?'A friend invited you. You get the full power you pay for, and the game pays them a share.':'What you pay becomes the creature’s power, locked for '+HOLD+' days. More power earns more.')+tabs('data-stab',shopTab,RARS.map(r=>[r,r,fmt(priceOf(SPECIES.find(x=>x.rar===r)),0)]))+'<div class="cards">'+SPECIES.filter(s=>s.rar===shopTab).map(s=>{const n=own(s.id),p=priceOf(s);return '<div class="cc" style="--c:'+s.col+'"><div class="art"><img alt="'+esc(s.name)+'" src="'+por(s.id)+'"><span class="rib" style="background:'+RAR[s.rar].col+'">'+s.rar+'</span>'+(n?'<span class="own">Owned · '+fmt(st.mons.find(m=>m.sp===s.id).dep,0)+'</span>':'')+'</div><div class="cb"><b>'+esc(s.name)+'</b><small>'+(s.forms.length<2?'Original creature · does not evolve':'Evolves into '+esc(s.forms[1][1])+' and '+esc(s.forms[2][1]))+'</small><button class="btn gold" data-buy="'+s.id+'" '+(funds()<p?'disabled':'')+'>'+(n?'Add '+fmt(p,0):'Buy · '+fmt(p,0))+'</button></div></div>';}).join('')+'</div><p class="fine">Paid from your Pocket first, then your wallet. You can power up a creature you own as many times as you like.</p>','shop');}
let buying=false;async function buy(id){const sp=SP[id],p=priceOf(sp);const ex=st.mons.find(m=>m.sp===id);if(ex){if(upgrade(ex,1))shopSheet();return;}if(funds()<p){toast('Not enough SOL in your Pocket and wallet');return;}if(LIVE){const sid=spIdx(id),fresh=!st.seen[id];liveDo(()=>[chain.ix.buy(me(),sid,Math.min(liveInfo.balLam,lam(p)),myRef())],()=>{const m=st.mons.find(x=>x.sp===id);if(!m)return;hide();SFX.hatch();const a=actors.find(a=>a.m===m);if(a){a.busy=2.5;play(a,'dance');}reveal(sp,m,fresh);},'wallet');return;}
if(buying)return;buying=true;toast(sp.name+' is on its way…');try{await loadMon(id);}catch(e){console.log('model not loaded',id,e);/* buy anyway: the creature shows once its model loads */}buying=false;pay(p);const fresh=!st.seen[id];st.seen[id]=1;const m={u:st.next++,sp:id,dep:0,lv:1,on:false,xp:0,at:Date.now(),lots:[]};addLot(m,worth(sp.rar));st.mons.push(m);save();paint();hide();SFX.hatch();syncActors();const a=actors.find(a=>a.m===m);if(a){a.busy=2.5;play(a,'dance');}
reveal(sp,m,fresh);}
function reveal(sp,m,fresh){const id=sp.id;const rv=$('reveal');rv.style.setProperty('--c',sp.col);$('rImg').src=por(id,formOf(m));$('rImg').alt=monName(m);$('rName').textContent=monName(m);$('rSub').textContent='Your '+rateCount()+' creature'+(rateCount()===1?'':'s')+' now earn '+(+(teamRate()*100).toFixed(2))+'% a day.';$('rGo').textContent='See '+monName(m);$('rGo').onclick=()=>{rv.classList.remove('on');monSheet(m.u);};rv.classList.add('on');}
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
function helpSheet(){show(head('How it works','Five simple rules')+'<div class="help"><div><b>1. Buy and power up</b>What you pay for a creature becomes its power. You can power it up with any amount, any time. Each payment is locked for '+HOLD+' days from the day you make it.</div><div><b>2. Every creature earns every day</b>The more creatures you own, the higher the rate for all of them: 0.5% of their power a day with 1 creature, 1% with 2, 1.5% with 3 and 2.5% with 4 or more. A creature counts while its power is at least its shop price.</div><div><b>3. Collect or reinvest</b>Tap the gold coin to collect earnings into your Pocket, or tap Reinvest to feed them back into your creatures so they earn more. Reinvesting never changes your unlock dates.'+(LIVE?'':' You can turn on auto reinvest in the menu.')+'</div><div><b>4. Unlock after '+HOLD+' days</b>When a payment has been in for '+HOLD+' days it is ready. Unlock it and it moves to your Pocket. Until you do, it keeps earning.</div><div><b>5. Withdraw</b>Your Pocket can be spent in the game for free, or withdrawn to your wallet. Withdrawing has a 5% fee, the only fee in the game.</div><p class="fine">'+(LIVE?'Earnings are paid from the rewards pool, so they depend on that pool being funded.':'Demo SOL, not real. The clock runs fast here: a day takes about two and a half minutes.')+'</p>','help');}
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
cv.addEventListener('pointerdown',e=>{ac();if(open||document.body.classList.contains('gate'))return;let best=null,bd=70;actors.forEach(a=>{const [x,y]=scr(a.g.position,BASE[a.m.sp+':'+a.f].top*.7);const d=Math.hypot(x-e.clientX,y-e.clientY);if(d<bd){bd=d;best=a;}});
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
actors.forEach(a=>{{const f=formOf(a.m);if(f!==a.f&&!a.evo&&!(a.retryAt>Date.now())){a.evo=1;loadForm(a.m.sp,f).then(()=>evolve(a,f),()=>{a.evo=0;a.retryAt=Date.now()+1e4;});}}const g=a.g,fm=F(a.m.sp,a.f);a.mx.update(dt);
if(a.pop>0){a.pop=Math.max(0,a.pop-dt*1.6);g.scale.setScalar(1+Math.sin((1-a.pop)*Math.PI)*.3);}else g.scale.setScalar(1);
if(a.busy>0){a.busy-=dt;if(a.busy<=0)play(a,'idle');}else{a.wait-=dt;const dx=a.tgt[0]-g.position.x,dz=a.tgt[1]-g.position.z,d=Math.hypot(dx,dz);
const mv=SP[a.m.sp].move;a.moving=false;
if(d>.08&&a.wait<=0){a.moving=true;play(a,mv?'idle':'walk');const sp=1.1*dt*({scuttle:1.5,fly:1.6,float:.7}[mv]||1);g.position.x+=dx/d*Math.min(d,sp);g.position.z+=dz/d*Math.min(d,sp);let da=Math.atan2(dx,dz)+(mv==='scuttle'?Math.PI/2:0)-g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));g.rotation.y+=da*Math.min(1,dt*8);}
else{play(a,'idle');let da=Math.atan2(camP.x-g.position.x,camP.z-g.position.z)-g.rotation.y;da=Math.atan2(Math.sin(da),Math.cos(da));g.rotation.y+=da*Math.min(1,dt*4);if(a.wait<=0){a.tgt=spot();a.wait=3+Math.random()*6;}}}
{const mv=SP[a.m.sp].move,p=a.pv,m=a.moving,e=(o,k,v)=>{o[k]+=(v-o[k])*Math.min(1,dt*8);};
if(mv==='waddle'){e(p.rotation,'z',m?Math.sin(T*11)*.22:0);e(p.position,'y',m?Math.abs(Math.sin(T*11))*.08:0);}  // side-to-side waddle
if(mv==='scuttle'){e(p.rotation,'z',m?Math.sin(T*24)*.07:0);e(p.position,'y',m?Math.abs(Math.sin(T*24))*.035:0);}  // quick sideways scuttle
if(mv==='fly'){e(p.rotation,'z',m?Math.sin(T*1.7)*.3:0);e(p.rotation,'x',m?.28:0);}  // banks and leans into its flight
if(mv==='float'){p.rotation.y=Math.sin(T*.8+a.m.u)*.35;p.rotation.z=Math.sin(T*1.3)*.08;}  // drifts with a slow sway
g.position.y=mv==='fly'?1.1+Math.sin(T*2+a.m.u)*(m?.3:.15):mv==='float'?.3+Math.sin(T*1.6+a.m.u)*.1:SP[a.m.sp].fly?.9+Math.sin(T*2+a.m.u)*.15:0;placeDeco(a,T);}
if(!sh){const [x,y]=scr(g.position,BASE[a.m.sp+':'+a.f].top*g.scale.x+.3);tag(ti++,esc(fm.name)+' <i>+'+fmt(daily(a.m))+'</i>',x,y);}});
for(let i=ti;i<tagEl.length;i++)tagEl[i].style.display='none';
clouds.forEach(c=>{c.position.x+=dt*.5;if(c.position.x>140)c.position.x=-140;});
for(let i=fx.length-1;i>=0;i--){const f=fx[i];if(f.ring){f.t+=dt;f.m.scale.setScalar(1+f.t*4);f.m.material.opacity=Math.max(0,1-f.t/.9);if(f.t>.9){S.remove(f.m);f.m.geometry.dispose();f.m.material.dispose();fx.splice(i,1);}continue;}f.t+=dt;if(f.t<0)continue;f.v.y-=13*dt;f.m.position.addScaledVector(f.v,dt);f.m.rotation.x+=dt*10;f.m.rotation.z+=dt*7;if(f.t>1.3){S.remove(f.m);fx.splice(i,1);}}
shownBal+=(st.bal-shownBal)*Math.min(1,dt*6);if(Math.abs(st.bal-shownBal)<.00005)shownBal=st.bal;$('bal').textContent=shownBal>=1e6?(shownBal/1e6).toFixed(2)+'M SOL':fmt(shownBal);
uiT+=dt;if(uiT>.2){uiT=0;if(open)fitSheet();$('pend').textContent=st.auto?'on':fmt(st.pend,st.pend<10?3:2);$('bCol').classList.toggle('ready',st.pend>=.0005&&!st.auto);paint();}
saveT+=dt;if(saveT>5){saveT=0;save();}
R.render(S,C);requestAnimationFrame(step);}
// boot
(async()=>{try{prog(8,'Growing the meadow…');await loadNat(['CommonTree_1','CommonTree_3','CommonTree_5','Bush_Common_Flowers','Bush_Common','Rock_Medium_1','Rock_Medium_2','Flower_3_Group','Flower_4_Group','Grass_Common_Short','Grass_Wispy_Short','Mushroom_Common','Clover_1','Grass_Common_Tall','Grass_Wispy_Tall']);buildWorld();
prog(20,'Waking up your creatures…');await loadMons();
syncActors();rs();addEventListener('resize',rs);paint();prog(100);$('load').remove();step();window.__ready=1;window.__drawPortraits=drawPortraits;window.__live=LIVE;window.__dbg={get st(){return st},buy,monSheet,shopSheet,accountSheet,walletSheet,collect,reinvest,orbSheet};
if(st.wallet&&st.wallet.kind!=='sol'&&st.wallet.kind!=='demo')st.wallet=null;renderGate();(async()=>{const w=st.wallet;if(!w||w.kind!=='sol')return;const L=solWallets(),x=L.find(x=>x.name===w.name)||L[0];if(!x){setWallet(null);return;}try{const r=await x.p.connect({onlyIfTrusted:true});const pk=(r&&r.publicKey)||x.p.publicKey;if(!pk)throw 0;prov=x.p;watch(prov);if(pk.toString()!==w.addr)setWallet(Object.assign({},w,{addr:pk.toString(),bal:null}));else if(LIVE)liveSync().catch(e=>console.log(e));readBal();}catch(e){setWallet(null);}})();setInterval(readBal,30000);if(gated()){}else if(!st.intro&&(location.hash!=='#test')){intro();}else if(st.pend>.0005)toast('Your creatures earned '+fmt(st.pend,2)+' while you were away');
}catch(err){$('lt').textContent='Something went wrong loading the game.';console.log('ERR',err);window.__err=String(err&&err.stack||err);}})();
}
