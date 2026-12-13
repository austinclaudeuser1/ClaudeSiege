// map.js: War-torn city between two trench lines: terrain (trenches, fire steps, shell holes), roads, ruined buildings, cover, ladders, plank bridges, and all collision.
// Terrain is a height grid (CS metres a cell) that is never above 0, so trenches and craters are real holes. Boxes (walls, cover, bridge decks) sit on top of it.
// The town is built for the US half (z < 0) and turned 180 degrees for the German half, so both sides get the same ground.
// ---------- space ----------
const MAPX=CFG.mapX,MAPZ=CFG.mapZ,HX=MAPX/2,HZ=MAPZ/2;
const solids=[],boxes=[],houses=[],ladders=[],lots=[],lots2=[];
function add(geo,mat,x,y,z,ry=0,collide=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;m.castShadow=m.receiveShadow=true;S.add(m);
 if(collide){solids.push(m);m.updateMatrixWorld();const b=new THREE.Box3().setFromObject(m);boxes.push(b)}return m}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
// box between two corners, with the texture tiled by real size instead of stretched
function slab(mat,x0,x1,y0,y1,z0,z1,solid=true){const w=x1-x0,h=y1-y0,d=z1-z0;if(w<.01||h<.01||d<.01)return null;const g=box(w,h,d),uv=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];
 for(let i=0;i<uv.count;i++){const[a,b]=dim[(i/4)|0];uv.setXY(i,uv.getX(i)*a/3,uv.getY(i)*b/3)}
 add(g,mat,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,0,solid);return solid?boxes[boxes.length-1]:null}
// many small decorations drawn in one go (they never block anything)
function batch(mat,shadow=false){const it=[];return{n:()=>it.length,push(x,y,z,w,h,d,ry=0,rz=0,col=0xffffff){it.push([x,y,z,w,h,d,ry,rz,col])},
 flush(){if(!it.length)return;const im=new THREE.InstancedMesh(box(1,1,1),mat,it.length),o=new THREE.Object3D(),c=new THREE.Color();
  it.forEach(([x,y,z,w,h,d,ry,rz,col],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,ry,rz);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.setHex(col))});
  im.castShadow=shadow;im.receiveShadow=true;S.add(im)}}}
// ---------- terrain grid ----------
// TH height of each cell (0 or below), TY what it is, TS 1 = smooth shell-hole ground that is walked on with interpolated height
// types: 0 ground, 1 asphalt, 2 pavement, 3 trench floor, 4 fire step or its stairs, 5 shell hole (drawn as its own bowl)
const CS=.6,TX=Math.round(MAPX/CS),TZ=Math.round(MAPZ/CS),TH=new Float32Array(TX*TZ),TY=new Uint8Array(TX*TZ),TS=new Uint8Array(TX*TZ);
const FL=-2.2,FS=-1.0,TW=2.4; // trench floor, top of a fire step, trench width
const ci=x=>Math.max(0,Math.min(TX-1,Math.floor((x+HX)/CS))),cj=z=>Math.max(0,Math.min(TZ-1,Math.floor((z+HZ)/CS)));
const ccx=i=>-HX+(i+.5)*CS,ccz=j=>-HZ+(j+.5)*CS,sn=v=>Math.round(v/CS)*CS;
function cells(x0,x1,z0,z1,fn){const i0=Math.round((x0+HX)/CS),i1=Math.round((x1+HX)/CS),j0=Math.round((z0+HZ)/CS),j1=Math.round((z1+HZ)/CS);
 for(let j=Math.max(0,j0);j<Math.min(TZ,j1);j++)for(let i=Math.max(0,i0);i<Math.min(TX,i1);i++)fn(i+j*TX,i,j)}
// ground height under a point. Never above 0; shell holes are smooth, trench cells are flat steps
function terrainH(x,z){const u=(x+HX)/CS,v=(z+HZ)/CS;let i=Math.floor(u),j=Math.floor(v);i=i<0?0:i>=TX?TX-1:i;j=j<0?0:j>=TZ?TZ-1:j;const k=i+j*TX;if(!TS[k])return TH[k];
 const a=u-.5,b=v-.5;let i0=Math.floor(a),j0=Math.floor(b);const fa=a-i0,fb=b-j0;i0=Math.max(0,Math.min(TX-2,i0));j0=Math.max(0,Math.min(TZ-2,j0));const q=i0+j0*TX;
 return(TH[q]*(1-fa)+TH[q+1]*fa)*(1-fb)+(TH[q+TX]*(1-fa)+TH[q+TX+1]*fa)*fb}
// nothing but plain level ground (no trench, no hole) within r of the point
const flat=(x,z,r)=>{for(let j=cj(z-r);j<=cj(z+r);j++)for(let i=ci(x-r);i<=ci(x+r);i++){const k=i+j*TX;if(TY[k]>=3||TH[k]<-.05)return false}return true};
const paint=(x0,x1,z0,z1,ty)=>cells(x0,x1,z0,z1,k=>{if(TY[k]<3)TY[k]=ty});
const carve=(x0,x1,z0,z1,h,ty)=>cells(x0,x1,z0,z1,k=>{TH[k]=h;TY[k]=ty;TS[k]=0});
// ---------- roads ----------
// N-S roads [x, width, from z, to z] and E-W roads [z, width]; pavements first, asphalt over them
const ROADS_X=[[0,12,-HZ,HZ],[-32,8,-44,44],[32,8,-44,44]],ROADS_Z=[[0,10],[-24,8],[24,8]];
for(const[x,w,a,b]of ROADS_X)paint(x-w/2-1.8,x+w/2+1.8,a,b,2);
for(const[z,w]of ROADS_Z)paint(-HX,HX,z-w/2-1.8,z+w/2+1.8,2);
for(const[x,w,a,b]of ROADS_X)paint(x-w/2,x+w/2,a,b,1);
for(const[z,w]of ROADS_Z)paint(-HX,HX,z-w/2,z+w/2,1);
// ---------- trench network (US side; the Germans get it turned round) ----------
// [x0,z0,x1,z1] centre lines: front line with jogs, rear line, communication trenches between them, and two saps out into no man's land
const TRENCHES=[[-57,-52,-30,-52],[-30,-52,-30,-49],[-30,-49,-8,-49],[-8,-49,-8,-52],[-8,-52,15,-52],[15,-52,15,-49],[15,-49,36,-49],[36,-49,36,-52],[36,-52,57,-52],
 [-57,-66,57,-66],[-44,-52,-44,-66],[-18,-49,-18,-66],[20,-49,20,-66],[46,-52,46,-66],[-22,-49,-22,-41],[30,-49,30,-41]];
const TR_ALL=[];for(const t of TRENCHES){TR_ALL.push(t.map(sn));TR_ALL.push([-t[0],-t[1],-t[2],-t[3]].map(sn))}
for(const[x0,z0,x1,z1]of TR_ALL){const w=TW/2;carve(Math.min(x0,x1)-w,Math.max(x0,x1)+w,Math.min(z0,z1)-w,Math.max(z0,z1)+w,FL,3)}
// fire step: a ledge cut into the wall facing the enemy, three stairs then a platform you can stand on to see and shoot over the edge
function niche(x,zc,side,cols=7){const rows=2,x1=x+cols*CS,z0=side>0?zc+TW/2:zc-TW/2-rows*CS,z1=side>0?zc+TW/2+rows*CS:zc-TW/2;let ok=true;
 cells(x-CS,x1+CS,side>0?z0:z0-CS,side>0?z1+CS:z1,k=>{if(TY[k]>=3)ok=false});if(!ok)return false;
 const west=zc<0,hs=[-1.9,-1.6,-1.3];for(let c=0;c<cols;c++){const cc=west?c:cols-1-c;carve(x+c*CS,x+(c+1)*CS,z0,z1,cc<3?hs[cc]:FS,4)}return true}
const NICHES=[];
for(const[x0,z0,x1,z1]of TR_ALL){if(z0!==z1||Math.abs(x1-x0)<14)continue;const a=Math.min(x0,x1)+4,b=Math.max(x0,x1)-4-7*CS,side=z0<0?1:-1;
 for(let x=a+(rnd()*2|0)*CS;x<b;x+=11.4+rnd()*3)if(niche(sn(x),z0,side))NICHES.push({x:sn(x),z:z0,side})}
// ---------- ladders ----------
// wall point (wx,wz) with the normal (nx,nz) pointing into the trench. The climb is run by climbStep (combat.js)
const lad=batch(M.timber),rung=batch(M.timber);
function ladderAt(wx,wz,nx,nz){const bx=wx+nx*.9,bz=wz+nz*.9,tx=wx-nx*.9,tz=wz-nz*.9,px=-nz,pz=nx;
 if(!flat(tx,tz,.7))return false;for(const s of[-.9,0,.9]){const k=ci(bx+px*s)+cj(bz+pz*s)*TX;if(TY[k]!==3)return false}
 for(const l of ladders)if(Math.hypot(l.x-wx,l.z-wz)<3)return false;
 const L={x:wx,z:wz,nx,nz,bx,bz,tx,tz,cx:wx+nx*.3,cz:wz+nz*.3,yb:FL,yt:0};ladders.push(L);
 const ry=Math.atan2(nx,nz),qx=wx+nx*.12,qz=wz+nz*.12;
 for(const s of[-.26,.26])lad.push(qx+px*s,(FL+.05+.95)/2,qz+pz*s,.07,3.1,.06,ry);
 for(let y=FL+.3;y<.8;y+=.3)rung.push(qx,y,qz,.6,.045,.05,ry);return true}
for(const[x0,z0,x1,z1]of TR_ALL){if(z0===z1&&Math.abs(x1-x0)>=14){const a=Math.min(x0,x1)+5,b=Math.max(x0,x1)-5,front=z0<0?1:-1;let n=0;
  for(let x=a;x<b;x+=10.2){const wx=sn(x);ladderAt(wx,z0+front*TW/2,0,-front)||ladderAt(wx+CS,z0+front*TW/2,0,-front);n++;if(n%2==0)ladderAt(wx+3,z0-front*TW/2,0,front)}
  ladderAt(sn((a+b)/2)+1.8,z0-front*TW/2,0,front)}
 else if(x0===x1&&Math.abs(z1-z0)>=7&&Math.abs(z1-z0)<12){const end=Math.abs(z0)<Math.abs(z1)?z1:z0,out=end<0?1:-1;ladderAt(x0,end+out*TW/2,0,-out)}}
// ---------- bridges ----------
// a plank deck over a trench running east-west at zc. Both ends rest on level ground
const bridges=[],duck=batch(M.timber);
function bridge(x,zc){x=sn(x);const z0=zc-TW/2-1.2,z1=zc+TW/2+1.2;if(!flat(x,z0+.3,.5)||!flat(x,z1-.3,.5)||!flat(x,zc,0)&&TY[ci(x)+cj(zc)*TX]!==3)return;
 const b=slab(M.plank,x-1.05,x+1.05,0,.11,z0,z1);if(!b)return;b.deck=true;bridges.push({x,z:zc});
 for(const s of[-.7,.7])duck.push(x+s,-.22,zc,.2,.2,z1-z0+.2);duck.push(x,-.45,zc-TW/2+.2,1.6,.14,.2);duck.push(x,-.45,zc+TW/2-.2,1.6,.14,.2)}
for(const[x,z]of[[0,-52.2],[-40,-52.2],[26,-49.2],[50,-52.2],[0,-66],[-32,-66],[30,-66],[52,-66]]){bridge(x,sn(z));bridge(-x,sn(-z))}
// ---------- trench dressing ----------
const posts=batch(M.timber,true),planks=batch(M.plank),wire=batch(M.wire),ground2=[]; // ground2: flat bits laid on the floor
const duckMat=lam({map:plankT,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
for(const[x0,z0,x1,z1]of TR_ALL){const horiz=z0===z1,len=horiz?Math.abs(x1-x0):Math.abs(z1-z0),a=(horiz?Math.min(x0,x1):Math.min(z0,z1)),side=[-1,1];
 for(let t=a;t<=a+len;t+=2.4)for(const s of side){const wx=horiz?t:x0+s*TW/2,wz=horiz?z0+s*TW/2:t,nx=horiz?0:-s,nz=horiz?-s:0;
  // only where there is real earth wall behind: earth beyond, trench floor in front
  if(terrainH(wx-nx*.3,wz-nz*.3)<-.05||terrainH(wx+nx*.3,wz+nz*.3)>FL+.05)continue;
  posts.push(wx+nx*.09,FL+1.1,wz+nz*.09,.15,2.3,.15);planks.push(wx+nx*.05+(horiz?1.2:0),FL+.75,wz+nz*.05+(horiz?0:1.2),horiz?2.3:.07,.55,horiz?.07:2.3)}
 // duckboards down the middle
 ground2.push(horiz?[Math.min(x0,x1)-1.2,Math.max(x0,x1)+1.2,z0-.5,z0+.5]:[x0-.5,x0+.5,Math.min(z0,z1)-1.2,Math.max(z0,z1)+1.2])}
// sandbag parapet on the enemy-side lip of each straight stretch: pieces with gaps, kept off ladders, bridges and anything that is not level ground
const sandBits=[];
function parapet(x0,x1,z0,z1,h){if(!flat((x0+x1)/2,(z0+z1)/2,Math.max(x1-x0,z1-z0)/2+.1))return;for(const l of ladders)if(l.tx>x0-1.6&&l.tx<x1+1.6&&l.tz>z0-1.6&&l.tz<z1+1.6)return;
 for(const b of bridges)if(b.x>x0-1.8&&b.x<x1+1.8&&b.z>z0-4&&b.z<z1+4)return;if(slab(M.sand,x0,x1,0,h,z0,z1))sandBits.push([(x0+x1)/2,(z0+z1)/2,Math.max(x1-x0,z1-z0)])}
for(const[x0,z0,x1,z1]of TR_ALL){if(z0!==z1||Math.abs(x1-x0)<10)continue;const e=z0<0?1:-1,a=Math.min(x0,x1)+1.8,b=Math.max(x0,x1)-1.8;
 // the first level row beyond the trench wall, niche or not
 for(let x=a;x<b-3;x+=5.2){let z=z0+e*(TW/2+.2);for(let k=0;k<5&&terrainH(x+1.5,z)<-.05;k++)z+=e*CS;const zz=z+e*.1;parapet(x,x+3,Math.min(zz,zz+e*.65),Math.max(zz,zz+e*.65),.62)}}
// ---------- houses ----------
const clearOfHouses=(x,z,r)=>!lots.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c&&z<d)||false;
const STORY=3,SILL=.9,HEAD=2.15,T=.4;
const nearLots=(x,z,r)=>lots.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r)||lots2.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r);
// one storey of one wall. axis 'x' runs along x at z=at; openings are [centre, width, kind] (kind 1 = door, 2 = a hole blown right through, else a window)
function wallRun(mat,axis,at,from,to,y,open){const seg=(a,b,y0,y1)=>axis=='x'?slab(mat,a,b,y0,y1,at-T/2,at+T/2):slab(mat,at-T/2,at+T/2,y0,y1,a,b);
 let c=from;for(const[p,w,kind]of[...open].sort((a,b)=>a[0]-b[0])){seg(c,p-w/2,y,y+STORY);c=p+w/2;
  if(kind==1)seg(p-w/2,c,y+2.4,y+STORY);else if(kind!=2){const s=seg(p-w/2,c,y,y+SILL);if(s)s.sill=true;seg(p-w/2,c,y+HEAD,y+STORY)}}
 seg(c,to,y,y+STORY)}
// wall of any height with openings [centre, width, sill height, head height] (heights from y0)
function wallH(mat,axis,at,from,to,y0,y1,open=[],t=T){const seg=(a,b,ya,yb)=>axis=='x'?slab(mat,a,b,y0+ya,y0+yb,at-t/2,at+t/2):slab(mat,at-t/2,at+t/2,y0+ya,y0+yb,a,b);
 const hh=y1-y0;let c=from;for(const[p,w,s,hd]of[...open].sort((a,b)=>a[0]-b[0])){seg(c,p-w/2,0,hh);c=p+w/2;if(s>0){const b=seg(p-w/2,c,0,s);if(b&&s<1.2)b.sill=true}if(hd<hh)seg(p-w/2,c,hd,hh)}seg(c,to,0,hh)}
// broken top edge of a wall
function tops(mat,axis,at,a,b,y,maxH,t=T){for(let p=a;p<b-.6;p+=1.1){const h=rnd()<.35?0:rnd()*rnd()*maxH;axis=='x'?slab(mat,p,p+1.1,y,y+h,at-t/2,at+t/2):slab(mat,at-t/2,at+t/2,y,y+h,p,p+1.1)}}
// back = which z side the stairs are against (-1 north, 1 south); the front door is on the opposite side. dmg 0..1 = how knocked about it is
function house(x,z,w,d,floors,back,mat,dmg=.3){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;lots.push([x0,x1,z0,z1]);const front=-back,fz=z+front*d/2,bz=z+back*d/2;
 const hit=o=>rnd()<dmg*.6?[o[0],o[1]+1.8,2]:o; // a window knocked into a gap
 for(let f=0;f<floors;f++){const y=f*STORY,g=f==0;
  wallRun(mat,'x',fz,x0-T/2,x1+T/2,y,g?[[x,2,1],hit([x-w*.31,1.5]),hit([x+w*.31,1.5])]:[hit([x-w*.28,1.5]),hit([x+w*.2,1.5])]);
  wallRun(mat,'x',bz,x0-T/2,x1+T/2,y,g?(rnd()<dmg*.5?[[x+(rnd()-.5)*w*.3,3,2]]:[]):[[x+w*.34,1.4]]);
  wallRun(mat,'z',x0,z0+T/2,z1-T/2,y,[hit([z+front*.8,1.5])]);
  wallRun(mat,'z',x1,z0+T/2,z1-T/2,y,g?[[z+front*.5,2,1]]:[hit([z-d*.18,1.5]),[z+d*.22,1.5]])}
 const top=floors*STORY;for(const[axis,at,a,b]of[['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]])tops(mat,axis,at,a,b,top,1.5*(1+dmg));
 slab(M.wood,x0+T/2,x1-T/2,0,.04,z0+T/2,z1-T/2,false);
 if(floors<2){ // what is left of the roof
  slab(M.roof,x0,x0+w*.45,top,top+.2,z0,z1);slab(M.roof,x0+w*.45,x0+w*.7,top,top+.2,z0,z0+d*.4);return}
 // stairs along the back wall, with a stairwell hole in the upper floor
 const sx=x0+T/2+1.5,inner=bz-back*T/2,edge=inner-back*1.5,za=Math.min(inner,edge),zb=Math.max(inner,edge),zs=(za+zb)/2,N=10,run=.42;
 for(let i=0;i<N;i++)slab(M.wood,sx+i*run,sx+(i+1)*run,0,(i+1)*STORY/N,za,zb);
 const y0=STORY-.2,ix0=x0+T/2,ix1=x1-T/2,iz0=z0+T/2,iz1=z1-T/2;
 slab(M.wood,ix0,sx,y0,STORY,za,zb);slab(M.wood,sx+N*run,ix1,y0,STORY,za,zb);
 back<0?slab(M.wood,ix0,ix1,y0,STORY,zb,iz1):slab(M.wood,ix0,ix1,y0,STORY,iz0,za);
 slab(M.roof,ix0,x-w*.12,top-.2,top,iz0,iz1,true);
 // route bots use to get to an upstairs window
 const wz=fz+back*.8,topX=sx+N*run+.6;
 houses.push({route:[{x:sx-.7,z:zs},{x:topX,z:zs},{x:topX,z:z},{x:x+w*.2,z:wz}],front})}
// the same building in the German half, turned round (stairs on the other side), in a different brick
const pair=(x,z,w,d,fl,back,mat,dmg,mat2)=>{house(x,z,w,d,fl,back,mat,dmg);house(-x,-z,w,d,fl,-back,mat2||mat,Math.min(.9,dmg+.1))};
pair(-17,-12.5,12,9,2,-1,M.brick,.35,M.plaster);
pair(17,-12.5,12,9,2,-1,M.plaster,.45,M.brick);
pair(-47,-12.5,11,9,2,-1,M.plaster,.5,M.brick);
pair(47,-13,11,9,1,-1,M.brick,.6,M.plaster);
pair(17,-35,11,9,2,-1,M.brick,.7,M.plaster);
// ---------- bigger ruins you can walk into ----------
// collapsed block: jagged stumps of wall round a heap of rubble
function collapsed(x,z,w,d,mat){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;lots2.push([x0,x1,z0,z1]);
 for(const[axis,at,a,b]of[['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]])for(let p=a;p<b-.5;p+=1.2){const edge=Math.min(p-a,b-p)<1.5,h=(edge?2.4:.4)+rnd()*(edge?2.4:1.8)*(rnd()<.25?0:1);
  axis=='x'?slab(mat,p,p+1.2,0,h,at-.2,at+.2):slab(mat,at-.2,at+.2,0,h,p,p+1.2)}
 for(let i=0;i<9;i++){const bx=x+(rnd()-.5)*(w-4),bz=z+(rnd()-.5)*(d-3),s=1.2+rnd()*1.6,h=.5+rnd()*1.1;slab(rnd()<.5?M.brick:M.stone,bx-s/2,bx+s/2,0,h,bz-s/3,bz+s/3)}
 scatter(x,z,Math.max(w,d)*.6,60,.45)}
// church: long nave with tall windows, bell tower, pews and pillars, half the roof gone
function church(x,z,w=20,d=10){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,hh=7.5,t=.55,m=M.brick;lots2.push([x0-1,x1,z0,z1]);
 const win=(a,b,n)=>Array.from({length:n},(_,i)=>[a+(i+.5)*(b-a)/n,1.4,1.6,5.6]);
 wallH(m,'x',z0,x0,x1,0,hh,win(x0+3,x1-3,4),t);wallH(m,'x',z1,x0,x1,0,hh,[...win(x0+3,x1-8,2),[x1-4,2.4,0,3.6]],t);
 wallH(m,'z',x1,z0,z1,0,4.8,[],t);
 wallH(m,'z',x0,z0,z1,0,hh+1,[[z,3,0,4.4],[z-3.2,1.1,2.4,4.6],[z+3.2,1.1,2.4,4.6]],t);
 tops(m,'x',z0,x0,x1,hh,3.2,t);tops(m,'x',z1,x0,x1,hh,2.4,t);tops(m,'z',x1,z0,z1,4.8,2.2,t);tops(m,'z',x0,z0,z1,hh+1,3,t);
 // bell tower on the west end
 const tw=4.6;wallH(m,'x',z0-tw/2+1,x0-tw+.5,x0+.3,0,13,[[x0-tw/2,1.2,5,7.4]],.5);wallH(m,'x',z0+tw/2+1,x0-tw+.5,x0+.3,0,13,[],.5);wallH(m,'z',x0-tw+.5,z0-tw/2+1,z0+tw/2+1,0,13,[[z0+1,1.2,5,7.4]],.5);tops(m,'x',z0-tw/2+1,x0-tw+.5,x0+.3,13,2.4,.5);tops(m,'x',z0+tw/2+1,x0-tw+.5,x0+.3,13,2.4,.5);
 // roof: only the west end left, plus beams hanging down
 slab(M.roof,x0,x0+w*.3,hh,hh+.3,z0,z1);for(let i=0;i<5;i++){const b=add(box(.25,.3,d*.7),M.timber,x0+w*.35+i*2.2,hh-.6-rnd()*1.2,z,0,false);b.rotation.x=(rnd()-.5)*.8;b.rotation.z=(rnd()-.5)*.5}
 // pews and pillars inside
 for(let r=0;r<5;r++)for(const s of[-1,1])slab(M.wood,x0+4+r*2.4,x0+4+r*2.4+.55,0,.9,z+s*1.2-1.1,z+s*1.2+1.1);
 for(let i=0;i<4;i++)for(const s of[-1,1])slab(M.stone,x0+5+i*3.6-.35,x0+5+i*3.6+.35,0,hh-1.2-rnd()*2.5,z+s*3-.35,z+s*3+.35);
 slab(M.stone,x1-3.2,x1-1.8,0,1.1,z-1,z+1);scatter(x,z,w*.5,70,.5);scatter(x1,z,5,40,.5)}
// warehouse: big hall with doors at both ends, high windows, pillars, crates and a pair of containers
function warehouse(x,z,w=18,d=11){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,hh=5.2,t=.45,m=M.brick;lots2.push([x0,x1,z0,z1]);
 const win=(a,b,n)=>Array.from({length:n},(_,i)=>[a+(i+.5)*(b-a)/n,1.5,3.1,4.4]);
 wallH(m,'x',z0,x0,x1,0,hh,win(x0+2,x1-2,5),t);wallH(m,'x',z1,x0,x1,0,hh,[...win(x0+2,x1-9,2),[x1-4.5,3.6,0,3.8]],t);
 wallH(m,'z',x0,z0,z1,0,hh,[[z,4,0,4]],t);wallH(m,'z',x1,z0,z1,0,hh,[[z+1,4,0,4]],t);
 for(const[ax,at,a,b]of[['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]])tops(m,ax,at,a,b,hh,2.2,t);
 slab(M.roof,x0,x1,hh,hh+.25,z0,z0+2.6);slab(M.roof,x0,x1,hh,hh+.25,z1-2.6,z1);slab(M.roof,x0+3,x0+8,hh,hh+.25,z0+2.6,z1-2.6);
 for(let i=0;i<3;i++)for(const s of[-1,1])slab(M.conc,x0+4+i*5.2-.3,x0+4+i*5.2+.3,0,hh,z+s*2.6-.3,z+s*2.6+.3);
 slab(M.rust,x0+1,x0+7.4,0,2.5,z0+.8,z0+3.2);slab(M.rust,x0+1,x0+7.4,2.5,5,z0+.8,z0+3.2);slab(M.olive,x1-7.4,x1-1,0,2.5,z1-3.2,z1-.8);
 for(let i=0;i<6;i++){const cx=x+(rnd()-.5)*(w-6),cz=z+(rnd()-.5)*(d-5),s=.9+rnd()*.5;slab(M.wood,cx-s/2,cx+s/2,0,s,cz-s/2,cz+s/2);if(rnd()<.5)slab(M.wood,cx-s/3,cx+s/3,s,s*1.8,cz-s/3,cz+s/3)}
 scatter(x,z,w*.4,45,.4)}
// concrete pillbox: slit facing the enemy (face +1 = toward +z), door at the back, flat roof
function bunker(x,z,face){const w=5.4,d=4.4,t=.6,hh=2.5,x0=x-w/2,x1=x+w/2,fz=z+face*d/2,bz=z-face*d/2;lots2.push([x0,x1,Math.min(fz,bz),Math.max(fz,bz)]);
 wallH(M.conc,'x',fz,x0-t/2,x1+t/2,0,hh,[[x,1.8,1.2,1.7]],t);wallH(M.conc,'x',bz,x0-t/2,x1+t/2,0,hh,[[x+1,1.2,0,1.95]],t);
 wallH(M.conc,'z',x0,fz-face*t/2,bz+face*t/2,0,hh,[],t);wallH(M.conc,'z',x1,fz-face*t/2,bz+face*t/2,0,hh,[],t);
 slab(M.conc,x0-t/2,x1+t/2,hh,hh+.4,Math.min(fz,bz)-t/2,Math.max(fz,bz)+t/2);scatter(x,fz+face*2,3,12,.3)}
// ---------- wrecks, barricades, wire ----------
function tank(x,z,turn){const L=6.4,W=2.9,a=turn?[L,W]:[W,L],hx=a[0]/2,hz=a[1]/2;lots2.push([x-hx-.7,x+hx+.7,z-hz-.7,z+hz+.7]);
 slab(M.char,x-hx+.3,x+hx-.3,.5,1.5,z-hz+.2,z+hz-.2);
 for(const s of[-1,1]){turn?slab(M.metal,x-hz,x+hz,0,1.0,z+s*(W/2-.3)-.4,z+s*(W/2-.3)+.4):slab(M.metal,x+s*(W/2-.3)-.4,x+s*(W/2-.3)+.4,0,1.0,z-hz,z+hz)}
 const tx=turn?x-.4:x,tz=turn?z:z-.4;slab(M.metal,tx-1.1,tx+1.1,1.5,2.3,tz-1.2,tz+1.2);
 const g=add(box(.22,.22,3.4),M.char,tx+(turn?-2.6:0),2.0,tz+(turn?0:-2.6),turn?Math.PI/2:0,false);g.rotation.x=.12*(turn?0:1);
 scatter(x,z,4,25,.3)}
function bus(x,z,turn){const L=10,W=2.6,hx=turn?L/2:W/2,hz=turn?W/2:L/2;lots2.push([x-hx-.5,x+hx+.5,z-hz-.5,z+hz+.5]);slab(M.rust,x-hx,x+hx,.4,3,z-hz,z+hz);slab(M.char,x-hx+.1,x+hx-.1,0,.4,z-hz+.1,z+hz-.1);
 for(let i=-3;i<=3;i+=2){const w=turn?add(box(1.2,.9,W+.06),M.dark,x+i*1.2,2.1,z,0,false):add(box(W+.06,.9,1.2),M.dark,x,2.1,z+i*1.2,0,false)}scatter(x,z,4,18,.25)}
function car(x,z,turn,m=M.rust){const hx=turn?2.2:.95,hz=turn?.95:2.2;lots2.push([x-hx-.3,x+hx+.3,z-hz-.3,z+hz+.3]);slab(m,x-hx,x+hx,.25,1.05,z-hz,z+hz);
 slab(M.char,turn?x-.9:x-.85,turn?x+.9:x+.85,1.05,1.65,turn?z-.85:z-.9,turn?z+.85:z+.9)}
function truck(x,z){slab(M.metal,x-1.1,x+1.1,.5,1.5,z-1.2,z+2.6);slab(M.metal,x-1,x+1,0,2.3,z-3,z-1.3);for(const s of[-1,1])for(const dz of[-2.2,1.6]){const m=add(new THREE.CylinderGeometry(.5,.5,.35,10),M.char,x+s*1.1,.5,z+dz,0,false);m.rotation.z=Math.PI/2}slab(M.char,x-.9,x+.9,0,.5,z-1.2,z+2.6);scatter(x,z,3,15,.25)}
// sandbag wall, optionally with gaps; hedgehogs and concrete teeth for street barricades
function sandWall(x,z,len,turn,h=1.05,gap=0){const n=Math.max(1,Math.round(len/2.4));for(let i=0;i<n;i++){if(gap&&i%gap==gap-1)continue;const a=-len/2+i*len/n,b=a+len/n-.1;turn?slab(M.sand,x-.45,x+.45,0,h,z+a,z+b):slab(M.sand,x+a,x+b,0,h,z-.45,z+.45)}scatter(x,z,len*.5,6,.2)}
function teeth(x,z,len,turn){for(let a=-len/2;a<len/2;a+=1.9)turn?slab(M.conc,x-.55,x+.55,0,.95,z+a,z+a+1.1):slab(M.conc,x+a,x+a+1.1,0,.95,z-.55,z+.55)}
function hedgehog(x,z){for(let i=0;i<3;i++){const m=add(box(.12,1.3,.12),M.metal,x,.55,z,0,false);m.rotation.set(i==0?.8:i==1?-.8:0,0,i==2?.8:0)}}
function wireLine(x0,z0,x1,z1){const n=Math.max(1,Math.round(Math.hypot(x1-x0,z1-z0)/2.4));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;if(!flat(x,z,.3))continue;posts.push(x,.55,z,.07,1.1,.07);
  if(i<n){const nx=x0+(x1-x0)*(i+1)/n,nz=z0+(z1-z0)*(i+1)/n,l=Math.hypot(nx-x,nz-z),a=Math.atan2(nx-x,nz-z);for(const y of[.3,.62,.95])wire.push((x+nx)/2,y,(z+nz)/2+(rnd()-.5)*.1,.03,.03,l,a)}}}
// ---------- rubble ----------
// loose bits are drawn in one batch and don't block anything
const bits=[];function scatter(x,z,r,n,s=.35){for(let i=0;i<n;i++){const a=rnd()*6.28,d=Math.sqrt(rnd())*r,k=s*(.4+rnd()),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(terrainH(px,pz)<-.05||TY[ci(px)+cj(pz)*TX]>=3)continue;bits.push([px,terrainH(px,pz)+k*.2,pz,k,k*.55,k*(.5+rnd()),rnd()*6,rnd()-.5])}}
// waist-high pile you can crouch behind; l runs along x unless turned
function rubble(x,z,turn,l=3){const w=turn?1.1:l,d=turn?l:1.1;if(!flat(x,z,l/2+.8)||nearLots(x,z,l/2+1.3))return;const n=Math.round(l/.75);
 for(let i=0;i<n;i++){const a=-l/2+i*l/n,h=.95+rnd()*.45,m=rnd()<.6?M.brick:M.stone;turn?slab(m,x-w/2,x+w/2,0,h,z+a,z+a+l/n):slab(m,x+a,x+a+l/n,0,h,z-d/2,z+d/2)}
 for(let i=0;i<4;i++){const k=(rnd()-.5)*l,s=rnd()<.5?-1:1,g=rnd()<.7?box(.9+rnd()*.5,.16,.8):box(.18,.18,2),m=add(g,i%2?M.stone:M.char,turn?x+s*.75:x+k,.4,turn?z+k:z+s*.75,rnd()*3,false);m.rotation.x=(rnd()-.5)*1.1;m.rotation.z=(rnd()-.5)*1.1}
 scatter(x,z,l*.75,45,.4)}
// stub of a garden or shop wall
function lowWall(x,z,len,turn,h=1.4){if(!flat(x,z,len/2+.5)||nearLots(x,z,len/2+1))return;for(let a=-len/2;a<len/2-.4;a+=1.3){const hh=h*(.5+rnd()*.7);turn?slab(M.brick,x-.2,x+.2,0,hh,z+a,z+a+1.3):slab(M.brick,x+a,x+a+1.3,0,hh,z-.2,z+.2)}scatter(x,z,len*.5,10,.3)}
// ---------- the town ----------
// big buildings, US half then turned for the Germans
church(-48,-35,20,10);church(48,35,20,10);
warehouse(48,-35,18,11);warehouse(-48,35,18,11);
collapsed(-17,-35,11,9,M.brick);collapsed(17,35,11,9,M.plaster);
// shell holes first so props avoid them: [x,z,radius,depth] in the US half, turned for the Germans, then a few spares
const craters=[];
function dig(x,z,r,depth){depth=Math.min(depth,r*.3);if(!flat(x,z,r+1.5)||nearLots(x,z,r+1))return false;
 for(let j=cj(z-r-2);j<=cj(z+r+2);j++)for(let i=ci(x-r-2);i<=ci(x+r+2);i++){const k=i+j*TX,d=Math.hypot(ccx(i)-x,ccz(j)-z),h=d<r?-depth*Math.pow(1-d*d/(r*r),2):0;
  if(h<TH[k])TH[k]=h;if(d<r+1.2)TS[k]=1;if(d<r+.45)TY[k]=5}
 craters.push({x,z,r,depth});return true}
for(const[x,z,r,dp]of[[3,-3,4.2,1.1],[-4,-14,3.4,.9],[6,-24,3,.9],[-2,-36,3.6,1],[28,-3,3,.8],[-30,-2,3,.8],[33,-22,3.2,.9],[-33,-24,3,.8],[-8,-29,2.6,.7],[12,-20,2.8,.8],[-24,-18,2.6,.7],[40,-30,3.4,.9],[-40,-17,3,.8],[-1,-44.2,3,.9],[52,-20,3.2,.9],[-55,-30,3.4,.9],[-10,-72,3.2,.9],[14,-71,3.4,.9],[-36,-74,3,.8],[38,-76,3,.8],[0,-58,3,.8]]){dig(x,z,r,dp);dig(-x,-z,r,dp)}
for(let n=0;n<44;n++){const x=(rnd()*2-1)*(HX-6),z=-rnd()*(HZ-8)-3,r=2.6+rnd()*1.3;if(dig(x,z,r,r*.27))dig(-x,-z,r,r*.27)}
// street cover: random but identical in both halves
{let placed=0,tries=0;while(placed<56&&tries++<900){const x=(rnd()*2-1)*(HX-6),z=-rnd()*(HZ-10)-2,l=2.6+rnd()*1.8,turn=rnd()<.45?1:0;
  if(Math.abs(z)>46&&Math.abs(z)<68)continue; // trench belt
  const n0=boxes.length;rubble(x,z,turn,l);if(boxes.length>n0){rubble(-x,-z,turn,l);placed++}}}
for(const[x,z,len,turn]of[[-12,-22,5,0],[24,-30,6,1],[-26,-40,4,0],[55,-8,6,1],[-55,-8,6,1],[12,-3,5,0],[-8,-18,4,0],[38,-16,5,1],[-38,-30,5,1]]){lowWall(x,z,len,turn);lowWall(-x,-z,len,turn)}
// vehicles
for(const[x,z,turn]of[[3,-26,0],[-26,-1.5,1]]){tank(x,z,turn);if(x==3)tank(-x,-z,turn)}
bus(-18,-1,1);bus(18,1,1);bus(-32,-20,0);bus(32,20,0);
for(const[x,z,turn]of[[-6,-6,0],[8,-18,0],[-4,-30,0],[20,-1.5,1],[-40,-1,1],[44,1.5,1],[-33,-34,0],[33,-10,0],[-9,-42,0],[28,-25,1]]){car(x,z,turn);car(-x,-z,turn,M.olive)}
// street barricades: sandbag chicanes and tank teeth across the roads
for(const[x,z,len,turn]of[[-3.5,-38,7,0],[5,-30,8,0],[32,-38,7,0],[-32,-38,7,0],[-21,-24,5,1],[21,-24,5,1],[0,-72,10,0]]){sandWall(x,z,len,turn,1.05,3);sandWall(-x,-z,len,turn,1.05,3)}
for(const[x,z,len,turn]of[[-6,-14,8,0],[3,-45,10,0],[24,-4,5,0],[-24,3,6,0]]){teeth(x,z,len,turn);teeth(-x,-z,len,turn)}
for(const[x,z]of[[-5,-8],[6,-16],[-8,-34],[9,-40],[-30,-30],[29,-14]]){hedgehog(x,z);hedgehog(-x,-z)}
// sandbag nests beside the trench lines and a few pillboxes behind the front line
for(const[x,z]of[[-24,-58],[24,-58],[-48,-58],[48,-58],[-12,-70],[12,-70],[-50,-74],[50,-74]]){sandWall(x,z,5,0,1.05,0);sandWall(-x,-z,5,0,1.05,0)}
bunker(-30,-59.5,1);bunker(30,-59.5,1);bunker(30,59.5,-1);bunker(-30,59.5,-1);
// ready ammunition and the supply yard behind the rear line
for(const[x,z]of[[-46,-79],[-38,-81],[40,-80],[48,-77],[-6,-81],[8,-79]])for(const s of[1,-1]){const cx=x*s,cz=z*s;if(!flat(cx,cz,2))continue;slab(M.wood,cx-.6,cx+.6,0,1.2,cz-.6,cz+.6);slab(M.wood,cx+.7,cx+1.9,0,.9,cz-.5,cz+.5);if(rnd()<.6)slab(M.wood,cx-.4,cx+.5,1.2,2,cz-.4,cz+.4)}
truck(-52,-72);truck(52,72);truck(26,-79);truck(-26,79);
// wire belts across no man's land (can be crossed, they only dress it)
for(const s of[1,-1]){wireLine(s*-57,s*-44.5,s*-4,s*-44.5);wireLine(s*4,s*-44.5,s*57,s*-44.5);wireLine(s*-57,s*-43.3,s*-14,s*-43.3);wireLine(s*14,s*-43.3,s*57,s*-43.3)}
// dead trees
function tree(x,z){if(!flat(x,z,1)||nearLots(x,z,1.5))return;const s=.8+rnd()*.7;add(new THREE.CylinderGeometry(.14*s,.3*s,3.6*s,6),M.bark,x,1.8*s,z);for(let i=0;i<3;i++){const b=add(new THREE.CylinderGeometry(.04,.09,1.6*s,5),M.bark,x,(2.2+i*.55)*s,z,i*2.2,false);b.rotation.z=.9;b.translateY(.6*s)}}
[[-56,-80],[-58,-60],[56,-62],[58,-78],[-20,-75],[22,-76],[-58,-30],[58,-34],[-26,-47],[27,-46],[-12,-10],[12,-9],[-44,-6],[42,-5],[-54,-20],[54,-24]].forEach(([x,z])=>{tree(x,z);tree(-x,-z)});
// ---------- terrain meshes ----------
// grid cells merged into big rectangles, one mesh per surface; walls wherever neighbouring cells differ in height; bowls for shell holes
function MB(){const P=[],N=[],U=[];return{P,N,U,
 quad(a,b,c,d,n,u0,v0,u1,v1){const cx=(b[1]-a[1])*(c[2]-a[2])-(b[2]-a[2])*(c[1]-a[1]),cy=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]),cz=(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  const vs=[a,b,c,d],uv=[[u0,v0],[u1,v0],[u1,v1],[u0,v1]],order=cx*n[0]+cy*n[1]+cz*n[2]<0?[0,3,2,0,2,1]:[0,1,2,0,2,3];for(const k of order){P.push(...vs[k]);N.push(...n);U.push(...uv[k])}},
 mesh(mat,cast=false){if(!P.length)return null;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(P),3));g.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(N),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(U),2));
  const m=new THREE.Mesh(g,mat);m.receiveShadow=true;m.castShadow=cast;S.add(m);return m}}}
function greedy(keyOf,emit){const used=new Uint8Array(TX*TZ);
 for(let j=0;j<TZ;j++)for(let i=0;i<TX;i++){const k0=i+j*TX;if(used[k0])continue;const key=keyOf(i,j);if(key<0)continue;let w=1;while(i+w<TX&&!used[k0+w]&&keyOf(i+w,j)===key)w++;
  let h=1;grow:for(;j+h<TZ;h++)for(let x=0;x<w;x++)if(used[k0+x+h*TX]||keyOf(i+x,j+h)!==key)break grow;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++)used[k0+x+y*TX]=1;emit(key,i,j,w,h)}}
{const SC=[13.3,5,3,3,3,1,13.3],MATS=[M.grass,M.asphalt,M.pavement,M.mud,M.earth],mbs=MATS.map(()=>MB());
 greedy((i,j)=>{const k=i+j*TX,t=TY[k];return t==5?-1:t*1000+Math.round(-TH[k]*100)},(key,i,j,w,h)=>{const t=Math.floor(key/1000),y=-(key%1000)/100,x0=-HX+i*CS,x1=x0+w*CS,z0=-HZ+j*CS,z1=z0+h*CS,s=SC[t];
  mbs[Math.min(t,4)].quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],[0,1,0],x0/s,z0/s,x1/s,z1/s)});
 // vertical faces between cells of different height, facing the lower one
 const wm=MB();
 for(let j=0;j<TZ;j++)for(let i=0;i<TX;i++){const k=i+j*TX;if(TY[k]==5)continue;
  if(i+1<TX&&TY[k+1]!=5&&Math.abs(TH[k]-TH[k+1])>.03){const x=-HX+(i+1)*CS,z0=-HZ+j*CS,z1=z0+CS,hi=Math.max(TH[k],TH[k+1]),lo=Math.min(TH[k],TH[k+1]),n=TH[k]>TH[k+1]?[1,0,0]:[-1,0,0];
   wm.quad([x,lo,z0],[x,lo,z1],[x,hi,z1],[x,hi,z0],n,z0/3,lo/3,z1/3,hi/3)}
  if(j+1<TZ&&TY[k+TX]!=5&&Math.abs(TH[k]-TH[k+TX])>.03){const z=-HZ+(j+1)*CS,x0=-HX+i*CS,x1=x0+CS,hi=Math.max(TH[k],TH[k+TX]),lo=Math.min(TH[k],TH[k+TX]),n=TH[k]>TH[k+TX]?[0,0,1]:[0,0,-1];
   wm.quad([x0,lo,z],[x1,lo,z],[x1,hi,z],[x0,hi,z],n,x0/3,lo/3,x1/3,hi/3)}}
 mbs.forEach((b,i)=>b.mesh(MATS[i],i==3));wm.mesh(M.earth,true)}
// shell holes: a smooth bowl, dark and scorched in the middle
for(const c of craters){const R=8,G=24,pos=[],col=[],uv=[],idx=[],ro=c.r+.9;
 for(let r=0;r<=R;r++)for(let a=0;a<G;a++){const d=r/R*ro,an=a/G*6.2832,x=c.x+Math.cos(an)*d,z=c.z+Math.sin(an)*d,h=d<c.r?-c.depth*Math.pow(1-d*d/(c.r*c.r),2):0,y=h+.012*Math.min(1,Math.max(0,(d/c.r-.5)*2)),t=Math.min(1,d/c.r);
  pos.push(x,y,z);const k=.25+.5*Math.pow(t,.7);col.push(k*1.05,k*.92,k*.78);uv.push(x/4,z/4)}
 for(let r=0;r<R;r++)for(let a=0;a<G;a++){const a1=(a+1)%G,p=r*G+a,q=r*G+a1,p2=(r+1)*G+a,q2=(r+1)*G+a1;idx.push(p,p2,q,q,p2,q2)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(col),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(uv),2));g.setIndex(idx);g.computeVertexNormals();
 const m=new THREE.Mesh(g,M.bowl);m.receiveShadow=true;S.add(m);
 for(let i=0;i<20;i++){const a=i/20*6.28,k=.25+rnd()*.35;bits.push([c.x+Math.cos(a)*c.r*1.05,k*.15,c.z+Math.sin(a)*c.r*1.05,k,k*.6,k,a,(rnd()-.5)*.8])}scatter(c.x,c.z,c.r*1.8,10,.22)}
// the ground out beyond the perimeter wall, a little lower so it never fights the map
{const o=new THREE.Mesh(new THREE.PlaneGeometry(1400,1400),M.grass);o.rotation.x=-Math.PI/2;o.position.y=-.15;S.add(o);M.grass.map.repeat.set(105,105)}
// duckboards on the trench floors, road paint
{const mb=MB();for(const[x0,x1,z0,z1]of ground2)mb.quad([x0,FL+.02,z0],[x1,FL+.02,z0],[x1,FL+.02,z1],[x0,FL+.02,z1],[0,1,0],x0/2,z0/2,x1/2,z1/2);mb.mesh(duckMat)}
{const mb=MB(),dash=(x0,x1,z0,z1)=>{if(flat((x0+x1)/2,(z0+z1)/2,Math.max(x1-x0,z1-z0)/2))mb.quad([x0,.03,z0],[x1,.03,z0],[x1,.03,z1],[x0,.03,z1],[0,1,0],0,0,1,1)};
 for(let z=-HZ+4;z<HZ-4;z+=8){if(Math.abs(z)<8)continue;dash(-.12,.12,z,z+3.2)}
 for(let x=-HX+4;x<HX-4;x+=8){if(Math.abs(x)<8)continue;dash(x,x+3.2,-.12,.12)}
 for(const z of[-24,24])for(let x=-HX+4;x<HX-4;x+=8)if(Math.abs(x)>8&&Math.abs(Math.abs(x)-32)>6)dash(x,x+2.6,z-.1,z+.1);
 for(const x of[-32,32])for(let z=-40;z<40;z+=8)if(Math.abs(Math.abs(z)-24)>6&&Math.abs(z)>8)dash(x-.1,x+.1,z,z+2.6);
 for(const s of[-1,1])for(let k=0;k<7;k++){dash(s*7.6,s*7.6+.7,-4.2+k*1.2,-3.5+k*1.2);dash(-4.2+k*1.2,-3.5+k*1.2,s*6.6,s*6.6+.7)} // crosswalks at the crossroads
 mb.mesh(M.paint)}
// ---------- perimeter, skyline, instanced bits ----------
for(let p=-HX;p<HX;p+=4)for(const s of[-1,1]){const h=3.5+rnd()*2.5;slab(M.brick,p,p+4,0,h,s*HZ-.5,s*HZ+.5)}
for(let p=-HZ;p<HZ;p+=4)for(const s of[-1,1]){const h=3.5+rnd()*2.5;slab(M.brick,s*HX-.5,s*HX+.5,0,h,p,p+4)}
// distant shelled buildings beyond the wall
{const far=new THREE.MeshLambertMaterial({color:0x3d3833}),hole=new THREE.MeshLambertMaterial({color:0x1c1a18});for(let i=0;i<80;i++){const a=i/80*6.28+rnd()*.1,k=1.25+rnd()*.5,px=Math.cos(a)*(HX+28)*k,pz=Math.sin(a)*(HZ+28)*k,h=5+rnd()*14,w=5+rnd()*8,g=new THREE.Group();g.position.set(px,0,pz);g.rotation.y=Math.atan2(-px,-pz)+Math.PI;S.add(g);
 const part=(m,pw,ph,x,y,z)=>{const p=new THREE.Mesh(box(pw,ph,m==hole?.1:5),m);p.position.set(x,y,z);g.add(p)};part(far,w,h,0,h/2,0);part(far,w*.4,3*rnd()+1,-w*.3,h+.5,0);
 for(let y=2;y<h-1;y+=3)for(let x=-w/2+1.2;x<w/2-.8;x+=2.2)part(hole,.9,1.4,x,y,-2.52)}}
{const im=new THREE.InstancedMesh(box(1,1,1),M.conc,bits.length),o=new THREE.Object3D(),c=new THREE.Color(),cols=[0x9a5a45,0xb0aaa0,0x6e665c,0x80503c];
 bits.forEach(([x,y,z,w,h,d,ry,tilt],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(tilt*.6,ry,tilt);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.setHex(cols[i%4]))});im.receiveShadow=true;S.add(im)}
// sandbags on top of each parapet: a few lumpy bags so it doesn't read as a plain box
{const sb=batch(M.sand,true);for(const[x,z,l]of sandBits)for(let i=0;i<Math.round(l/.8);i++)sb.push(x-l/2+.4+i*.8,.66,z,.7,.2,.55,rnd()*.3);sb.flush()}
[lad,rung,duck,posts,planks,wire].forEach(b=>b.flush());
// ---------- box index: collision and sight checks only look at what is near ----------
const BK=6,BXN=Math.ceil(MAPX/BK)+1,BZN=Math.ceil(MAPZ/BK)+1,bucket=Array.from({length:BXN*BZN},()=>[]),NEAR=[];let bstamp=0;
const bkx=x=>Math.max(0,Math.min(BXN-1,Math.floor((x+HX)/BK))),bkz=z=>Math.max(0,Math.min(BZN-1,Math.floor((z+HZ)/BK)));
for(const b of boxes)for(let j=bkz(b.min.z);j<=bkz(b.max.z);j++)for(let i=bkx(b.min.x);i<=bkx(b.max.x);i++)bucket[i+j*BXN].push(b);
// every box overlapping the rectangle (the same array is reused, so use it before the next call)
function boxesNear(x0,z0,x1,z1){bstamp++;NEAR.length=0;for(let j=bkz(z0);j<=bkz(z1);j++)for(let i=bkx(x0);i<=bkx(x1);i++)for(const b of bucket[i+j*BXN])if(b.st!==bstamp){b.st=bstamp;NEAR.push(b)}return NEAR}
// ---------- collision ----------
// a cell more than a step above your feet is a wall
function terrainCollide(p,r,feet){const lim=feet+.35;for(let j=cj(p.z-r);j<=cj(p.z+r);j++)for(let i=ci(p.x-r);i<=ci(p.x+r);i++){if(TH[i+j*TX]<=lim)continue;
  const x0=-HX+i*CS,z0=-HZ+j*CS,cx=Math.max(x0,Math.min(p.x,x0+CS)),cz=Math.max(z0,Math.min(p.z,z0+CS)),dx=p.x-cx,dz=p.z-cz,d=dx*dx+dz*dz;
  if(d<r*r){if(d>1e-8){const l=Math.sqrt(d);p.x=cx+dx/l*r;p.z=cz+dz/l*r}
   else{const a=p.x-x0,b=x0+CS-p.x,c=p.z-z0,e=z0+CS-p.z,m=Math.min(a,b,c,e);if(m==a)p.x=x0-r;else if(m==b)p.x=x0+CS+r;else if(m==c)p.z=z0-r;else p.z=z0+CS+r}}}}
// crawl = crouched or lying, so window sills can be climbed over
function collide(p,r,feet,head,crawl){for(const b of boxesNear(p.x-r,p.z-r,p.x+r,p.z+r)){if((crawl&&b.sill&&b.max.y<=feet+1)||feet>b.max.y-.35||head<b.min.y)continue;
 const cx=Math.max(b.min.x,Math.min(p.x,b.max.x)),cz=Math.max(b.min.z,Math.min(p.z,b.max.z)),dx=p.x-cx,dz=p.z-cz,d=dx*dx+dz*dz;
 if(d<r*r){if(d>1e-6){const l=Math.sqrt(d);p.x=cx+dx/l*r;p.z=cz+dz/l*r}else{p.x+=r}}}
 terrainCollide(p,r,feet);p.x=Math.max(-HX+1,Math.min(HX-1,p.x));p.z=Math.max(-HZ+1,Math.min(HZ-1,p.z))}
function groundAt(x,z,y,crawl){let g=terrainH(x,z);for(const b of boxesNear(x-.25,z-.25,x+.25,z+.25))if(x>b.min.x-.25&&x<b.max.x+.25&&z>b.min.z-.25&&z<b.max.z+.25&&b.max.y<=y+(crawl&&b.sill?1:.4)&&b.max.y>g)g=b.max.y;return g}
const onSill=e=>boxes.some(b=>b.sill&&Math.abs(b.max.y-e.pos.y)<.2&&e.pos.x>b.min.x-.35&&e.pos.x<b.max.x+.35&&e.pos.z>b.min.z-.35&&e.pos.z<b.max.z+.35);
// true if nothing solid sits between the two points (walls, cover, and the ground itself)
function los(ax,ay,az,bx,by,bz){const o=[ax,ay,az],d=[bx-ax,by-ay,bz-az],K3=['x','y','z'];
 for(const b of boxesNear(Math.min(ax,bx)-.05,Math.min(az,bz)-.05,Math.max(ax,bx)+.05,Math.max(az,bz)+.05)){let t0=0,t1=1,hit=true;for(let k=0;k<3;k++){const lo=b.min[K3[k]],hi=b.max[K3[k]];
   if(Math.abs(d[k])<1e-9){if(o[k]<lo||o[k]>hi){hit=false;break}continue}
   let a=(lo-o[k])/d[k],c=(hi-o[k])/d[k];if(a>c){const s=a;a=c;c=s}if(a>t0)t0=a;if(c<t1)t1=c;if(t0>t1){hit=false;break}}
  if(hit)return false}
 if(ay<0||by<0){const n=Math.ceil(Math.hypot(d[0],d[2])/.3)+1;for(let k=1;k<n;k++){const t=k/n;if(ay+d[1]*t<terrainH(ax+d[0]*t,az+d[2]*t)-.01)return false}}
 return true}
// distance along a ray to the ground, or -1. Ground is never above 0, so a ray that starts at or above it and does not go down cannot hit
function terrainRay(ox,oy,oz,dx,dy,dz,max){if(oy>=0&&dy>=0)return -1;
 for(let t=.25;t<=max;t+=.25){const y=oy+dy*t;if(dy>0&&y>0)return -1;if(y<terrainH(ox+dx*t,oz+dz*t))return t-.12}return -1}
