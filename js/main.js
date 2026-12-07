// main.js: Per-frame update loop, camera, leaderboard and HUD.
// ---------- main update ----------
let zoom=1,lastYaw=0,lastPitch=0,glY=0,glP=0;const angW=a=>Math.atan2(Math.sin(a),Math.cos(a));
function update(dt,t){
 sky.material.uniforms.t.value=t;
 for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t-=dt;if(f.v){f.v.y-=9*dt;f.o.position.addScaledVector(f.v,dt);f.o.material.opacity=f.t*2}else f.o.material.opacity=f.t/f.max*.85;if(f.t<=0){S.remove(f.o);f.o.geometry.dispose();fx.splice(i,1)}}
 hitList=ALL.filter(e=>e.alive).flatMap(e=>e.parts);
 // player
 if(crouchHeld){crouchDown+=dt;if(crouchDown>CFG.proneHold&&P.stance=='crouch'){P.stance='prone';crouchHeld=false}}
 $('bc').textContent=P.stance=='stand'?'CROUCH':P.stance=='crouch'?'CROUCHED':'PRONE';$('bc').classList.toggle('on',P.stance!='stand');
 if(P.alive){let mx=joy.dx,mz=joy.dy;if(K.KeyW)mz=-1;if(K.KeyS)mz=1;if(K.KeyA)mx=-1;if(K.KeyD)mx=1;
  const spr=(K.ShiftLeft||(touch&&joy.dy<-.95))&&mz<0&&!fire;moveBody(P,mx,mz,spr,dt);P.spr=spr&&P.moving&&P.stance=='stand';
  if(fire&&P.cd<=0&&P.reloading<=0&&P.ammo>0){const o=cam.getWorldPosition(new THREE.Vector3()),d=new THREE.Vector3();cam.getWorldDirection(d);
   shoot(P,o,d,(P.stance=='prone'?.004:P.stance=='crouch'?.008:.014)+(P.moving?.012:0)+P.recoil*.00045);P.pitch+=.0036;P.yaw+=(Math.random()-.5)*.0018;gun.position.z=gun.position.z+.018;flashL.intensity=2.5;setTimeout(()=>flashL.intensity=0,45)}}
 // everyone: timers, regen, respawn
 for(const e of ALL){e.cd-=dt;e.recoil=Math.max(0,e.recoil-dt*12);if(e.reloading>0){e.reloading-=dt;if(e.reloading<=0)e.ammo=CFG.mag}
  if(e.alive){e.regen-=dt;if(e.regen<=0&&e.hp<100)e.hp=Math.min(100,e.hp+dt*12)}
  else if(!e.isPlayer&&!over){e.respawnT-=dt;if(e.respawnT<=0)spawn(e)}}
 for(const b of BOTS){if(b.alive)botThink(b,dt);if(b.alive||b.respawnT>0){b.g.visible=b.alive||b.respawnT>1.5;if(b.alive)poseBot(b,dt,t)}}
 // player hit zones follow stance
 {const pr=P.stance=='prone',k=P.eye/1.65,fx=-Math.sin(P.yaw),fz=-Math.cos(P.yaw),rx=Math.cos(P.yaw),rz=-Math.sin(P.yaw);
  if(!pr){const lh=.85*k,th=Math.max(.2,P.eye-.08-lh);
   pLegs.scale.set(1,lh,1);pLegs.position.set(P.pos.x,P.pos.y+lh/2,P.pos.z);pLegs.rotation.y=P.yaw;
   pBody.scale.set(1,th,1);pBody.position.set(P.pos.x,P.pos.y+lh+th/2,P.pos.z);pBody.rotation.y=P.yaw;
   for(const[a,s]of[[pArmL,-1],[pArmR,1]]){a.scale.set(.2,.5*k,.5);a.position.set(P.pos.x+rx*.34*s,P.pos.y+lh+th*.55,P.pos.z+rz*.34*s);a.rotation.y=P.yaw}}
  else{pBody.scale.set(1,.3,2);pBody.position.set(P.pos.x+fx*.15,P.pos.y+.15,P.pos.z+fz*.15);pBody.rotation.y=P.yaw;
   pLegs.scale.set(1,.3,1.6);pLegs.position.set(P.pos.x-fx*.85,P.pos.y+.15,P.pos.z-fz*.85);pLegs.rotation.y=P.yaw;pArmL.position.y=pArmR.position.y=-50}
  pHead.position.set(P.pos.x+(pr?fx*.75:0),P.pos.y+P.eye-.05,P.pos.z+(pr?fz*.75:0))}
 // aim down sights: 2x zoom while firing, gun lifts to the eye
 zoom+=((fire&&P.alive&&P.reloading<=0?2:1)-zoom)*Math.min(1,dt*12);cam.fov=2*Math.atan(Math.tan(36*Math.PI/180)/zoom)*180/Math.PI;cam.updateProjectionMatrix();
 const ads=Math.max(0,Math.min(1,zoom-1));$('cross').style.opacity=1-Math.min(1,ads*3);
 // camera + weapon
 cam.position.set(P.pos.x,P.pos.y+P.eye+Math.sin(P.bob)*.04,P.pos.z);const mv=P.moving?1:0,sf=P.spr?1.8:1,stf=P.stance=='prone'?.35:P.stance=='crouch'?.65:1,hurt=1+(1-Math.max(0,P.hp)/100)*1.5,wa=stf*hurt*(mv?(P.spr?.012:.0055):.002)*(1-ads*.35);
 const wy=(Math.sin(t*1.3)+Math.sin(t*2.9+1.7)*.6)*wa,wp=(Math.sin(t*1.1+.5)+Math.sin(t*3.3)*.5)*wa*.8+Math.sin(P.bob)*.007*mv*sf*stf;
 cam.rotation.set(P.pitch+wp,P.yaw+wy,Math.sin(P.bob*.5)*.014*mv*sf*stf+wy*.4,'YXZ');sky.position.copy(cam.position);
 const rl=P.reloading>0?Math.sin((1-P.reloading/CFG.reload)*Math.PI):0;
 gun.userData.stock.visible=ads<.4;const bw=1-ads*.9,gx=GUNPOS.x+(ADSPOS.x-GUNPOS.x)*ads,gy=GUNPOS.y+(ADSPOS.y-GUNPOS.y)*ads,gz=GUNPOS.z+(ADSPOS.z-GUNPOS.z)*ads;
 gun.position.x+=(gx+Math.cos(P.bob*.5)*.012*bw-gun.position.x)*.3;gun.position.y+=(gy+Math.abs(Math.sin(P.bob*.5))*.012*bw-rl*.15-gun.position.y)*.3;gun.position.z+=(gz-gun.position.z)*.25;const lyd=Math.max(-.08,Math.min(.08,angW(P.yaw-lastYaw))),lpd=Math.max(-.08,Math.min(.08,P.pitch-lastPitch));lastYaw=P.yaw;lastPitch=P.pitch;glY+=(lyd*1.2-glY)*.2;glP+=(lpd*1.2-glP)*.2;
 gun.rotation.x=rl*.7-glP;gun.rotation.y=glY;gun.rotation.z=rl*.4;
 sunL.position.copy(P.pos).addScaledVector(SUN,80);sunL.target.position.copy(P.pos);
 // HUD
 const lb=[...ALL].sort((a,b)=>b.kills-a.kills||a.deaths-b.deaths);const rank=lb.indexOf(P)+1;
 $('lb').innerHTML=lb.slice(0,5).map((e,i)=>`<span class="${e.isPlayer?'me':''}">${i+1}. ${e.name} <b>${e.kills}</b></span>`).join('')+(rank>5?`<span class="me">${rank}. You <b>${P.kills}</b></span>`:'');
 $('tl').innerHTML=`FIRST TO ${CFG.killGoal}<br><span style="color:var(--dim)">You: ${P.kills} K · ${P.deaths} D · #${rank}</span>`;
 $('tr').textContent=P.stance.toUpperCase();
 $('ammo').innerHTML=P.reloading>0?'<span style="color:var(--accent)">RELOADING</span>':`${P.ammo}<small>/ ${CFG.mag} · CG-7 rifle</small>`;
 $('hpb').style.width=Math.max(0,P.hp)+'%';$('hpb').style.background=P.hp<35?'var(--bad)':'var(--ok)';
}
let last=performance.now();function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;update(dt,now/1000);R.render(S,cam);requestAnimationFrame(loop)}
P.pos.set(0,0,-H+8);requestAnimationFrame(loop);
