// bots.js: Bot AI: vision, detection, reaction, aim, stance, movement, and bot posing.
// ---------- bot brain ----------
const tmp=new THREE.Vector3(),tmp2=new THREE.Vector3();
const angWrap=a=>((a+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI;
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
 if(best!==b.target){if(best){b.react=.22+Math.random()*.25/b.skill;b.err.set((Math.random()-.5)*.35,(Math.random()-.5)*.2).multiplyScalar(1+bd/40);b.stanceT=0}b.target=best}
 let mx=0,mz=0,sprint=false;
 if(b.target){const t=b.target;b.lastSeen=t.pos.clone();b.alert=6;
  const c=chestOf(t,tmp),dx=c.x-eye.x,dz=c.z-eye.z,dy=c.y-eye.y,hd=Math.hypot(dx,dz);
  // aim error settles over time, gets bigger when target moves or bot moves
  b.err.multiplyScalar(Math.exp(-dt*2.2*b.skill));if(t.moving)b.err.x+=(Math.random()-.5)*dt*.15;
  let wantYaw=Math.atan2(-dx,-dz)+b.err.x,wantPitch=Math.atan2(dy,hd)+b.err.y;
  const wa=(b.stance=='prone'?.3:b.stance=='crouch'?.6:1)*(b.moving?2.6:1)*(1+(1-Math.max(0,b.hp)/100)*1.5)*.005/b.skill,pt=performance.now()/1000+b.skill*17;
  wantYaw+=(Math.sin(pt*1.9)+Math.sin(pt*4.1)*.5)*wa;wantPitch+=(Math.sin(pt*1.5+1)+Math.sin(pt*3.7)*.5)*wa*.8;
  const turn=5*dt;const dyaw=angWrap(wantYaw-b.yaw);b.yaw+=Math.max(-turn,Math.min(turn,dyaw));b.pitch+=Math.max(-turn,Math.min(turn,wantPitch-b.pitch));
  // combat stance and movement
  b.stanceT-=dt;if(b.stanceT<=0){b.stanceT=1.5+Math.random()*2.5;const r=Math.random();b.stance=hd>30&&r<.25?'prone':r<.55?'crouch':'stand';b.strafe=Math.random()<.5?-1:1;b.push=hd>45?-.6:hd<10?.5:0}
  if(b.stance!='prone')mx=b.strafe;mz=b.push||0;if(b.stance=='stand'&&Math.random()<dt*.35)jump(b);if(Math.random()<dt*.5)b.strafe*=-1;
  b.react-=dt;
  if(b.react<=0&&b.reloading<=0&&b.cd<=0&&b.ammo>0&&Math.abs(dyaw)<.12&&b.pause<=0){
   const dir=new THREE.Vector3(-Math.sin(b.yaw)*Math.cos(b.pitch),Math.sin(b.pitch),-Math.cos(b.yaw)*Math.cos(b.pitch));
   const spread=(b.stance=='prone'?.01:b.stance=='crouch'?.018:.03)+(b.moving?.02:0)+b.recoil*.003+.02/b.skill;shoot(b,eye,dir,spread);
   b.burst++;if(b.burst>=3+((Math.random()*5)|0)){b.burst=0;b.pause=.25+Math.random()*.5}}
  b.pause-=dt;
 }else{
  // no target: investigate sounds/last sighting, otherwise patrol
  if(b.stance!='stand'&&Math.random()<dt*.8)b.stance='stand';
  let goal=b.goal;if(b.heard){goal=b.heard}else if(b.lastSeen&&b.alert>0)goal=b.lastSeen;b.alert-=dt;
  const dx=goal.x-b.pos.x,dz=goal.z-b.pos.z,dist=Math.hypot(dx,dz);
  if(b.heard&&b.alert>2){const wy=Math.atan2(-dx,-dz);b.yaw+=angWrap(wy-b.yaw)*Math.min(1,dt*6);}
  if(dist<2.5){if(b.heard){b.heard=null}else if(b.lastSeen){b.lastSeen=null}else b.goal.copy(spawnPoint())}
  else{const wy=Math.atan2(-dx,-dz)+Math.sin(performance.now()/700+b.skill*9)*.35;b.yaw+=angWrap(wy-b.yaw)*Math.min(1,dt*4);mz=-1;sprint=b.alert>0&&dist>15}
  b.pitch*=.9;if(b.ammo<12&&b.reloading<=0)reload(b)}
 const prog=moveBody(b,mx,mz,sprint,dt);
 if((mx||mz)&&prog<.25){b.stuck+=dt;if(b.stuck>.4)jump(b);if(b.stuck>1.4){b.stuck=0;b.strafe*=-1;if(!b.target)b.goal.copy(spawnPoint())}}else b.stuck=0;
}
function posePlayer(dt){const b=P,k=Math.min(1,dt*8);b.crouch+=((b.stance=='crouch')-b.crouch)*k;b.prone+=((b.stance=='prone')-b.prone)*k;b.sup+=((b.supine&&b.stance=='prone'?1:0)-b.sup)*Math.min(1,dt*7);
 b.g.position.copy(b.pos);b.g.rotation.y=b.yaw+angWrap(b.bodyYaw-b.yaw)*b.prone;
 const hip=.85*(1-.42*b.crouch);b.up.position.y=hip;b.legs.forEach((l,i)=>{l.position.y=hip;l.scale.y=1-.42*b.crouch;l.rotation.x=b.moving&&b.prone<.5?Math.sin(b.bob*2+i*Math.PI)*.5:-.35*b.crouch});
 b.rig.rotation.set(-Math.PI/2*b.prone,Math.PI*b.sup,0);b.rig.position.y=.22*b.prone;b.rig.position.z=.9*b.prone;b.up.rotation.x=0}
function poseBot(b,dt,t){const k=Math.min(1,dt*8);b.crouch+=((b.stance=='crouch')-b.crouch)*k;b.prone+=((b.stance=='prone')-b.prone)*k;
 b.g.position.copy(b.pos);b.g.rotation.y=b.yaw;
 const hip=.85*(1-.42*b.crouch);b.up.position.y=hip;b.legs.forEach((l,i)=>{l.position.y=hip;l.scale.y=1-.42*b.crouch;l.rotation.x=b.moving&&b.prone<.5?Math.sin(b.bob*2+i*Math.PI)*.5:-.35*b.crouch});
 b.rig.rotation.x=-Math.PI/2*b.prone;b.rig.position.y=.22*b.prone;b.rig.position.z=.9*b.prone;
 b.aim.rotation.x=b.pitch+Math.PI/2*b.prone;b.up.rotation.x=0}
