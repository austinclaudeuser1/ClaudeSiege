// bots.js: Bot AI: vision, detection, aim, tactics (cover hops, peeking, upstairs windows), and bot posing.
// ---------- bot brain ----------
const tmp=new THREE.Vector3();
const angWrap=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
const rand=(a,b)=>a+Math.random()*(b-a);
const yawTo=(b,p)=>Math.atan2(-(p.x-b.pos.x),-(p.z-b.pos.z));
// ---------- personalities ----------
// every bot is someone: nerve (bold vs careful), wits (reads the fight, uses cover well), reflex (reaction time, lower is faster), aim.
// mood swings on top of nerve: a kill fires them up, watching mates die nearby shakes them, and it fades back over time
const PERSONAS=[
 {type:'hothead',nerve:1.45,wits:.8,reflex:.8,aim:.85,push:["Moving up!","Going in, keep up!","I've got this, cover me"]},
 {type:'veteran',nerve:1.1,wits:1.4,reflex:.85,aim:1.1,push:["Pushing up, cover me","Moving. Watch my left","Going, keep their heads down"]},
 {type:'rookie',nerve:.75,wits:.7,reflex:1.35,aim:.78,push:["Uh, I'm going up!","Moving, cover me, please","Okay... pushing!"]},
 {type:'steady',nerve:1,wits:1.05,reflex:1,aim:.95,push:["I'm pushing, cover me","Moving up","Advancing, cover me"]},
 {type:'careful',nerve:.65,wits:1.2,reflex:.95,aim:1,push:["Moving up slow, cover me","Shifting forward","Pushing, eyes open"]}];
for(const team in TEAMS){const deck=[...PERSONAS].sort(()=>Math.random()-.5);BOTS.filter(b=>b.team==team).forEach((b,i)=>{const p=deck[i%deck.length],j=()=>.9+Math.random()*.2;
 Object.assign(b,{persona:p.type,pushLines:p.push,nerve:p.nerve*j(),wits:p.wits*j(),reflex:p.reflex*j(),skill:p.aim*j(),mood:0})})}
// nerve right now, mood included
const nerveOf=b=>Math.max(.4,Math.min(1.8,(b.nerve||1)+(b.mood||0)));
function resetBrain(e){Object.assign(e,{order:null,cmd:null,cvr:null,sayT:0,advT:rand(2,4),blind:0,push:0,dest:null,path:[],wait:0,threat:null,threatT:0,hurtT:0,flinch:0,peeking:false,peekT:0,lowT:0,prevX:e.pos.x,prevZ:e.pos.z,peekSpot:null,cover:null,watch:0,watchT:0,strafe:1,strafeT:0,fightT:0,repath:0,stuck:0,mdir:null})}
// shot at: remember where it came from and get to cover right away
function botHurt(b,from){const n=nerveOf(b);if(b.moving&&b.stance=='stand'&&onGround(b)&&Math.random()<.35*b.wits)botSlide(b);b.threat=from.pos.clone();b.threatT=7;b.hurtT=2.5*(1.6-n*.6);b.flinch=.35*b.reflex;b.mood-=.08/n;b.heard=b.threat.clone();b.alert=3;b.cover=null;b.dest=null;b.peeking=false;b.peekT=rand(.5,1.2);b.wait=0;callHelp(b,from)}
// same slide as the player, along the way the bot is running, only if there is room
function botSlide(b){const dx=b.pos.x-b.prevX,dz=b.pos.z-b.prevZ,l=Math.hypot(dx,dz);if(l<.01)return;
 if(!walkLine(b.pos.x,b.pos.z,b.pos.x+dx/l*5,b.pos.z+dz/l*5,layerOf(b)))return;slide(b,dx/l,dz/l);b.lowT=CFG.slideTime+rand(.5,.8)}
// hidden = a crouched body at this spot can't be seen from the threat
const hidden=(s,th)=>!los(th.x,th.y+1.4,th.z,s.x,(s.y||0)+.95,s.z);
function taken(b,s){return BOTS.some(o=>o!==b&&o.alive&&o.dest&&Math.hypot(o.dest.x-s.x,o.dest.z-s.z)<5)}
// best nearby cover: close to us and hidden from the threat
function findCover(b,th,max){let best=null,bs=1e9;for(const s of coverSpots){const d=Math.hypot(s.x-b.pos.x,s.z-b.pos.z);if(d>max||d>=bs)continue;
 if(taken(b,s)||(th&&!hidden(s,th)))continue;bs=d;best=s}return best}
// next bound toward the goal: a cover spot that makes real progress without a long exposed run
function nextHop(b,goal,th){const here=Math.hypot(b.pos.x-goal.x,b.pos.z-goal.z);let best=null,bs=-1e9;
 for(const s of coverSpots){const d=Math.hypot(s.x-b.pos.x,s.z-b.pos.z);if(d<4||d>18)continue;const gain=here-Math.hypot(s.x-goal.x,s.z-goal.z);if(gain<3||taken(b,s))continue;
  let v=gain-d*.45+Math.random()*5;if(th&&hidden(s,th))v+=8*b.wits;if(v>bs){bs=v;best=s}}return best}
// is a teammate standing in the line of fire?
function mateInWay(b,a,c){const dx=c.x-a.x,dz=c.z-a.z,l2=dx*dx+dz*dz||1;return ALL.some(o=>{if(o===b||o.team!=b.team||!o.alive||Math.abs(o.pos.y-b.pos.y)>1.5)return false;
 const t=((o.pos.x-a.x)*dx+(o.pos.z-a.z)*dz)/l2;return t*Math.sqrt(l2)>.8&&t<1&&Math.hypot(a.x+dx*t-o.pos.x,a.z+dz*t-o.pos.z)<.5})}
// upstairs: walk to the stairs, climb, work the windows, come back down when the job takes them elsewhere
function perchStep(b,dt){const p=b.perch;if(!p)return null;const o=b.order,r=p.h.route,top=r.length-1;
 const end=()=>{b.perch=null;b.dest=null};
 if(!p.down&&(!o||o.tac!==TAC[b.team]||o.help||b.cmd||o.tac.regroup||o.job!='reticle'||lotAt(r[0])!=o.house)){p.down=true;p.t=0;if(p.i==top||p.win)p.i=top-1;p.win=null;if(p.i<1&&b.pos.y<.3){end();return null}}
 if(!p.down&&(p.win||p.i==top&&Math.hypot(r[top].x-b.pos.x,r[top].z-b.pos.z)<.6)){p.t=0;p.winT-=dt; // up top: any window, facing the fight
  if(!p.win||p.winT<=0&&!b.target){p.win=windowFor(lotAt(r[0]),true,objective(b.team));p.winT=rand(6,11)}
  const dx=p.win.x-b.pos.x,dz=p.win.z-b.pos.z,l=Math.hypot(dx,dz);return{dir:l<.3?null:{x:dx/l,z:dz/l},face:Math.atan2(-p.win.nx,-p.win.nz)}}
 const w=r[p.i],dx=w.x-b.pos.x,dz=w.z-b.pos.z,l=Math.hypot(dx,dz);p.t+=dt;
 if(p.t>15){end();return null} // lost: give up
 if(l<(p.i?.45:.9)){p.t=0;if(!p.down){if(p.i<top)p.i++}else if(p.i>0)p.i--;else{end();return null}return{dir:null}}
 if(p.i==0&&!p.down){if(!b.dest)setDest(b,w);return{dir:follow(b,dt)||{x:dx/l,z:dz/l}}}
 return{dir:{x:dx/l,z:dz/l}}}
function setDest(b,s){b.dest={x:s.x,z:s.z,L:s.L};b.path=findPath(b.pos.x,b.pos.z,s.x,s.z,costFor(b),b.pos.y,s.L);b.repath=4}
// returns the world direction to walk, or null once arrived
function follow(b,dt){if(!b.dest)return null;if(Math.hypot(b.dest.x-b.pos.x,b.dest.z-b.pos.z)<.5){b.dest=null;return null}
 b.repath-=dt;if(b.repath<=0)setDest(b,b.dest);const p=b.path;
 while(p.length>1&&(Math.hypot(p[0].x-b.pos.x,p[0].z-b.pos.z)<.5||(Math.hypot(p[1].x-b.pos.x,p[1].z-b.pos.z)<3.5&&p[1].L===layerOf(b)&&walkLine(b.pos.x,b.pos.z,p[1].x,p[1].z,layerOf(b)))))p.shift();
 const w=p[0]||b.dest,dx=w.x-b.pos.x,dz=w.z-b.pos.z,l=Math.hypot(dx,dz)||1;return{x:dx/l,z:dz/l}}
// a step to the side from which the target can be shot while standing
function findPeek(b,t){const a=yawTo(b,t.pos),e=chestOf(t,tmp);for(const d of[1.2,2.2,3.2])for(const s of[1,-1]){const x=b.pos.x+Math.cos(a)*s*d,z=b.pos.z-Math.sin(a)*s*d;
 if(isFree(x,z,layerOf(b))&&walkLine(b.pos.x,b.pos.z,x,z,layerOf(b))&&los(x,b.pos.y+1.6,z,e.x,e.y,e.z))return{x,z}}return null}
function turnTo(b,yaw,dt,rate=6){const turn=rate*dt,d=angWrap(yaw-b.yaw);b.yaw+=Math.max(-turn,Math.min(turn,d))}
// looking around (not aiming): eases in and out of a turn like a head does, instead of a fixed-speed swivel that stops dead
function glance(b,yaw,dt,rate=4){const d=angWrap(yaw-b.yaw),cap=rate*1.5*dt;b.yaw+=Math.max(-cap,Math.min(cap,d*Math.min(1,dt*rate*1.4)))}
// a short walk in any open direction
function stepAway(b){for(let i=0;i<16;i++){const a=Math.random()*6.283,x=Math.cos(a),z=Math.sin(a);if(!isFree(b.pos.x+x*1.8,b.pos.z+z*1.8,layerOf(b)))continue;
  const q=b.pos.clone();for(let k=0;k<6;k++){q.x+=x*.25;q.z+=z*.25;collide(q,.35,q.y,q.y+1.6,false)}if(Math.hypot(q.x-b.pos.x,q.z-b.pos.z)>1.2)return{x,z,t:.9}}return null}
function botThink(b,dt){
 const eye=eyeOf(b,new THREE.Vector3());
 // vision every ~0.12s: field of view 110°, range limited by distance and target stance
 b.scan-=dt;if(b.scan<=0){b.scan=.1+Math.random()*.05;b.vis=[];
  for(const o of ALL){if(o.team==b.team||!o.alive)continue;const c=chestOf(o),d=c.distanceTo(eye);const range=o.stance=='prone'?40:o.stance=='crouch'?75:110;if(d>range)continue;
   const ang=Math.abs(angWrap(Math.atan2(-(c.x-eye.x),-(c.z-eye.z))-b.yaw));if(ang>.96&&!(b.det.get(o)>.5))continue;
   if(clear(eye,c)||clear(eye,eyeOf(o)))b.vis.push(o)}}
 // detection builds up over time: faster when close, moving, standing, or in the centre of view
 for(const o of ALL){if(o.team==b.team)continue;let v=b.det.get(o)||0;
  if(b.vis&&b.vis.includes(o)){const d=o.pos.distanceTo(b.pos),sv=o.stance=='prone'?.35:o.stance=='crouch'?.65:1;
   const ang=Math.abs(angWrap(Math.atan2(-(o.pos.x-b.pos.x),-(o.pos.z-b.pos.z))-b.yaw)),centre=ang<.35?1.6:.8;
   v+=dt*(.6+.4*b.wits)*b.skill*sv*centre*(o.moving?1.4:.8)*Math.max(.25,2.6-d/25)}else v-=dt*.25;
  b.det.set(o,Math.max(0,Math.min(1.5,v)))}
 // call out what we can see
 b.sayT-=dt;if(b.sayT<=0){b.sayT=.5;for(const o of b.vis||[])if(o.alive&&b.det.get(o)>=1)report(b,o,o.pos,true)}
 // choose target: nearest fully detected visible enemy
 let best=null,bd=1e9;for(const o of b.vis||[])if(o.alive&&b.det.get(o)>=1){const d=o.pos.distanceTo(b.pos);if(d<bd){bd=d;best=o}}
 if(best!==b.target){if(best){b.react=(.22+Math.random()*.25/b.skill)*b.reflex;b.err.set((Math.random()-.5)*.35,(Math.random()-.5)*.2).multiplyScalar(1+bd/40)}
  else{b.dest=null;b.wait=rand(.05,.3)}
  b.target=best;b.peekSpot=null;b.fightT=rand(.4,1.1)*nerveOf(b)}
 b.mood*=Math.exp(-dt/25);b.threatT-=dt;b.hurtT-=dt;b.flinch-=dt;b.alert-=dt;if(b.threatT<=0)b.threat=null;if(b.alert<=0)b.heard=null;
 if(b.cvr&&(b.cvr.t-=dt)<=0){b.cvr=null;b.dest=null}
 let dir=null,sprint=false,stance='stand',aimed=false;
 if(b.target){const t=b.target;b.threat=t.pos.clone();b.threatT=7;
  const c=chestOf(t,tmp);if(!clear(eye,c))eyeOf(t,c);const dx=c.x-eye.x,dz=c.z-eye.z,dy=c.y-eye.y,hd=Math.hypot(dx,dz);
  // aim error settles over time, gets bigger when target moves or bot moves
  b.err.multiplyScalar(Math.exp(-dt*2.2*b.skill));if(t.moving)b.err.x+=(Math.random()-.5)*dt*.15;
  let wantYaw=Math.atan2(-dx,-dz)+b.err.x,wantPitch=Math.atan2(dy,hd)+b.err.y;
  // a hit knocks the aim off: a moment before they can fight it, then they drag it back onto the target
  const grip=5*Math.max(0,Math.min(1,1-b.flinch/.2));
  turnTo(b,wantYaw,dt,grip);b.pitch+=Math.max(-grip*dt,Math.min(grip*dt,wantPitch-b.pitch));
  dryCheck(b);checkOrder(b);
  const back=hd>7?retreatSpot(b):null,job=back?'back':b.cmd?'follow':b.order.help?'help':b.order.job,posted=job=='reticle'&&b.order.done&&lotAt(b.pos)==b.order.house;
  // get behind something, then alternate between hiding and peeking
  b.fightT-=dt;
  if(!back&&!b.cover&&!b.perch&&hd>7&&(b.hurtT>0||!posted&&b.fightT<=0)){const s=findCover(b,t.pos,9+4*b.wits);if(s){b.cover=s;setDest(b,s);b.peekT=rand(.4,1);b.peeking=false}else stance=hd>30?'prone':'crouch'}
  // attackers keep gaining ground: when not being hit, bound to cover closer in
  const nv=nerveOf(b);if((job=='gun'||nv>1.25&&job!='reticle')&&b.hurtT<=0&&hd>14&&b.hp>70-25*nv){b.advT-=dt;if(b.advT<=0){b.advT=rand(2.5,5)/nv;const s=nextHop(b,t.pos,t.pos);if(s){b.cover=s;setDest(b,s);b.peeking=false;b.peekT=rand(.3,.8)}}}
  const moving=b.cover&&!b.peeking&&b.dest;
  if(moving){dir=follow(b,dt);sprint=!!dir&&b.hurtT>0&&Math.hypot(b.dest.x-b.pos.x,b.dest.z-b.pos.z)>6}
  else if(b.cover){b.peekT-=dt;
   if(b.peekT<=0){b.peeking=!b.peeking;
    if(b.peeking){b.peekT=rand(1,2.2)*nerveOf(b);b.peekSpot=los(b.pos.x,b.pos.y+CFG.eye.stand,b.pos.z,c.x,c.y,c.z)?null:findPeek(b,t);if(b.peekSpot)setDest(b,b.peekSpot)}
    else{b.peekT=(b.hp<50?rand(1.8,3.5):rand(.7,1.8))/nerveOf(b);setDest(b,b.cover);if(Math.random()<.2)b.cover=null}}
   dir=follow(b,dt);if(!b.peeking&&!dir){stance='crouch';if(b.ammo<gunOf(b).mag*Math.min(.75,.25+.35*b.wits))reload(b)}}
  else if(hd>7&&b.fightT>0)stance='crouch'; // first contact: shoot before moving
  else if(hd<=7){ // close range: strafe while spraying
   b.strafeT-=dt;if(b.strafeT<=0){b.strafeT=rand(.3,.9);b.strafe*=-1}
   const a=yawTo(b,t.pos);dir={x:Math.cos(a)*b.strafe,z:-Math.sin(a)*b.strafe};stance='stand'}
  // no shot for a few seconds (target covered, or a squadmate in the way): move up instead of waiting forever
  b.blind=clear(eye,c)&&!mateInWay(b,eye,c)?0:b.blind+dt;if(b.blind>3/nerveOf(b)&&(job=='gun'||job=='help'||job=='wall')){b.blind=0;b.push=rand(1.5,3);b.cover=null;setDest(b,t.pos)}
  b.push-=dt;if(b.push>0&&hd>7){dir=follow(b,dt);stance='stand'}
  // orders still apply in a fight: keep pulling back, or don't get left behind by the one you follow
  if(back){b.cover=null;b.peeking=false;const m=travel(b,back,dt);if(m){dir=m.dir;stance=m.stance;sprint=!!m.sprint&&b.hurtT>0}}
  else if(b.cmd&&b.hurtT<=0&&b.pos.distanceTo(b.cmd.by.pos)>14){b.cover=null;const m=cmdStep(b,dt);if(m){dir=m.dir;sprint=false}}
  b.react-=dt;
  // full auto at the player's fire rate; like you, no shooting while sprinting
  if(sprint&&hd>12)turnTo(b,Math.atan2(-dir.x,-dir.z),dt,14);else sprint=false;
  if(!sprint&&b.react<=0&&b.flipT<=0&&!reeling(b)&&b.reloading<=0&&b.swapT<=0&&b.cd<=0&&b.ammo>0&&Math.abs(angWrap(wantYaw-b.yaw))<.3&&clear(eye,c)&&!mateInWay(b,eye,c)){
   const sw=sway(b,performance.now()/1000+b.skill*17,1),y=b.yaw+sw.yaw,p=b.pitch+sw.pitch,d=new THREE.Vector3(-Math.sin(y)*Math.cos(p),Math.sin(p),-Math.cos(y)*Math.cos(p));
   const spread=(b.stance=='prone'?.004:b.stance=='crouch'?.008:.014)+(b.moving?.012:0)+b.recoil*.00045+.015/b.skill;shoot(b,eye,d,spread);
   b.pitch+=.0036;b.yaw+=(Math.random()-.5)*.0018}
 }else{
  b.pitch*=.9;b.peeking=false;if(b.ammo<gunOf(b).mag*Math.min(.75,.25+.35*b.wits))reload(b);
  // back to the rifle once the shooting stops
  if(b.wpn=='pistol'&&(b.other.ammo>0||b.other.mags>0))swapWeapon(b);
  if(b.hurtT>0){ // under fire from someone unseen: break line of sight
   if(!b.cover&&b.threat){const s=findCover(b,b.threat,15);if(s){b.cover=s;setDest(b,s)}}
   dir=follow(b,dt);sprint=!!dir;if(!dir)stance='crouch'}
  else{b.cover=null;checkOrder(b);const o=(b.cvr?coverStep(b,dt,eye):cmdStep(b,dt))||crateStep(b,dt,eye)||orderStep(b,dt);aimed=!!o.aimed;dir=o.dir;sprint=!!o.sprint;if(!dir)stance=o.stance;}
  // where to look: threats and noises first, then what the team has called out, otherwise sweep
  // mostly small glances, now and then a proper look to the side
  if(!sprint&&!aimed){b.watchT-=dt;if(b.watchT<=0){const big=Math.random()<.1+.15*b.wits;b.watchT=big?rand(.6,1.2):rand(1,2.4);b.watch=big?rand(-1.3,1.3):b.watch*.4+rand(-.35,.35)}
   let focus=b.heard||b.threat,cd=60;if(!focus)for(const c of SQ[b.team].contacts.values()){const d=Math.hypot(c.x-b.pos.x,c.z-b.pos.z);if(d<cd){cd=d;focus=c}}
   // nothing known: on the move, look roughly where you're going; standing, look toward the enemy end
   glance(b,focus?yawTo(b,focus)+b.watch*.35:dir?Math.atan2(-dir.x,-dir.z)+b.watch*.45:yawTo(b,{x:b.pos.x*.5,z:-baseZ(b.team)})+b.watch,dt,focus?4.5:3.5)}
  if(sprint&&dir)turnTo(b,Math.atan2(-dir.x,-dir.z),dt,14)}
 const up=perchStep(b,dt);if(up){dir=up.dir;sprint=false;stance='stand';b.cover=null;if(!b.target&&dir)glance(b,Math.atan2(-dir.x,-dir.z),dt,8);else if(!b.target&&up.face!=null)glance(b,up.face+b.watch*.4,dt,3)}
 b.stance=dir?'stand':stance; // on the move they run upright; crouch and prone are for holding still
 // sliding, rolling over and the moment after: stay down
 b.lowT-=dt;
 if(b.down||b.slideT>0||b.flipT>0||b.lowT>0){b.stance='prone';dir=null;sprint=false}
 // sometimes slide into cover at the end of a sprint
 if(sprint&&dir&&b.dest){const d=Math.hypot(b.dest.x-b.pos.x,b.dest.z-b.pos.z);if(d>4&&d<5.5&&b.path.length<2&&Math.random()<dt*8)botSlide(b)}
 // keep your spacing: steer away from close teammates while moving, and never stand on top of one
 for(const o of ALL){if(o===b||!o.alive||o.team!=b.team||Math.abs(o.pos.y-b.pos.y)>1)continue;const x=b.pos.x-o.pos.x,z=b.pos.z-o.pos.z,d=Math.hypot(x,z);
  if(dir&&!b.perch&&d<4&&d>.01){const k=(1-d/4)*.9,nx=dir.x+x/d*k,nz=dir.z+z/d*k,l=Math.hypot(nx,nz);if(l>.2&&isFree(b.pos.x+nx/l,b.pos.z+nz/l,layerOf(b)))dir={x:nx/l,z:nz/l}}
  if(d<.8){const k=d>.01?dt*1.5/d:0;b.pos.x+=x*k||(b.slot%2?1:-1)*dt;b.pos.z+=z*k}}
 if(b.away){b.away.t-=dt;if(b.away.t<=0)b.away=null;else if(dir)dir={x:b.away.x,z:b.away.z}}
 // momentum: the way they move swings round over a fraction of a second instead of snapping (sharp reversals still go at once)
 if(dir&&!b.perch){const m=b.mdir;if(m&&m.x*dir.x+m.z*dir.z>-.3){const k=Math.min(1,dt*(b.target?12:7)),nx=m.x+(dir.x-m.x)*k,nz=m.z+(dir.z-m.z)*k,l=Math.hypot(nx,nz);
  if(l>.2&&isFree(b.pos.x+nx/l*.6,b.pos.z+nz/l*.6,layerOf(b)))dir={x:nx/l,z:nz/l}}b.mdir={x:dir.x,z:dir.z}}else b.mdir=null;
 b.prevX=b.pos.x;b.prevZ=b.pos.z;
 let mx=0,mz=0;if(dir){const sn=Math.sin(b.yaw),cs=Math.cos(b.yaw);mx=dir.x*cs-dir.z*sn;mz=dir.x*sn+dir.z*cs}
 const prog=moveBody(b,mx,mz,sprint&&mz<-.5,dt);
 if(dir&&prog<.25){if(b.perch&&b.stuck>1)b.perch=null;b.stuck+=dt;if(b.stuck>.4)jump(b);if(b.stuck>1.4){b.stuck=0;b.dest=null;b.cover=null}}else b.stuck=0;
 // safety net: pushing on and getting nowhere (a sill, a corner of rubble) -> step off to open ground and plan again
 if(dir&&!b.perch&&!b.climb){const a=b.anchor||(b.anchor={x:b.pos.x,z:b.pos.z,t:0});a.t+=dt;
  if(Math.hypot(b.pos.x-a.x,b.pos.z-a.z)>1.5){a.x=b.pos.x;a.z=b.pos.z;a.t=0}else if(a.t>4){a.t=0;b.away=stepAway(b);b.path=[];b.dest=null}}else b.anchor=null;
}
// one pose routine for the player and the bots, so everyone slides and rolls the same way
function pose(b,dt){const k=Math.min(1,dt*8);b.crouch+=((b.stance=='crouch')-b.crouch)*k;b.prone+=((b.stance=='prone')-b.prone)*k;b.sup+=((b.supine&&b.stance=='prone'?1:0)-b.sup)*Math.min(1,dt*9);
 if(!b.isPlayer&&b.slideT<=0&&b.flipT<=0&&b.fallT<=0)b.bodyYaw+=angWrap(b.yaw-b.bodyYaw)*Math.min(1,dt*(b.stance=='prone'?3:12));
 const arch=Math.sin(Math.PI*flipAt(b)),turn=b.isPlayer||b.slideT>0||b.flipT>0||b.stance=='prone'?b.prone:0;
 b.g.position.copy(b.pos);b.g.rotation.y=b.yaw+angWrap(b.bodyYaw-b.yaw)*(b.isPlayer?turn:Math.min(1,turn*1.05));
 const hip=.85*(1-.42*b.crouch);b.up.position.y=hip;
 b.legs.forEach((l,i)=>{l.position.y=hip;l.scale.y=1-.42*b.crouch-.45*arch;l.rotation.x=arch>0?arch*1.5*(1-b.sup*2):b.moving&&b.prone<.5?Math.sin(b.bob*2+i*Math.PI)*.5:-.35*b.crouch});
 b.rig.rotation.set(-Math.PI/2*b.prone,Math.PI*b.sup,0);b.rig.position.y=.22*b.prone+.4*arch;b.rig.position.z=.9*b.prone;
 b.aim.rotation.x=b.pitch+Math.PI/2*b.prone*(1-2*b.sup);b.aim.position.z=-.3*b.sup;fallPose(b);applyJoints(b);if(b.climb)climbPose(b);else if(b.climbed){b.climbed=false;b.up.rotation.x=0}
 b.gun.visible=!b.climb}
// on a ladder: hands reach up and pull alternately, knees come up one after the other, body leans in
function climbPose(b){const ph=b.pos.y*(Math.PI*2/.6);b.climbed=true;
 b.arms.forEach((a,i)=>{const w=Math.sin(ph+i*Math.PI);a.sh.rotation.set(1.3+.45*w,i?-.22:.22,0);a.el.rotation.x=-.5-.35*w});
 b.legs.forEach((l,i)=>{const k=Math.max(0,Math.sin(ph+i*Math.PI+Math.PI/2));l.rotation.x=.95*k;b.knees[i].rotation.x=-1.1*k});
 b.up.rotation.x=-.12;b.aim.rotation.x=-.2}

// attackers with a clear line to the crate shoot it in bursts, even from far off
function crateStep(b,dt,eye){const C=CRATE;if(!C.alive||b.team!=ROUND.atk||b.role!='shoot'||b.cmd)return null;
 const c=C.center,hd=Math.hypot(c.x-b.pos.x,c.z-b.pos.z);if(hd>75||hd<2.5)return null;
 const k=(CRATE_L/2+.15)/hd,vis={x:c.x-(c.x-b.pos.x)*k,y:c.y,z:c.z-(c.z-b.pos.z)*k};if(!clear(eye,vis))return null;
 b.dest=null;b.cs=(b.cs||0)+dt;const yaw=Math.atan2(-(c.x-b.pos.x),-(c.z-b.pos.z)),pitch=Math.atan2(c.y-eye.y,hd);turnTo(b,yaw,dt,8);b.pitch=pitch;dryCheck(b);
 if(b.cs%1.6<.9&&Math.abs(angWrap(yaw-b.yaw))<.1&&b.cd<=0&&b.ammo>0&&b.reloading<=0&&b.swapT<=0&&b.flipT<=0&&!reeling(b)){
  shoot(b,eye,new THREE.Vector3(-Math.sin(b.yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(b.yaw)*Math.cos(pitch)),.03+hd*.0012)}
 return{dir:null,stance:'crouch',aimed:true}}
