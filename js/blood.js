// blood.js: Wound stains on bodies, spray, wall/floor splatter, drips and death pools.
const BLOOD={drops:260,decals:350,wounds:30}; // caps so phones keep up
function bloodTex(drip){return tex(128,g=>{
 const dot=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,7);g.fill()},R_=Math.random,cy=drip?42:64;
 for(let i=0;i<16;i++)dot(64+(R_()-.5)*38,cy+(R_()-.5)*34,8+R_()*14,'#8a0707');
 for(let i=0;i<45;i++){const a=R_()*6.3,d=24+R_()*(drip?20:36);dot(64+Math.cos(a)*d,cy+Math.sin(a)*d,1+R_()*4,'#940a0a')}
 for(let i=0;i<7;i++)dot(64+(R_()-.5)*26,cy+(R_()-.5)*24,4+R_()*8,'#4c0202');
 if(drip)for(let i=0;i<5;i++){const x=44+R_()*40,l=24+R_()*52,w=3+R_()*5;g.fillStyle='#7c0505';g.fillRect(x-w/2,cy,w,l);dot(x,cy+l,w*.75,'#7c0505')}})}
const bloodMat=drip=>new THREE.MeshLambertMaterial({map:bloodTex(drip),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4});
const SPLATS=[0,1,2,3].map(()=>bloodMat(false)),DRIPS=[0,1,2].map(()=>bloodMat(true)),pick=a=>a[Math.random()*a.length|0];
const decalG=new THREE.PlaneGeometry(1,1),dropG=new THREE.BoxGeometry(1,1,1);
const dropM=[0xa80b0b,0x850606,0x5e0303].map(color=>new THREE.MeshBasicMaterial({color}));
const drops=[],decals=[],pools=[];
// ---------- stains on the body (children of the body part, so they follow it) ----------
function stain(m,point,normal,size,mat){const g=m.geometry.parameters,dim=[g.width,g.height,g.depth];
 const p=m.worldToLocal(point.clone()),n=[normal.x,normal.y,normal.z],ax=n.findIndex(v=>Math.abs(v)>.5);if(ax<0)return;
 // which local axes run across and up this face
 const u=ax==0?2:0,v=ax==1?2:1,w=Math.min(size,dim[u]*.95),h=Math.min(size*(DRIPS.includes(mat)?1.5:1),dim[v]*.95),c=p.toArray();
 const fit=(i,s)=>Math.max(-(dim[i]-s)/2,Math.min((dim[i]-s)/2,c[i]));c[u]=fit(u,w);c[v]=fit(v,h);c[ax]=Math.sign(n[ax])*(dim[ax]/2+.004+Math.random()*.003);
 const d=new THREE.Mesh(decalG,mat);d.position.fromArray(c);d.scale.set(w,h,1);d.receiveShadow=true;
 if(ax==0)d.rotation.y=Math.sign(n[0])*Math.PI/2;else if(ax==1)d.rotation.x=-Math.sign(n[1])*Math.PI/2;else if(n[2]<0)d.rotation.y=Math.PI;
 m.add(d);return d}
function wound(v,h,dir){const m=h.object,part=m.userData.hit,list=v.wounds||(v.wounds=[]),add=d=>{if(d)list.push(d)};
 const size=part=='b'?.34:part=='h'?.24:.2;
 add(stain(m,h.point,h.face.normal,size*(.85+Math.random()*.4),pick(DRIPS)));
 // exit wound on the far side
 const back=new THREE.Raycaster(h.point.clone().addScaledVector(dir,1.5),dir.clone().negate()).intersectObject(m,false)[0];
 if(back)add(stain(m,back.point,back.face.normal,size*1.3,pick(SPLATS)));
 // head hits run down the face, even through the helmet
 if(part=='h'){const face=v.neck.children[0],at=face.localToWorld(new THREE.Vector3((Math.random()-.5)*.1,.06,-.13));add(stain(face,at,new THREE.Vector3(0,0,-1),.2,pick(DRIPS)))}
 while(list.length>BLOOD.wounds){const d=list.shift();d.parent&&d.parent.remove(d)}}
function clearWounds(e){for(const d of e.wounds||[])d.parent&&d.parent.remove(d);e.wounds=[]}
// ---------- splatter on the world ----------
function decal(pos,normal,size,mat=pick(SPLATS)){const d=new THREE.Mesh(decalG,mat);d.position.copy(pos).addScaledVector(normal,.012+Math.random()*.006);
 d.lookAt(d.position.clone().add(normal));if(!DRIPS.includes(mat))d.rotateZ(Math.random()*6.3);d.scale.set(size,size,1);d.receiveShadow=true;S.add(d);decals.push(d);
 while(decals.length>BLOOD.decals)S.remove(decals.shift());return d}
const floorAt=(x,z,y)=>new THREE.Vector3(x,groundAt(x,z,y),z);
function drop(p,v,size){const m=new THREE.Mesh(dropG,pick(dropM));m.position.copy(p);m.scale.setScalar(size);S.add(m);drops.push({m,v,t:1.4});
 while(drops.length>BLOOD.drops)S.remove(drops.shift().m)}
function spray(p,dir,n,power){for(let i=0;i<n;i++){
 // most carries on out the back, some kicks back toward the shooter
 const out=Math.random()<.7,v=new THREE.Vector3(Math.random()-.5,Math.random()-.3,Math.random()-.5).multiplyScalar(2.8).addScaledVector(dir,(out?1.5+Math.random()*3.5:-1-Math.random()*1.5)*power);v.y+=1;
 drop(p,v,.02+Math.random()*Math.random()*.08)}}
function bleed(v,h,dir){const part=h.object.userData.hit,big=part=='h'?1.6:part=='b'?1.2:1;
 wound(v,h,dir);spray(h.point,dir,Math.round(28*big),big);
 // splash on whatever is behind them
 ray.set(h.point,dir);ray.far=3.5;const w=ray.intersectObjects(solids,false)[0];ray.far=Infinity;
 if(w&&w.face){const n=w.face.normal.clone().transformDirection(w.object.matrixWorld);decal(w.point,n,(.55+Math.random()*.4)*big,n.y<.5?pick(DRIPS):pick(SPLATS))}
 decal(floorAt(h.point.x+dir.x*.7,h.point.z+dir.z*.7,v.pos.y+.2),UPV,(.4+Math.random()*.4)*big)}
// ---------- per frame ----------
function bloodStep(dt){
 for(let i=drops.length-1;i>=0;i--){const d=drops[i],p=d.m.position;d.t-=dt;d.v.y-=11*dt;p.addScaledVector(d.v,dt);
  const gy=groundAt(p.x,p.z,p.y-d.v.y*dt);if(p.y<=gy){if(Math.random()<.45)decal(floorAt(p.x,p.z,gy),UPV,.07+Math.random()*.17);d.t=0}
  if(d.t<=0){S.remove(d.m);drops.splice(i,1)}}
 for(const e of ALL){
  // the wounded leave a trail
  if(e.alive&&e.hp<100){e.dripT=(e.dripT||0)-dt;if(e.dripT<=0){e.dripT=.12+e.hp/200;decal(floorAt(e.pos.x+(Math.random()-.5)*.3,e.pos.z+(Math.random()-.5)*.3,e.pos.y+.2),UPV,.08+Math.random()*.14)}}
  // a pool spreads under a body once it has dropped
  if(e.dead&&!e.dead.pooled&&e.dead.t>1){e.dead.pooled=true;const c=e.dead.pts[2].p;pools.push({d:decal(floorAt(c.x,c.z,c.y),UPV,.2),s:.2,max:1.2+Math.random()*.6})}}
 for(let i=pools.length-1;i>=0;i--){const q=pools[i];q.s=Math.min(q.max,q.s+dt*.25);q.d.scale.set(q.s,q.s,1);if(q.s>=q.max)pools.splice(i,1)}}
function clearBlood(){for(const d of decals)S.remove(d);for(const d of drops)S.remove(d.m);decals.length=drops.length=pools.length=0}
