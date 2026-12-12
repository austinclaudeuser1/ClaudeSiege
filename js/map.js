// map.js: The sketched battlefield (trenches with bridges and ladders, hills, bunker, houses, gun house, cars, trees, cover walls) and collision. Layout data is in sketch.js.
// ---------- map ----------
const solids=[],boxes=[],houses=[];const H=CFG.mapSize/2;
function add(geo,mat,x,y,z,ry=0,collide=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;S.add(m);
 if(collide){solids.push(m);m.updateMatrixWorld();const b=new THREE.Box3().setFromObject(m);boxes.push(b)}return m}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
// box between two corners, with the texture tiled by real size instead of stretched
function slab(mat,x0,x1,y0,y1,z0,z1,solid=true){const w=x1-x0,h=y1-y0,d=z1-z0;if(w<.01||h<.01||d<.01)return;const g=box(w,h,d),uv=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let i=0;i<uv.count;i++){const[a,b]=dim[(i/4)|0];uv.setXY(i,uv.getX(i)*a/3,uv.getY(i)*b/3)}
 add(g,mat,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,0,solid);return solid?boxes[boxes.length-1]:null}
Object.assign(M,{dirt:lam({map:dirtT,color:0x8d7757}),mud:lam({map:dirtT,color:0x5f4d38}),hill:lam({map:grassT,color:0xb4a98a}),stump:lam({color:0x3e2f20}),ladder:lam({map:woodT,color:0xb89462}),rust:lam({color:0x5a3a28})});
const W2=p=>sk(p[0],p[1]);
// ---------- trenches ----------
// each trench is a bent strip. Ground has a hole cut out, walls line the edges, and the floor is TD below the surface.
const TW=SKW.trenchW,TD=SKW.trenchD,HW=TW/2,WT=.45;
const trenchRects=[],trenchSegs=[],trenchPolys=[],gaps=[],ladders=[],decks=[],gunBlocks=[];
const inTrench=(x,z)=>trenchRects.some(r=>x>r[0]&&x<r[1]&&z>r[2]&&z<r[3]);
// outline of a bent strip: left side forward, right side back, with square corners
function trenchPoly(P,hw){const n=P.length,nor=[];for(let i=0;i<n-1;i++){const dx=P[i+1].x-P[i].x,dz=P[i+1].z-P[i].z,l=Math.hypot(dx,dz);nor.push([-dz/l,dx/l])}
 const side=s=>P.map((p,i)=>{if(i==0)return[p.x+nor[0][0]*hw*s,p.z+nor[0][1]*hw*s];if(i==n-1)return[p.x+nor[n-2][0]*hw*s,p.z+nor[n-2][1]*hw*s];
  const a=nor[i-1],b=nor[i],k=hw*s/(1+a[0]*b[0]+a[1]*b[1]);return[p.x+(a[0]+b[0])*k,p.z+(a[1]+b[1])*k]});
 return[...side(1),...side(-1).reverse()]}
SKETCH.trenches.forEach(pts=>{const P=pts.map(W2),n=P.length;
 for(let i=0;i<n-1;i++){const a=P[i],b=P[i+1];trenchRects.push([Math.min(a.x,b.x)-HW,Math.max(a.x,b.x)+HW,Math.min(a.z,b.z)-HW,Math.max(a.z,b.z)+HW]);trenchSegs.push([a,b])}
 const ext=(p,q)=>{const dx=p.x-q.x,dz=p.z-q.z,l=Math.hypot(dx,dz);return{x:p.x+dx/l*HW,z:p.z+dz/l*HW}},Q=P.slice();Q[0]=ext(P[0],P[1]);Q[n-1]=ext(P[n-1],P[n-2]);
 trenchPolys.push(trenchPoly(Q,HW))});
// info about one straight edge of an outline: which way it runs, where, and which side is outside
function edgeInfo(a,b){const hz=Math.abs(b[1]-a[1])<1e-6,c=hz?a[1]:a[0],lo=Math.min(hz?a[0]:a[1],hz?b[0]:b[1]),hi=Math.max(hz?a[0]:a[1],hz?b[0]:b[1]),m=(lo+hi)/2;
 const out=hz?(inTrench(m,c+.3)?-1:1):(inTrench(c+.3,m)?-1:1);return{hz,c,lo,hi,out}}
// bridges: a timber crib fills the trench under the planks, so the trench is split there and the deck is plain ground-level walkway
SKETCH.bridges.forEach(p=>{const q=W2(p);let seg=null;for(const[a,b]of trenchSegs){const hz=Math.abs(a.z-b.z)<1e-6;if(hz?(Math.abs(q.z-a.z)<HW+1&&q.x>Math.min(a.x,b.x)-HW&&q.x<Math.max(a.x,b.x)+HW):(Math.abs(q.x-a.x)<HW+1&&q.z>Math.min(a.z,b.z)-HW&&q.z<Math.max(a.z,b.z)+HW)){seg={hz};break}}
 if(!seg)return;const hz=seg.hz,DL=2.8,ov=1.1;gaps.push({x:q.x,z:q.z,alongX:hz,half:DL/2+.1});
 const f=hz?[q.x-DL/2,q.x+DL/2,q.z-HW-ov,q.z+HW+ov]:[q.x-HW-ov,q.x+HW+ov,q.z-DL/2,q.z+DL/2],c=hz?[f[0],f[1],q.z-HW,q.z+HW]:[q.x-HW,q.x+HW,f[2],f[3]];
 const crib=slab(M.wood,c[0],c[1],-TD,0,c[2],c[3]),deck=slab(M.wood,f[0],f[1],0,.12,f[2],f[3]);crib.deck=deck.deck=true;decks.push(f)});
// ladders: each star sticks to the nearest trench wall and climbs out through a gap in it
SKETCH.ladders.forEach(p=>{const q=W2(p);let best=null,bd=1e9;
 for(const V of trenchPolys)V.forEach((a,i)=>{const b=V[(i+1)%V.length],ex=b[0]-a[0],ez=b[1]-a[1];if(p[2]=='e'&&Math.hypot(ex,ez)>TW+.2)return;const t=Math.max(0,Math.min(1,((q.x-a[0])*ex+(q.z-a[1])*ez)/(ex*ex+ez*ez))),d=Math.hypot(q.x-a[0]-ex*t,q.z-a[1]-ez*t);if(d<bd){bd=d;best=[a,b]}});
 const e=edgeInfo(best[0],best[1]),along=Math.max(e.lo+1,Math.min(e.hi-1,e.hz?q.x:q.z)),x=e.hz?along:e.c,z=e.hz?e.c:along,dx=e.hz?0:e.out,dz=e.hz?e.out:0,L=1.8;
 gaps.push({x,z,alongX:e.hz,half:1});ladders.push({x,z,dx,dz,L,bx:x-dx*L,bz:z-dz*L,lo:-TD,hi:0})});
// walls along every edge of every trench outline, leaving gaps where a ladder or bridge is
function trenchWall(a,b){const e=edgeInfo(a,b);let iv=[[e.lo,e.hi]];
 for(const g of gaps){if(g.alongX!=e.hz||Math.abs((e.hz?g.z:g.x)-e.c)>2.4)continue;const gc=e.hz?g.x:g.z;
  iv=iv.flatMap(([p,q])=>{const r=[];if(p<gc-g.half)r.push([p,Math.min(q,gc-g.half)]);if(q>gc+g.half)r.push([Math.max(p,gc+g.half),q]);return r.filter(([u,v])=>v-u>.05)})}
 for(let[u,v]of iv){ // close the outer corners
  if(u==e.lo&&!inTrench(e.hz?u-WT/2:e.c+e.out*WT/2,e.hz?e.c+e.out*WT/2:u-WT/2))u-=WT;
  if(v==e.hi&&!inTrench(e.hz?v+WT/2:e.c+e.out*WT/2,e.hz?e.c+e.out*WT/2:v+WT/2))v+=WT;
  const o0=e.out>0?e.c:e.c-WT,o1=o0+WT;e.hz?slab(M.dirt,u,v,-TD-.2,.25,o0,o1):slab(M.dirt,o0,o1,-TD-.2,.25,u,v);
  // timber posts holding the wall up
  for(let t=u+1.2;t<v-.6;t+=3){const px=e.hz?t:e.c-e.out*.12,pz=e.hz?e.c-e.out*.12:t;add(box(e.hz?.2:.12,TD+.3,e.hz?.12:.2),M.wood,px,-TD/2+.15,pz,0,false)}}}
trenchPolys.forEach(V=>V.forEach((a,i)=>trenchWall(a,V[(i+1)%V.length])));
// a ladder you can see: two rails and rungs along the slope you actually climb
function ladderMesh(l){const top=new THREE.Vector3(l.x,l.hi,l.z),bot=new THREE.Vector3(l.bx,l.lo,l.bz),len=top.distanceTo(bot),px=-l.dz,pz=l.dx;
 for(const s of[-.3,.3]){const r=new THREE.Mesh(box(.07,.07,len),M.ladder);r.position.copy(top).add(bot).multiplyScalar(.5);r.position.x+=px*s;r.position.z+=pz*s;r.lookAt(top.x+px*s,top.y,top.z+pz*s);r.castShadow=true;S.add(r)}
 const n=Math.floor(len/.38);for(let i=1;i<n;i++){const t=i/n,m=new THREE.Mesh(box(.66,.05,.06),M.ladder);m.position.set(bot.x+(top.x-bot.x)*t,bot.y+(top.y-bot.y)*t,bot.z+(top.z-bot.z)*t);m.rotation.y=Math.atan2(-pz,px);S.add(m)}}
ladders.forEach(ladderMesh);
// ---------- ground ----------
// the ground is one big sheet with the trenches cut out of it
{const shape=new THREE.Shape([[-300,300],[300,300],[300,-300],[-300,-300]].map(([x,y])=>new THREE.Vector2(x,y)));
 trenchPolys.forEach(V=>shape.holes.push(new THREE.Path(V.map(([x,z])=>new THREE.Vector2(x,-z)))));
 const g=new THREE.ShapeGeometry(shape),uv=g.attributes.uv,pos=g.attributes.position;for(let i=0;i<uv.count;i++)uv.setXY(i,pos.getX(i)/600+.5,pos.getY(i)/600+.5);
 var ground=new THREE.Mesh(g,M.grass);ground.rotation.x=-Math.PI/2;ground.receiveShadow=true;S.add(ground);solids.push(ground);
 // trench floors
 trenchPolys.forEach(V=>{const s=new THREE.Shape(V.map(([x,z])=>new THREE.Vector2(x,-z))),fg=new THREE.ShapeGeometry(s),u=fg.attributes.uv,p=fg.attributes.position;for(let i=0;i<u.count;i++)u.setXY(i,p.getX(i)/3,p.getY(i)/3);
  const f=new THREE.Mesh(fg,M.mud);f.rotation.x=-Math.PI/2;f.position.y=-TD;f.receiveShadow=true;S.add(f);solids.push(f)})}
// cobbled roads: strips along the drawn lines
SKETCH.roads.forEach((pts,ri)=>{const P=pts.map(W2),w=5;for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],x0=Math.min(a.x,b.x)-w/2,x1=Math.max(a.x,b.x)+w/2,z0=Math.min(a.z,b.z)-w/2,z1=Math.max(a.z,b.z)+w/2;
 const t=M.road.map.clone();t.needsUpdate=true;t.repeat.set((x1-x0)/5,(z1-z0)/5);const m=new THREE.Mesh(new THREE.PlaneGeometry(x1-x0,z1-z0),new THREE.MeshLambertMaterial({map:t}));m.rotation.x=-Math.PI/2;m.position.set((x0+x1)/2,.02+ri*.004+i*.0015,(z0+z1)/2);m.receiveShadow=true;S.add(m)}});
// ---------- hills ----------
// a hill is a dome with a flat top; walking over it works through hillAt (holes are the bunker's rooms and passage)
const hills=SKETCH.hills.map(h=>{const c=W2(h.c);return{x:c.x,z:c.z,rx:h.r[0]*SKW.kx,rz:h.r[1]*SKW.kz,h:h.h,plat:h.bunker?.72:.5,bunker:!!h.bunker,holes:[]}});
const hillH=(hl,x,z)=>{const u=(x-hl.x)/hl.rx,v=(z-hl.z)/hl.rz,r=Math.sqrt(u*u+v*v);if(r>=1)return 0;const s=Math.max(0,(r-hl.plat)/(1-hl.plat));let h=hl.h*(1-s*s*(3-2*s));
 if(hl.xw!=null&&x<hl.xw)h=Math.min(h,.75*Math.max(0,Math.min(1,(x-(hl.x-hl.rx))/(hl.xw-(hl.x-hl.rx)))));return h}; // bunker hill: a low glacis in front of the firing wall
const hillAt=(x,z,y=0)=>{let g=0;for(const hl of hills){if(Math.abs(x-hl.x)>hl.rx||Math.abs(z-hl.z)>hl.rz)continue;
 if(hl.holes.some(([a,b,c,d,top])=>x>a&&x<b&&z>c&&z<d&&y<top))continue;g=Math.max(g,hillH(hl,x,z))}return g};
// ---------- bunker ----------
{const hl=hills.find(h=>h.bunker),r=SKETCH.bunker.room,cr=SKETCH.bunker.corridor,a=sk(r[0],r[1]),b=sk(r[2],r[3]),c0=sk(cr[0],cr[1]),c1=sk(cr[2],cr[3]);
 const wx0=Math.min(a.x,b.x),wx1=wx0+1,cz0=Math.min(a.z,b.z),cz1=Math.max(a.z,b.z),ex=Math.max(c0.x,c1.x)-.1,pz0=Math.min(c0.z,c1.z),pz1=Math.max(c0.z,c1.z),rx1=Math.max(a.x,b.x)+6,CH=3.15,TH=.8;
 hl.xw=wx0;
 // firing wall: low sill and a long slit at eye height, then solid above
 slab(M.conc,wx0,wx1,0,.9,cz0-TH,cz1+TH);slab(M.conc,wx0,wx1,1.7,CH,cz0-TH,cz1+TH);
 slab(M.conc,wx0,rx1+TH,0,CH,cz0-TH,cz0);slab(M.conc,wx0,rx1+TH,0,CH,cz1,cz1+TH); // side walls
 slab(M.conc,rx1,rx1+TH,0,CH,cz0,pz0);slab(M.conc,rx1,rx1+TH,0,CH,pz1,cz1);slab(M.conc,rx1,rx1+TH,2.3,CH,pz0,pz1); // back wall with the doorway
 slab(M.conc,wx0,rx1+TH,2.55,CH,cz0-TH,cz1+TH); // roof
 // earth walls of the entrance passage, stepping down with the hill
 const pend=hl.x+hl.rx+.5;for(let x=rx1+TH;x<pend;x+=1){const h=Math.max(.35,hillH(hl,x+.5,pz0)-.1);slab(M.dirt,x,x+1,0,h,pz0-1,pz0);slab(M.dirt,x,x+1,0,h,pz1,pz1+1)}
 hl.holes.push([wx0,rx1+TH,cz0-TH,cz1+TH,2.5],[rx1+TH,pend+1,pz0-1,pz1+1,1e9]);hl.cull=[rx1+TH,pend+1,pz0-1,pz1+1];
 gunBlocks.push([wx0,pend,cz0-TH,cz1+TH])}
hills.forEach(hl=>{const st=.6,x0=hl.x-hl.rx,z0=hl.z-hl.rz,nx=Math.ceil(hl.rx*2/st),nz=Math.ceil(hl.rz*2/st),pos=[],uv=[],idx=[],cell=[];
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){const x=x0+i*st,z=z0+j*st;pos.push(x,hillH(hl,x,z)+.01,z);uv.push((x+300)/600,(z+300)/600)}
 for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){const cx=x0+(i+.5)*st,cz=z0+(j+.5)*st;if(hl.cull&&cx>hl.cull[0]&&cx<hl.cull[1]&&cz>hl.cull[2]&&cz<hl.cull[3])continue;
  const a=i+j*(nx+1),b=a+1,c=a+nx+1,d=c+1;if(hillH(hl,cx,cz)<=.005&&hillH(hl,x0+i*st,z0+j*st)<=.005&&hillH(hl,x0+(i+1)*st,z0+(j+1)*st)<=.005)continue;idx.push(a,c,b,b,c,d)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,M.hill);m.receiveShadow=m.castShadow=true;S.add(m);solids.push(m);hl.mesh=m});
// ---------- houses ----------
const lots=[],clearOfHouses=(x,z,r)=>!lots.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r);
const STORY=3,SILL=.9,HEAD=2.15,T=.4;
// one storey of one wall. axis 'x' runs along x at z=at; openings are [centre, width, isDoor]
function wallRun(mat,axis,at,from,to,y,open){const seg=(a,b,y0,y1)=>axis=='x'?slab(mat,a,b,y0,y1,at-T/2,at+T/2):slab(mat,at-T/2,at+T/2,y0,y1,a,b);
 let c=from;for(const[p,w,door]of[...open].sort((a,b)=>a[0]-b[0])){seg(c,p-w/2,y,y+STORY);c=p+w/2;
  if(door)seg(p-w/2,c,y+2.4,y+STORY);else{const s=seg(p-w/2,c,y,y+SILL);s.sill=true;seg(p-w/2,c,y+HEAD,y+STORY)}}
 seg(c,to,y,y+STORY)}
// back = which z side the stairs are against (-1 north, 1 south); the front door is on the opposite side. wd = centre of an extra door in the x0 wall
function house(x,z,w,d,floors,back,mat,wd){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;lots.push([x0,x1,z0,z1]);const front=-back,fz=z+front*d/2,bz=z+back*d/2;
 for(let f=0;f<floors;f++){const y=f*STORY,g=f==0;
  wallRun(mat,'x',fz,x0-T/2,x1+T/2,y,g?[[x,2,1],[x-w*.31,1.5],[x+w*.31,1.5]]:[[x-w*.28,1.5],[x+w*.2,1.5]]);
  wallRun(mat,'x',bz,x0-T/2,x1+T/2,y,g?[]:[[x+w*.34,1.4]]);
  wallRun(mat,'z',x0,z0+T/2,z1-T/2,y,g&&wd!=null?[[z+front*.8,1.5],[wd,2,1]]:[[z+front*.8,1.5]]);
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
// the three drawn buildings. Single-storey ones keep the stairs side facing their own end so bots' window logic still lines up.
SKETCH.buildings.forEach(([ax,ay,bx,by,fl],i)=>{const p=sk(ax,ay),q=sk(bx,by),x0=Math.min(p.x,q.x),x1=Math.max(p.x,q.x),z0=Math.min(p.z,q.z),z1=Math.max(p.z,q.z),cx=(x0+x1)/2,cz=(z0+z1)/2;
 const back=fl>1?-1:(cz>0?1:-1);house(cx,cz,x1-x0,z1-z0,fl,back,[M.brick,M.plaster,M.plaster][i],cz+back*(z1-z0)*.2)});
// ---------- gun house ----------
// small block with a ladder up the bottom wall and a gun on the roof
let gunHouseTop=0;{const r=SKETCH.gunhouse.rect,p=sk(r[0],r[1]),q=sk(r[2],r[3]),x0=Math.min(p.x,q.x),x1=Math.max(p.x,q.x),z0=Math.min(p.z,q.z),z1=Math.max(p.z,q.z),cx=(x0+x1)/2,RH=3,t=.45;gunHouseTop=RH;gunBlocks.push([x0,x1,z0,z1]);
 slab(M.brick,x0,x1,0,RH,z0,z0+t);slab(M.brick,x0,x1,0,RH,z1-t,z1);slab(M.brick,x0,x0+t,0,RH,z0,z1);
 slab(M.brick,x1-t,x1,0,RH,z0,z0+(z1-z0)/2-1);slab(M.brick,x1-t,x1,0,RH,z0+(z1-z0)/2+1,z1);slab(M.brick,x1-t,x1,2.3,RH,z0+(z1-z0)/2-1,z0+(z1-z0)/2+1); // doorway in the x1 wall
 slab(M.roof,x0,x1,RH-.2,RH,z0,z1);
 // parapet round the roof, open where the ladder comes up
 slab(M.stone,x0,x1,RH,RH+.7,z1-.3,z1);slab(M.stone,x0,x0+.3,RH,RH+.7,z0,z1);slab(M.stone,x1-.3,x1,RH,RH+.7,z0,z1);slab(M.stone,x0,cx-.8,RH,RH+.7,z0,z0+.3);slab(M.stone,cx+.8,x1,RH,RH+.7,z0,z0+.3);
 const L=1.8,l={x:cx,z:z0,dx:0,dz:1,L,bx:cx,bz:z0-L,lo:0,hi:RH,roof:true};ladders.push(l);ladderMesh(l);gunHouseTop=RH}
// ---------- guns ----------
// artillery piece: shield, barrel, wheels. The base is solid so it is cover; the rest is for looks.
function artillery(x,y,z,ry){const g=new THREE.Group();g.position.set(x,y,z);g.rotation.y=ry;S.add(g);const put=(geo,mat,px,py,pz,rx=0,rz=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(px,py,pz);m.rotation.set(rx,0,rz);m.castShadow=m.receiveShadow=true;g.add(m);return m};
 put(box(1.7,.18,2),M.metal,0,.1,0);put(box(.9,.55,1.5),M.metal,0,.5,0);put(box(2,1.1,.12),M.metal,0,.95,.85);
 put(new THREE.CylinderGeometry(.12,.16,3.4,10),M.char,0,1.05,2.2,Math.PI/2-.14);put(new THREE.CylinderGeometry(.19,.19,.5,10),M.char,0,1.1,3.9,Math.PI/2-.14);
 for(const s of[-1,1])put(new THREE.CylinderGeometry(.55,.55,.2,14),M.char,s*.95,.55,-.1,0,Math.PI/2);
 const cs=new THREE.Box3().setFromCenterAndSize(new THREE.Vector3(x,y+.55,z),new THREE.Vector3(1.8,1.1,1.8));boxes.push(cs)}
{const gh=SKETCH.guns[0],c=W2(gh),hl=hills[0];artillery(c.x,hillH(hl,c.x,c.z),c.z,Math.PI);const g2=SKETCH.guns[1],d=W2(g2);artillery(d.x,gunHouseTop,d.z,0)}
// ---------- rubble and cover ----------
// loose bits are drawn in one batch and don't block anything
const bits=[];function scatter(x,z,r,n,s=.35){for(let i=0;i<n;i++){const a=rnd()*6.28,d=Math.sqrt(rnd())*r,k=s*(.4+rnd());bits.push([x+Math.cos(a)*d,k*.2,z+Math.sin(a)*d,k,k*.55,k*(.5+rnd()),rnd()*6,rnd()-.5])}}
// the sketch's little walls: waist-high dirt and rubble you can crouch behind
SKETCH.walls.forEach(pts=>{const P=pts.map(W2);for(let i=0;i<P.length-1;i++){const a=P[i],b=P[i+1],n=Math.max(1,Math.round(Math.hypot(b.x-a.x,b.z-a.z)/1.25));
 for(let k=0;k<n;k++){const x0=a.x+(b.x-a.x)*k/n,x1=a.x+(b.x-a.x)*(k+1)/n,z0=a.z+(b.z-a.z)*k/n,z1=a.z+(b.z-a.z)*(k+1)/n,cx=(x0+x1)/2,cz=(z0+z1)/2,hx=Math.abs(x1-x0)/2+.6,hz=Math.abs(z1-z0)/2+.6;
  slab(rnd()<.6?M.dirt:M.stone,cx-hx,cx+hx,0,.95+rnd()*.5,cz-hz,cz+hz)}
 scatter((a.x+b.x)/2,(a.z+b.z)/2,Math.hypot(b.x-a.x,b.z-a.z)*.6+1,30,.4)}});
// wrecked car: body, cabin and flat wheels. alongZ = parked along the z axis
function car(x,z,alongZ){const L=4.4,Wd=1.9,lx=alongZ?Wd:L,lz=alongZ?L:Wd,sh=L*.08;
 slab(M.rust,x-lx/2,x+lx/2,.32,1,z-lz/2,z+lz/2);
 alongZ?slab(M.char,x-Wd*.43,x+Wd*.43,1,1.6,z-L*.28-sh,z+L*.2-sh):slab(M.char,x-L*.28-sh,x+L*.2-sh,1,1.6,z-Wd*.43,z+Wd*.43);
 for(const sx of[-1,1])for(const sz of[-1,1]){const m=add(new THREE.CylinderGeometry(.34,.34,.25,10),M.char,x+(alongZ?sx*Wd/2:sz*L*.32),.34,z+(alongZ?sz*L*.32:sx*Wd/2),0,false);m.rotation.z=alongZ?Math.PI/2:0;m.rotation.x=alongZ?0:Math.PI/2}
 scatter(x,z,3,16,.25)}
SKETCH.cars.forEach(([px,py,o])=>{const c=sk(px,py);car(c.x,c.z,o=='v')});
// debris along the foot of the streets and buildings
for(let i=0;i<70;i++)scatter((rnd()*2-1)*(H-4),(rnd()*2-1)*(H-4),1.5,5,.3);
// perimeter: wall of collapsed masonry
for(let p=-H;p<H;p+=4){for(const s of[-1,1]){const h=3.5+rnd()*2.5;slab(M.brick,p,p+4,0,h,s*H-.5,s*H+.5);const k=3.5+rnd()*2.5;slab(M.brick,s*H-.5,s*H+.5,0,k,p,p+4)}}
// ---------- trees and stumps ----------
// dead tree: trunk plus three snapped branches
function tree(x,z){const s=.8+rnd()*.7;add(new THREE.CylinderGeometry(.14*s,.3*s,3.6*s,6),M.bark,x,1.8*s,z);for(let i=0;i<3;i++){const b=add(new THREE.CylinderGeometry(.04,.09,1.6*s,5),M.bark,x,(2.2+i*.55)*s,z,i*2.2,false);b.rotation.z=.9;b.translateY(.6*s)}}
// broken tree: a stump about a metre high with a splinter sticking up
function stump(x,z){const s=.9+rnd()*.3;add(new THREE.CylinderGeometry(.26*s,.36*s,1*s,7),M.stump,x,.5*s,z);const b=add(new THREE.ConeGeometry(.14*s,.6*s,5),M.stump,x+.08,1.15*s,z,0,false);b.rotation.z=(rnd()-.5)*.5}
SKETCH.deadTrees.forEach(p=>{const c=W2(p);tree(c.x,c.z)});SKETCH.stumps.forEach(p=>{const c=W2(p);stump(c.x,c.z)});
// distant shelled buildings beyond the wall
const far=new THREE.MeshLambertMaterial({color:0x3d3833}),hole=new THREE.MeshLambertMaterial({color:0x1c1a18});for(let i=0;i<60;i++){const a=i/60*6.28+rnd()*.1,r=H*1.5+rnd()*45,h=5+rnd()*14;const w=5+rnd()*8,g=new THREE.Group();g.position.set(Math.cos(a)*r,0,Math.sin(a)*r);g.rotation.y=-a-1.5708;S.add(g);
 const part=(m,pw,ph,x,y,z)=>{const p=new THREE.Mesh(box(pw,ph,m==hole?.1:5),m);p.position.set(x,y,z);g.add(p)};part(far,w,h,0,h/2,0);part(far,w*.4,3*rnd()+1,-w*.3,h+.5,0);
 for(let y=2;y<h-1;y+=3)for(let x=-w/2+1.2;x<w/2-.8;x+=2.2)part(hole,.9,1.4,x,y,-2.52)}
{const im=new THREE.InstancedMesh(box(1,1,1),M.conc,bits.length),o=new THREE.Object3D(),c=new THREE.Color(),cols=[0x9a5a45,0xb0aaa0,0x6e665c,0x80503c];
 bits.forEach(([x,y,z,w,h,d,ry,tilt],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(tilt*.6,ry,tilt);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.setHex(cols[i%4]))});im.receiveShadow=true;S.add(im)}
// where a soldier may start: not in a trench, inside a building, on a hill or in the bunker
const spawnOK=(x,z)=>!inTrench(x,z)&&hillAt(x,z)<.2&&!lots.some(([a,b,c,d])=>x>a-1&&x<b+1&&z>c-1&&z<d+1)&&!gunBlocks.some(([a,b,c,d])=>x>a-1.5&&x<b+1.5&&z>c-1.5&&z<d+1.5)&&!hills.some(h=>Math.hypot((x-h.x)/h.rx,(z-h.z)/h.rz)<1.05)&&!decks.some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
// ---------- collision ----------
// crawl = crouched or lying, so window sills can be climbed over
function collide(p,r,feet,head,crawl){for(const b of boxes){if((crawl&&b.sill&&b.max.y<=feet+1)||feet>b.max.y-.35||head<b.min.y)continue;
 const cx=Math.max(b.min.x,Math.min(p.x,b.max.x)),cz=Math.max(b.min.z,Math.min(p.z,b.max.z)),dx=p.x-cx,dz=p.z-cz,d=dx*dx+dz*dz;
 if(d<r*r){if(d>1e-6){const l=Math.sqrt(d);p.x=cx+dx/l*r;p.z=cz+dz/l*r}else{p.x+=r}}}p.x=Math.max(-H+1,Math.min(H-1,p.x));p.z=Math.max(-H+1,Math.min(H-1,p.z))}
// the floor under a point: trench floors, hills and ladders as well as boxes
function groundAt(x,z,y,crawl){let g=inTrench(x,z)?-TD:0;const hh=hillAt(x,z,y);if(hh>g)g=hh;
 for(const l of ladders){const dx=x-l.bx,dz=z-l.bz,u=dx*l.dx+dz*l.dz;if(u<0||u>l.L+.7)continue;if(Math.abs(-dx*l.dz+dz*l.dx)>.6)continue;const h=l.lo+(l.hi-l.lo)*Math.min(1,u/(l.L-.5));if(h>g)g=h}
 for(const b of boxes)if(x>b.min.x-.25&&x<b.max.x+.25&&z>b.min.z-.25&&z<b.max.z+.25&&b.max.y<=y+(crawl&&b.sill?1:.4)&&b.max.y>g)g=b.max.y;return g}

const onSill=e=>boxes.some(b=>b.sill&&Math.abs(b.max.y-e.pos.y)<.2&&e.pos.x>b.min.x-.35&&e.pos.x<b.max.x+.35&&e.pos.z>b.min.z-.35&&e.pos.z<b.max.z+.35);
