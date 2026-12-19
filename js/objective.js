// objective.js: The round objective. One team attacks, one defends (they swap every round). The supply crate, the bomb, the round clock.
const CRATE_L=1.75,CRATE_W=.875,ACT_TIME=5,ACT_REACH=1.7,BOMB_TIME=30,ROUND_TIME=300;
const ROUND={n:1,atk:'us',first:'us',time:ROUND_TIME,age:0,live:false};
const CRATE={alive:false,hp:0,max:1000,center:new THREE.Vector3(),y:0,box:new THREE.Box3(),reach:[]};
const BOMB={planted:false,t:0};
const defOf=()=>ROUND.atk=='us'?'de':'us';
// ---------- the crate ----------
{const wood=new THREE.MeshLambertMaterial({color:0x7a6234}),band=new THREE.MeshLambertMaterial({color:0x3b3a2a});
 const m=new THREE.Mesh(new THREE.BoxGeometry(CRATE_L,CRATE_W,CRATE_W),wood);m.castShadow=m.receiveShadow=true;
 for(const k of[-.32,.32]){const s=new THREE.Mesh(new THREE.BoxGeometry(.12,CRATE_W+.04,CRATE_W+.04),band);s.position.x=k*CRATE_L;m.add(s)}
 const lid=new THREE.Mesh(new THREE.BoxGeometry(CRATE_L*.5,.02,CRATE_W*.5),new THREE.MeshLambertMaterial({color:0xc9b36a}));lid.position.y=CRATE_W/2+.011;m.add(lid);
 // the bomb: a dark charge with a blinking red light, on top of the crate
 const bomb=new THREE.Group(),bb=new THREE.Mesh(new THREE.BoxGeometry(.5,.2,.3),new THREE.MeshLambertMaterial({color:0x22262a})),led=new THREE.Mesh(new THREE.BoxGeometry(.07,.07,.07),new THREE.MeshBasicMaterial({color:0xff2020}));
 led.position.set(.15,.14,0);bomb.add(bb,led);bomb.position.y=CRATE_W/2+.1;bomb.visible=false;m.add(bomb);m.visible=false;S.add(m);
 Object.assign(CRATE,{mesh:m,bomb,led})}
// the crate blocks movement and sight, like any other box. Boxes are indexed by 6m cell, so move it in and out of that index
function boxIndex(b,add){for(let j=bkz(b.min.z);j<=bkz(b.max.z);j++)for(let i=bkx(b.min.x);i<=bkx(b.max.x);i++){const a=bucket[i+j*BXN],k=a.indexOf(b);if(add&&k<0)a.push(b);else if(!add&&k>=0)a.splice(k,1)}}
function crateOff(){if(CRATE.mesh.visible||CRATE.indexed){boxIndex(CRATE.box,false);CRATE.indexed=false}const k=solids.indexOf(CRATE.mesh);if(k>=0)solids.splice(k,1)}
// somewhere in the defenders' base (behind or inside the rear trench), out of sight of the enemy half and tucked in a trench or behind cover
function pickCrateSpot(def){const sg=baseZ(def)<0?-1:1,probes=[[-35,0],[0,0],[35,0],[-20,-sg*30],[20,-sg*30],[0,-sg*45]];let best=null,bs=-1e9;
 for(let n=0;n<700;n++){const x=(Math.random()*2-1)*(HX-8),z=sg*(57+Math.random()*(HZ-6-57)),turn=Math.random()<.5,hx=turn?CRATE_W/2:CRATE_L/2,hz=turn?CRATE_L/2:CRATE_W/2;
  const L=free[0][cellOf(x,z)]?0:free[1][cellOf(x,z)]?1:-1;if(L<0)continue;
  const pts=[[x,z],[x-hx,z-hz],[x+hx,z-hz],[x-hx,z+hz],[x+hx,z+hz]];if(!pts.every(([a,b])=>isFree(a,b,L)))continue;
  const hs=pts.map(([a,b])=>terrainH(a,b)),y=Math.max(...hs);if(y-Math.min(...hs)>.15)continue;
  if(boxesNear(x-hx-.6,z-hz-.6,x+hx+.6,z+hz+.6).some(b=>b.max.y>y+.2&&b.min.y<y+1.5))continue;
  const c={x,y:y+CRATE_W/2,z};let hidden=0;for(const[px,pz]of probes)if(!los(px,1.7,pz,x,c.y,z))hidden++;
  const cover=coverSpots.some(s=>Math.hypot(s.x-x,s.z-z)<4),score=hidden*10+(L==1?6:0)+(cover?5:0)+Math.random()*6;
  if(score>bs){bs=score;best={x,z,y,turn,hx,hz,L}}}
 return best||{x:0,z:sg*70,y:terrainH(0,sg*70),turn:false,hx:CRATE_L/2,hz:CRATE_W/2,L:0}}
function placeCrate(){crateOff();const p=pickCrateSpot(defOf()),m=CRATE.mesh;
 m.position.set(p.x,p.y+CRATE_W/2,p.z);m.rotation.y=p.turn?Math.PI/2:0;m.visible=true;m.updateMatrixWorld(true);
 CRATE.box.min.set(p.x-p.hx,p.y,p.z-p.hz);CRATE.box.max.set(p.x+p.hx,p.y+CRATE_W,p.z+p.hz);boxIndex(CRATE.box,true);CRATE.indexed=true;solids.push(m);
 CRATE.center.set(p.x,p.y+CRATE_W/2,p.z);CRATE.y=p.y;CRATE.L=p.L;CRATE.hp=CRATE.max;CRATE.alive=true;
 CRATE.reach=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>({x:p.x+a*(p.hx+.85),z:p.z+b*(p.hz+.85),L:p.L})).filter(r=>isFree(r.x,r.z,p.L));
 if(!CRATE.reach.length)CRATE.reach=[{x:p.x,z:p.z+(p.hz+.9)*Math.sign(baseZ(defOf())),L:p.L}];
 BOMB.planted=false;BOMB.t=0;CRATE.bomb.visible=false}
function hitCrate(by){if(!CRATE.alive||by.team!=ROUND.atk||over)return;CRATE.hp-=10;
 if(CRATE.hp<=0){CRATE.hp=0;destroyCrate('Crate destroyed')}}
function destroyCrate(why){if(!CRATE.alive)return;CRATE.alive=false;crateOff();CRATE.mesh.visible=false;BOMB.planted=false;
 const c=CRATE.center;puff(c,0x7a6234,18,.12);puff(c,0x555555,14,.18);puff(c,0xff9a30,10,.15);if(!over)endRound(ROUND.atk,why)}
// ---------- plant / disarm ----------
// close enough to reach it: beside the crate, on the same level
function reachOf(e){const b=CRATE.box;if(!CRATE.alive)return false;const dx=Math.max(b.min.x-e.pos.x,0,e.pos.x-b.max.x),dz=Math.max(b.min.z-e.pos.z,0,e.pos.z-b.max.z);return Math.hypot(dx,dz)<=ACT_REACH&&Math.abs(e.pos.y-CRATE.y)<1.3}
// what this soldier could be doing at the crate right now: 'plant' (attackers) or 'disarm' (defenders, once it is ticking)
function actKind(e){if(!e.alive||over||!reachOf(e))return null;return e.team==ROUND.atk?(BOMB.planted?null:'plant'):(BOMB.planted?'disarm':null)}
function doAct(e,kind){if(!CRATE.alive||over)return;
 if(kind=='plant'&&!BOMB.planted){BOMB.planted=true;BOMB.t=0;CRATE.bomb.visible=true;toast(`BOMB PLANTED: ${BOMB_TIME}s`)}
 else if(kind=='disarm'&&BOMB.planted){BOMB.planted=false;CRATE.bomb.visible=false;toast('BOMB DISARMED');
  if(!ALL.some(x=>x.team==ROUND.atk&&x.alive))endRound(defOf(),'Bomb disarmed, attackers wiped out')}}
function toast(t){const el=$('toast');el.textContent=t;el.hidden=false;clearTimeout(toast.h);toast.h=setTimeout(()=>el.hidden=true,2800)}
// ---------- rounds ----------
// who attacks: random in round 1, then they swap every round
function setupRound(){ROUND.atk=ROUND.n==1?(ROUND.first=Math.random()<.5?'us':'de'):(ROUND.n%2?ROUND.first:(ROUND.first=='us'?'de':'us'));ROUND.time=ROUND_TIME;ROUND.age=0;placeCrate();ROUND.live=true}
function objStep(dt){if(!ROUND.live||over)return;ROUND.age+=dt;ROUND.time-=dt;
 if(BOMB.planted){BOMB.t+=dt;CRATE.led.visible=Math.floor(BOMB.t*(BOMB.t>22?6:2))%2==0;if(BOMB.t>=BOMB_TIME){destroyCrate('The bomb went off')}}
 for(const t of['us','de'])if(!over&&!ALL.some(x=>x.team==t&&x.alive)){if(t==ROUND.atk)endRound(defOf(),'Attackers wiped out');else endRound(ROUND.atk,'Defenders wiped out')} // safety net: any team with no one left loses the round
 if(!over&&ROUND.time<=0)endRound(defOf(),'Time ran out')}
