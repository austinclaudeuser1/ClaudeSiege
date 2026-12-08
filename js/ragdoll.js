// ragdoll.js: Bullet reactions: sprung joints, aim knock, stumble, knockdown, death collapse.
// All angles are offsets added on top of the normal pose.
const JOINTS=['neckX','neckZ','lean','roll','twist','shL','shR','elL','elR','hipL','hipR','knL','knR'];
function resetBody(e){e.j={};for(const n of JOINTS)e.j[n]={x:0,v:0,to:0};Object.assign(e,{fallT:0,down:false,stumbleT:0,kickY:0,kickP:0,dead:null})}
const kick=(e,n,v)=>e.j[n].v+=v;
// h: {part:'h'|'b'|'a'|'l', side:'L'|'R', dir: world bullet direction, power}
function hitReact(e,h){
 const d=h.dir.clone().applyQuaternion(e.up.getWorldQuaternion(new THREE.Quaternion()).invert()),p=h.power,s=h.side=='L'?-1:1,S_=h.side||'R';
 if(h.part=='h'){kick(e,'neckX',16*d.z*p);kick(e,'neckZ',-13*d.x*p);kick(e,'lean',4*d.z*p);e.kickP+=2.6*d.z*p}
 else if(h.part=='b'){kick(e,'lean',8*d.z*p);kick(e,'roll',-5*d.x*p);kick(e,'neckX',-5*d.z*p);kick(e,'shL',4*p);kick(e,'shR',4*p);e.kickP+=1.1*d.z*p}
 else if(h.part=='a'){kick(e,'twist',-11*s*d.z*p);kick(e,'sh'+S_,-13*d.z*p);kick(e,'el'+S_,10*p);kick(e,'roll',-3*d.x*p);e.kickY+=-4*s*d.z*p;e.kickP+=1.2*p}
 else{kick(e,'hip'+S_,-12*d.z*p);kick(e,'kn'+S_,-14*p);kick(e,'roll',-3*s*p);kick(e,'lean',-4*p);e.kickP-=.8*p}}
// leg shot: a healthy fighter only stumbles; a wounded one goes down on their back, then hip-heists onto their stomach
function legHit(e,hpBefore){if(e.stance=='prone')return;
 if(hpBefore>90){e.stumbleT=.6;return}
 e.stance='prone';e.supine=true;e.slideT=0;e.flipT=0;e.fallT=.35;e.vy=Math.min(e.vy,0);e.bodyYaw=e.yaw+Math.PI;
 if(!e.isPlayer){e.down=true;e.lowT=.35+Math.random()*1.4}}
// advance springs and the aim knock
function bodyStep(e,dt){
 const dead=!!e.dead,k=dead?14:90,c=dead?5:11;
 for(const n of JOINTS){const j=e.j[n];j.v+=((j.to-j.x)*k-j.v*c)*dt;j.x=Math.max(-1.4,Math.min(1.4,j.x+j.v*dt))}
 if(dead)return;
 e.yaw+=e.kickY*dt;e.pitch=Math.max(-1.45,Math.min(1.45,e.pitch+e.kickP*dt));const f=Math.exp(-10*dt);e.kickY*=f;e.kickP*=f;
 e.stumbleT=Math.max(0,e.stumbleT-dt)}
function applyJoints(e){const j=e.j,st=Math.sin(Math.PI*e.stumbleT/.6);
 e.up.rotation.set(j.lean.x-.3*st,j.twist.x,j.roll.x);e.neck.rotation.set(j.neckX.x,0,j.neckZ.x);
 ['L','R'].forEach((s,i)=>{const a=e.arms[i];a.sh.rotation.set(a.rx+j['sh'+s].x,a.ry,0);a.el.rotation.x=j['el'+s].x;
  e.legs[i].rotation.x+=j['hip'+s].x;e.knees[i].rotation.x=Math.min(0,j['kn'+s].x)});
 e.gun.rotation.set((j.shL.x+j.shR.x)*.4,(j.elR.x-j.elL.x)*.3,0)}
// death: same shove, but nothing pulls back. The body topples the way the bullet pushed it.
function die(e,h){
 const yaw=e.g.rotation.y,sn=Math.sin(yaw),cs=Math.cos(yaw);let lx=h.dir.x*cs-h.dir.z*sn,lz=h.dir.x*sn+h.dir.z*cs;
 let back=lz>=0?1:-1;
 // don't topple through a wall: go the other way, or slump if both sides are blocked
 const room=s=>los(e.pos.x,e.pos.y+.5,e.pos.z,e.pos.x+sn*s*1.8,e.pos.y+.5,e.pos.z+cs*s*1.8);
 let amt=1;if(!room(back)){if(room(-back))back=-back;else amt=.25}
 const r=e.rig.rotation;
 e.dead={t:0,flat:e.prone>.5,back,x:Math.PI/2*back*amt,z:Math.max(-.35,Math.min(.35,-lx*.5))*amt,from:{x:r.x,z:r.z,y:e.rig.position.y}};
 e.fallT=e.stumbleT=e.kickY=e.kickP=0;
 for(const n of JOINTS){const rnd1=Math.random()-.5;e.j[n].to=n[0]=='s'?rnd1*1.4:n.startsWith('neck')?rnd1*.8:n.startsWith('el')?rnd1:0}}
function corpse(e,dt){const D=e.dead;if(!D)return;D.t=Math.min(1,D.t+dt/.7);bodyStep(e,dt);const k=D.t*D.t;
 if(!D.flat){e.rig.rotation.x=D.from.x+(D.x-D.from.x)*k;e.rig.rotation.z=D.from.z+(D.z-D.from.z)*k;e.rig.position.y=D.from.y+((D.back<0?.36:.18)-D.from.y)*k}
 const buckle=D.flat?0:Math.sin(Math.PI*D.t);
 e.legs.forEach(l=>l.rotation.x=buckle*.7);applyJoints(e);e.knees.forEach(n=>n.rotation.x-=buckle*1.3);
 e.aim.rotation.x*=Math.exp(-6*dt)}
