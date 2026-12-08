// map.js: Level layout (all cover objects) and collision helpers. Add/move cover here.
// map.js: Ruined WW2 town (houses, windows, stairs, rubble, craters) and collision. Add/move cover here.
// ---------- map ----------
const solids=[],boxes=[],houses=[];const H=CFG.mapSize/2;
function add(geo,mat,x,y,z,ry=0,collide=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;S.add(m);
 if(collide){solids.push(m);m.updateMatrixWorld();const b=new THREE.Box3().setFromObject(m);boxes.push(b)}return m}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
// box between two corners, with the texture tiled by real size instead of stretched
function slab(mat,x0,x1,y0,y1,z0,z1,solid=true){const w=x1-x0,h=y1-y0,d=z1-z0;if(w<.01||h<.01||d<.01)return;const g=box(w,h,d),uv=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let i=0;i<uv.count;i++){const[a,b]=dim[(i/4)|0];uv.setXY(i,uv.getX(i)*a/3,uv.getY(i)*b/3)}
 add(g,mat,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,0,solid);return solid?boxes[boxes.length-1]:null}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),M.grass);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;S.add(ground);solids.push(ground);
// cobbled streets: a crossroads
[[0,0,12,CFG.mapSize,.02],[0,0,CFG.mapSize,10,.025]].forEach(([x,z,w,d,y])=>{const t=M.road.map.clone();t.needsUpdate=true;t.repeat.set(w/5,d/5);const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),new THREE.MeshLambertMaterial({map:t}));m.rotation.x=-Math.PI/2;m.position.set(x,y,z);m.receiveShadow=true;S.add(m)});
// ---------- houses ----------
const lots=[],clearOfHouses=(x,z,r)=>!lots.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r);
const STORY=3,SILL=.9,HEAD=2.15,T=.4;
// one storey of one wall. axis 'x' runs along x at z=at; openings are [centre, width, isDoor]
function wallRun(mat,axis,at,from,to,y,open){const seg=(a,b,y0,y1)=>axis=='x'?slab(mat,a,b,y0,y1,at-T/2,at+T/2):slab(mat,at-T/2,at+T/2,y0,y1,a,b);
 let c=from;for(const[p,w,door]of[...open].sort((a,b)=>a[0]-b[0])){seg(c,p-w/2,y,y+STORY);c=p+w/2;
  if(door)seg(p-w/2,c,y+2.4,y+STORY);else{const s=seg(p-w/2,c,y,y+SILL);s.sill=true;seg(p-w/2,c,y+HEAD,y+STORY)}}
 seg(c,to,y,y+STORY)}
// back = which z side the stairs are against (-1 north, 1 south); the front door is on the opposite side
function house(x,z,w,d,floors,back,mat){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;lots.push([x0,x1,z0,z1]);const front=-back,fz=z+front*d/2,bz=z+back*d/2;
 for(let f=0;f<floors;f++){const y=f*STORY,g=f==0;
  wallRun(mat,'x',fz,x0-T/2,x1+T/2,y,g?[[x,2,1],[x-w*.31,1.5],[x+w*.31,1.5]]:[[x-w*.28,1.5],[x+w*.2,1.5]]);
  wallRun(mat,'x',bz,x0-T/2,x1+T/2,y,g?[]:[[x+w*.34,1.4]]);
  wallRun(mat,'z',x0,z0+T/2,z1-T/2,y,[[z+front*.8,1.5]]);
  wallRun(mat,'z',x1,z0+T/2,z1-T/2,y,g?[[z+front*.5,2,1]]:[[z-d*.18,1.5],[z+d*.22,1.5]])}
 // broken wall tops
 const top=floors*STORY;for(const[axis,at,a,b]of[['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]])
  for(let p=a;p<b-.6;p+=1.1){const h=rnd()<.35?0:rnd()*rnd()*1.5;axis=='x'?slab(mat,p,p+1.1,top,top+h,at-T/2,at+T/2):slab(mat,at-T/2,at+T/2,top,top+h,p,p+1.1)}
 // floorboards inside
 slab(M.wood,x0+T/2,x1-T/2,0,.04,z0+T/2,z1-T/2,false);
 if(floors<2){ // what is left of the roof
  slab(M.roof,x0,x0+w*.45,top,top+.2,z0,z1);slab(M.roof,x0+w*.45,x0+w*.7,top,top+.2,z0,z0+d*.4);return}
 // stairs along the back wall, with a stairwell hole in the upper floor
 const sx=x0+T/2+1.5,inner=bz-back*T/2,edge=inner-back*1.5,za=Math.min(inner,edge),zb=Math.max(inner,edge),zs=(za+zb)/2,N=10,run=.42;
 for(let i=0;i<N;i++)slab(M.wood,sx+i*run,sx+(i+1)*run,0,(i+1)*STORY/N,za,zb);
 const y0=STORY-.2,ix0=x0+T/2,ix1=x1-T/2,iz0=z0+T/2,iz1=z1-T/2;
 slab(M.wood,ix0,sx,y0,STORY,za,zb);slab(M.wood,sx+N*run,ix1,y0,STORY,za,zb);
 back<0?slab(M.wood,ix0,ix1,y0,STORY,zb,iz1):slab(M.wood,ix0,ix1,y0,STORY,iz0,za);
 // partial roof over the upper floor
 slab(M.roof,ix0,x-w*.12,top-.2,top,iz0,iz1,true);
 // route bots use to get to an upstairs window
 const wz=fz+back*.8,topX=sx+N*run+.6;
 houses.push({route:[{x:sx-.7,z:zs},{x:topX,z:zs},{x:topX,z:z},{x:x+w*.2,z:wz}],front})}
house(-15,-13,10,9,2,-1,M.brick);
house(15,-12,10,8,1,-1,M.plaster);
house(-15,12,9,8,1,1,M.plaster);
house(15,13,10,9,2,1,M.brick);
house(-31,-14,9,9,2,-1,M.plaster);
house(31,14,10,9,2,1,M.brick);
house(17,-31,11,8,1,-1,M.brick);
// ---------- rubble ----------
// loose bits are drawn in one batch and don't block anything
const bits=[];function scatter(x,z,r,n,s=.35){for(let i=0;i<n;i++){const a=rnd()*6.28,d=Math.sqrt(rnd())*r,k=s*(.4+rnd());bits.push([x+Math.cos(a)*d,k*.2,z+Math.sin(a)*d,k,k*.55,k*(.5+rnd()),rnd()*6,rnd()-.5])}}
// waist-high pile you can crouch behind; l runs along x unless turned
function rubble(x,z,turn,l=3){x*=.86;z*=.86;if(!clearOfHouses(x,z,l/2+1.3))return;const w=turn?1.1:l,d=turn?l:1.1,n=Math.round(l/.75);
 for(let i=0;i<n;i++){const a=-l/2+i*l/n,h=.95+rnd()*.45,m=rnd()<.6?M.brick:M.stone;turn?slab(m,x-w/2,x+w/2,0,h,z+a,z+a+l/n):slab(m,x+a,x+a+l/n,0,h,z-d/2,z+d/2)}
 // broken slabs and beams leaning on the pile
 for(let i=0;i<4;i++){const k=(rnd()-.5)*l,s=rnd()<.5?-1:1,g=rnd()<.7?box(.9+rnd()*.5,.16,.8):box(.18,.18,2),m=add(g,i%2?M.stone:M.char,turn?x+s*.75:x+k,.4,turn?z+k:z+s*.75,rnd()*3,false);m.rotation.x=(rnd()-.5)*1.1;m.rotation.z=(rnd()-.5)*1.1}
 scatter(x,z,l*.75,45,.4)}
// collapsed corner of a building: tall jagged wall plus a heap
function ruin(x,z,sx,sz){x*=.86;z*=.86;for(let i=0;i<4;i++){const h=3.2-i*.7+rnd()*.4;slab(M.brick,x+sx*i*1.1-.55,x+sx*i*1.1+.55,0,h,z-.2,z+.2);slab(M.brick,x-.2,x+.2,0,h,z+sz*(i*1.1+.2),z+sz*(i*1.1+1.3))}scatter(x+sx*1.5,z+sz*1.5,3,45)}
// shell hole: scorched dip with a thrown-up rim
function crater(x,z,r){x*=.86;z*=.86;if(!clearOfHouses(x,z,r))return;const m=new THREE.Mesh(new THREE.CircleGeometry(r,18),M.crater);m.rotation.x=-Math.PI/2;m.position.set(x,.04+rnd()*.005,z);S.add(m);
 for(let i=0;i<22;i++){const a=i/22*6.28,k=.25+rnd()*.35;bits.push([x+Math.cos(a)*r,k*.15,z+Math.sin(a)*r,k,k*.6,k,a,(rnd()-.5)*.8])}scatter(x,z,r*1.8,14,.22)}
[[-2,-3,2.4],[3,11,1.8],[-3,27,2.2],[2,-29,2.6],[-27,2,2],[29,-2,2.3],[46,1,1.6],[-47,-2,2],[1,45,1.8],[-4,-46,1.9],[-30,26,2],[33,-20,1.7],[-33,-37,2.4]].forEach(c=>crater(...c));
// street cover
[[3,-9,0,3.5],[-3.5,7,0,3],[-9,-2,1,3],[10,3,1,3.5],[-1,19,0,4],[3,-20,0,3],[-22,-3,1,3],[22,2,0,3],[-34,3,0,3],[35,-3,1,3],[-3,36,0,3.5],[3,-38,0,3.5],[47,-3,0,3],[-49,3,1,3],[-3,-52,0,4],[4,52,0,4],
 // yards and back lanes
 [-28,-24,0,3],[-14,-27,1,3],[13,-27,0,3.5],[31,-12,1,3],[-29,13,1,3],[-13,27,0,3.5],[11,28,1,3],[28,27,0,3],[-40,30,0,4],[41,-26,1,4],[-45,-33,0,3],[45,38,1,3],[-17,-43,1,3.5],[18,43,0,3.5],
 [-28,18,0,3],[-33,34,1,3.5],[-20,24,0,3],[-9,41,1,3],[-38,8,0,3]].forEach(c=>rubble(...c));
ruin(-42,43,1,-1);ruin(43,-43,-1,1);ruin(-22,-40,1,1);ruin(25,42,-1,-1);ruin(-47,14,1,1);ruin(47,-14,-1,-1);
// burnt-out truck at the crossroads and another down the road
function truck(x,z){slab(M.metal,x-1.1,x+1.1,.5,1.5,z-1.2,z+2.6);slab(M.metal,x-1,x+1,0,2.3,z-3,z-1.3);for(const s of[-1,1])for(const dz of[-2.2,1.6]){const m=add(new THREE.CylinderGeometry(.5,.5,.35,10),M.char,x+s*1.1,.5,z+dz,0,false);m.rotation.z=Math.PI/2}slab(M.char,x-.9,x+.9,0,.5,z-1.2,z+2.6);scatter(x,z,3,15,.25)}
truck(2.5,2.5);truck(-3,-29);
for(const[x,z]of[[-7,-24],[7,23],[-24,7],[24,-7],[8,-7],[-8,8]]){slab(M.sand,x-1.8,x+1.8,0,1.05,z-.45,z+.45);scatter(x,z,2,6,.2)}
// debris along the foot of every street and house
for(let i=0;i<90;i++)scatter((rnd()*2-1)*(H-4),(rnd()*2-1)*(H-4),1.5,6,.3);
// perimeter: wall of collapsed masonry
for(let p=-H;p<H;p+=4){for(const s of[-1,1]){const h=3.5+rnd()*2.5;slab(M.brick,p,p+4,0,h,s*H-.5,s*H+.5);const k=3.5+rnd()*2.5;slab(M.brick,s*H-.5,s*H+.5,0,k,p,p+4)}}
// dead trees
function tree(x,z){x*=.86;z*=.86;const s=.8+rnd()*.7;add(new THREE.CylinderGeometry(.14*s,.3*s,3.6*s,6),M.bark,x,1.8*s,z);for(let i=0;i<3;i++){const b=add(new THREE.CylinderGeometry(.04,.09,1.6*s,5),M.bark,x,(2.2+i*.55)*s,z,i*2.2,false);b.rotation.z=.9;b.translateY(.6*s)}}
[[-52,-50],[-48,48],[52,50],[50,-50],[-50,24],[52,-30],[-26,48],[33,47],[-52,-22],[12,-52],[-12,53],[53,28]].forEach(t=>tree(...t));
// distant shelled buildings beyond the wall
const far=new THREE.MeshLambertMaterial({color:0x3d3833}),hole=new THREE.MeshLambertMaterial({color:0x1c1a18});for(let i=0;i<60;i++){const a=i/60*6.28+rnd()*.1,r=H*1.5+rnd()*45,h=5+rnd()*14;const w=5+rnd()*8,g=new THREE.Group();g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);g.rotation.y=-a-1.5708;S.add(g);
 const part=(m,pw,ph,x,y,z)=>{const p=new THREE.Mesh(box(pw,ph,m==hole?.1:5),m);p.position.set(x,y,z);g.add(p)};part(far,w,h,0,h/2,0);part(far,w*.4,3*rnd()+1,-w*.3,h+.5,0);
 for(let y=2;y<h-1;y+=3)for(let x=-w/2+1.2;x<w/2-.8;x+=2.2)part(hole,.9,1.4,x,y,-2.52)}
{const im=new THREE.InstancedMesh(box(1,1,1),M.conc,bits.length),o=new THREE.Object3D(),c=new THREE.Color(),cols=[0x9a5a45,0xb0aaa0,0x6e665c,0x80503c];
 bits.forEach(([x,y,z,w,h,d,ry,tilt],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(tilt*.6,ry,tilt);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.setHex(cols[i%4]))});im.receiveShadow=true;S.add(im)}
// ---------- collision ----------
// crawl = crouched or lying, so window sills can be climbed over
function collide(p,r,feet,head,crawl){for(const b of boxes){if((crawl&&b.sill&&b.max.y<=feet+1)||feet>b.max.y-.35||head<b.min.y)continue;
 const cx=Math.max(b.min.x,Math.min(p.x,b.max.x)),cz=Math.max(b.min.z,Math.min(p.z,b.max.z)),dx=p.x-cx,dz=p.z-cz,d=dx*dx+dz*dz;
 if(d<r*r){if(d>1e-6){const l=Math.sqrt(d);p.x=cx+dx/l*r;p.z=cz+dz/l*r}else{p.x+=r}}}p.x=Math.max(-H+1,Math.min(H-1,p.x));p.z=Math.max(-H+1,Math.min(H-1,p.z))}
function groundAt(x,z,y,crawl){let g=0;for(const b of boxes)if(x>b.min.x-.25&&x<b.max.x+.25&&z>b.min.z-.25&&z<b.max.z+.25&&b.max.y<=y+(crawl&&b.sill?1:.4)&&b.max.y>g)g=b.max.y;return g}

const onSill=e=>boxes.some(b=>b.sill&&Math.abs(b.max.y-e.pos.y)<.2&&e.pos.x>b.min.x-.35&&e.pos.x<b.max.x+.35&&e.pos.z>b.min.z-.35&&e.pos.z<b.max.z+.35);
