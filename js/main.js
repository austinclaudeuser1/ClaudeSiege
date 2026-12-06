// main.js: Per-frame update loop, camera, leaderboard and HUD.
// ---------- main update ----------
let zoom=1;
function update(dt,t){
 sky.material.uniforms.t.value=t;
 for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t-=dt;if(f.v){f.v.y-=9*dt;f.o.position.addScaledVector(f.v,dt);f.o.material.opacity=f.t*2}else f.o.material.opacity=f.t/f.max*.85;if(f.t<=0){S.remove(f.o);f.o.geometry.dispose();fx.splice(i,1)}}
 hitList=ALL.filter(e=>e.alive).flatMap(e=>e.parts);
 // player
 if(crouchHeld){crouchDown+=dt;if(crouchDown>CFG.proneHold&&P.stance=='crouch'){P.stance='prone';crouchHeld=false}}
 $('bc').textContent=P.stance=='stand'?'CROUCH':P.stance=='crouch'?'CROUCHED':'PRONE';$('bc').classList.toggle('on',P.stance!='stand');
 if(P.alive){let mx=joy.dx,mz=joy.dy;if(K.KeyW)mz=-1;if(K.KeyS)mz=1;if(K.KeyA)mx=-1;if(K.KeyD)mx=1;
  moveBody(P,mx,mz,(K.ShiftLeft||(touch&&joy.dy<-.95))&&mz<0&&!fire,dt);
  if(fire&&P.cd<=0&&P.reloading<=0&&P.ammo>0){const o=cam.getWorldPosition(new THREE.Vector3()),d=new THREE.Vector3();cam.getWorldDirection(d);
   shoot(P,o,d,(P.stance=='prone'?.004:P.stance=='crouch'?.008:.014)+(P.moving?.012:0)+P.recoil*.00045);P.pitch+=.0036;P.yaw+=(Math.random()-.5)*.0018;gun.position.z=gun.position.z+.018;flashL.intensity=2.5;setTimeout(()=>flashL.intensity=0,45)}}
 // everyone: timers, regen, respawn
 for(const e of ALL){e.cd-=dt;e.recoil=Math.max(0,e.recoil-dt*12);if(e.reloading>0){e.reloading-=dt;if(e.reloading<=0)e.ammo=CFG.mag}
  if(e.alive){e.regen-=dt;if(e.regen<=0&&e.hp<100)e.hp=Math.min(100,e.hp+dt*12)}
  else if(!e.isPlayer&&!over){e.respawnT-=dt;if(e.respawnT<=0)spawn(e)}}
 for(const b of BOTS){if(b.alive)botThink(b,dt);if(b.alive||b.respawnT>0){b.g.visible=b.alive||b.respawnT>1.5;if(b.alive)poseBot(b,dt,t)}}
 // player hitboxes follow stance
 const ph=P.stance=='prone'?.4:P.eye+.12;pBody.scale.set(1,ph-.2,P.stance=='prone'?3.2:1);pBody.position.set(P.pos.x,P.pos.y+(ph-.2)/2,P.pos.z);pBody.rotation.y=P.yaw;
 pHead.position.set(P.pos.x-(P.stance=='prone'?Math.sin(P.yaw)*.75:0),P.pos.y+P.eye-.05,P.pos.z-(P.stance=='prone'?Math.cos(P.yaw)*.75:0));
 // aim down sights: 2x zoom while firing, gun lifts to the eye
 zoom+=((fire&&P.alive&&P.reloading<=0?2:1)-zoom)*Math.min(1,dt*12);cam.fov=2*Math.atan(Math.tan(36*Math.PI/180)/zoom)*180/Math.PI;cam.updateProjectionMatrix();
 const ads=Math.max(0,Math.min(1,zoom-1));$('cross').style.opacity=1-Math.min(1,ads*3);
 // camera + weapon
 cam.position.set(P.pos.x,P.pos.y+P.eye+Math.sin(P.bob)*.04,P.pos.z);cam.rotation.set(P.pitch,P.yaw,0,'YXZ');sky.position.copy(cam.position);
 const rl=P.reloading>0?Math.sin((1-P.reloading/CFG.reload)*Math.PI):0;
 gun.userData.stock.visible=ads<.4;const bw=1-ads*.9,gx=GUNPOS.x+(ADSPOS.x-GUNPOS.x)*ads,gy=GUNPOS.y+(ADSPOS.y-GUNPOS.y)*ads,gz=GUNPOS.z+(ADSPOS.z-GUNPOS.z)*ads;
 gun.position.x+=(gx+Math.cos(P.bob*.5)*.012*bw-gun.position.x)*.3;gun.position.y+=(gy+Math.abs(Math.sin(P.bob*.5))*.012*bw-rl*.15-gun.position.y)*.3;gun.position.z+=(gz-gun.position.z)*.25;gun.rotation.x=rl*.7;gun.rotation.z=rl*.4;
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
