// main.js: Per-frame update loop, camera, leaderboard and HUD.
// ---------- main update ----------
P.specDelay=0;let spec=null,specCd=0,zoom=1,lastYaw=0,lastPitch=0,glY=0,glP=0,sprT=0;const gunWob={x:0,y:0,a:0};const angW=a=>Math.atan2(Math.sin(a),Math.cos(a));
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
 for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t-=dt;if(f.v){f.v.y-=(f.g??9)*dt;f.o.position.addScaledVector(f.v,dt);if(f.s)f.o.scale.multiplyScalar(1+f.s*dt);f.o.material.opacity=f.a?f.a*f.t/f.max:f.t*2}else f.o.material.opacity=f.t/f.max*.85;if(f.t<=0){S.remove(f.o);if(!f.keep)f.o.geometry.dispose();f.o.material.dispose();fx.splice(i,1)}}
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
  if(fire&&(gunOf(P).auto||!P.trigger)&&P.flipT<=0&&!reeling(P)&&P.swapT<=0&&P.cd<=0&&P.reloading<=0&&P.ammo>0){P.trigger=true;const o=cam.getWorldPosition(new THREE.Vector3()),d=new THREE.Vector3();cam.getWorldDirection(d);d.add(new THREE.Vector3(-gunWob.y,gunWob.x,0).multiplyScalar(gunWob.a).applyQuaternion(cam.quaternion)).normalize();
   shoot(P,o,d,((P.stance=='prone'?.004:P.stance=='crouch'?.008:.014)+(P.moving?.012:0))*(zoom>1.5?1:3.5)+P.recoil*CFG.recoil.spread);applyRecoil(P,1+CFG.hipMore*(1-Math.max(0,Math.min(1,zoom-1))));gun.position.z=gun.position.z+(P.wpn=='pistol'?.05:.025);flashL.intensity=2.5;setTimeout(()=>flashL.intensity=0,45)}}
 // everyone: timers, regen, respawn
 for(const e of ALL){e.invT-=dt;e.cd-=dt;e.swapT-=dt;e.recoil=Math.max(0,e.recoil-dt*12);if(e.kick)e.kick=e.kick<.003?0:e.kick*Math.exp(-dt*3.5);if(e.reloading>0){e.reloading-=dt;if(e.reloading<=0){e.ammo=gunOf(e).mag;e.mags--}}
  if(e.alive)bodyStep(e,dt)}
 for(const b of BOTS){if(b.alive)botThink(b,dt);if(b.alive||b.respawnT>0){b.g.visible=true;b.alive?pose(b,dt):corpse(b,dt)}}
 if(P.alive)pose(P,dt);else corpse(P,dt);
 // aim down sights: 2x zoom while firing, gun lifts to the eye
 const sighted=aiming&&P.alive&&P.flipT<=0&&P.reloading<=0&&P.swapT<=0;$('ba').classList.toggle('on',aiming);
 zoom+=((sighted?2:1)-zoom)*Math.min(1,dt*12);cam.fov=2*Math.atan(Math.tan(36*Math.PI/180)/zoom)*180/Math.PI;cam.updateProjectionMatrix();
 const ads=Math.max(0,Math.min(1,zoom-1));$('cross').style.opacity=1-Math.min(1,ads*3);
 // camera + weapon
 // one life: once the death cam has played, watch the nearest living teammate through their own eyes (no control)
 if(!P.alive){P.specDelay-=dt;if(P.specDelay<=0&&!(spec&&spec.alive)){const from=spec?spec.pos:P.pos;let best=null,bd=1e9;for(const b of BOTS)if(b.team==P.team&&b.alive){const d=b.pos.distanceTo(from);if(d<bd){bd=d;best=b}}spec=best}}else spec=null;
 const V=spec&&spec.alive&&!P.alive?spec:P;if(V!==P)V.g.visible=false;
 if(V!==P){if(gun.userData.w!=V.wpn){setGun(gun,V.wpn);gun.userData.w=V.wpn}if(V.cd>specCd+.01){flashL.intensity=2.5;setTimeout(()=>flashL.intensity=0,45);gun.position.z+=V.wpn=='pistol'?.04:.018}specCd=V.cd}else{gun.userData.w=null;specCd=0;if(!P.alive)aiming=false}
 $('haze').hidden=V===P;
 const arch=Math.sin(Math.PI*flipAt(V)),fw=.22*(1-V.prone);let ho=V.prone*.7;
 const hy=V.pos.y+V.eye;gun.visible=!V.dead&&!V.climb;while(ho>.05&&(!los(V.pos.x,hy,V.pos.z,V.pos.x-Math.sin(V.bodyYaw)*(ho+.2),hy,V.pos.z-Math.cos(V.bodyYaw)*(ho+.2))||terrainH(V.pos.x-Math.sin(V.bodyYaw)*(ho+.2),V.pos.z-Math.cos(V.bodyYaw)*(ho+.2))>hy-.2))ho-=.1;
 cam.position.set(V.pos.x-Math.sin(V.bodyYaw)*ho-Math.sin(V.yaw)*fw,hy+arch*.35+Math.sin(V.bob)*.04,V.pos.z-Math.cos(V.bodyYaw)*ho-Math.cos(V.yaw)*fw);const mv=V.moving?1:0,sf=V.spr?1.8:1,stf=V.stance=='prone'?.35:V.stance=='crouch'?.65:1,sw=sway(V,t,ads);
 if(!V.climb)cam.position.y=Math.max(cam.position.y,terrainH(cam.position.x,cam.position.z)+.16); // never let the view dip under the ground
 const jx=n=>V.j?V.j[n].x:0; // hits throw the view around
 const fq=V.fallT>0&&!V.dead?Math.sin(Math.PI*(1-V.fallT/FALL)):0; // falling also tilts the view
 cam.rotation.set(V.pitch+sw.pitch,V.yaw+sw.yaw,Math.sin(V.bob*.5)*.014*mv*sf*stf+sw.wy*.4+ADSLEAN*ads+arch*.18+(jx('roll')+jx('neckZ')+jx('tipZ'))*.35+fq*.25,'YXZ');
 if(V===P&&P.dead)deathCam(dt);sky.position.copy(cam.position);
 const rl=V.reloading>0?Math.sin((1-V.reloading/gunOf(P).reload)*Math.PI):V.swapT>0?Math.sin(V.swapT/CFG.swapTime*Math.PI):0;
 hands.visible=!!V.climb&&V.alive;if(V.climb){const ph=V.pos.y*(Math.PI*2/.6);hands.children.forEach((m,i)=>{const side=i>>1?1:-1,w=Math.sin(ph+(side>0?Math.PI:0));m.position.y=(i%2?-.28:-.2)+w*.14+.1;m.position.z=(i%2?-.2:-.45)})}
 // gun wobble: the bob and a slow idle drift rotate the gun as well as moving it, so the sights wander off the perfect line (in aim mode your shots follow the sights)
 const wm=V.moving?1:0,wsc=(V.spr?1.6:1)*(V.stance=='prone'?.35:V.stance=='crouch'?.65:1),kk=V.kick||0,rw=(1-ads*.4)*(1+2.5*kk)*(V.wpn=='pistol'?CFG.pistolWobble:1)*(1+CFG.hipMore*(1-ads)),
  wrx=(Math.abs(Math.sin(V.bob*.5))*.014*wm*wsc+Math.sin(t*1.1+.3)*.0035+Math.sin(t*2.3)*.0015)*rw+kk*(Math.sin(t*21+.4)+Math.sin(t*34)*.5)*.0045,wry=(Math.cos(V.bob*.5)*.012*wm*wsc+Math.sin(t*1.4)*.0035+Math.sin(t*2.9+1)*.0015)*rw+kk*(Math.sin(t*25+2)+Math.sin(t*37+1)*.5)*.0045,wrz=Math.cos(V.bob*.5)*.03*wm*wsc*rw+kk*Math.sin(t*19)*.012;
 gunWob.x=wrx;gunWob.y=wry;gunWob.a=ads;
 const pw=V.wpn=='pistol',GP=pw?PGUNPOS:GUNPOS,GR=pw?PGUNROT:GUNROT,AP=pw?PADSPOS:ADSPOS,AR=pw?PADSROT:ADSROT;gun.userData.stock.visible=ads<.4;sprT+=((V.spr&&V.moving?1:0)-sprT)*Math.min(1,dt*7);const bw=1-ads+ads*.1*wm,wH=(1-ads)*(1-sprT),wS=(1-ads)*sprT,mix=(h,a,s,k)=>h[k]*wH+a[k]*ads+s[k]*wS,gx=mix(GP,AP,SPRPOS,'x'),gy=mix(GP,AP,SPRPOS,'y'),gz=mix(GP,AP,SPRPOS,'z');
 gun.position.x+=(gx+Math.cos(V.bob*.5)*.012*bw-gun.position.x)*.3;gun.position.y+=(gy+Math.abs(Math.sin(V.bob*.5))*.012*bw-rl*.15-arch*.25-gun.position.y)*.3;gun.position.z+=(gz-gun.position.z)*.25;const lyd=Math.max(-.08,Math.min(.08,angW(V.yaw-lastYaw))),lpd=Math.max(-.08,Math.min(.08,V.pitch-lastPitch));lastYaw=V.yaw;lastPitch=V.pitch;glY+=(lyd*1.2-glY)*.2;glP+=(lpd*1.2-glP)*.2;
 gun.rotation.x=mix(GR,AR,SPRROT,'x')+(pw?kk*.22:0)+wrx+rl*.7-glP-arch*.6+(jx('shR')+jx('shL'))*.3;gun.rotation.y=mix(GR,AR,SPRROT,'y')+wry+glY+(jx('elR')-jx('elL'))*.3;gun.rotation.z=mix(GR,AR,SPRROT,'z')+wrz+rl*.4+jx('twist')*.3;
 sunL.position.copy(P.pos).addScaledVector(SUN,80);sunL.target.position.copy(P.pos);
 objStep(dt);
 // plant / disarm: hold the button next to the crate for 5 seconds
 {const kind=actKind(P),held=!!(K[KEYS.act]||touchAct)&&!editing;
  $('bp').textContent=kind=='disarm'?'DISARM':'PLANT';$('bp').classList.toggle('show',!!kind);
  if(kind&&held){P.actT=(P.actT||0)+dt;if(P.actT>=ACT_TIME){P.actT=0;doAct(P,kind)}}else P.actT=0;
  const w=$('actw');w.hidden=!kind;if(kind){const v=kind=='plant'?'PLANT':'DISARM';$('actp').style.width=Math.min(100,P.actT/ACT_TIME*100)+'%';$('actt').textContent=P.actT>0?v+'ING '.replace('TING','TING')+(ACT_TIME-P.actT).toFixed(1)+'s':'HOLD '+(touch?'THE BUTTON':keyName(KEYS.act))+' TO '+v}}
 if(!over)squadUpdate(dt);
 // HUD
 updateHud();
 $('hpb').style.width=Math.max(0,V.hp)+'%';$('hpt').textContent=Math.max(0,Math.ceil(V.hp))+(V.hp<100?' · WOUNDED':'');$('hpb').style.background=V.hp<35?'var(--bad)':'var(--ok)';
}
// weapon silhouettes for the two boxes beside the radio
const ICON={rifle:'<svg viewBox="0 0 64 28"><path d="M2 10h14l3-3h25v3h18v3H46v4h-9l3 10h-7l-4-10h-6l-3 7h-6l2-7h-4l-12 5H2z"/></svg>',
 pistol:'<svg viewBox="0 0 64 28"><path d="M13 5h40v8H35l-1 4h-7l-2 10H14l4-14h-5z"/></svg>'};
let hudWpn='';
function updateHud(){const V=spec&&spec.alive&&!P.alive?spec:P;
 const left=t=>ALL.filter(e=>e.team==t&&e.alive).length;
 $('lb').innerHTML=`<span class="us">US <b>${rw.us}</b> · ${left('us')} left</span><span class="de">GERMAN <b>${rw.de}</b> · ${left('de')} left</span><span class="me">You <b>${P.kills}</b> / ${P.deaths}</span>`;
 const atkMe=ROUND.atk==P.team,ts=Math.max(0,Math.ceil(ROUND.time)),clock=(ts/60|0)+':'+String(ts%60).padStart(2,'0');
 let st=(V!==P?`SPECTATING ${V.name.toUpperCase()} · `:'')+`R${round}/${CFG.rounds} · ${atkMe?'ATTACK':'DEFEND'} · ${clock}`;
 if(CRATE.alive)st+=` · CRATE ${Math.ceil(CRATE.hp)}`+(BOMB.planted?` · BOMB ${Math.max(0,Math.ceil(BOMB_TIME-BOMB.t))}s`:'');
 $('status').textContent=st;
 $('ammo').innerHTML=(V.reloading>0?'<b class="warn">RELOADING</b>':`<b${V.ammo?'':' class="warn"'}>${V.ammo}<i>/${gunOf(V).mag}</i></b>`)+`<small>${V.mags} MAG${V.mags==1?'':'S'} LEFT</small>`;
 if(hudWpn!=V.wpn){hudWpn=V.wpn;$('w1').innerHTML=ICON[V.wpn];$('w2').innerHTML=ICON[V.other.wpn]}}
let last=performance.now();function loop(now){let dt=Math.min(.05,(now-last)/1000);last=now;if(slowT>0){slowT-=dt;dt*=Math.min(1,.2+Math.pow(Math.max(0,1-slowT/1.6),2)*.8)}if(!editing)update(dt,now/1000);R.render(S,cam);requestAnimationFrame(loop)}
P.pos.set(0,0,baseZ(P.team));P.yaw=Math.PI;requestAnimationFrame(loop);
