// ragdoll.js: Bullet reactions: sprung joints, aim knock, stumble, knockdown, death ragdoll.
// All angles are offsets added on top of the normal pose.
const STUMBLE=1,FALL=.65;
// mid-stumble or mid-fall: can't shoot
const reeling=e=>e.fallT>0||e.stumbleT>0;
const JOINTS=['tipX','tipZ','neckX','neckZ','lean','roll','twist','shL','shR','elL','elR','hipL','hipR','knL','knR'];
function resetBody(e){revive(e);e.j={};for(const n of JOINTS)e.j[n]={x:0,v:0,to:0};Object.assign(e,{fallT:0,down:false,stumbleT:0,stumbleS:1,invT:0,kickY:0,kickP:0,dead:null})}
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
 e.stance='prone';e.supine=true;e.slideT=0;e.flipT=0;e.fallT=FALL;e.stumbleT=0;e.vy=Math.min(e.vy,0);e.bodyYaw=e.yaw+Math.PI;
 e.down=true;if(!e.isPlayer)e.lowT=FALL+Math.random()*1.4}
// advance springs and the aim knock
function bodyStep(e,dt){
 for(const n of JOINTS){const j=e.j[n];j.v+=((j.to-j.x)*55-j.v*7)*dt;j.x=Math.max(-2,Math.min(2,j.x+j.v*dt))}
 e.yaw+=e.kickY*dt;e.pitch=Math.max(-1.45,Math.min(1.45,e.pitch+e.kickP*dt));const f=Math.exp(-10*dt);e.kickY*=f;e.kickP*=f;
 if(e.down&&e.fallT<=0&&e.flipT<=0)e.down=false;
 e.stumbleT=Math.max(0,e.stumbleT-dt)}
function applyJoints(e){const j=e.j,cl=(v,m)=>Math.max(-m,Math.min(m,v));
 // stumble: knees give out, body folds over and lurches toward the hurt leg, arms flail
 const t=e.stumbleT/STUMBLE,st=t>0?Math.sin(Math.PI*Math.min(1,(1-t)*1.6)/2)*Math.min(1,t*2.5):0,wob=Math.sin((1-t)*14)*st,s=e.stumbleS;
 const fl=e.fallT>0?Math.sin(Math.PI*(1-e.fallT/FALL)):0;
 e.up.rotation.set(cl(j.lean.x,.8)-.9*st,cl(j.twist.x,1.2)+.3*wob,cl(j.roll.x,.6)-.45*s*st);e.neck.rotation.set(cl(j.neckX.x,1.3)+.4*st+.5*fl,0,cl(j.neckZ.x,1));
 ['L','R'].forEach((n,i)=>{const a=e.arms[i],hurt=(i?1:-1)==s?1:.5;a.sh.rotation.set(a.rx+j['sh'+n].x+1.3*fl+.7*wob*(i?1:-1)+.5*st,a.ry+(i?-1:1)*.8*fl,0);a.el.rotation.x=j['el'+n].x+.6*fl;
  e.legs[i].rotation.x+=j['hip'+n].x+.9*st*hurt+fl*(i?1.2:.7);e.knees[i].rotation.x=Math.min(0,j['kn'+n].x)-1.7*st*hurt-fl*.8});
 {e.rig.rotation.x+=cl(j.tipX.x,.45)*(1-e.prone);e.rig.rotation.z+=(cl(j.tipZ.x,.45)-.3*s*st)*(1-e.prone);e.rig.position.y-=.22*st}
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
// death: every muscle lets go. The body becomes loose points joined by fixed-length bones, and the model is bent to follow them.
// points: 0/1 hips, 2/3 shoulders, 4 head, 5/6 elbows, 7/8 hands, 9/10 knees, 11/12 feet (left/right)
const RAD=[.15,.15,.16,.16,.15,.08,.08,.07,.07,.11,.11,.1,.1];
// [a, b, length, 1 = only stops them getting closer than this]
const BONES=[[0,1,.26],[2,3,.5],[0,2,.61],[1,3,.61],[0,3,.71],[1,2,.71],[4,2,.39],[4,3,.39],[4,0,.8,1],[4,1,.8,1],
 [2,5,.25],[5,7,.25],[3,6,.21],[6,8,.21],[0,9,.39],[9,11,.39],[1,10,.39],[10,12,.39],[0,11,.3,1],[1,12,.3,1],[9,10,.2,1],[11,12,.2,1],[9,2,.5,1],[10,3,.5,1]];
const V3=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),DOWN=V3(0,-1,0),UPV=V3(0,1,0),FWD=V3(0,0,-1);
function die(e,h){
 // remember how the model was put together, so respawn can rebuild it
 const saved=[e.rig,e.up,e.aim,e.neck,...e.legs,...e.knees,...e.arms.flatMap(a=>[a.sh,a.el]),e.gun].map(o=>({o,p:o.position.clone(),q:o.quaternion.clone(),s:o.scale.clone()}));
 e.g.updateMatrixWorld(true);const at=(o,x=0,y=0,z=0)=>o.localToWorld(V3(x,y,z));
 const pts=[at(e.legs[0]),at(e.legs[1]),at(e.up,-.25,.6),at(e.up,.25,.6),at(e.neck,0,.17),...e.arms.map(a=>at(a.el)),at(e.arms[0].el,0,0,-.25),at(e.arms[1].el,0,0,-.21),...e.knees.map(k=>at(k)),...e.knees.map(k=>at(k,0,-.38))];
 // fit the points to the bone lengths first (crouched legs are drawn squashed), or the body springs into the air
 const reach=(a,b,len)=>pts[b].sub(pts[a]).setLength(len).add(pts[a]);
 [[2,5,.25],[5,7,.25],[3,6,.21],[6,8,.21]].forEach(b=>reach(...b));
 for(const i of[0,1]){const hp=pts[i],ft=pts[11+i],d=ft.clone().sub(hp),l=Math.min(.77,Math.max(.3,d.length()));d.setLength(l);ft.copy(hp).add(d);
  const bend=V3(-Math.sin(e.g.rotation.y),0,-Math.cos(e.g.rotation.y));bend.addScaledVector(d,-bend.dot(d)/(l*l)).normalize();
  pts[9+i].copy(hp).addScaledVector(d,.5).addScaledVector(bend,Math.sqrt(.39*.39-l*l/4))}
 // starting speed: knees buckle forward, hips drop back, and the bullet shoves whatever it hit
 const fwd=V3(-Math.sin(e.g.rotation.y),0,-Math.cos(e.g.rotation.y)),s=h.side=='L'?0:1;
 const hit={h:[4],b:[2,3],a:[2+s,5+s,7+s],l:[s,9+s,11+s]}[h.part];
 const body=pts.map((p,i)=>{const v=V3(Math.random()-.5,0,Math.random()-.5).multiplyScalar(.6);
  if(i<11)v.addScaledVector(h.dir,(i>=9?.3:1.2)*h.power);if(hit.includes(i))v.addScaledVector(h.dir,2.5*h.power);
  if(i==9||i==10)v.addScaledVector(fwd,1.8);if(i<2)v.addScaledVector(fwd,-.7);
  return{p,v,old:V3()}});
 // the rifle slips out of their hands
 setGun(e.gun,e.wpn);S.attach(e.gun);
 e.dead={t:0,acc:0,pts:body,saved,gunV:V3(h.dir.x+(Math.random()-.5),1,h.dir.z+(Math.random()-.5)),gunSide:Math.random()<.5?1:-1};
 e.fallT=e.stumbleT=e.kickY=e.kickP=0}
// put the model back together for respawn
function revive(e){const D=e.dead;if(!D)return;e.aim.add(e.gun);for(const{o,p,q,s}of D.saved){o.position.copy(p);o.quaternion.copy(q);o.scale.copy(s)}e.dead=null}
function ragStep(body,dt){const drag=Math.exp(-.8*dt),d=V3();
 for(const a of body){a.old.copy(a.p);a.v.y-=14*dt;a.v.multiplyScalar(drag);a.p.addScaledVector(a.v,dt)}
 for(let k=0;k<8;k++){
  for(const[i,j,len,min]of BONES){const a=body[i].p,b=body[j].p;d.subVectors(b,a);const l=d.length()||1e-4;if(min&&l>=len)continue;d.multiplyScalar((l-len)/l*.5);a.add(d);b.sub(d)}
  // knees only bend one way
  const side=V3().subVectors(body[1].p,body[0].p),spine=V3().addVectors(body[2].p,body[3].p).sub(body[0].p).sub(body[1].p),front=spine.cross(side).normalize().negate();
  for(const i of[0,1]){const kn=body[9+i].p,b=d.addVectors(body[i].p,body[11+i].p).multiplyScalar(.5).sub(kn).dot(front);if(b>0){kn.addScaledVector(front,b*.2);body[i].p.addScaledVector(front,-b*.1);body[11+i].p.addScaledVector(front,-b*.1)}}
  body.forEach((a,i)=>{const r=RAD[i];collide(a.p,r,a.p.y-r,a.p.y+r);const gy=groundAt(a.p.x,a.p.z,a.old.y)+r;if(a.p.y<gy){a.p.y=gy;a.ground=true}})}
 for(const a of body){a.v.subVectors(a.p,a.old).divideScalar(dt);if(a.ground){const f=Math.exp(-12*dt);a.v.x*=f;a.v.z*=f;a.v.y=Math.min(a.v.y,0);a.ground=false}a.v.clampLength(0,12)}}
// bend the model to match the points
function ragPose(e){const p=e.dead.pts.map(a=>a.p.clone());
 e.rig.position.set(0,0,0);e.rig.quaternion.identity();e.g.updateMatrixWorld(true);for(const v of p)e.rig.worldToLocal(v);
 const mid=(a,b)=>V3().addVectors(p[a],p[b]).multiplyScalar(.5),hips=mid(0,1),sh=mid(2,3);
 const y=V3().subVectors(sh,hips).normalize(),x=V3().subVectors(p[3],p[2]).add(p[1]).sub(p[0]);x.addScaledVector(y,-x.dot(y)).normalize();
 e.up.position.copy(hips);e.up.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x,y,V3().crossVectors(x,y)));
 e.aim.position.set(0,.6,0);e.aim.quaternion.identity();
 const inv=e.up.quaternion.clone().invert(),local=(a,b)=>V3().subVectors(b,a).normalize().applyQuaternion(inv);
 e.neck.quaternion.setFromUnitVectors(UPV,local(sh,p[4]));
 e.arms.forEach((a,i)=>{a.sh.position.set(i?.31:-.31,0,0);a.sh.quaternion.setFromUnitVectors(FWD,local(p[2+i],p[5+i]));
  a.el.quaternion.setFromUnitVectors(FWD,local(p[5+i],p[7+i]).applyQuaternion(a.sh.quaternion.clone().invert()))});
 e.legs.forEach((l,i)=>{l.position.copy(p[i]);l.scale.set(1,1,1);l.quaternion.setFromUnitVectors(DOWN,V3().subVectors(p[9+i],p[i]).normalize());
  e.knees[i].quaternion.setFromUnitVectors(DOWN,V3().subVectors(p[11+i],p[9+i]).normalize().applyQuaternion(l.quaternion.clone().invert()))})}
function corpse(e,dt){const D=e.dead;if(!D||D.t>6)return;D.t+=dt; // stop simulating once settled
 for(D.acc+=dt;D.acc>=1/120;D.acc-=1/120)ragStep(D.pts,1/120);
 // the entity's position follows the body, for the camera and shadows
 e.pos.addVectors(D.pts[0].p,D.pts[1].p).multiplyScalar(.5);e.pos.y=groundAt(e.pos.x,e.pos.z,e.pos.y+.2);e.g.position.copy(e.pos);ragPose(e);
 const g=e.gun,gy=groundAt(g.position.x,g.position.z,g.position.y)+.05;D.gunV.y-=14*dt;g.position.addScaledVector(D.gunV,dt);collide(g.position,.1,g.position.y,g.position.y+.1);
 if(g.position.y<=gy){g.position.y=gy;D.gunV.set(0,0,0);g.quaternion.slerp(new THREE.Quaternion().setFromEuler(new THREE.Euler(0,g.rotation.y,D.gunSide*Math.PI/2,'YXZ')),Math.min(1,dt*12))}}
