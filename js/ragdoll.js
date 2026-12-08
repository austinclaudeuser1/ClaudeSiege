// ragdoll.js: Bullet reactions: sprung joints, aim knock, stumble, knockdown, death collapse.
// All angles are offsets added on top of the normal pose.
const STUMBLE=1,FALL=.65;
// mid-stumble or mid-fall: can't shoot
const reeling=e=>e.fallT>0||e.stumbleT>0;
const JOINTS=['tipX','tipZ','neckX','neckZ','lean','roll','twist','shL','shR','elL','elR','hipL','hipR','knL','knR'];
function resetBody(e){e.j={};for(const n of JOINTS)e.j[n]={x:0,v:0,to:0};Object.assign(e,{fallT:0,down:false,rolling:false,stumbleT:0,stumbleS:1,invT:0,kickY:0,kickP:0,dead:null})}
const kick=(e,n,v)=>e.j[n].v+=v;
// h: {part:'h'|'b'|'a'|'l', side:'L'|'R', dir: world bullet direction, power}
function hitReact(e,h){
 const d=h.dir.clone().applyQuaternion(e.up.getWorldQuaternion(new THREE.Quaternion()).invert()),p=h.power*1.9,s=h.side=='L'?-1:1,S_=h.side||'R';
 // whole body gets shoved the way the bullet was travelling
 kick(e,'tipX',5*d.z*p);kick(e,'tipZ',-5*d.x*p);
 if(h.part=='h'){kick(e,'neckX',16*d.z*p);kick(e,'neckZ',-13*d.x*p);kick(e,'lean',4*d.z*p);e.kickP+=2.6*d.z*p}
 else if(h.part=='b'){kick(e,'lean',8*d.z*p);kick(e,'roll',-5*d.x*p);kick(e,'neckX',-5*d.z*p);kick(e,'shL',4*p);kick(e,'shR',4*p);e.kickP+=1.1*d.z*p}
 else if(h.part=='a'){kick(e,'twist',-11*s*d.z*p);kick(e,'sh'+S_,-13*d.z*p);kick(e,'el'+S_,10*p);kick(e,'roll',-3*d.x*p);e.kickY+=-4*s*d.z*p;e.kickP+=1.2*p}
 else{kick(e,'hip'+S_,-12*d.z*p);kick(e,'kn'+S_,-14*p);kick(e,'roll',-3*s*p);kick(e,'lean',-4*p);e.kickP-=.8*p}}
// leg shot: a healthy fighter only stumbles; a wounded one goes down on their back, then hip-heists onto their stomach
function legHit(e,hpBefore,side){if(e.stance=='prone')return;
 if(hpBefore>90){e.stumbleT=STUMBLE;e.stumbleS=side=='L'?-1:1;return}
 e.stance='prone';e.supine=true;e.slideT=0;e.flipT=0;e.fallT=FALL;e.stumbleT=0;e.rolling=true;e.vy=Math.min(e.vy,0);e.bodyYaw=e.yaw+Math.PI;
 if(!e.isPlayer){e.down=true;e.lowT=FALL+Math.random()*1.4}}
// advance springs and the aim knock
function bodyStep(e,dt){
 const dead=!!e.dead,k=dead?14:55,c=dead?4:7;
 for(const n of JOINTS){const j=e.j[n];j.v+=((j.to-j.x)*k-j.v*(dead&&n.startsWith('neck')?8:c))*dt;j.x=Math.max(-2,Math.min(2,j.x+j.v*dt))}
 if(dead)return;
 if(e.fallT<=0&&e.flipT<=0)e.rolling=false;
 e.yaw+=e.kickY*dt;e.pitch=Math.max(-1.45,Math.min(1.45,e.pitch+e.kickP*dt));const f=Math.exp(-10*dt);e.kickY*=f;e.kickP*=f;
 e.stumbleT=Math.max(0,e.stumbleT-dt)}
function applyJoints(e){const j=e.j,live=!e.dead,cl=(v,m)=>Math.max(-m,Math.min(m,v));
 // stumble: knees give out, body folds over and lurches toward the hurt leg, arms flail
 const t=e.stumbleT/STUMBLE,st=live&&t>0?Math.sin(Math.PI*Math.min(1,(1-t)*1.6)/2)*Math.min(1,t*2.5):0,wob=Math.sin((1-t)*14)*st,s=e.stumbleS;
 const fl=live&&e.fallT>0?Math.sin(Math.PI*(1-e.fallT/FALL)):0;
 e.up.rotation.set(cl(j.lean.x,.8)-.9*st,cl(j.twist.x,1.2)+.3*wob,cl(j.roll.x,.6)-.45*s*st);e.neck.rotation.set(cl(j.neckX.x,1.3)+.4*st+.5*fl,0,cl(j.neckZ.x,1));
 ['L','R'].forEach((n,i)=>{const a=e.arms[i],hurt=(i?1:-1)==s?1:.5;a.sh.rotation.set(a.rx+j['sh'+n].x+1.3*fl+.7*wob*(i?1:-1)+.5*st,a.ry+(i?-1:1)*.8*fl,0);a.el.rotation.x=j['el'+n].x+.6*fl;
  e.legs[i].rotation.x+=j['hip'+n].x+.9*st*hurt+fl*(i?1.2:.7);e.knees[i].rotation.x=Math.min(0,j['kn'+n].x)-1.7*st*hurt-fl*.8});
 if(live){e.rig.rotation.x+=cl(j.tipX.x,.45)*(1-e.prone);e.rig.rotation.z+=(cl(j.tipZ.x,.45)-.3*s*st)*(1-e.prone);e.rig.position.y-=.22*st}
 e.gun.rotation.set((j.shL.x+j.shR.x)*.4+.8*fl-.5*st,(j.elR.x-j.elL.x)*.3,.4*wob)}
// where the gun really points compared to where you're aiming: wobble, walk bob, hit flinch, stumble and fall.
// The player's view and the bots' bullets both use this. ads: 0 = hip, 1 = sighted. t: seconds.
function sway(e,t,ads){const mv=e.moving?1:0,sf=e.spr?1.8:1,stf=e.stance=='prone'?.35:e.stance=='crouch'?.65:1,hurt=1+(1-Math.max(0,e.hp)/100)*1.5,wa=stf*hurt*(mv?(e.spr?.011:.006):.0028)*CFG.wobble*(1+(CFG.adsWobble-1)*ads);
 const wy=(Math.sin(t*1.3)+Math.sin(t*2.9+1.7)*.6)*wa,wp=(Math.sin(t*1.1+.5)+Math.sin(t*3.3)*.5)*wa*.8+Math.sin(e.bob)*.007*mv*sf*stf;
 if(!e.j)return{pitch:wp,yaw:wy,wy}; // not spawned yet
 const j=e.j,st=e.stumbleT>0?Math.sin(Math.PI*e.stumbleT/STUMBLE):0,fq=e.fallT>0?Math.sin(Math.PI*(1-e.fallT/FALL)):0;
 return{pitch:wp+(j.neckX.x+j.lean.x+j.tipX.x)*.35-st*.35+fq*.9,yaw:wy+j.twist.x*.25,wy}}
// knocked over backwards: topple from the feet, speeding up, until flat on your back
function fallPose(e){if(!(e.fallT>0))return;const q=1-e.fallT/FALL,p=q*q;e.prone=e.sup=p;
 e.g.rotation.y=e.yaw;e.rig.rotation.set(Math.PI/2*p,0,0);e.rig.position.set(0,.22*p+.35*Math.sin(Math.PI*q),-.9*p);
 const hip=.85;e.up.position.y=hip;e.legs.forEach(l=>{l.position.y=hip;l.scale.y=1;l.rotation.x=0});
 e.aim.rotation.x=e.pitch-Math.PI/2*p;e.aim.position.z=-.3*p}
// death: same shove, but nothing pulls back. The body topples the way the bullet pushed it.
function die(e,h){
 const yaw=e.g.rotation.y,sn=Math.sin(yaw),cs=Math.cos(yaw);let lx=h.dir.x*cs-h.dir.z*sn,lz=h.dir.x*sn+h.dir.z*cs;
 let back=lz>=0?1:-1;
 // don't topple through a wall: go the other way, or slump if both sides are blocked
 const room=s=>los(e.pos.x,e.pos.y+.5,e.pos.z,e.pos.x+sn*s*1.8,e.pos.y+.5,e.pos.z+cs*s*1.8);
 let amt=1;if(!room(back)){if(room(-back))back=-back;else amt=.25}
 const r=e.rig.rotation;
 e.dead={t:0,push:{x:h.dir.x,z:h.dir.z},flat:e.prone>.5,back,x:Math.PI/2*back*amt,z:Math.max(-.35,Math.min(.35,-lx*.5))*amt,from:{x:r.x,z:r.z,y:e.rig.position.y}};
 e.fallT=e.stumbleT=e.kickY=e.kickP=0;
 for(const n of JOINTS){const rnd1=Math.random()-.5;e.j[n].to=n[0]=='s'?rnd1*1.4:n.startsWith('neck')?rnd1*.8:n.startsWith('el')?rnd1:0}}
function corpse(e,dt){const D=e.dead;if(!D)return;D.t=Math.min(1,D.t+dt/.7);
 const sp=3*(1-D.t)*dt;e.pos.x+=D.push.x*sp;e.pos.z+=D.push.z*sp;collide(e.pos,.35,e.pos.y,e.pos.y+1);
 const gy=groundAt(e.pos.x,e.pos.z,e.pos.y);e.pos.y=Math.max(gy,e.pos.y-6*dt);e.g.position.copy(e.pos);bodyStep(e,dt);const k=D.t*D.t;
 if(D.flat)e.rig.position.y=D.from.y+(Math.min(D.from.y,.22)-D.from.y)*k;
 else{e.rig.rotation.x=D.from.x+(D.x-D.from.x)*k;e.rig.rotation.z=D.from.z+(D.z-D.from.z)*k;e.rig.position.y=D.from.y+((D.back<0?.36:.18)-D.from.y)*k}
 const buckle=D.flat?0:Math.sin(Math.PI*D.t);
 e.legs.forEach(l=>l.rotation.x=buckle*.7);applyJoints(e);e.knees.forEach(n=>n.rotation.x-=buckle*1.3);
 e.aim.rotation.x*=Math.exp(-6*dt);e.aim.position.z*=Math.exp(-6*dt)}
