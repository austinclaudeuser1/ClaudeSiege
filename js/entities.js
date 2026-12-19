// entities.js: Soldier models, player + bot entities, player rifle, effects, spawning.
// ---------- shared soldier model (bots) ----------
const gm=new THREE.MeshLambertMaterial({color:0x2b2e31}),gm2=new THREE.MeshLambertMaterial({color:0x4a4136});
const skin=new THREE.MeshLambertMaterial({color:0xc69c7a});
// the two squads. US: olive drab, tan webbing, round helmet. German: field grey, black leather, flared helmet with a rim
const TEAMS={us:{name:'US',uni:0x6b6a3a,vest:0xb39a66,helm:0x44502c,boot:0x6e4a2c,band:0x2f7bd7,names:['Miller','Reyes','Doyle','Kowalski','Carter']},
 de:{name:'GERMAN',uni:0x5d6b70,vest:0x1d1f1e,helm:0x30363a,boot:0x121212,band:0xd7262f,names:['Weber','Fischer','Braun','Vogel','Koch']}};
// AK-74 models (models/*.glb): 'full' is the detailed one (your gun, and any teammate you spectate), 'simple' is for bots. The box rifle shows until the file loads (or if it can't)
// the AK files point +Z (muzzle) so the model is turned 180 degrees; that puts its muzzle exactly where the game expects it (-Z)
const AK={full:{url:'models/ak74.glb',obj:null,wait:[]},simple:{url:'models/ak74_simple.glb',obj:null,wait:[]}};
// the AK's plastic parts (handguard, mag, grip) are painted almost black, which the game's simple lighting turns into flat black blobs: lift the shadows (steel barely changes)
const liftedMaps=new Map();function liftDark(t){if(!t||!t.image)return t;if(liftedMaps.has(t))return liftedMaps.get(t);try{const im=t.image,c=document.createElement('canvas');c.width=im.width;c.height=im.height;const g=c.getContext('2d');g.drawImage(im,0,0);const d=g.getImageData(0,0,c.width,c.height),a=d.data,lut=new Uint8ClampedArray(256).map((_,x)=>22+x*.8+(x<80?(80-x)*.4:0));for(let i=0;i<a.length;i+=4){a[i]=lut[a[i]];a[i+1]=lut[a[i+1]];a[i+2]=lut[a[i+2]]}g.putImageData(d,0,0);t.image=c;t.needsUpdate=true}catch(e){console.warn('texture lift failed',e)}liftedMaps.set(t,t);return t}
// 9mm pistol models, same full/simple split. The files point the muzzle at -X (grip at +X, ~2.4 units long): turned 90 degrees so the muzzle faces -Z, scaled to ~20 cm
const PST={full:{url:'models/9mm_pistol.glb',obj:null,wait:[]},simple:{url:'models/9mm_pistol_simple.glb',obj:null,wait:[]}};
if(THREE.GLTFLoader)for(const T of[AK,PST])for(const kind in T){const k=T[kind];new THREE.GLTFLoader().load(k.url,gl=>{gl.scene.traverse(o=>{if(o.isMesh)o.material=new THREE.MeshLambertMaterial({map:liftDark(o.material.map),side:o.material.side})});k.obj=gl.scene;k.wait.splice(0).forEach(f=>f())},undefined,err=>console.warn('gun model failed',kind,err))}
function usePistol(g,kind){const k=PST[kind],put=()=>{const m=k.obj.clone(true);m.scale.setScalar(.085);m.rotation.y=-Math.PI/2;m.position.set(0,-.018,-.192);m.traverse(o=>{if(o.isMesh)o.castShadow=kind=='simple'});
 g.userData.short.children.forEach(c=>c.visible=false);g.userData.short.add(m)};k.obj?put():k.wait.push(put)}
function useAK(g,kind){const k=AK[kind],put=()=>{const m=k.obj.clone(true);m.scale.setScalar(1.1);m.rotation.y=Math.PI;m.position.set(0,-.242,-.3);m.traverse(o=>{if(o.isMesh)o.castShadow=kind=='simple'});
 g.userData.long.children.forEach(c=>c.visible=false);g.userData.long.add(m);
 // the detailed model has a separate stock: hide it while aiming so it can't clip into the view (the simplified bot model is one mesh, so it keeps a dummy)
 const st=new THREE.Object3D(),parts=[];m.traverse(o=>{if(o.isMesh&&/^stock/i.test(o.name))parts.push(o)});
 if(parts.length)Object.defineProperty(st,'visible',{get:()=>parts[0].visible,set:v=>parts.forEach(o=>o.visible=v)});
 g.userData.stock=st};k.obj?put():k.wait.push(put)}
// one holder carries both weapon models; setGun shows the equipped one
function rifle(kind='simple'){const g=new THREE.Group(),long=new THREE.Group(),short=new THREE.Group();g.add(long,short);short.visible=false;g.userData.long=long;g.userData.short=short;
 [[.05,.065,.26,0,.012,-.17,gm],[.044,.13,.065,0,-.08,-.07,gm2],[.006,.02,.01,-.012,.054,-.06,gm],[.006,.02,.01,.012,.054,-.06,gm],[.008,.022,.01,0,.054,-.28,gm]].forEach(([w,h,d,x,y,z,m])=>{const p=new THREE.Mesh(box(w,h,d),m);p.position.set(x,y,z);p.castShadow=true;short.add(p)});
 [[.07,.09,.5,0,0,-.25,gm],[.05,.15,.07,0,-.1,-.12,gm],[.06,.11,.18,0,-.02,.08,gm2],[.03,.03,.28,0,.01,-.62,gm],[.05,.13,.06,0,-.11,-.32,gm],[.05,.012,.1,0,.052,-.06,gm],[.006,.026,.01,-.014,.064,-.06,gm],[.006,.026,.01,.014,.064,-.06,gm],[.01,.03,.012,0,.06,-.7,gm],[.03,.012,.02,0,.045,-.7,gm]]
 .forEach(([w,h,d,x,y,z,m])=>{const p=new THREE.Mesh(box(w,h,d),m);p.position.set(x,y,z);p.castShadow=true;long.add(p);if(m===gm2)g.userData.stock=p});const mz=new THREE.Object3D();mz.position.z=-.78;g.add(mz);g.userData.muzzle=mz;
 const f=new THREE.Mesh(new THREE.ConeGeometry(.06,.22,6),new THREE.MeshBasicMaterial({color:0xffd36b,fog:false}));f.rotation.x=Math.PI/2;f.position.z=-.88;f.visible=false;g.add(f);g.userData.flash=f;useAK(g,kind);usePistol(g,kind);return g}
function setGun(g,w){const p=w=='pistol';g.userData.long.visible=!p;g.userData.short.visible=p;g.userData.muzzle.position.z=p?-.3:-.78;g.userData.flash.position.z=p?-.4:-.88}
function makeSoldier(ent){
 const T_=TEAMS[ent.team],mat=c=>new THREE.MeshLambertMaterial({color:c}),uni=mat(T_.uni),band=mat(T_.band),helm=mat(T_.helm),vest=mat(T_.vest),boot=mat(T_.boot);
 const g=new THREE.Group(),rig=new THREE.Group();g.add(rig);S.add(g);
 const mk=(w,h,d,m,x,y,z,parent,hit,side)=>{const p=new THREE.Mesh(box(w,h,d),m);p.position.set(x,y,z);p.castShadow=true;parent.add(p);if(hit){p.userData={hit,side,ent};ent.parts.push(p)}return p};
 const knees=[];const legs=[-.13,.13].map((x,i)=>{const s=i?'R':'L',l=new THREE.Group(),n=new THREE.Group();l.position.set(x,.85,0);rig.add(l);n.position.y=-.39;l.add(n);knees.push(n);
  mk(.2,.39,.24,uni,0,-.195,0,l,'l',s);mk(.2,.37,.24,uni,0,-.175,0,n,'l',s);mk(.22,.12,.3,boot,0,-.41,-.03,n,'l',s);return l});
 const up=new THREE.Group();up.position.y=.85;rig.add(up);mk(.5,.62,.3,uni,0,.32,0,up,'b');mk(.54,.46,.34,vest,0,.36,0,up,'b');
 const aim=new THREE.Group();aim.position.y=.6;up.add(aim);
 const neck=new THREE.Group();neck.position.y=.13;aim.add(neck);mk(.24,.26,.26,skin,0,.13,0,neck,'h');if(ent.team=='us'){mk(.31,.11,.33,helm,0,.28,.01,neck,'h');mk(.23,.07,.25,helm,0,.36,.01,neck,'h')}
 else{mk(.3,.15,.31,helm,0,.3,.01,neck,'h');mk(.36,.04,.37,helm,0,.23,.01,neck,'h');mk(.35,.12,.12,helm,0,.2,.14,neck,'h')}
 // arms reaching to the rifle
 // each arm: shoulder pivot at the back end, elbow halfway
 const arm=(x,y,z,len,rx,ry,s)=>{const sh=new THREE.Group(),el=new THREE.Group();sh.rotation.set(rx,ry,0);sh.position.set(0,0,len/2).applyEuler(sh.rotation).add(new THREE.Vector3(x,y,z));aim.add(sh);
  el.position.z=-len/2;sh.add(el);mk(.13,.13,len/2,uni,0,0,-len/4,sh,'a',s);mk(.13,.13,len/2,uni,0,0,-len/4,el,'a',s);return{sh,el,rx,ry}};
 const arms=[arm(-.1,-.1,-.27,.5,.15,.55,'L'),arm(.24,-.12,-.16,.42,.25,-.35,'R')];
 const bd=mk(.15,.06,.15,band,.27,-.05,-.04,aim);aim.updateMatrixWorld(true);arms[1].sh.attach(bd);
 const gun=rifle(ent.isPlayer?'full':'simple');gun.position.set(.11,-.12,-.2);aim.add(gun);
 Object.assign(ent,{g,rig,legs,knees,up,aim,neck,arms,gun})}
// ---------- entities ----------
const ALL=[];
function newEnt(name,isPlayer,team){const e={name,isPlayer,team,slot:0,pos:new THREE.Vector3(),vy:0,yaw:0,pitch:0,hp:100,wpn:'rifle',ammo:0,mags:0,other:{wpn:'pistol',ammo:0,mags:0},swapT:0,reloading:0,cd:0,stance:'stand',eye:CFG.eye.stand,crouch:0,prone:0,
 kills:0,deaths:0,alive:false,respawnT:0,regen:0,parts:[],moving:false,bob:0,recoil:0,det:new Map(),target:null,react:0,err:new THREE.Vector2(),
 stanceT:0,slideT:0,slideDir:new THREE.Vector2(),flipT:0,flipFrom:0,supine:false,sup:0,bodyYaw:0,stuck:0,alert:0,heard:null,skill:.75+Math.random()*.45,scan:0};ALL.push(e);return e}
const P=newEnt('You',true,'us');
// player uses the same soldier model as the bots (head, arms and rifle hidden in first person)
makeSoldier(P);P.aim.visible=false;
// fill both squads with bots; the player takes one US place
for(const team in TEAMS)for(let i=team==P.team?1:0;i<CFG.teamSize;i++){const b=newEnt(TEAMS[team].names[i],false,team);b.slot=i;makeSoldier(b)}
const BOTS=ALL.filter(e=>!e.isPlayer);
// ---------- player weapon ----------
const gun=rifle('full');// gun poses in camera space: hip, aim (the front post sits centred in the rear notch = the neutral sight picture; eye ~8.5cm behind the rear sight, backed off ALONG the sight line (only ADSPOS.z changes) so that alignment never moves; ADSLEAN = head tilt in radians while aimed, negative leans toward the right shoulder; no roll or sideways offset; the sight line rises ~12 degrees above the bore, so the gun is pitched down by that much in view; the gun's pivot is behind the camera on purpose), sprint (lowered, muzzle dropped and angled out). POS = offset, ROT = extra rotation x/y/z in radians (x<0 drops the muzzle, y<0 turns it right)
const GUNPOS=new THREE.Vector3(.2,-.2,-.3),GUNROT=new THREE.Vector3(-.1,-.1,0);const ADSPOS=new THREE.Vector3(0,.0092,.1778),ADSROT=new THREE.Vector3(-.1985,0,0),ADSLEAN=-.035;const SPRPOS=new THREE.Vector3(.17,-.19,-.3),SPRROT=new THREE.Vector3(-.45,-.1,.15);gun.position.copy(GUNPOS);cam.add(gun);gun.traverse(o=>o.castShadow=false);
// pistol poses (hip / aim / same sprint): its sights run parallel to the bore (no pitch-down like the rifle) and the rear sight sits ~26 cm in front of the eye
const PGUNPOS=new THREE.Vector3(.15,-.15,-.2),PGUNROT=new THREE.Vector3(-.05,-.06,0),PADSPOS=new THREE.Vector3(0,-.0492,-.14),PADSROT=new THREE.Vector3(0,0,0);
const flashL=new THREE.PointLight(0xffb34d,0,6);gun.add(flashL);flashL.position.z=-.85;
// ---------- effects ----------
const fx=[];
function tracer(a,b,col=0xffe08a){const g=new THREE.BufferGeometry().setFromPoints([a,b]);const l=new THREE.Line(g,new THREE.LineBasicMaterial({color:col,transparent:true,opacity:.85,fog:false}));S.add(l);fx.push({o:l,t:.06,max:.06})}
const SMOKEGEO=new THREE.BoxGeometry(1,1,1);
// grey smoke drifting out of the muzzle after a shot (skipped when far from the camera)
function smoke(p,dir,big){if(p.distanceTo(cam.position)>70)return;for(let i=0;i<2;i++){const m=new THREE.Mesh(SMOKEGEO,new THREE.MeshBasicMaterial({color:0xcfcfcf,transparent:true,depthWrite:false,opacity:.3}));m.scale.setScalar((big?.07:.05)*(.8+Math.random()*.5));m.position.copy(p);S.add(m);
 fx.push({o:m,keep:true,t:1.1,max:1.1,a:big?.4:.3,g:-.25,s:1.7,v:new THREE.Vector3((Math.random()-.5)*.25,.2+Math.random()*.2,(Math.random()-.5)*.25).addScaledVector(dir,.7+Math.random()*.7)})}}
function puff(p,col,n=7,sz=.06){for(let i=0;i<n;i++){const m=new THREE.Mesh(box(sz,sz,sz),new THREE.MeshBasicMaterial({color:col,transparent:true}));m.position.copy(p);S.add(m);fx.push({o:m,t:.5,v:new THREE.Vector3(Math.random()-.5,Math.random()*1.2,Math.random()-.5).multiplyScalar(3.5)})}}
// ---------- spawning ----------
function loadout(e){const W=CFG.weapons;e.wpn='rifle';e.ammo=W.rifle.mag;e.mags=W.rifle.spare;e.other={wpn:'pistol',ammo:W.pistol.mag,mags:W.pistol.spare};e.swapT=0;setGun(e.isPlayer?gun:e.gun,e.wpn)}
// US holds the north end of the map (behind its trench lines), the Germans the south end
const baseZ=team=>(team=='us'?-1:1)*(HZ-7);
function spawnPoint(team){let best=null,bs=-1;for(let k=0;k<60;k++){const p=new THREE.Vector3((rnd()*2-1)*38,0,baseZ(team)+(rnd()*2-1)*4);if(!isFree(p.x,p.z))continue;
 let m=1e9;for(const e of ALL)if(e.alive)m=Math.min(m,e.pos.distanceTo(p)*(e.team==team?4:1));m=Math.min(m,12)+Math.random();if(m>bs){bs=m;best=p}}return best||new THREE.Vector3(0,0,baseZ(team))}
function spawn(e){e.climb=null;e.vault=null;e.perch=null;e.alive=false;e.pos.copy(spawnPoint(e.team));e.vy=0;e.hp=100;loadout(e);e.reloading=0;e.stance='stand';e.alive=true;e.det.clear();e.target=null;e.alert=0;e.heard=null;e.recoil=0;e.cd=0;e.regen=0;
 e.yaw=Math.atan2(e.pos.x,e.pos.z);e.pitch=0;e.bodyYaw=e.yaw;e.slideT=0;e.flipT=0;if(e.isPlayer)aiming=false;e.supine=false;e.sup=0;e.crouch=e.prone=0;resetBrain(e);resetBody(e);clearWounds(e);if(e.g){e.g.visible=true;e.rig.rotation.set(0,0,0);e.legs.forEach(l=>l.rotation.set(0,0,0))}}
