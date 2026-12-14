// main.js: Per-frame update loop, camera, leaderboard and HUD.
// ---------- main update ----------
let zoom=1,lastYaw=0,lastPitch=0,glY=0,glP=0;const angW=a=>Math.atan2(Math.sin(a),Math.cos(a));
// dead: no more control, the view is the model's own face. A short blend hides the handover.
function deathCam(dt){const D=P.dead,q=P.neck.getWorldQuaternion(new THREE.Quaternion()),p=P.neck.localToWorld(new THREE.Vector3(0,.15,-.14));
 if(!D.cam){D.cam={t:0,q:q.clone().invert().multiply(D.view.q),p:D.view.p.clone().sub(p)}}
 const c=D.cam;c.t=Math.min(1,c.t+dt/.18);
 cam.quaternion.copy(q).multiply(c.q.clone().slerp(new THREE.Quaternion(),c.t));cam.position.copy(p).addScaledVector(c.p,1-c.t);
 cam.position.y=Math.max(cam.position.y,groundAt(cam.position.x,cam.position.z,P.pos.y+.1)+.08)}
// first-person hands for ladders: two gloves that reach up and pull alternately, while the rifle is slung out of view
const hands=new THREE.Group(),glove=new THREE.MeshLambertMaterial({color:0x3a3a2c});cam.add(hands);hands.visible=false;
[-1,1].forEach(s=>{const h=new THREE.Mesh(box(.1,.1,.22),glove);h.position.set(s*.2,-.2,-.45);hands.add(h);const a=new THREE.Mesh(box(.08,.08,.5),glove);a.position.set(s*.2,-.28,-.2);a.rotation.x=.3;hands.add(a)});
function update(dt,t){
 sky.material.uniforms.t.value=t;
 for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t-=dt;if(f.v){f.v.y-=9*dt;f.o.position.addScaledVector(f.v,dt);f.o.material.opacity=f.t*2}else f.o.material.opacity=f.t/f.max*.85;if(f.t<=0){S.remove(f.o);f.o.geometry.dispose();fx.splice(i,1)}}
 bloodStep(dt);
 hitList=ALL.filter(e=>e.alive||(e.dead&&e.g.visible)).flatMap(e=>e.parts); // bodies can be shot too
 // player
 $('bc').textContent=P.stance=='prone'?'STAND':P.stance=='crouch'?'LAY':'CROUCH';$('bc').classList.toggle('on',P.stance!='stand');$('bj').textContent=P.stance=='stand'?'JUMP':'STAND';
 // lying on your stomach: body turns to follow your look
 if(P.alive&&P.stance=='prone'&&P.slideT<=0&&P.flipT<=0&&P.fallT<=0)P.bodyYaw+=angW(P.yaw-P.bodyYaw)*Math.min(1,dt*3);
 if(P.alive){let mx=joy.dx,mz=joy.dy;if(K[KEYS.fwd])mz=-1;if(K[KEYS.back])mz=1;if(K[KEYS.left])mx=-1;if(K[KEYS.right])mx=1;
  const spr=(K[KEYS.sprint]||(touch&&joy.dy<-.95))&&mz<0&&!fire&&!aiming;moveBody(P,mx,mz,spr,dt);P.spr=spr&&P.moving&&P.stance=='stand';
  if(!fire)P.trigger=false;
  if(fire)dryCheck(P);
  if(fire&&(gunOf(P).auto||!P.trigger)&&P.flipT<=0&&!reeling(P)&&P.swapT<=0&&P.cd<=0&&P.reloading<=0&&P.ammo>0){P.trigger=true;const o=cam.getWorldPosition(new THREE.Vector3()),d=new THREE.Vector3();cam.getWorldDirection(d);
   shoot(P,o,d,((P.stance=='prone'?.004:P.stance=='crouch'?.008:.014)+(P.moving?.012:0))*(zoom>1.5?1:3.5)+P.recoil*.00045);P.pitch+=.0036;P.yaw+=(Math.random()-.5)*.0018;gun.position.z=gun.position.z+.018;flashL.intensity=2.5;setTimeout(()=>flashL.intensity=0,45)}}
 // everyone: timers, regen, respawn
 for(const e of ALL){e.invT-=dt;e.cd-=dt;e.swapT-=dt;e.recoil=Math.max(0,e.recoil-dt*12);if(e.reloading>0){e.reloading-=dt;if(e.reloading<=0){e.ammo=gunOf(e).mag;e.mags--}}
  if(e.alive)bodyStep(e,dt);
  else if(!e.isPlayer&&!over){e.respawnT-=dt;if(e.respawnT<=0)spawn(e)}}
 for(const b of BOTS){if(b.alive)botThink(b,dt);if(b.alive||b.respawnT>0){b.g.visible=b.alive||b.respawnT>1.5;b.alive?pose(b,dt):corpse(b,dt)}}
 if(P.alive)pose(P,dt);else corpse(P,dt);
 // aim down sights: 2x zoom while firing, gun lifts to the eye
 const sighted=aiming&&P.alive&&P.flipT<=0&&P.reloading<=0&&P.swapT<=0;$('ba').classList.toggle('on',aiming);
 zoom+=((sighted?2:1)-zoom)*Math.min(1,dt*12);cam.fov=2*Math.atan(Math.tan(36*Math.PI/180)/zoom)*180/Math.PI;cam.updateProjectionMatrix();
 const ads=Math.max(0,Math.min(1,zoom-1));$('cross').style.opacity=1-Math.min(1,ads*3);
 // camera + weapon
 const arch=Math.sin(Math.PI*flipAt(P)),fw=.22*(1-P.prone);let ho=P.prone*.7;
 const hy=P.pos.y+P.eye;gun.visible=!P.dead&&!P.climb;while(ho>.05&&(!los(P.pos.x,hy,P.pos.z,P.pos.x-Math.sin(P.bodyYaw)*(ho+.2),hy,P.pos.z-Math.cos(P.bodyYaw)*(ho+.2))||terrainH(P.pos.x-Math.sin(P.bodyYaw)*(ho+.2),P.pos.z-Math.cos(P.bodyYaw)*(ho+.2))>hy-.2))ho-=.1;
 cam.position.set(P.pos.x-Math.sin(P.bodyYaw)*ho-Math.sin(P.yaw)*fw,hy+arch*.35+Math.sin(P.bob)*.04,P.pos.z-Math.cos(P.bodyYaw)*ho-Math.cos(P.yaw)*fw);const mv=P.moving?1:0,sf=P.spr?1.8:1,stf=P.stance=='prone'?.35:P.stance=='crouch'?.65:1,sw=sway(P,t,ads);
 if(!P.climb)cam.position.y=Math.max(cam.position.y,terrainH(cam.position.x,cam.position.z)+.16); // never let the view dip under the ground
 const jx=n=>P.j?P.j[n].x:0; // hits throw the view around
 const fq=P.fallT>0&&!P.dead?Math.sin(Math.PI*(1-P.fallT/FALL)):0; // falling also tilts the view
 cam.rotation.set(P.pitch+sw.pitch,P.yaw+sw.yaw,Math.sin(P.bob*.5)*.014*mv*sf*stf+sw.wy*.4+arch*.18+(jx('roll')+jx('neckZ')+jx('tipZ'))*.35+fq*.25,'YXZ');
 if(P.dead)deathCam(dt);sky.position.copy(cam.position);
 const rl=P.reloading>0?Math.sin((1-P.reloading/gunOf(P).reload)*Math.PI):P.swapT>0?Math.sin(P.swapT/CFG.swapTime*Math.PI):0;
 hands.visible=!!P.climb&&P.alive;if(P.climb){const ph=P.pos.y*(Math.PI*2/.6);hands.children.forEach((m,i)=>{const side=i>>1?1:-1,w=Math.sin(ph+(side>0?Math.PI:0));m.position.y=(i%2?-.28:-.2)+w*.14+.1;m.position.z=(i%2?-.2:-.45)})}
 gun.userData.stock.visible=ads<.4;const bw=1-ads*.9,gx=GUNPOS.x+(ADSPOS.x-GUNPOS.x)*ads,gy=GUNPOS.y+(ADSPOS.y-GUNPOS.y)*ads,gz=GUNPOS.z+(ADSPOS.z-GUNPOS.z)*ads;
 gun.position.x+=(gx+Math.cos(P.bob*.5)*.012*bw-gun.position.x)*.3;gun.position.y+=(gy+Math.abs(Math.sin(P.bob*.5))*.012*bw-rl*.15-arch*.25-gun.position.y)*.3;gun.position.z+=(gz-gun.position.z)*.25;const lyd=Math.max(-.08,Math.min(.08,angW(P.yaw-lastYaw))),lpd=Math.max(-.08,Math.min(.08,P.pitch-lastPitch));lastYaw=P.yaw;lastPitch=P.pitch;glY+=(lyd*1.2-glY)*.2;glP+=(lpd*1.2-glP)*.2;
 gun.rotation.x=rl*.7-glP-arch*.6+(jx('shR')+jx('shL'))*.3;gun.rotation.y=glY+(jx('elR')-jx('elL'))*.3;gun.rotation.z=rl*.4+jx('twist')*.3;
 sunL.position.copy(P.pos).addScaledVector(SUN,80);sunL.target.position.copy(P.pos);
 if(!over)squadUpdate(dt);
 // HUD
 updateHud();
 $('hpb').style.width=Math.max(0,P.hp)+'%';$('hpt').textContent=Math.max(0,Math.ceil(P.hp))+(P.hp<100?' · WOUNDED':'');$('hpb').style.background=P.hp<35?'var(--bad)':'var(--ok)';
}
// weapon silhouettes for the two boxes beside the radio
const ICON={rifle:'<svg viewBox="0 0 64 28"><path d="M2 10h14l3-3h25v3h18v3H46v4h-9l3 10h-7l-4-10h-6l-3 7h-6l2-7h-4l-12 5H2z"/></svg>',
 pistol:'<svg viewBox="0 0 64 28"><path d="M13 5h40v8H35l-1 4h-7l-2 10H14l4-14h-5z"/></svg>'};
let hudWpn='';
function updateHud(){
 $('lb').innerHTML=`<span class="us">US <b>${score.us}</b></span><span class="de">GERMAN <b>${score.de}</b></span><span class="me">You <b>${P.kills}</b> / ${P.deaths}</span>`;
 $('status').textContent=`TEAM DEATHMATCH · FIRST TO ${CFG.killGoal}`;
 $('ammo').innerHTML=(P.reloading>0?'<b class="warn">RELOADING</b>':`<b${P.ammo?'':' class="warn"'}>${P.ammo}<i>/${gunOf(P).mag}</i></b>`)+`<small>${P.mags} MAG${P.mags==1?'':'S'} LEFT</small>`;
 if(hudWpn!=P.wpn){hudWpn=P.wpn;$('w1').innerHTML=ICON[P.wpn];$('w2').innerHTML=ICON[P.other.wpn]}}
let last=performance.now();function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;if(!editing)update(dt,now/1000);R.render(S,cam);requestAnimationFrame(loop)}
P.pos.set(0,0,baseZ(P.team));P.yaw=Math.PI;requestAnimationFrame(loop);
