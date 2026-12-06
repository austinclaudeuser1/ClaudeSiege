// map.js: Level layout (all cover objects) and collision helpers. Add/move cover here.
// ---------- map ----------
const solids=[],boxes=[];const H=CFG.mapSize/2;
function add(geo,mat,x,y,z,ry=0,collide=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;S.add(m);
 if(collide){solids.push(m);m.updateMatrixWorld();const b=new THREE.Box3().setFromObject(m);boxes.push(b)}return m}
const ground=new THREE.Mesh(new THREE.PlaneGeometry(600,600),M.grass);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;S.add(ground);solids.push(ground);
// dirt lanes
[[0,0,14,CFG.mapSize],[0,0,CFG.mapSize,10]].forEach(([x,z,w,d])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),M.dirt);m.material.map.repeat.set(w/6,d/6);m.rotation.x=-Math.PI/2;m.position.set(x,.02,z);m.receiveShadow=true;S.add(m)});
// perimeter wall
for(const[x,z,w,d]of[[0,-H,CFG.mapSize,1],[0,H,CFG.mapSize,1],[-H,0,1,CFG.mapSize],[H,0,1,CFG.mapSize]])add(new THREE.BoxGeometry(w,4,d),M.conc,x,2,z);
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
function container(x,z,ry,stack){const m=M.cont[(rnd()*4)|0];add(box(2.5,2.6,6.1),m,x,1.3,z,ry);if(stack)add(box(2.5,2.6,6.1),M.cont[(rnd()*4)|0],x,3.9,z,ry+(rnd()-.5)*.1)}
function barrier(x,z,ry){add(box(3,1.1,.6),M.conc,x,.55,z,ry)}
function sandbags(x,z,ry,l=4){add(box(l,1,.9),M.sand,x,.5,z,ry)}
function crate(x,z,s=1.2){add(box(s,s,s),M.wood,x,s/2,z,rnd()*.5)}
function wall(x,z,ry,l){add(box(l,3,.4),M.conc,x,1.5,z,ry)}
function tree(x,z){const s=.8+rnd()*.6;add(new THREE.CylinderGeometry(.22*s,.3*s,3*s,7),M.bark,x,1.5*s,z);const l=new THREE.Mesh(new THREE.ConeGeometry(1.9*s,4.5*s,8),rnd()<.5?M.leaf:M.leaf2);l.position.set(x,4.6*s,z);l.castShadow=true;S.add(l);solids.push(l)}
function barrel(x,z){add(new THREE.CylinderGeometry(.4,.4,1.2,12),M.barrel,x,.6,z)}
// central compound: open-roof concrete building with doorways
wall(-6,-8,0,8);wall(6,-8,0,8);wall(-6,8,0,8);wall(6,8,0,8);wall(-10,-4,Math.PI/2,8);wall(10,4,Math.PI/2,8);wall(-10,6,Math.PI/2,4);wall(10,-6,Math.PI/2,4);
crate(-5,-4);crate(-5,-2.7,1);crate(5,4);sandbags(0,0,Math.PI/2,3);
// container yards (north / south)
container(-25,-35,0,1);container(-21,-35,0);container(-17,-37,0,1);container(22,-30,Math.PI/2);container(25,-38,Math.PI/2,1);container(32,-30,0);
container(25,35,0,1);container(21,35,0);container(17,37,0,1);container(-22,30,Math.PI/2);container(-25,38,Math.PI/2,1);container(-32,30,0);
container(-45,-5,Math.PI/2);container(45,5,Math.PI/2);
// lanes of cover
for(const s of[-1,1]){barrier(s*20,-8,0);barrier(s*20,8,0);barrier(s*30,0,Math.PI/2);sandbags(s*38,-15,Math.PI/2);sandbags(s*38,15,Math.PI/2);
 sandbags(s*12,s*-22,0,5);sandbags(s*12,s*22,.3,5);crate(s*15,s*-24);crate(s*16.3,s*-24.2,1);barrel(s*-14,s*20);barrel(s*-13,s*21);barrel(s*55,s*-45);
 wall(s*50,s*25,0,10);wall(s*55,s*20,Math.PI/2,10);wall(s*50,s*-25,.0,8);crate(s*52,s*-22);crate(s*48,s*22);
 barrier(s*8,s*-48,0);barrier(s*-8,s*48,0);sandbags(s*0,s*-55,0,6);crate(s*-30,s*-55);crate(s*-31.3,s*-54.6,1);crate(s*30,s*12);barrel(s*35,s*-50)}
// trees scattered around edges
for(let i=0;i<55;i++){let x=(rnd()*2-1)*(H-4),z=(rnd()*2-1)*(H-4);if(Math.abs(x)<42&&Math.abs(z)<42&&rnd()<.85)continue;tree(x,z)}
// distant scenery beyond the wall
for(let i=0;i<70;i++){const a=rnd()*6.28,r=H+15+rnd()*70;tree(Math.cos(a)*r,Math.sin(a)*r)}
const hills=new THREE.MeshLambertMaterial({color:0x6d8a6a});for(let i=0;i<14;i++){const a=i/14*6.28,m=new THREE.Mesh(new THREE.SphereGeometry(40+rnd()*30,16,8),hills);m.position.set(Math.cos(a)*260,-25,Math.sin(a)*260);S.add(m)}
// ---------- collision ----------
function collide(p,r,feet,head){for(const b of boxes){if(feet>b.max.y-.35||head<b.min.y)continue;
 const cx=Math.max(b.min.x,Math.min(p.x,b.max.x)),cz=Math.max(b.min.z,Math.min(p.z,b.max.z)),dx=p.x-cx,dz=p.z-cz,d=dx*dx+dz*dz;
 if(d<r*r){if(d>1e-6){const l=Math.sqrt(d);p.x=cx+dx/l*r;p.z=cz+dz/l*r}else{p.x+=r}}}p.x=Math.max(-H+1,Math.min(H-1,p.x));p.z=Math.max(-H+1,Math.min(H-1,p.z))}
function groundAt(x,z,y){let g=0;for(const b of boxes)if(x>b.min.x-.25&&x<b.max.x+.25&&z>b.min.z-.25&&z<b.max.z+.25&&b.max.y<=y+.4&&b.max.y>g)g=b.max.y;return g}
