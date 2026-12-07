// zone.js: The center objective: who is inside, hold-time scoring, ground marker and HUD text.
const zone={holder:null,count:0,contestT:0,inside:[]};
const inZone=p=>Math.abs(p.x)<CFG.zone.x&&Math.abs(p.z)<CFG.zone.z;
const zoneMat=new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.14,depthWrite:false});
const zoneMesh=new THREE.Mesh(new THREE.PlaneGeometry(CFG.zone.x*2,CFG.zone.z*2),zoneMat);zoneMesh.rotation.x=-Math.PI/2;zoneMesh.position.y=.05;S.add(zoneMesh);
function updateZone(dt){
 zone.inside=ALL.filter(e=>e.alive&&inZone(e.pos));zone.count=zone.inside.length;zone.holder=zone.count==1?zone.inside[0]:null;
 zone.contestT=zone.count>1?zone.contestT+dt:0;
 zoneMat.color.setHex(zone.count>1?0xff3b4f:!zone.holder?0xffffff:zone.holder.isPlayer?0x7ee081:0xffb02e);
 if(zone.holder&&!over){zone.holder.holdT+=dt;if(zone.holder.holdT>=CFG.holdGoal)endMatch(zone.holder)}}
function zoneText(){const h=zone.holder,d=Math.round(Math.hypot(P.pos.x,P.pos.z));
 const s=zone.count>1?'<span style="color:var(--bad)">CONTESTED</span>':!h?'CENTER EMPTY':h.isPlayer?'<span style="color:var(--ok)">YOU ARE HOLDING</span>':`<span style="color:var(--accent)">${h.name.toUpperCase()} HOLDING</span>`;
 return inZone(P.pos)?s:`${s} · ${d}m`}
