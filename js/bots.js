// bots.js: Bot AI: vision, detection, aim, tactics (cover hops, peeking, holding the center), and bot posing.
// ---------- bot brain ----------
const tmp=new THREE.Vector3();
const angWrap=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const rand=(a,b)=>a+Math.random()*(b-a);
const yawTo=(b,p)=>Math.atan2(-(p.x-b.pos.x),-(p.z-b.pos.z));
function resetBrain(e){Object.assign(e,{dest:null,path:[],wait:0,threat:null,threatT:0,hurtT:0,peeking:false,peekT:0,lowT:0,prevX:e.pos.x,prevZ:e.pos.z,peekSpot:null,cover:null,watch:0,watchT:0,overwatch:rand(1,4),strafe:1,strafeT:0,fightT:0,repath:0,stuck:0})}
// shot at: remember where it came from and get to cover right away
function botHurt(b,from){if(b.moving&&b.stance=='stand'&&onGround(b)&&Math.random()<.5)botSlide(b);b.threat=from.pos.clone();b.threatT=7;b.hurtT=2.5;b.heard=b.threat.clone();b.alert=3;b.cover=null;b.dest=null;b.peeking=false;b.peekT=rand(.5,1.2);b.wait=0}
// same slide as the player, along the way the bot is running, only if there is room
function botSlide(b){const dx=b.pos.x-b.prevX,dz=b.pos.z-b.prevZ,l=Math.hypot(dx,dz);if(l<.01)return;
 if(!walkLine(b.pos.x,b.pos.z,b.pos.x+dx/l*5,b.pos.z+dz/l*5))return;slide(b,dx/l,dz/l);b.lowT=CFG.slideTime+rand(.5,.8)}
// hidden = a crouched body at this spot can't be seen from the threat
const hidden=(s,th)=>!los(th.x,th.y+1.4,th.z,s.x,.95,s.z);
function taken(b,s){return BOTS.some(o=>o!==b&&o.alive&&o.dest&&Math.hypot(o.dest.x-s.x,o.dest.z-s.z)<2.5)}
// best nearby cover: close to us, hidden from the threat, optionally kept inside the center
function findCover(b,th,max,keepIn){let best=null,bs=1e9;for(const s of coverSpots){const d=Math.hypot(s.x-b.pos.x,s.z-b.pos.z);if(d>max||(keepIn&&!inZone(s))||d>=bs)continue;
 if(taken(b,s)||(th&&!hidden(s,th)))continue;bs=d;best=s}return best}
// next bound toward the center: a cover spot that makes real progress without a long exposed run
function nextHop(b,th){const here=Math.hypot(b.pos.x,b.pos.z);let best=null,bs=-1e9;
 for(const s of coverSpots){const d=Math.hypot(s.x-b.pos.x,s.z-b.pos.z);if(d<4||d>18)continue;const gain=here-Math.hypot(s.x,s.z);if(gain<3||taken(b,s))continue;
  let v=gain-d*.45+Math.random()*5;if(th&&hidden(s,th))v+=8;if(v>bs){bs=v;best=s}}return best}
function centerSpot(b){const c=coverSpots.filter(s=>inZone(s)&&!taken(b,s)&&Math.hypot(s.x-b.pos.x,s.z-b.pos.z)>3);return c.length?c[(Math.random()*c.length)|0]:{x:0,z:2}}
function setDest(b,s){b.dest={x:s.x,z:s.z};b.path=findPath(b.pos.x,b.pos.z,s.x,s.z);b.repath=4}
// returns the world direction to walk, or null once arrived
function follow(b,dt){if(!b.dest)return null;if(Math.hypot(b.dest.x-b.pos.x,b.dest.z-b.pos.z)<.5){b.dest=null;return null}
 b.repath-=dt;if(b.repath<=0)setDest(b,b.dest);const p=b.path;
 while(p.length>1&&(Math.hypot(p[0].x-b.pos.x,p[0].z-b.pos.z)<.5||walkLine(b.pos.x,b.pos.z,p[1].x,p[1].z)))p.shift();
 const w=p[0]||b.dest,dx=w.x-b.pos.x,dz=w.z-b.pos.z,l=Math.hypot(dx,dz)||1;return{x:dx/l,z:dz/l}}
// a step to the side from which the target can be shot while standing
function findPeek(b,t){const a=yawTo(b,t.pos),e=chestOf(t,tmp);for(const d of[1.2,2.2,3.2])for(const s of[1,-1]){const x=b.pos.x+Math.cos(a)*s*d,z=b.pos.z-Math.sin(a)*s*d;
 if(isFree(x,z)&&walkLine(b.pos.x,b.pos.z,x,z)&&los(x,1.6,z,e.x,e.y,e.z))return{x,z}}return null}
function turnTo(b,yaw,dt,rate=6){const turn=rate*dt,d=angWrap(yaw-b.yaw);b.yaw+=Math.max(-turn,Math.min(turn,d))}
function botThink(b,dt){
 const eye=eyeOf(b,new THREE.Vector3());
 // vision every ~0.12s: field of view 110°, range limited by distance and target stance
 b.scan-=dt;if(b.scan<=0){b.scan=.1+Math.random()*.05;b.vis=[];
  for(const o of ALL){if(o===b||!o.alive)continue;const c=chestOf(o),d=c.distanceTo(eye);const range=o.stance=='prone'?40:o.stance=='crouch'?75:110;if(d>range)continue;
   const ang=Math.abs(angWrap(Math.atan2(-(c.x-eye.x),-(c.z-eye.z))-b.yaw));if(ang>.96&&!(b.det.get(o)>.5))continue;
   if(clear(eye,c)||clear(eye,eyeOf(o)))b.vis.push(o)}}
 // detection builds up over time: faster when close, moving, standing, or in the centre of view
 for(const o of ALL){if(o===b)continue;let v=b.det.get(o)||0;
  if(b.vis&&b.vis.includes(o)){const d=o.pos.distanceTo(b.pos),sv=o.stance=='prone'?.35:o.stance=='crouch'?.65:1;
   const ang=Math.abs(angWrap(Math.atan2(-(o.pos.x-b.pos.x),-(o.pos.z-b.pos.z))-b.yaw)),centre=ang<.35?1.6:.8;
   v+=dt*b.skill*sv*centre*(o.moving?1.4:.8)*Math.max(.25,2.6-d/25)}else v-=dt*.25;
  b.det.set(o,Math.max(0,Math.min(1.5,v)))}
 // choose target: nearest fully detected visible enemy
 let best=null,bd=1e9;for(const o of b.vis||[])if(o.alive&&b.det.get(o)>=1){const d=o.pos.distanceTo(b.pos);if(d<bd){bd=d;best=o}}
 if(best!==b.target){if(best){b.react=.22+Math.random()*.25/b.skill;b.err.set((Math.random()-.5)*.35,(Math.random()-.5)*.2).multiplyScalar(1+bd/40)}
  else{b.dest=null;b.wait=rand(.2,.8)}
  b.target=best;b.peekSpot=null;b.fightT=rand(.8,1.6)}
 b.threatT-=dt;b.hurtT-=dt;b.alert-=dt;if(b.threatT<=0)b.threat=null;if(b.alert<=0)b.heard=null;
 const holding=inZone(b.pos),rival=zone.inside.find(o=>o!==b),urgent=ALL.some(o=>o!==b&&o.holdT>CFG.holdGoal*.7&&o===zone.holder);
 let dir=null,sprint=false,stance='stand';
 if(b.target){const t=b.target;b.threat=t.pos.clone();b.threatT=7;
  const c=chestOf(t,tmp),dx=c.x-eye.x,dz=c.z-eye.z,dy=c.y-eye.y,hd=Math.hypot(dx,dz);
  // aim error settles over time, gets bigger when target moves or bot moves
  b.err.multiplyScalar(Math.exp(-dt*2.2*b.skill));if(t.moving)b.err.x+=(Math.random()-.5)*dt*.15;
  let wantYaw=Math.atan2(-dx,-dz)+b.err.x,wantPitch=Math.atan2(dy,hd)+b.err.y;
  const wa=(b.stance=='prone'?.3:b.stance=='crouch'?.6:1)*(b.moving?2.6:1)*(1+(1-Math.max(0,b.hp)/100)*1.5)*.0045*CFG.wobble*CFG.adsWobble/b.skill,pt=performance.now()/1000+b.skill*17;
  wantYaw+=(Math.sin(pt*1.9)+Math.sin(pt*4.1)*.5)*wa;wantPitch+=(Math.sin(pt*1.5+1)+Math.sin(pt*3.7)*.5)*wa*.8;
  turnTo(b,wantYaw,dt,5);b.pitch+=Math.max(-5*dt,Math.min(5*dt,wantPitch-b.pitch));
  dryCheck(b);
  // get behind something, then alternate between hiding and peeking
  b.fightT-=dt;
  if(!b.cover&&hd>7&&(b.hurtT>0||b.fightT<=0)){const s=findCover(b,t.pos,12,holding);if(s){b.cover=s;setDest(b,s);b.peekT=rand(.4,1);b.peeking=false}else stance=hd>30?'prone':'crouch'}
  const moving=b.cover&&!b.peeking&&b.dest;
  if(moving){dir=follow(b,dt);sprint=!!dir&&b.hurtT>0&&Math.hypot(b.dest.x-b.pos.x,b.dest.z-b.pos.z)>6}
  else if(b.cover){b.peekT-=dt;
   if(b.peekT<=0){b.peeking=!b.peeking;
    if(b.peeking){b.peekT=rand(1,2.2);b.peekSpot=los(b.pos.x,b.pos.y+CFG.eye.stand,b.pos.z,c.x,c.y,c.z)?null:findPeek(b,t);if(b.peekSpot)setDest(b,b.peekSpot)}
    else{b.peekT=b.hp<50?rand(1.8,3.5):rand(.7,1.8);setDest(b,b.cover);if(Math.random()<.2)b.cover=null}}
   dir=follow(b,dt);if(!b.peeking&&!dir){stance='crouch';if(b.ammo<gunOf(b).mag*.6)reload(b)}}
  else if(hd>7&&b.fightT>0)stance='crouch'; // first contact: shoot before moving
  else if(hd<=7){ // close range: strafe while spraying
   b.strafeT-=dt;if(b.strafeT<=0){b.strafeT=rand(.3,.9);b.strafe*=-1}
   const a=yawTo(b,t.pos);dir={x:Math.cos(a)*b.strafe,z:-Math.sin(a)*b.strafe};stance='stand'}
  b.react-=dt;
  // full auto at the player's fire rate; like you, no shooting while sprinting
  if(sprint&&hd>12)turnTo(b,Math.atan2(-dir.x,-dir.z),dt,14);else sprint=false;
  if(!sprint&&b.react<=0&&(b.flipT<=0||b.rolling)&&!reeling(b)&&b.reloading<=0&&b.swapT<=0&&b.cd<=0&&b.ammo>0&&Math.abs(angWrap(wantYaw-b.yaw))<.12&&clear(eye,c)){
   const d=new THREE.Vector3(-Math.sin(b.yaw)*Math.cos(b.pitch),Math.sin(b.pitch),-Math.cos(b.yaw)*Math.cos(b.pitch));
   const spread=(b.stance=='prone'?.004:b.stance=='crouch'?.008:.014)+(b.moving?.012:0)+b.recoil*.00045+.015/b.skill;shoot(b,eye,d,spread);
   b.pitch+=.0036;b.yaw+=(Math.random()-.5)*.0018}
 }else{
  b.pitch*=.9;b.peeking=false;if(b.ammo<gunOf(b).mag*.6)reload(b);
  // back to the rifle once the shooting stops
  if(b.wpn=='pistol'&&(b.other.ammo>0||b.other.mags>0))swapWeapon(b);
  if(b.hurtT>0){ // under fire from someone unseen: break line of sight
   if(!b.cover&&b.threat){const s=findCover(b,b.threat,15,false);if(s){b.cover=s;setDest(b,s)}}
   dir=follow(b,dt);sprint=!!dir;if(!dir)stance='crouch'}
  else{b.cover=null;
   if(b.dest){dir=follow(b,dt);sprint=!!dir&&(!holding||!inZone(b.dest||b.pos));
    if(!dir)b.wait=holding?rand(2,5):urgent?0:rand(.3,1.2)}
   else{b.wait-=dt;stance='crouch';
    if(holding){
     // sit tight and watch the doorways; if someone else is inside, go and clear them out
     if(rival&&zone.contestT>3){const s={x:rival.pos.x+rand(-3,3),z:rival.pos.z+rand(-3,3)};setDest(b,isFree(s.x,s.z)?s:rival.pos)}
     else if(b.wait<=0)setDest(b,centerSpot(b))}
    else{
     // hang back and let a firefight in the center thin itself out before moving in
     if(zone.count>1&&Math.hypot(b.pos.x,b.pos.z)<32&&b.overwatch>0&&!urgent){b.overwatch-=dt}
     else if(b.wait<=0||urgent){const s=Math.hypot(b.pos.x,b.pos.z)>16&&!urgent?nextHop(b,b.threat):null;setDest(b,s||centerSpot(b));b.overwatch=rand(1,4)}}}
   // where to look: threats and noises first, otherwise sweep while paused, face forward while running
   if(!sprint){b.watchT-=dt;if(b.watchT<=0){b.watchT=rand(.7,1.6);b.watch=rand(-1.4,1.4)}
    const focus=b.heard||b.threat;turnTo(b,focus?yawTo(b,focus)+b.watch*.25:(holding?b.watch*2.2:yawTo(b,{x:0,z:0})+b.watch),dt,4)}}
  if(sprint&&dir)turnTo(b,Math.atan2(-dir.x,-dir.z),dt,14)}
 b.stance=dir?'stand':stance; // on the move they run upright; crouch and prone are for holding still
 // sliding, rolling over and the moment after: stay down
 b.lowT-=dt;if(b.down&&b.lowT<=0){b.down=b.rolling=false;b.fallT=b.flipT=0;b.supine=false} // get up, even mid hip-heist
 if(b.slideT>0||b.flipT>0||b.lowT>0){b.stance='prone';dir=null;sprint=false}
 // sometimes slide into cover at the end of a sprint
 if(sprint&&dir&&b.dest){const d=Math.hypot(b.dest.x-b.pos.x,b.dest.z-b.pos.z);if(d>4&&d<5.5&&b.path.length<2&&Math.random()<dt*8)botSlide(b)}
 b.prevX=b.pos.x;b.prevZ=b.pos.z;
 let mx=0,mz=0;if(dir){const sn=Math.sin(b.yaw),cs=Math.cos(b.yaw);mx=dir.x*cs-dir.z*sn;mz=dir.x*sn+dir.z*cs}
 const prog=moveBody(b,mx,mz,sprint&&mz<-.5,dt);
 if(dir&&prog<.25){b.stuck+=dt;if(b.stuck>.4)jump(b);if(b.stuck>1.4){b.stuck=0;b.dest=null;b.cover=null}}else b.stuck=0;
}
// one pose routine for the player and the bots, so everyone slides and rolls the same way
function pose(b,dt){const k=Math.min(1,dt*8);b.crouch+=((b.stance=='crouch')-b.crouch)*k;b.prone+=((b.stance=='prone')-b.prone)*k;b.sup+=((b.supine&&b.stance=='prone'?1:0)-b.sup)*Math.min(1,dt*9);
 if(!b.isPlayer&&b.slideT<=0&&b.flipT<=0&&b.fallT<=0)b.bodyYaw+=angWrap(b.yaw-b.bodyYaw)*Math.min(1,dt*(b.stance=='prone'?3:12));
 const arch=Math.sin(Math.PI*flipAt(b)),turn=b.isPlayer||b.slideT>0||b.flipT>0||b.stance=='prone'?b.prone:0;
 b.g.position.copy(b.pos);b.g.rotation.y=b.yaw+angWrap(b.bodyYaw-b.yaw)*(b.isPlayer?turn:Math.min(1,turn*1.05));
 const hip=.85*(1-.42*b.crouch);b.up.position.y=hip;
 b.legs.forEach((l,i)=>{l.position.y=hip;l.scale.y=1-.42*b.crouch-.45*arch;l.rotation.x=arch>0?arch*1.5*(1-b.sup*2):b.moving&&b.prone<.5?Math.sin(b.bob*2+i*Math.PI)*.5:-.35*b.crouch});
 b.rig.rotation.set(-Math.PI/2*b.prone,Math.PI*b.sup,0);b.rig.position.y=.22*b.prone+.4*arch;b.rig.position.z=.9*b.prone;
 b.aim.rotation.x=b.pitch+Math.PI/2*b.prone*(1-2*b.sup);b.aim.position.z=-.3*b.sup;fallPose(b);applyJoints(b)}
