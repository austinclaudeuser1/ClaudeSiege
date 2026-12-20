// combat.js: Shared movement physics, shooting, damage, kills, match end, menus.
// ---------- shared movement ----------
// ---------- ladders ----------
// a climb is automatic: push into a ladder from the trench floor to go up, or walk at one from the lip above to go down.
// q runs 0..1 along the way up: step to the rungs, climb, then over the lip.
const CLIMB_TIME=2.4,CLIMB_TOP=.55;
function ladderStart(e,L,dir){e.climb={L,dir,t:0,x0:e.pos.x,z0:e.pos.z};e.stance='stand';e.supine=false;e.slideT=e.flipT=0;e.vy=0;e.moving=false;if(e.isPlayer)aiming=false;return true}
function tryLadder(e,wx,wz){const l=Math.hypot(wx,wz);if(l<.2||!e.alive||e.stance=='prone'||e.slideT>0||e.flipT>0||e.fallT>0)return false;wx/=l;wz/=l;
 const lay=layerOf(e);if(!e.isPlayer){const w=(e.path||[]).slice(0,3).concat(e.tailNext||[]);if(!w.some(q=>q.L===1-lay))return false} // bots only use a ladder when their route does
 for(const L of ladders){if(!L.ok||(!e.isPlayer&&e.ladT>0&&L===e.lastLad))continue; // no riding the same ladder straight back
  if(lay==1){if(e.pos.y<FL+.4&&Math.hypot(e.pos.x-L.bx,e.pos.z-L.bz)<.8&&-wx*L.nx-wz*L.nz>.4)return ladderStart(e,L,1)}
  else if(e.pos.y>-.3&&e.pos.y<.3&&Math.hypot(e.pos.x-L.tx,e.pos.z-L.tz)<.8&&wx*L.nx+wz*L.nz>.4)return ladderStart(e,L,-1)}
 return false}
function climbPos(L,q,out){const lerp=(a,b,k)=>a+(b-a)*k;
 if(q<.12){const k=q/.12;out.x=lerp(L.bx,L.cx,k);out.z=lerp(L.bz,L.cz,k);out.y=FL}
 else if(q<.88){const k=(q-.12)/.76;out.x=L.cx;out.z=L.cz;out.y=lerp(FL,CLIMB_TOP,k)}
 else{const k=(q-.88)/.12;out.x=lerp(L.cx,L.tx,k);out.z=lerp(L.cz,L.tz,k);out.y=lerp(CLIMB_TOP,0,k*k*(3-2*k))}return out}
const climbTmp={x:0,y:0,z:0};
function climbStep(e,dt){const c=e.climb;c.t+=dt;const s=Math.min(1,c.t/CLIMB_TIME),q=c.dir>0?s:1-s;climbPos(c.L,q,climbTmp);
 const f=Math.max(0,1-c.t/.25),L=c.L,a=c.dir>0?{x:L.bx,z:L.bz}:{x:L.tx,z:L.tz}; // blend in from wherever the climb started
 e.pos.set(climbTmp.x+(c.x0-a.x)*f*(c.dir>0?1:1),climbTmp.y,climbTmp.z+(c.z0-a.z)*f);e.vy=0;e.moving=false;e.bob=climbTmp.y*(Math.PI/.3);
 if(!e.isPlayer)e.yaw+=angWrap(Math.atan2(L.nx,L.nz)-e.yaw)*Math.min(1,dt*8); // face the wall
 if(s>=1){e.lastLad=L;e.ladT=4;e.climb=null;e.stance='stand';e.vy=0;e.pos.y=c.dir>0?0:FL}
 return 1}
function onGround(e){return e.vy==0&&e.pos.y<=groundAt(e.pos.x,e.pos.z,e.pos.y)+.01}
const gunOf=e=>CFG.weapons[e.wpn];
function reload(e){if(e.alive&&e.reloading<=0&&e.mags>0&&e.ammo<gunOf(e).mag){e.reloading=gunOf(e).reload;if(e.isPlayer)aiming=false}}
// holster the current weapon and draw the other; a half-done reload is lost
function swapWeapon(e){if(!e.alive||e.swapT>0)return;const o=e.other;e.other={wpn:e.wpn,ammo:e.ammo,mags:e.mags};e.wpn=o.wpn;e.ammo=o.ammo;e.mags=o.mags;e.reloading=0;e.recoil=0;e.swapT=CFG.swapTime;setGun(e.isPlayer?gun:e.gun,e.wpn)}
// empty magazine: reload, or draw the other weapon if there are no magazines left for this one
function dryCheck(e){if(!e.isPlayer&&!e.mags)e.mags=1; // bots never run completely dry
 if(e.ammo>0||e.reloading>0)return;if(e.mags>0)reload(e);else if(e.other.ammo>0||e.other.mags>0)swapWeapon(e)}
function jump(e){if(e.alive&&e.stance=='stand'&&onGround(e))e.vy=5.2}
// slide feet-first on your back; when it ends you hip-heist round onto your stomach, head where your feet were
function slide(e,wx,wz){e.slideDir.set(wx,wz);e.slideT=CFG.slideTime;e.flipT=0;e.stance='prone';e.supine=true;e.bodyYaw=Math.atan2(wx,wz)}
const flipAt=e=>e.flipT>0?1-e.flipT/CFG.flipTime:0;
function flipStep(e,dt){e.flipT=Math.max(0,e.flipT-dt);const k=e.flipT>0?flipAt(e):1;e.bodyYaw=e.flipFrom+Math.PI*k*k*(3-2*k);e.supine=k<.3}
// wounds slow you down until you die (there is no healing)
const woundSlow=e=>e.hp>=100?1:.5+.35*Math.max(0,e.hp)/100;
function moveBody(e,mx,mz,sprint,dt){
 if(e.climb)return climbStep(e,dt);
 e.ladT-=dt;
 if(e.fallT>0){mx=mz=0;e.fallT-=dt;e.eye=Math.max(CFG.eye.prone,e.eye-dt*(CFG.eye.stand-CFG.eye.prone)/FALL);if(e.fallT<=0){e.flipT=CFG.flipTime;e.flipFrom=e.bodyYaw}}
 if(e.flipT>0){mx=mz=0;flipStep(e,dt)}const l=Math.hypot(mx,mz);if(l>1){mx/=l;mz/=l}
 let sp=(sprint&&e.stance=='stand'?CFG.speed.sprint:CFG.speed[e.stance])*woundSlow(e)*dt;const sn=Math.sin(e.yaw),cs=Math.cos(e.yaw);
 if((mx||mz)&&tryLadder(e,mx*cs+mz*sn,-mx*sn+mz*cs))return climbStep(e,0);
 const ox=e.pos.x,oz=e.pos.z;
 if(e.slideT>0){sp=CFG.slideSpeed*(e.slideT/CFG.slideTime)*woundSlow(e)*dt;e.slideT-=dt;e.pos.x+=e.slideDir.x*sp;e.pos.z+=e.slideDir.y*sp;
  if(e.slideT<=CFG.rollEarly&&e.slideT+dt>CFG.rollEarly){e.flipT=CFG.flipTime;e.flipFrom=e.bodyYaw}}
 else{e.pos.x+=(mx*cs+mz*sn)*sp;e.pos.z+=(-mx*sn+mz*cs)*sp}
 const low=e.stance!='stand'&&e.eye<1.3;collide(e.pos,.35,e.pos.y,e.pos.y+e.eye,low);
 const gy=groundAt(e.pos.x,e.pos.z,e.pos.y,low);
 if(low&&gy>e.pos.y+.4){e.pos.y=Math.min(gy,e.pos.y+4*dt);e.vy=0;e.vault=gy} // hauling yourself onto a sill
 else{e.vy-=14*dt;e.pos.y+=e.vy*dt;if(e.pos.y<=gy){e.pos.y=gy;e.vy=0;if(e.vault!=null&&gy<e.vault-.5){e.vault=null;e.stance='stand';e.supine=false;e.slideT=e.flipT=0}}} // dropped out of a window: land on your feet
 const moved=Math.hypot(e.pos.x-ox,e.pos.z-oz);e.moving=moved>.3*dt;e.bob+=moved*2.2;if(!(e.fallT>0))e.eye+=(CFG.eye[e.stance]-e.eye)*Math.min(1,dt*10);return moved/Math.max(sp,1e-6)}
// ---------- combat ----------
const ray=new THREE.Raycaster();let hitList=[];
const eyeOf=(e,v=new THREE.Vector3())=>v.set(e.pos.x,e.pos.y+e.eye,e.pos.z);
const chestOf=(e,v=new THREE.Vector3())=>v.set(e.pos.x,e.pos.y+(e.stance=='prone'?.25:e.eye*.72),e.pos.z);
// nothing solid (walls, cover or ground) between two points; the last 30cm are ignored so a target against a wall can still be seen
function clear(a,b){const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=Math.hypot(dx,dy,dz)||1,k=Math.max(0,l-.3)/l;return los(a.x,a.y,a.z,a.x+dx*k,a.y+dy*k,a.z+dz*k)}
// muzzle climb per shot, shared by the player and the bots (m = recoil control: bots pass 1/skill, so weak bots climb more) Tune CFG.recoil in config.js
function applyRecoil(e,m=1){const p=e.wpn=='pistol'?CFG.pistolRecoil:1;m*=p;e.pitch+=CFG.recoil.pitch*m;e.yaw+=(Math.random()-.5)*CFG.recoil.yaw*m;e.kick=Math.min(1,(e.kick||0)+(p>1?.5:.25))}
function shoot(e,origin,dir,spread){e.cd=60/gunOf(e).rpm;e.ammo--;e.recoil=Math.min(e.recoil+(e.wpn=='pistol'?2.5:1),8);
 dir=dir.clone();dir.x+=(Math.random()-.5)*spread;dir.y+=(Math.random()-.5)*spread;dir.z+=(Math.random()-.5)*spread;dir.normalize();
 ray.set(origin,dir);const hits=ray.intersectObjects([...solids,...hitList],false);let h=null;// bullets pass through yourself and living teammates
 for(const x of hits){const o=x.object.userData.ent;if(o&&(o===e||(o.team==e.team&&!o.dead)))continue;h=x;break}
 let end=h?h.point:origin.clone().addScaledVector(dir,200);const g=e.isPlayer?gun:e.gun;
 // the ground itself stops bullets too (trench walls, shell holes)
 const tt=terrainRay(origin.x,origin.y,origin.z,dir.x,dir.y,dir.z,h?h.distance:200);if(tt>=0){end=origin.clone().addScaledVector(dir,tt);h=null;puff(end,0x7a6a4a,5,.05)}
 tracer(g.userData.muzzle.getWorldPosition(new THREE.Vector3()),end,e.isPlayer?0xffe08a:0xffb36b);g.userData.flash.visible=true;g.userData.flash.rotation.z=Math.random()*6;smoke(g.userData.muzzle.getWorldPosition(new THREE.Vector3()),dir,e.wpn=='rifle');setTimeout(()=>g.userData.flash.visible=false,45);
 // bullets cracking past make enemy bots take cover (this is all cover fire does)
 for(const b of BOTS){if(b.team==e.team||!b.alive)continue;const t=Math.max(0,Math.min(1,((b.pos.x-origin.x)*dir.x+(b.pos.y+1.2-origin.y)*dir.y+(b.pos.z-origin.z)*dir.z)/(Math.hypot(end.x-origin.x,end.y-origin.y,end.z-origin.z)||1))),
  d=Math.hypot(origin.x+(end.x-origin.x)*t-b.pos.x,origin.y+(end.y-origin.y)*t-b.pos.y-1.2,origin.z+(end.z-origin.z)*t-b.pos.z);
  if(t>0&&t<1&&d<1.6&&b.hurtT<.6){b.threat=e.pos.clone();b.threatT=4;b.hurtT=1.2;b.cover=null;b.dest=null;b.alert=3;b.heard=e.pos.clone()}}
 // gunfire is heard by nearby bots
 for(const b of BOTS)if(b.team!=e.team&&b.alive&&b.pos.distanceTo(e.pos)<55&&!b.target){b.heard=e.pos.clone().add(new THREE.Vector3((Math.random()-.5)*6,0,(Math.random()-.5)*6));b.alert=3}
 if(h){const v=h.object.userData.ent;
  if(v){const u=h.object.userData,info={part:u.hit,side:u.side,dir,power:e.wpn=='pistol'?.7:1};
   if(v.dead){shootCorpse(v,h.point,info);bleed(v,h,dir)}
   else damage(v,hitDamage(v,h,gunOf(e),dir),e,info)!==false&&bleed(v,h,dir)}
  else{puff(h.point,h.object===CRATE.mesh?0x9a7a3a:0xbbbbbb,5,.05);if(h.object===CRATE.mesh)hitCrate(e)}}
 dryCheck(e)}
// how much a bullet takes off, by where it landed and which way it was travelling
function hitDamage(v,h,w,dir){const{hit,side}=h.object.userData;
 if(hit=='h')return w.head;if(hit=='b')return w.body;
 if(hit=='a'){const d=dir.clone().applyQuaternion(v.up.getWorldQuaternion(new THREE.Quaternion()).invert());return Math.abs(d.x)>Math.abs(d.z)?CFG.limb.armSide:CFG.limb.arm}
 // legs split at the knee, and the knee itself counts as upper
 return v.knees[side=='L'?0:1].worldToLocal(h.point.clone()).y>=-.1||h.object.parent!==v.knees[side=='L'?0:1]?w.body:CFG.limb.shin}
function damage(v,n,from,h){if(!v.alive||v.invT>0||from.team==v.team)return false;v.invT=CFG.hitGrace; // 0 = no invincibility after a hit (set above 0 for a grace window)
 v.hp-=n;v.regen=5;
 if(v.isPlayer)callHelp(v,from);
 hitReact(v,h);if(v.hp>0&&h.part=='l')legHit(v);
 if(!v.isPlayer){v.det.set(from,Math.max(v.det.get(from)||0,.8));botHurt(v,from)}
 else{$('vig').style.opacity=.9;setTimeout(()=>$('vig').style.opacity=Math.max(0,(60-P.hp)/80),160)}
 if(v.hp<=0){v.alive=false;v.deaths++;from.kills++;score[from.team]++;v.respawnT=1e9;squadDeath(v,from);die(v,h); // one life: no respawn until the next round
  if(v.isPlayer){fire=false;aiming=false;const d=v.dead;d.view={p:cam.position.clone(),q:cam.quaternion.clone()};v.specDelay=1.8} // death cam first, then spectate
  if(!over&&ALL.filter(x=>x.team==v.team&&x.alive).length==1)lastCall(v.team,ALL.find(x=>x.team==v.team&&x.alive));
  if(!over&&!ALL.some(x=>x.team==v.team&&x.alive)){slowT=1.6;if(v.team==ROUND.atk)endRound(defOf(),'Attackers wiped out');else endRound(ROUND.atk,'Defenders wiped out')}}}
let over=false,slowT=0; // slowT: seconds of slow-motion left (the final kill of a round, seen through whoever's eyes you have)
// one soldier left on a side: call it out
function lastCall(team,r){toast(team!=P.team?'LAST ENEMY ALIVE':r.isPlayer?'YOU ARE THE LAST ONE ALIVE':'ONE TEAMMATE LEFT')}
const byKills=(a,b)=>b.kills-a.kills||a.deaths-b.deaths;
const score={us:0,de:0},scoreLine=()=>`US ${score.us} — ${score.de} GERMAN`;
const rw={us:0,de:0};let round=1;
// a round ends when one team has no one left alive; first to CFG.roundsToWin round wins takes the match
function endRound(w,why=''){if(over)return;over=true;ROUND.live=false;rw[w]++;const done=rw[w]>=CFG.roundsToWin,b=$('banner');
 b.innerHTML=`<h2>ROUND ${round}: ${TEAMS[w].name.toUpperCase()} WIN${w==P.team?'':'S'}</h2><p>${why}</p><p>US ${rw.us} — ${rw.de} GERMAN</p>`;b.hidden=false;
 setTimeout(()=>{b.hidden=true;if(done)endMatch(w);else{round++;startRound()}},4500)}
function startRound(){over=false;slowT=0;fire=false;aiming=false;ROUND.n=round;clearBlood();resetSquads();setupRound();showTac();ALL.forEach(e=>e.alive=false);ALL.forEach(spawn);go();
 const t=ROUND.atk==P.team?'ATTACK: destroy the enemy supply crate':'DEFEND: protect your supply crate';toast(`ROUND ${round}: ${t}`)}
function endMatch(w){over=true;ROUND.live=false;P.alive=false;document.exitPointerLock?.();fire=false;
 const rows=Object.keys(TEAMS).map(t=>`<b>${TEAMS[t].name} ${score[t]}</b>: `+ALL.filter(e=>e.team==t).sort(byKills).map(e=>`${e.name} ${e.kills}/${e.deaths}`).join(', ')).join('<br>');
 menu(w==P.team?'US WINS':'GERMANS WIN',`Rounds: US ${rw.us} — ${rw.de} GERMAN<br>`+rows,'Play again',()=>{rw.us=rw.de=0;round=1;ROUND.n=1;score.us=score.de=0;ALL.forEach(e=>{e.kills=e.deaths=0});startRound()})}
function menu(h,p,b,cb){const m=$('msg');m.hidden=false;m.innerHTML=`<h1>${h}</h1><p>${p}</p><button id="go">${b}</button>`;$('go').onclick=cb}
function go(){$('msg').hidden=true;$('vig').style.opacity=0;if(!touch)R.domElement.requestPointerLock?.()}
$('go').onclick=()=>startRound();
