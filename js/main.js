// main.js: Per-frame update loop, camera, leaderboard and HUD.
// ---------- main update ----------
// hold your breath while aiming: steady for a few seconds, then shakier for as long as you held it
function updateBreath(sighted,dt){
 const want=sighted&&(touch?P.steadyOn:!!(K.ShiftLeft||K.ShiftRight))&&P.gasp<=0;
 if(want){P.steady=true;P.held+=dt}
 if(P.steady&&(!want||P.held>=CFG.breath)){P.steady=false;P.steadyOn=false;P.gasp=Math.max(.5,P.held);P.held=0}
 if(!P.steady)P.gasp=Math.max(0,P.gasp-dt);if(P.gasp>0)P.steadyOn=false;
 $('ba').classList.toggle('on',aiming);$('bs').classList.toggle('on',P.steady);$('bs').style.visibility=aiming?'visible':'hidden';$('bs').style.opacity=P.gasp>0?.35:1}
let zoom=1,lastYaw=0,lastPitch=0,glY=0,glP=0;const angW=a=>Math.atan2(Math.sin(a),Math.cos(a));
function update(dt,t){
 sky.material.uniforms.t.value=t;
 for(let i=fx.length-1;i>=0;i--){const f=fx[i];f.t-=dt;if(f.v){f.v.y-=9*dt;f.o.position.addScaledVector(f.v,dt);f.o.material.opacity=f.t*2}else f.o.material.opacity=f.t/f.max*.85;if(f.t<=0){S.remove(f.o);f.o.geometry.dispose();fx.splice(i,1)}}
 hitList=ALL.filter(e=>e.alive).flatMap(e=>e.parts);
 // player
 $('bc').textContent=P.stance=='prone'?'STAND':P.stance=='crouch'?'LAY':'CROUCH';$('bc').classList.toggle('on',P.stance!='stand');$('bj').textContent=P.stance=='stand'?'JUMP':'STAND';
 // lying on your stomach: body turns to follow your look
 if(P.alive&&P.stance=='prone'&&P.slideT<=0&&P.flipT<=0)P.bodyYaw+=angW(P.yaw-P.bodyYaw)*Math.min(1,dt*3);
 if(P.alive){let mx=joy.dx,mz=joy.dy;if(K.KeyW)mz=-1;if(K.KeyS)mz=1;if(K.KeyA)mx=-1;if(K.KeyD)mx=1;
  const spr=(K.ShiftLeft||(touch&&joy.dy<-.95))&&mz<0&&!fire&&!aiming;moveBody(P,mx,mz,spr,dt);P.spr=spr&&P.moving&&P.stance=='stand';
  if(fire&&P.flipT<=0&&P.cd<=0&&P.reloading<=0&&P.ammo>0){const o=cam.getWorldPosition(new THREE.Vector3()),d=new THREE.Vector3();cam.getWorldDirection(d);
   shoot(P,o,d,((P.stance=='prone'?.004:P.stance=='crouch'?.008:.014)+(P.moving?.012:0))*(zoom>1.5?1:3.5)+P.recoil*.00045);P.pitch+=.0036;P.yaw+=(Math.random()-.5)*.0018;gun.position.z=gun.position.z+.018;flashL.intensity=2.5;setTimeout(()=>flashL.intensity=0,45)}}
 // everyone: timers, regen, respawn
 for(const e of ALL){e.cd-=dt;e.recoil=Math.max(0,e.recoil-dt*12);if(e.reloading>0){e.reloading-=dt;if(e.reloading<=0)e.ammo=CFG.mag}
  if(e.alive){}
  else if(!e.isPlayer&&!over){e.respawnT-=dt;if(e.respawnT<=0)spawn(e)}}
 updateZone(dt);
 for(const b of BOTS){if(b.alive)botThink(b,dt);if(b.alive||b.respawnT>0){b.g.visible=b.alive||b.respawnT>1.5;if(b.alive)pose(b,dt)}}
 if(P.alive)pose(P,dt);
 // aim down sights: 2x zoom while firing, gun lifts to the eye
 const sighted=aiming&&P.alive&&P.flipT<=0&&P.reloading<=0;updateBreath(sighted,dt);
 zoom+=((sighted?2:1)-zoom)*Math.min(1,dt*12);cam.fov=2*Math.atan(Math.tan(36*Math.PI/180)/zoom)*180/Math.PI;cam.updateProjectionMatrix();
 const ads=Math.max(0,Math.min(1,zoom-1));$('cross').style.opacity=1-Math.min(1,ads*3);
 // camera + weapon
 const arch=Math.sin(Math.PI*flipAt(P)),fw=.22*(1-P.prone);let ho=P.prone*.7;
 const hy=P.pos.y+P.eye;while(ho>.05&&!los(P.pos.x,hy,P.pos.z,P.pos.x-Math.sin(P.bodyYaw)*(ho+.2),hy,P.pos.z-Math.cos(P.bodyYaw)*(ho+.2)))ho-=.1;
 cam.position.set(P.pos.x-Math.sin(P.bodyYaw)*ho-Math.sin(P.yaw)*fw,hy+arch*.35+Math.sin(P.bob)*.04,P.pos.z-Math.cos(P.bodyYaw)*ho-Math.cos(P.yaw)*fw);const mv=P.moving?1:0,sf=P.spr?1.8:1,stf=P.stance=='prone'?.35:P.stance=='crouch'?.65:1,hurt=1+(1-Math.max(0,P.hp)/100)*1.5,wa=stf*hurt*(mv?(P.spr?.011:.006):.0028)*CFG.wobble*(1+(CFG.adsWobble-1)*ads)*(P.steady?.15:P.gasp>0?1.6:1);
 const wy=(Math.sin(t*1.3)+Math.sin(t*2.9+1.7)*.6)*wa,wp=(Math.sin(t*1.1+.5)+Math.sin(t*3.3)*.5)*wa*.8+Math.sin(P.bob)*.007*mv*sf*stf;
 cam.rotation.set(P.pitch+wp,P.yaw+wy,Math.sin(P.bob*.5)*.014*mv*sf*stf+wy*.4+arch*.18,'YXZ');sky.position.copy(cam.position);
 const rl=P.reloading>0?Math.sin((1-P.reloading/CFG.reload)*Math.PI):0;
 gun.userData.stock.visible=ads<.4;const bw=1-ads*.9,gx=GUNPOS.x+(ADSPOS.x-GUNPOS.x)*ads,gy=GUNPOS.y+(ADSPOS.y-GUNPOS.y)*ads,gz=GUNPOS.z+(ADSPOS.z-GUNPOS.z)*ads;
 gun.position.x+=(gx+Math.cos(P.bob*.5)*.012*bw-gun.position.x)*.3;gun.position.y+=(gy+Math.abs(Math.sin(P.bob*.5))*.012*bw-rl*.15-arch*.25-gun.position.y)*.3;gun.position.z+=(gz-gun.position.z)*.25;const lyd=Math.max(-.08,Math.min(.08,angW(P.yaw-lastYaw))),lpd=Math.max(-.08,Math.min(.08,P.pitch-lastPitch));lastYaw=P.yaw;lastPitch=P.pitch;glY+=(lyd*1.2-glY)*.2;glP+=(lpd*1.2-glP)*.2;
 gun.rotation.x=rl*.7-glP-arch*.6;gun.rotation.y=glY;gun.rotation.z=rl*.4;
 sunL.position.copy(P.pos).addScaledVector(SUN,80);sunL.target.position.copy(P.pos);
 drawMap(dt);
 // HUD
 const lb=[...ALL].sort(byHold);const rank=lb.indexOf(P)+1,sec=e=>Math.floor(e.holdT)+'s';
 $('lb').innerHTML=lb.slice(0,5).map((e,i)=>`<span class="${e.isPlayer?'me':''}">${i+1}. ${e.name} <b>${sec(e)}</b></span>`).join('')+(rank>5?`<span class="me">${rank}. You <b>${sec(P)}</b></span>`:'');
 $('tl').innerHTML=`HOLD THE CENTER ${CFG.holdGoal}s<br><span style="color:var(--dim)">You: ${sec(P)} · ${P.kills} K · ${P.deaths} D</span><br>${zoneText()}`;
 $('tr').textContent=P.slideT>0?'SLIDE':P.flipT>0?'ROLLING OVER':P.stance=='prone'&&P.supine?'ON BACK':P.stance.toUpperCase();
 $('ammo').innerHTML=P.reloading>0?'<span style="color:var(--accent)">RELOADING</span>':`${P.ammo}<small>/ ${CFG.mag} · CG-7 rifle${P.hp<100?' · WOUNDED':''}${P.steady?' · HOLDING BREATH '+Math.ceil(CFG.breath-P.held)+'s':P.gasp>0?' · CATCHING BREATH':''}</small>`;
 $('hpb').style.width=Math.max(0,P.hp)+'%';$('hpb').style.background=P.hp<35?'var(--bad)':'var(--ok)';
}
let last=performance.now();function loop(now){const dt=Math.min(.05,(now-last)/1000);last=now;update(dt,now/1000);R.render(S,cam);requestAnimationFrame(loop)}
P.pos.set(0,0,-H+8);requestAnimationFrame(loop);
