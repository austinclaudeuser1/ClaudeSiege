// minimap.js: Square minimap that turns with you: nearby cover, the center, and recent gunfire.
const mapCtx=$('map').getContext?.('2d'),pings=new Map(),MAPR=40;
function mapPing(e){if(e.pos.distanceTo(P.pos)<75)pings.set(e,{x:e.pos.x,z:e.pos.z,t:2.5})}
function drawMap(dt){for(const[e,p]of pings){p.t-=dt;if(p.t<=0)pings.delete(e)}
 const g=mapCtx;if(!g)return;const k=112/MAPR;g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,224,224);
 g.translate(112,112);g.rotate(P.yaw);g.scale(k,k);g.translate(-P.pos.x,-P.pos.z);
 const zx=CFG.zone.x,zz=CFG.zone.z;g.fillStyle=zone.count>1?'#ff3b4f66':!zone.holder?'#ffffff33':zone.holder.isPlayer?'#7ee08166':'#ffb02e66';g.fillRect(-zx,-zz,zx*2,zz*2);
 g.fillStyle='#cfd6dd';for(const b of boxes)if(b.min.y<1&&b.max.y>=.9)g.fillRect(b.min.x,b.min.z,b.max.x-b.min.x,b.max.z-b.min.z);
 // things beyond the edge are pinned to the rim so you still get their direction
 const dot=(x,z,r,col)=>{const dx=x-P.pos.x,dz=z-P.pos.z,d=Math.hypot(dx,dz),f=Math.min(1,(MAPR-3)/(d||1));g.fillStyle=col;g.beginPath();g.arc(P.pos.x+dx*f,P.pos.z+dz*f,r,0,7);g.fill()};
 dot(0,0,1.8,'#ffffff');for(const p of pings.values()){g.globalAlpha=Math.min(1,p.t);dot(p.x,p.z,2.2,'#ff3b4f')}g.globalAlpha=1;
 // you: arrow pointing up
 g.setTransform(1,0,0,1,112,112);g.fillStyle='#ffb02e';g.beginPath();g.moveTo(0,-11);g.lineTo(8,9);g.lineTo(-8,9);g.fill()}
