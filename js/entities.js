// entities.js: Soldier models, player + bot entities, player rifle, effects, spawning.
// ---------- shared soldier model (bots) ----------
const gm=new THREE.MeshLambertMaterial({color:0x2b2e31}),gm2=new THREE.MeshLambertMaterial({color:0x4a4136});
const skin=new THREE.MeshLambertMaterial({color:0xc69c7a}),vest=new THREE.MeshLambertMaterial({color:0x2c2f26}),boot=new THREE.MeshLambertMaterial({color:0x222222});
const CAMO=[0x4b4f3a,0x5c5340,0x3e4a52,0x55503a,0x47533f,0x5a4a44,0x3f4440,0x605a48];
const BAND=[0xd7262f,0x2f7bd7,0xe0b020,0x9b3fd0,0x20b8a0,0xe06a20,0xe0e0e0,0x60c040];
// one holder carries both weapon models; setGun shows the equipped one
function rifle(){const g=new THREE.Group(),long=new THREE.Group(),short=new THREE.Group();g.add(long,short);short.visible=false;g.userData.long=long;g.userData.short=short;
 [[.05,.065,.26,0,.012,-.17,gm],[.044,.13,.065,0,-.08,-.07,gm2],[.006,.02,.01,-.012,.054,-.06,gm],[.006,.02,.01,.012,.054,-.06,gm],[.008,.022,.01,0,.054,-.28,gm]].forEach(([w,h,d,x,y,z,m])=>{const p=new THREE.Mesh(box(w,h,d),m);p.position.set(x,y,z);p.castShadow=true;short.add(p)});
 [[.07,.09,.5,0,0,-.25,gm],[.05,.15,.07,0,-.1,-.12,gm],[.06,.11,.18,0,-.02,.08,gm2],[.03,.03,.28,0,.01,-.62,gm],[.05,.13,.06,0,-.11,-.32,gm],[.05,.012,.1,0,.052,-.06,gm],[.006,.026,.01,-.014,.064,-.06,gm],[.006,.026,.01,.014,.064,-.06,gm],[.01,.03,.012,0,.06,-.7,gm],[.03,.012,.02,0,.045,-.7,gm]]
 .forEach(([w,h,d,x,y,z,m])=>{const p=new THREE.Mesh(box(w,h,d),m);p.position.set(x,y,z);p.castShadow=true;long.add(p);if(m===gm2)g.userData.stock=p});const mz=new THREE.Object3D();mz.position.z=-.78;g.add(mz);g.userData.muzzle=mz;
 const f=new THREE.Mesh(new THREE.ConeGeometry(.06,.22,6),new THREE.MeshBasicMaterial({color:0xffd36b,fog:false}));f.rotation.x=Math.PI/2;f.position.z=-.88;f.visible=false;g.add(f);g.userData.flash=f;return g}
function setGun(g,w){const p=w=='pistol';g.userData.long.visible=!p;g.userData.short.visible=p;g.userData.muzzle.position.z=p?-.31:-.78;g.userData.flash.position.z=p?-.41:-.88}
function makeSoldier(ent,i){
 const uni=new THREE.MeshLambertMaterial({color:CAMO[i%8]}),band=new THREE.MeshLambertMaterial({color:BAND[i%8]}),helm=new THREE.MeshLambertMaterial({color:CAMO[(i+3)%8]});
 const g=new THREE.Group(),rig=new THREE.Group();g.add(rig);S.add(g);
 const mk=(w,h,d,m,x,y,z,parent,hit,side)=>{const p=new THREE.Mesh(box(w,h,d),m);p.position.set(x,y,z);p.castShadow=true;parent.add(p);if(hit){p.userData={hit,side,ent};ent.parts.push(p)}return p};
 const knees=[];const legs=[-.13,.13].map((x,i)=>{const s=i?'R':'L',l=new THREE.Group(),n=new THREE.Group();l.position.set(x,.85,0);rig.add(l);n.position.y=-.39;l.add(n);knees.push(n);
  mk(.2,.39,.24,uni,0,-.195,0,l,'l',s);mk(.2,.37,.24,uni,0,-.175,0,n,'l',s);mk(.22,.12,.3,boot,0,-.41,-.03,n,'l',s);return l});
 const up=new THREE.Group();up.position.y=.85;rig.add(up);mk(.5,.62,.3,uni,0,.32,0,up,'b');mk(.54,.46,.34,vest,0,.36,0,up,'b');
 const aim=new THREE.Group();aim.position.y=.6;up.add(aim);
 const neck=new THREE.Group();neck.position.y=.13;aim.add(neck);mk(.24,.26,.26,skin,0,.13,0,neck,'h');mk(.3,.13,.31,helm,0,.29,.01,neck,'h');
 // arms reaching to the rifle
 // each arm: shoulder pivot at the back end, elbow halfway
 const arm=(x,y,z,len,rx,ry,s)=>{const sh=new THREE.Group(),el=new THREE.Group();sh.rotation.set(rx,ry,0);sh.position.set(0,0,len/2).applyEuler(sh.rotation).add(new THREE.Vector3(x,y,z));aim.add(sh);
  el.position.z=-len/2;sh.add(el);mk(.13,.13,len/2,uni,0,0,-len/4,sh,'a',s);mk(.13,.13,len/2,uni,0,0,-len/4,el,'a',s);return{sh,el,rx,ry}};
 const arms=[arm(-.1,-.1,-.27,.5,.15,.55,'L'),arm(.24,-.12,-.16,.42,.25,-.35,'R')];
 const bd=mk(.15,.06,.15,band,.27,-.05,-.04,aim);aim.updateMatrixWorld(true);arms[1].sh.attach(bd);
 const gun=rifle();gun.position.set(.11,-.12,-.2);aim.add(gun);
 Object.assign(ent,{g,rig,legs,knees,up,aim,neck,arms,gun})}
// ---------- entities ----------
const ALL=[];const NAMES=['Kestrel','Nomad','Dune','Hollis','Mako','Rourke','Vance','Sable'];
function newEnt(name,isPlayer){const e={name,isPlayer,pos:new THREE.Vector3(),vy:0,yaw:0,pitch:0,hp:100,wpn:'rifle',ammo:0,mags:0,other:{wpn:'pistol',ammo:0,mags:0},swapT:0,reloading:0,cd:0,stance:'stand',eye:CFG.eye.stand,crouch:0,prone:0,
 kills:0,deaths:0,alive:false,respawnT:0,regen:0,parts:[],moving:false,bob:0,recoil:0,det:new Map(),target:null,react:0,err:new THREE.Vector2(),
 stanceT:0,slideT:0,slideDir:new THREE.Vector2(),flipT:0,flipFrom:0,supine:false,sup:0,bodyYaw:0,stuck:0,alert:0,heard:null,skill:.75+Math.random()*.45,scan:0};ALL.push(e);return e}
const P=newEnt('You',true);
// player uses the same soldier model as the bots (head, arms and rifle hidden in first person)
makeSoldier(P,7);P.aim.visible=false;
for(let i=0;i<CFG.bots;i++){const b=newEnt(NAMES[i%8],false);makeSoldier(b,i)}
const BOTS=ALL.filter(e=>!e.isPlayer);
// ---------- player weapon ----------
const gun=rifle();const GUNPOS=new THREE.Vector3(.2,-.19,-.32);const ADSPOS=new THREE.Vector3(0,-.075,-.2);gun.position.copy(GUNPOS);cam.add(gun);gun.traverse(o=>o.castShadow=false);
const flashL=new THREE.PointLight(0xffb34d,0,6);gun.add(flashL);flashL.position.z=-.85;
// ---------- effects ----------
const fx=[];
function tracer(a,b,col=0xffe08a){const g=new THREE.BufferGeometry().setFromPoints([a,b]);const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:col,transparent:true,opacity:.85,fog:false}));S.add(l);fx.push({o:l,t:.06,max:.06})}
function puff(p,col,n=7,sz=.06){for(let i=0;i<n;i++){const m=new THREE.Mesh(box(sz,sz,sz),new THREE.MeshBasicMaterial({color:col,transparent:true}));m.position.copy(p);S.add(m);fx.push({o:m,t:.5,v:new THREE.Vector3(Math.random()-.5,Math.random()*1.2,Math.random()-.5).multiplyScalar(3.5)})}}
// ---------- spawning ----------
function loadout(e){const W=CFG.weapons;e.wpn='rifle';e.ammo=W.rifle.mag;e.mags=W.rifle.spare;e.other={wpn:'pistol',ammo:W.pistol.mag,mags:W.pistol.spare};e.swapT=0;setGun(e.isPlayer?gun:e.gun,e.wpn)}
function spawnPoint(){let best=null,bs=-1;for(let k=0;k<25;k++){const p=new THREE.Vector3((rnd()*2-1)*(H-6),0,(rnd()*2-1)*(H-6));let ok=true;
 for(const b of boxes)if(p.x>b.min.x-1.2&&p.x<b.max.x+1.2&&p.z>b.min.z-1.2&&p.z<b.max.z+1.2&&b.max.y>.2&&b.max.y<20){ok=false;break}if(!ok)continue;
 let m=1e9;for(const e of ALL)if(e.alive)m=Math.min(m,e.pos.distanceTo(p));if(m>bs){bs=m;best=p}}return best||new THREE.Vector3(0,0,-H+5)}
function spawn(e){e.vault=null;e.perch=null;e.perchT=3+Math.random()*10;e.pos.copy(spawnPoint());e.vy=0;e.hp=100;loadout(e);e.reloading=0;e.stance='stand';e.alive=true;e.det.clear();e.target=null;e.alert=0;e.heard=null;e.recoil=0;e.cd=0;e.regen=0;
 e.yaw=Math.atan2(e.pos.x,e.pos.z);e.pitch=0;e.bodyYaw=e.yaw;e.slideT=0;e.flipT=0;if(e.isPlayer)aiming=false;e.supine=false;e.sup=0;e.crouch=e.prone=0;resetBrain(e);resetBody(e);clearWounds(e);if(e.g){e.g.visible=true;e.rig.rotation.set(0,0,0);e.legs.forEach(l=>l.rotation.set(0,0,0))}}
