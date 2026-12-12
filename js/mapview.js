// mapview.js: Paints the sketched map in colour on a 2D canvas (plan view background and map.html). Needs only sketch.js. Base at the bottom, +x on the left, like the sketch.
function mapPaint(g,size){const k=size/100,C=(px,py)=>{const w=sk(px,py);return[(50-w.x)*k,(50-w.z)*k]},R=m=>m*k,hw=SKW.trenchW/2;let sd=11;const rnd=()=>(sd=(sd*16807)%2147483647)/2147483647;
 g.save();g.setTransform(1,0,0,1,0,0);g.lineJoin=g.lineCap='round';
 // ground
 const bg=g.createLinearGradient(0,0,size,size);bg.addColorStop(0,'#7d7a55');bg.addColorStop(1,'#6b6a48');g.fillStyle=bg;g.fillRect(0,0,size,size);
 for(let i=0;i<size*3;i++){g.fillStyle=['#6a6444','#8b8662','#5d5a3e','#7a7a52'][i&3];g.globalAlpha=.35;g.fillRect(rnd()*size,rnd()*size,Math.max(1,k*.5),Math.max(1,k*.5))}g.globalAlpha=1;
 // hills: shaded rings
 for(const h of SKETCH.hills){const[cx,cy]=C(h.c[0],h.c[1]),rx=h.r[0]*SKW.kx*k,ry=h.r[1]*SKW.kz*k;for(let i=0;i<5;i++){const f=1-i*.18;g.beginPath();g.ellipse(cx,cy,rx*f,ry*f,0,0,7);g.fillStyle=`rgba(${150+i*12},${135+i*10},${88+i*8},${i?.45:.9})`;g.fill();g.strokeStyle='#5a4a2a66';g.lineWidth=Math.max(.6,k*.25);g.stroke()}}
 // roads
 for(const pts of SKETCH.roads){const P=pts.map(p=>C(...p));for(const[w,c]of[[R(5.4),'#3b3a37'],[R(4.6),'#8a8478']]){g.strokeStyle=c;g.lineWidth=w;g.beginPath();P.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke()}
  g.setLineDash([R(1.4),R(1.6)]);g.strokeStyle='#d8d2bf99';g.lineWidth=Math.max(.8,R(.25));g.beginPath();P.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();g.setLineDash([])}
 // trenches: raised lip, dark floor, plank lines
 for(const pts of SKETCH.trenches){const P=pts.map(p=>C(...p));for(const[w,c]of[[R(SKW.trenchW+1.6),'#4a3a26'],[R(SKW.trenchW),'#2b2218']]){g.strokeStyle=c;g.lineWidth=w;g.lineJoin='miter';g.lineCap='square';g.beginPath();P.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke()}
  g.lineJoin=g.lineCap='round';g.strokeStyle='#6b5438';g.lineWidth=Math.max(.8,R(.35));g.setLineDash([R(.7),R(.9)]);g.beginPath();P.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();g.setLineDash([])}
 // bridges: planks across the trench
 for(const b of SKETCH.bridges){const w=sk(b[0],b[1]);let horiz=false;for(const pts of SKETCH.trenches)for(let i=0;i<pts.length-1;i++){const a=sk(...pts[i]),c=sk(...pts[i+1]);if(Math.abs(a.z-c.z)<1e-6&&Math.abs(w.z-a.z)<hw+1&&w.x>Math.min(a.x,c.x)-hw&&w.x<Math.max(a.x,c.x)+hw)horiz=true}
  const[x,y]=C(b[0],b[1]),L=R(2.8),Wd=R(SKW.trenchW+2.2),bw=horiz?L:Wd,bh=horiz?Wd:L;g.fillStyle='#b98a52';g.fillRect(x-bw/2,y-bh/2,bw,bh);g.strokeStyle='#6e4a25';g.lineWidth=Math.max(.6,R(.15));g.strokeRect(x-bw/2,y-bh/2,bw,bh);
  for(let i=1;i<6;i++){g.beginPath();if(horiz){g.moveTo(x-bw/2+bw*i/6,y-bh/2);g.lineTo(x-bw/2+bw*i/6,y+bh/2)}else{g.moveTo(x-bw/2,y-bh/2+bh*i/6);g.lineTo(x+bw/2,y-bh/2+bh*i/6)}g.stroke()}}
 // ladders
 g.strokeStyle='#e3c288';g.lineWidth=Math.max(.8,R(.3));for(const l of SKETCH.ladders){const[x,y]=C(l[0],l[1]);g.beginPath();g.moveTo(x-R(.6),y-R(.6));g.lineTo(x-R(.6),y+R(.6));g.moveTo(x+R(.6),y-R(.6));g.lineTo(x+R(.6),y+R(.6));g.moveTo(x-R(.6),y);g.lineTo(x+R(.6),y);g.stroke()}
 // cover walls
 for(const pts of SKETCH.walls){const P=pts.map(p=>C(...p));g.strokeStyle='#3d2f1e';g.lineWidth=R(1.7);g.beginPath();P.forEach((p,i)=>i?g.lineTo(...p):g.moveTo(...p));g.stroke();g.strokeStyle='#a78a5e';g.lineWidth=R(1.2);g.stroke()}
 // buildings: walls, floor, doors
 const rect=(a,f,wall,floor,label)=>{const[x0,y0]=C(a[0],a[1]),[x1,y1]=C(a[2],a[3]),x=Math.min(x0,x1),y=Math.min(y0,y1),w=Math.abs(x1-x0),h=Math.abs(y1-y0);
  g.fillStyle='#00000040';g.fillRect(x+R(.8),y+R(.8),w,h);g.fillStyle=floor;g.fillRect(x,y,w,h);g.strokeStyle=wall;g.lineWidth=R(.9);g.strokeRect(x,y,w,h);
  if(label){g.fillStyle='#ffffffb0';g.font=`800 ${R(7)}px system-ui,sans-serif`;g.textAlign='center';g.textBaseline='middle';g.fillText(label,x+w/2,y+h/2)}return[x,y,w,h]};
 for(const b of SKETCH.buildings){const[x,y,w,h]=rect(b,0,b[4]>1?'#7a3f30':'#8c7a66',b[4]>1?'#9b8f86':'#a89f8f',b[4]);g.fillStyle='#e8d9a0';const d=R(2);g.fillRect(x+w/2-d/2,y-R(.5),d,R(1));g.fillRect(x-R(.5),y+h*.65,R(1),d);g.fillRect(x+w-R(.5),y+h*.35,R(1),d)}
 const gh=SKETCH.gunhouse.rect;rect(gh,0,'#6b3a2c','#8d8478');
 // bunker: concrete room, slit, passage
 const br=SKETCH.bunker,[rx0,ry0]=C(br.room[0],br.room[1]),[rx1,ry1]=C(br.room[2],br.room[3]),[cx0,cy0]=C(br.corridor[0],br.corridor[1]),[cx1,cy1]=C(br.corridor[2],br.corridor[3]);
 g.fillStyle='#6a665e';g.fillRect(Math.min(rx0,rx1)-R(1),Math.min(ry0,ry1),R(7)+Math.abs(rx1-rx0),Math.abs(ry1-ry0));g.fillStyle='#4a4a46';g.fillRect(Math.min(cx0,cx1)-R(.6),Math.min(cy0,cy1),Math.abs(cx1-cx0)+R(.6),Math.abs(cy1-cy0));
 g.fillStyle='#14161a';g.fillRect(Math.min(rx0,rx1),Math.min(ry0,ry1),R(.6),Math.abs(ry1-ry0));
 // cars
 for(const[px,py,o]of SKETCH.cars){const[x,y]=C(px,py),L=R(4.4),W=R(1.9),a=o=='v'?[W,L]:[L,W];g.fillStyle='#5a3a28';g.fillRect(x-a[0]/2,y-a[1]/2,a[0],a[1]);g.fillStyle='#262320';g.fillRect(x-(o=='v'?a[0]*.4:a[0]*.26),y-(o=='v'?a[1]*.26:a[1]*.4),o=='v'?a[0]*.8:a[0]*.5,o=='v'?a[1]*.5:a[1]*.8)}
 // guns
 for(const[px,py]of SKETCH.guns){const[x,y]=C(px,py);g.fillStyle='#2a2d30';g.beginPath();g.arc(x,y,R(1.3),0,7);g.fill();g.strokeStyle='#2a2d30';g.lineWidth=R(.5);g.beginPath();g.moveTo(x,y);g.lineTo(x,y+R(3.4));g.stroke();g.strokeStyle='#ffb02e';g.lineWidth=Math.max(.6,R(.25));g.beginPath();g.arc(x,y,R(1.9),0,7);g.stroke()}
 // dead trees and stumps
 for(const p of SKETCH.deadTrees){const[x,y]=C(p[0],p[1]);g.strokeStyle='#2e241b';g.lineWidth=Math.max(.8,R(.35));for(let i=0;i<3;i++){const a=i*2.1+.6;g.beginPath();g.moveTo(x,y);g.lineTo(x+Math.cos(a)*R(1.5),y+Math.sin(a)*R(1.5));g.stroke()}g.fillStyle='#3a2e26';g.beginPath();g.arc(x,y,R(.7),0,7);g.fill()}
 for(const p of SKETCH.stumps){const[x,y]=C(p[0],p[1]);g.fillStyle='#4a3825';g.beginPath();g.arc(x,y,R(.9),0,7);g.fill();g.fillStyle='#a88b5e';g.beginPath();g.arc(x,y,R(.5),0,7);g.fill()}
 // border
 g.strokeStyle='#2a2418';g.lineWidth=R(1);g.strokeRect(0,0,size,size);g.restore()}
const mapCache={};function mapTerrain(size){if(!mapCache[size]){const c=document.createElement('canvas');c.width=c.height=size;mapPaint(c.getContext('2d'),size);mapCache[size]=c}return mapCache[size]}
