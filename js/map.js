// map.js: War-torn city: terrain (trenches, fire steps, shell holes), winding roads, ruined buildings, wrecks, cover, ladders, plank bridges, and all collision.
// Terrain is a height grid (CS metres a cell) that is never above 0, so trenches and craters are real holes. Nothing may be drawn flat across the map
// below street level, or it shows up as a false floor inside them. Boxes (walls, cover, bridge decks) sit on top of the terrain.
// The two halves are laid out separately on purpose. +z is the German end, -z the US end. rnd() is seeded, so everyone gets the same town.
// ---------- space ----------
const MAPX=CFG.mapX,MAPZ=CFG.mapZ,HX=MAPX/2,HZ=MAPZ/2;
const solids=[],boxes=[],houses=[],ladders=[],lots=[],lots2=[];
// static meshes are collected and merged by material at the end, so thousands of pieces cost only a few hundred draw calls
const statics=[];
// mode: true = blocks bullets and movement, 'hit' = bullets only (its movement boxes are added separately), false = decoration
function add(geo,mat,x,y,z,ry=0,mode=true){const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.rotation.y=ry;statics.push(m);
 if(mode){solids.push(m);if(mode!=='hit'){m.updateMatrixWorld();boxes.push(new THREE.Box3().setFromObject(m))}}return m}
const box=(w,h,d)=>new THREE.BoxGeometry(w,h,d);
// box between two corners, with the texture tiled by real size instead of stretched
function tiled(w,h,d){const g=box(w,h,d),uv=g.attributes.uv,dim=[[d,h],[d,h],[w,d],[w,d],[w,h],[w,h]];for(let i=0;i<uv.count;i++){const[a,b]=dim[(i/4)|0];uv.setXY(i,uv.getX(i)*a/3,uv.getY(i)*b/3)}return g}
function slab(mat,x0,x1,y0,y1,z0,z1,solid=true){const w=x1-x0,h=y1-y0,d=z1-z0;if(w<.01||h<.01||d<.01)return null;
 add(tiled(w,h,d),mat,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,0,solid);return solid?boxes[boxes.length-1]:null}
// movement and sight boxes for something turned at an angle: a chain of small straight boxes along its length
function blockAt(x,z,ry,len,wid,y0,y1,off=0){const c=Math.cos(ry),sn=Math.sin(ry),turned=Math.abs(c*sn)>.08,n=turned?Math.max(1,Math.ceil(len/.7)):1,l=len/n;
 for(let i=0;i<n;i++){const a=-len/2+(i+.5)*l+off,px=x+sn*a,pz=z+c*a,hx=(Math.abs(c)*wid+Math.abs(sn)*l)/2,hz=(Math.abs(sn)*wid+Math.abs(c)*l)/2;
  boxes.push(new THREE.Box3(new THREE.Vector3(px-hx,y0,pz-hz),new THREE.Vector3(px+hx,y1,pz+hz)))}}
// a part of a turned object: lx is across, lz is along. rx/rz tip it over, turn adds its own heading
function part(F,mat,lx,y,lz,w,h,d,rx=0,rz=0,turn=0,hit=true){const c=Math.cos(F.ry),sn=Math.sin(F.ry),m=add(tiled(w,h,d),mat,F.x+lx*c+lz*sn,y,F.z-lx*sn+lz*c,0,hit?'hit':false);m.rotation.set(rx,F.ry+turn,rz,'YXZ');return m}
const at=(F,lx,lz)=>[F.x+lx*Math.cos(F.ry)+lz*Math.sin(F.ry),F.z-lx*Math.sin(F.ry)+lz*Math.cos(F.ry)];
function wheel(F,lx,y,lz,r,flat=false){const c=Math.cos(F.ry),sn=Math.sin(F.ry),m=add(new THREE.CylinderGeometry(r,r,.3,10),M.char,F.x+lx*c+lz*sn,y,F.z-lx*sn+lz*c,0,false);m.rotation.set(0,F.ry,flat?0:Math.PI/2,'YXZ')}
// many small decorations drawn in one go (they never block anything)
function batch(mat,shadow=false){const it=[];return{n:()=>it.length,push(x,y,z,w,h,d,ry=0,rz=0,col=0xffffff){it.push([x,y,z,w,h,d,ry,rz,col])},
 flush(){if(!it.length)return;const im=new THREE.InstancedMesh(box(1,1,1),mat,it.length),o=new THREE.Object3D(),c=new THREE.Color();
  it.forEach(([x,y,z,w,h,d,ry,rz,col],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(0,ry,rz);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.setHex(col))});
  im.castShadow=shadow;im.receiveShadow=true;S.add(im)}}}
// ---------- terrain grid ----------
// TH height of each cell (0 or below), TY what it is, TS 1 = smooth shell-hole ground that is walked on with interpolated height
// types: 0 ground, 3 trench floor, 4 fire step, its stairs or a blown-in trench wall, 5 shell hole (drawn as its own bowl)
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
const inTrench=(x,z,r)=>{for(let j=cj(z-r);j<=cj(z+r);j++)for(let i=ci(x-r);i<=ci(x+r);i++){const t=TY[i+j*TX];if(t==3||t==4)return true}return false};
const carve=(x0,x1,z0,z1,h,ty)=>cells(x0,x1,z0,z1,k=>{TH[k]=h;TY[k]=ty;TS[k]=0});
// ---------- streets ----------
// winding roads: width and control points, smoothed into curves
const ROADS=[
 {w:9,pts:[[-6,-86],[-7,-68],[-2,-52],[8,-36],[6,-18],[-4,-4],[-9,14],[-2,30],[10,46],[8,64],[2,86]]},           // main street
 {w:6.5,pts:[[2,-43],[-18,-46],[-38,-38],[-46,-20],[-42,-2],[-46,20],[-38,38],[-20,47],[-2,46],[9,46]]},          // west loop
 {w:6.5,pts:[[8,-36],[24,-41],[42,-35],[48,-18],[40,-4],[44,14],[51,30],[40,44],[24,49],[10,46]]},                // east loop
 {w:8,pts:[[-64,15],[-44,5],[-27,-9],[-4,-4],[13,7],[29,3],[41,-4],[64,-11]]},                                    // cross road
 {w:4.5,pts:[[-46,-20],[-55,-23],[-64,-19]]},{w:4.5,pts:[[48,-18],[53,-27],[64,-31]]},{w:4.5,pts:[[-45,22],[-53,31],[-64,30]]},{w:4.5,pts:[[44,14],[53,21],[64,19]]}];
for(const R_ of ROADS){const P_=R_.pts,n=P_.length,line=[];for(let i=0;i<n-1;i++){const a=P_[Math.max(0,i-1)],b=P_[i],c=P_[i+1],d=P_[Math.min(n-1,i+2)],m=Math.max(2,Math.ceil(Math.hypot(c[0]-b[0],c[1]-b[1])/.7));
  for(let k=0;k<m;k++){const t=k/m,f=(p0,p1,p2,p3)=>.5*(2*p1+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t*t*t);line.push([f(a[0],b[0],c[0],d[0]),f(a[1],b[1],c[1],d[1])])}}
 line.push(P_[n-1]);R_.line=line}
const roadDist=(x,z)=>{let m=1e9;for(const r of ROADS)for(let i=0;i<r.line.length;i+=2){const d=Math.hypot(r.line[i][0]-x,r.line[i][1]-z)-r.w/2;if(d<m)m=d}return m};
// ---------- trench lines ----------
// each is a run of straight pieces. A broken rear line at each end, and smaller systems dug into the open ground between the buildings
const LINES=[
 // US rear line, communication trenches and a sap
 [[-54,-63],[-36,-63],[-36,-59],[-19,-59],[-19,-65],[-9,-65],[-9,-62],[11,-62],[11,-57],[29,-57],[29,-62],[41,-62],[41,-59],[54,-59]],
 [[-28,-59],[-28,-72]],[[21,-57],[21,-71]],[[-47,-63],[-47,-51],[-55,-51]],
 // German rear line, shaped differently
 [[-55,57],[-44,57],[-44,62],[-23,62],[-23,58],[-1,58],[-1,66],[17,66],[17,61],[35,61],[35,65],[54,65]],
 [[-32,62],[-32,73]],[[28,61],[28,72]],[[43,65],[43,54],[36,54]],
 // open ground in the middle
 [[-35,-23],[-23,-23],[-23,-17],[-12,-17]],[[-23,-23],[-23,-30]],
 [[17,-24],[30,-24],[30,-17],[37,-17]],
 [[12,26],[22,26],[22,32],[33,32],[33,39]],
 [[-33,32],[-23,32],[-23,37],[-11,37]],[[-17,37],[-17,43]],
 [[-58,-17],[-50,-17]],[[47,37],[58,37]]];
const TR_ALL=[];for(const l of LINES)for(let i=1;i<l.length;i++)TR_ALL.push([...l[i-1],...l[i]].map(sn));
for(const[x0,z0,x1,z1]of TR_ALL){const w=TW/2;carve(Math.min(x0,x1)-w,Math.max(x0,x1)+w,Math.min(z0,z1)-w,Math.max(z0,z1)+w,FL,3)}
// fire step: a ledge cut into the wall facing the enemy, three stairs then a platform you can stand on to see and shoot over the edge
function niche(x,zc,side,cols=7){const rows=2,x1=x+cols*CS,z0=side>0?zc+TW/2:zc-TW/2-rows*CS,z1=side>0?zc+TW/2+rows*CS:zc-TW/2;let ok=true;
 cells(x-CS,x1+CS,side>0?z0:z0-CS,side>0?z1+CS:z1,k=>{if(TY[k]>=3)ok=false});if(!ok)return false;
 const west=rnd()<.5,hs=[-1.9,-1.6,-1.3];for(let c=0;c<cols;c++){const cc=west?c:cols-1-c;carve(x+c*CS,x+(c+1)*CS,z0,z1,cc<3?hs[cc]:FS,4)}return true}
for(const[x0,z0,x1,z1]of TR_ALL){if(z0!==z1||Math.abs(x1-x0)<9)continue;const a=Math.min(x0,x1)+1.8,b=Math.max(x0,x1)-1.8-7*CS,side=z0<0?1:-1;
 for(let x=a+(rnd()*4|0)*CS;x<b;x+=10+rnd()*7)niche(sn(x),z0,side)}
// trench walls blown in by shells: a ragged, stepped bite out of the earth
const breaches=[];
function breach(x,z,r){let n=0;for(let j=cj(z-r);j<=cj(z+r);j++)for(let i=ci(x-r);i<=ci(x+r);i++){const k=i+j*TX;if(TY[k]>=3)continue;const d=Math.hypot(ccx(i)-x,ccz(j)-z)/r;if(d>1-rnd()*.15)continue;
  TH[k]=Math.min(-.45,Math.round((FL+.25+d*d*1.7+rnd()*.3)*5)/5);TY[k]=4;n++}if(n>4)breaches.push({x,z,r})}
for(const[x0,z0,x1,z1]of TR_ALL){const h=z0===z1,len=h?Math.abs(x1-x0):Math.abs(z1-z0),a=h?Math.min(x0,x1):Math.min(z0,z1);
 for(let t=a+2+rnd()*4;t<a+len-2;t+=8+rnd()*10){const s=rnd()<.5?-1:1,r=1.3+rnd()*1.1;breach(h?t:x0+s*TW/2,h?z0+s*TW/2:t,r)}}
// ---------- ladders ----------
// wall point (wx,wz) with the normal (nx,nz) pointing into the trench. The climb is run by climbStep (combat.js)
const lad=batch(M.timber),rung=batch(M.timber);
function ladderAt(wx,wz,nx,nz){const bx=wx+nx*.9,bz=wz+nz*.9,tx=wx-nx*.9,tz=wz-nz*.9,px=-nz,pz=nx;
 if(!flat(tx,tz,.7))return false;for(const s of[-.9,0,.9]){const k=ci(bx+px*s)+cj(bz+pz*s)*TX;if(TY[k]!==3)return false}
 for(const s of[-.3,.3]){if(terrainH(wx-nx*.3+px*s,wz-nz*.3+pz*s)<-.05)return false}
 for(const l of ladders)if(Math.hypot(l.x-wx,l.z-wz)<3)return false;
 const L={x:wx,z:wz,nx,nz,bx,bz,tx,tz,cx:wx+nx*.3,cz:wz+nz*.3,yb:FL,yt:0};ladders.push(L);
 const ry=Math.atan2(nx,nz),qx=wx+nx*.12,qz=wz+nz*.12;
 for(const s of[-.26,.26])lad.push(qx+px*s,(FL+.05+.95)/2,qz+pz*s,.07,3.1,.06,ry);
 for(let y=FL+.3;y<.8;y+=.3)if(rnd()<.93)rung.push(qx,y,qz,.6,.045,.05,ry,(rnd()-.5)*.1);return true}
for(const[x0,z0,x1,z1]of TR_ALL){const h=z0===z1,len=h?Math.abs(x1-x0):Math.abs(z1-z0),a=h?Math.min(x0,x1):Math.min(z0,z1);if(len<4)continue;
 for(const s of[-1,1])for(let t=a+1.2+rnd()*2;t<a+len-1;t+=.6){const wx=sn(h?t:x0+s*TW/2),wz=sn(h?z0+s*TW/2:t);if(ladderAt(wx,wz,h?0:-s,h?-s:0))t+=7+rnd()*5}}
// ---------- bridges ----------
// a plank deck over a trench. across: true = the trench runs east-west (the deck spans it along z)
const bridges=[],duck=batch(M.timber);
function bridge(x,z,across){x=sn(x);z=sn(z);const e=TW/2+1.2,w=1.15,ends=across?[[x,z-e+.3],[x,z+e-.3]]:[[x-e+.3,z],[x+e-.3,z]];
 if(!ends.every(([px,pz])=>flat(px,pz,.5))||TY[ci(x)+cj(z)*TX]!==3||bridges.some(b=>Math.hypot(b.x-x,b.z-z)<5)||ladders.some(l=>Math.hypot(l.x-x,l.z-z)<2.6))return false;
 const b=across?slab(M.plank,x-w,x+w,0,.11,z-e,z+e):slab(M.plank,x-e,x+e,0,.11,z-w,z+w);b.deck=true;bridges.push({x,z});
 for(const s of[-.7,.7])across?duck.push(x+s,-.22,z,.2,.2,e*2+.2):duck.push(x,-.22,z+s,e*2+.2,.2,.2);
 for(const s of[-TW/2+.2,TW/2-.2])across?duck.push(x,-.45,z+s,1.6,.14,.2):duck.push(x+s,-.45,z,.2,.14,1.6);return true}
// where the streets cross a trench first, then every so often along each line
for(const r of ROADS)for(const[x,z]of r.line){if(Math.abs(x)>HX-3||Math.abs(z)>HZ-3||TY[ci(x)+cj(z)*TX]!==3)continue;
 for(const[x0,z0,x1,z1]of TR_ALL){const h=z0===z1;if(h&&Math.abs(z-z0)<1.3&&x>=Math.min(x0,x1)&&x<=Math.max(x0,x1)){bridge(x,z0,true);break}
  if(!h&&Math.abs(x-x0)<1.3&&z>=Math.min(z0,z1)&&z<=Math.max(z0,z1)){bridge(x0,z,false);break}}}
for(const[x0,z0,x1,z1]of TR_ALL){const h=z0===z1,len=h?Math.abs(x1-x0):Math.abs(z1-z0),a=h?Math.min(x0,x1):Math.min(z0,z1);if(len<6)continue;
 for(let t=a+3+rnd()*3;t<a+len-2;t+=.6)if(bridge(h?t:x0,h?z0:t,h))t+=9+rnd()*6}
// ---------- trench dressing ----------
const posts=batch(M.timber,true),planks=batch(M.plank),wire=batch(M.wire),clods=batch(M.earth),ground2=[]; // ground2: flat bits laid on the floor
const duckMat=lam({map:plankT,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});
// shell pits in the trench floors (never under a ladder)
const pits=[];
for(const[x0,z0,x1,z1]of TR_ALL){const h=z0===z1,len=h?Math.abs(x1-x0):Math.abs(z1-z0),a=h?Math.min(x0,x1):Math.min(z0,z1);
 for(let t=a+3+rnd()*9;t<a+len-2;t+=11+rnd()*14){const x=h?t:x0,z=h?z0:t,r=1.1+rnd()*.6;if(ladders.some(l=>Math.hypot(l.bx-x,l.bz-z)<r+1.1))continue;pits.push({x,z,r});
  cells(x-r,x+r,z-r,z+r,(k,i,j)=>{const d=Math.hypot(ccx(i)-x,ccz(j)-z)/r;if(d<1&&TY[k]==3)TH[k]=FL-Math.round((1-d)*.55*7)/7})}}
for(const[x0,z0,x1,z1]of TR_ALL){const horiz=z0===z1,len=horiz?Math.abs(x1-x0):Math.abs(z1-z0),a=horiz?Math.min(x0,x1):Math.min(z0,z1);
 for(const s of[-1,1]){const nx=horiz?0:-s,nz=horiz?-s:0,pt=t=>horiz?[t,z0+s*TW/2]:[x0+s*TW/2,t];
  // only where there is real earth wall behind: earth beyond, trench floor in front, for the whole length of the board
  const wall=t=>{const[wx,wz]=pt(t);return terrainH(wx-nx*.3,wz-nz*.3)>-.05&&terrainH(wx+nx*.3,wz+nz*.3)<=FL+.05};
  for(let t=a;t<=a+len;t+=2.4){const[wx,wz]=pt(t);if(wall(t)&&rnd()<.9)posts.push(wx+nx*.09,FL+1.1,wz+nz*.09,.15,2.1+rnd()*.3,.15,0,rnd()<.12?(rnd()-.5)*.4:0);
   if([.15,.75,1.35,1.95,2.3].every(d=>wall(t+d))){const[px,pz]=pt(t+1.2),broke=rnd()<.14;planks.push(px+nx*(broke?.25:.05),broke?FL+.35:FL+.75,pz+nz*(broke?.25:.05),horiz?2.3:.07,broke?.3:.55,horiz?.07:2.3,0,broke&&horiz?(rnd()-.5)*.5:0)}}}
 // duckboards down the middle, missing where shells landed
 for(let t=a-.6;t<a+len+.6;t+=1.2){const x=horiz?t+.6:x0,z=horiz?z0:t+.6;if(Math.abs(terrainH(x,z)-FL)>.05||rnd()<.07)continue;ground2.push(horiz?[t,t+1.2,z0-.5,z0+.5]:[x0-.5,x0+.5,t,t+1.2])}}
// ---------- parapets ----------
// sandbags on the lips: pieces with gaps, kept off ladders, bridges and anything that is not level ground
const sandBits=[];
for(const[x0,z0,x1,z1]of TR_ALL){const h=z0===z1,len=h?Math.abs(x1-x0):Math.abs(z1-z0),a=h?Math.min(x0,x1):Math.min(z0,z1),e=h?(z0<0?1:-1):(x0<0?1:-1);if(len<6)continue;
 for(let t=a+1;t<a+len-2;t+=3.4+rnd()*3){const l=1.6+rnd()*1.8,o=TW/2+.55,cx=h?t+l/2:x0+e*o,cz=h?z0+e*o:t+l/2,w=h?l:.65,d=h?.65:l;
  if(rnd()<.3||!flat(cx,cz,Math.max(w,d)/2+.1)||ladders.some(q=>Math.hypot(q.tx-cx,q.tz-cz)<l/2+1.3)||bridges.some(b=>Math.hypot(b.x-cx,b.z-cz)<l/2+1.6))continue;
  slab(M.sand,cx-w/2,cx+w/2,0,.62,cz-d/2,cz+d/2);sandBits.push([cx,cz,l,h?0:1.5708])}}
// ---------- walls that have been hit ----------
const burnt=new Map();
const scorch=m=>{let b=burnt.get(m);if(!b){b=m.clone();b.color.multiplyScalar(.42);burnt.set(m,b)}return b};
// a wall with window/door openings [centre, width, sill, head] and shell holes [centre, height, radius] punched through it
function wallH(mat,axis,pos,from,to,y0,y1,open=[],t=T,blasts=[]){const hh=y1-y0,rects=[];
 const rect=(a,b,ya,yb,sill)=>{if(b-a>.01&&yb-ya>.01)rects.push([a,b,y0+ya,y0+yb,sill])};
 let c=from;for(const[p,w,s,hd]of[...open].sort((a,b)=>a[0]-b[0])){rect(c,p-w/2,0,hh);c=p+w/2;if(s>0)rect(p-w/2,c,0,s,s<1.2);if(hd<hh)rect(p-w/2,c,hd,hh)}rect(c,to,0,hh);
 const out=(m,a,b,ya,yb,sill)=>{if(yb-ya<.06)return;const s=axis=='x'?slab(m,a,b,ya,yb,pos-t/2,pos+t/2):slab(m,pos-t/2,pos+t/2,ya,yb,a,b);if(s&&sill)s.sill=true};
 const cut=(r,i)=>{if(i>=blasts.length)return out(mat,...r);const[a,b,ya,yb,sill]=r,[p,by,br]=blasts[i],R_=br*1.1;
  if(b<=p-R_||a>=p+R_||yb<=by-br*1.2||ya>=by+br*1.2)return cut(r,i+1);
  if(a<p-R_)cut([a,p-R_,ya,yb,sill],i+1);if(b>p+R_)cut([p+R_,b,ya,yb,sill],i+1);
  const u0=Math.max(a,p-R_),u1=Math.min(b,p+R_),n=Math.max(1,Math.ceil((u1-u0)/.34));
  for(let k=0;k<n;k++){const s0=u0+k*(u1-u0)/n,s1=u0+(k+1)*(u1-u0)/n,d=((s0+s1)/2-p)/br,h=br*Math.sqrt(Math.max(0,1-d*d))*(.75+rnd()*.45);
   if(h<.05){cut([s0,s1,ya,yb,sill],i+1);continue}
   const lo=Math.min(yb,by-h),hi=Math.max(ya,by+h);
   if(lo>ya){out(mat,s0,s1,ya,lo-.22,sill);out(scorch(mat),s0,s1,Math.max(ya,lo-.22),lo,sill)}
   if(hi<yb){out(scorch(mat),s0,s1,hi,Math.min(yb,hi+.22));out(mat,s0,s1,hi+.22,yb)}}};
 for(const r of rects)cut(r,0)}
// broken top edge of a wall
function tops(mat,axis,pos,a,b,y,maxH,t=T){for(let p=a;p<b-.6;p+=1.1){const h=rnd()<.35?0:rnd()*rnd()*maxH;axis=='x'?slab(mat,p,p+1.1,y,y+h,pos-t/2,pos+t/2):slab(mat,pos-t/2,pos+t/2,y,y+h,p,p+1.1)}}
// ---------- rubble ----------
// loose bits are drawn in one batch and don't block anything
const bits=[];function scatter(x,z,r,n,s=.35){for(let i=0;i<n;i++){const a=rnd()*6.28,d=Math.sqrt(rnd())*r,k=s*(.4+rnd()),px=x+Math.cos(a)*d,pz=z+Math.sin(a)*d;if(terrainH(px,pz)<-.05||TY[ci(px)+cj(pz)*TX]>=3)continue;bits.push([px,k*.2,pz,k,k*.55,k*(.5+rnd()),rnd()*6,rnd()-.5])}}
// scorched ground
const scorches=[];
const soot=(x,z,r)=>{if(flat(x,z,r*.7))scorches.push([x,z,r])};
// ---------- houses ----------
const nearLots=(x,z,r)=>lots.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r)||lots2.some(([a,b,c,d])=>x>a-r&&x<b+r&&z>c-r&&z<d+r);
const STORY=3,SILL=.9,HEAD=2.15,T=.4;
const win=p=>[p,1.5,SILL,HEAD];
// back = which z side the stairs are against (-1 north, 1 south); the front door is on the opposite side. dmg 0..1 = how knocked about it is
function house(x,z,w,d,floors,back,mat,dmg=.4){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;lots.push([x0,x1,z0,z1]);const front=-back,fz=z+front*d/2,bz=z+back*d/2,top=floors*STORY;
 const hole=(from,to,chance=dmg+.25)=>rnd()<chance?[[from+1+rnd()*(to-from-2),rnd()<.5||floors<2?.8+rnd()*.8:3.6+rnd()*2,.8+rnd()*.9+dmg*.4]]:[];
 const corner=rnd()<dmg?[[rnd()<.5?x0:x1,top,1.8+rnd()*1.4]]:[]; // a corner of the top floor taken off
 const bf=hole(x0,x1).concat(corner),bw=hole(z0,z1),be=hole(z0,z1,dmg);
 for(let f=0;f<floors;f++){const y=f*STORY,g=f==0;
  wallH(mat,'x',fz,x0-T/2,x1+T/2,y,y+STORY,g?[[x,2,0,2.4],win(x-w*.31),win(x+w*.31)]:[win(x-w*.28),win(x+w*.2)],T,bf);
  wallH(mat,'x',bz,x0-T/2,x1+T/2,y,y+STORY,g?[]:[[x+w*.34,1.4,SILL,HEAD]],T,g?[]:hole(x0+w*.3,x1,dmg));
  wallH(mat,'z',x0,z0+T/2,z1-T/2,y,y+STORY,[win(z+front*.8)],T,bw);
  wallH(mat,'z',x1,z0+T/2,z1-T/2,y,y+STORY,g?[[z+front*.5,2,0,2.4]]:[win(z-d*.18),win(z+d*.22)],T,be)}
 for(const[axis,p,a,b]of[['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]])tops(mat,axis,p,a,b,top,1.5*(1+dmg));
 slab(M.wood,x0+T/2,x1-T/2,0,.04,z0+T/2,z1-T/2,false);
 // rubble spilled out under the holes
 for(const[p,y]of bf)scatter(Math.max(x0,Math.min(x1,p)),fz+front*.9,1.8,30,.32);
 for(const[p]of bw)scatter(x0-.9,p,1.6,22,.3);for(const[p]of be)scatter(x1+.9,p,1.6,22,.3);
 scatter(x,z,Math.max(w,d)*.75,45,.3);
 if(floors<2){ // what is left of the roof
  slab(M.roof,x0,x0+w*.45,top,top+.2,z0,z1);slab(M.roof,x0+w*.45,x0+w*.7,top,top+.2,z0,z0+d*.4);return}
 // stairs along the back wall, with a stairwell hole in the upper floor
 const sx=x0+T/2+1.5,inner=bz-back*T/2,edge=inner-back*1.5,za=Math.min(inner,edge),zb=Math.max(inner,edge),zs=(za+zb)/2,N=10,run=.42;
 for(let i=0;i<N;i++)slab(M.wood,sx+i*run,sx+(i+1)*run,0,(i+1)*STORY/N,za,zb);
 const y0=STORY-.2,ix0=x0+T/2,ix1=x1-T/2,iz0=z0+T/2,iz1=z1-T/2;
 slab(M.wood,ix0,sx,y0,STORY,za,zb);slab(M.wood,sx+N*run,ix1,y0,STORY,za,zb);
 back<0?slab(M.wood,ix0,ix1,y0,STORY,zb,iz1):slab(M.wood,ix0,ix1,y0,STORY,iz0,za);
 slab(M.roof,ix0,x-w*(.05+rnd()*.2),top-.2,top,iz0,iz1,true);
 // route bots use to get to an upstairs window
 const wz=fz+back*.8,topX=sx+N*run+.6;
 houses.push({route:[{x:sx-.7,z:zs},{x:topX,z:zs},{x:topX,z:z},{x:x+w*.2,z:wz}],front})}
// ---------- shell holes ----------
const craters=[];
const craterAt=(x,z)=>{let h=0,t=1;for(const c of craters){const d=Math.hypot(x-c.x,z-c.z)/c.r;if(d<1){h=Math.min(h,-c.depth*(1-d*d)*(1-d*d));t=Math.min(t,d)}}return[h,t]};
// inside = allowed within a ruin's footprint. Holes may overlap each other, but never a trench
function dig(x,z,r,depth,inside){depth=Math.min(depth,r*.3);if(Math.abs(x)>HX-r-1.5||Math.abs(z)>HZ-r-1.5||inTrench(x,z,r+1.4)||!inside&&nearLots(x,z,r+.7)||bridges.some(b=>Math.hypot(b.x-x,b.z-z)<r+2.5))return false;
 for(let j=cj(z-r-2);j<=cj(z+r+2);j++)for(let i=ci(x-r-2);i<=ci(x+r+2);i++){const k=i+j*TX,d=Math.hypot(ccx(i)-x,ccz(j)-z),h=d<r?-depth*Math.pow(1-d*d/(r*r),2):0;
  if(h<TH[k])TH[k]=h;if(d<r+1.2)TS[k]=1;if(d<r+.45)TY[k]=5}
 craters.push({x,z,r,depth});return true}
// ---------- bigger ruins you can walk into ----------
// gutted block: a tall empty shell with rows of windows, big holes, and one side mostly down
function shell(x,z,w,d,floors,mat,fallen=2){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;lots2.push([x0,x1,z0,z1]);
 if(rnd()<.75){const r=1.7+rnd();dig(x+(rnd()-.5)*(w-7),z+(rnd()-.5)*(d-7),r,r*.28,true)}
 [['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]].forEach(([axis,p,a,b],side)=>{const down=side==fallen,h=down?1.6:floors*STORY-rnd()*1.5,open=[],blasts=[];
  const n=Math.max(1,Math.floor((b-a)/3.2));
  for(let i=0;i<n;i++){const c=a+(i+.5)*(b-a)/n;i==(n>>1)?open.push([c,1.9,0,Math.min(2.4,h)]):open.push([c,1.4,SILL,Math.min(HEAD,h)])}
  blasts.push([a+rnd()*(b-a),.6+rnd()*1.4,1.2+rnd()*1.1]);if(rnd()<.6)blasts.push([a+rnd()*(b-a),h-.5,1.6+rnd()*1.4]);
  wallH(mat,axis,p,a,b,0,Math.min(h,STORY),open,T,blasts);
  for(let f=1;f<floors&&!down;f++)wallH(mat,axis,p,a,b,f*STORY,Math.min(h,(f+1)*STORY),open.map(([c])=>[c,1.3,SILL,HEAD]),T,blasts);
  tops(mat,axis,p,a,b,h,down?1.2:2.2);if(down)scatter(axis=='x'?x:p,axis=='x'?p:z,(b-a)*.55,70,.45)});
 // what is left of an upper floor, hanging on to one corner
 if(floors>1){slab(M.wood,x0+.2,x0+w*.4,STORY-.2,STORY,z0+.2,z0+d*.35);slab(M.conc,x0+w*.4,x0+w*.55,STORY-.2,STORY,z0+.2,z0+d*.18);
  for(let i=0;i<3;i++){const b=add(box(.22,.2,d*.55),M.timber,x0+w*(.45+i*.16),STORY-.5-rnd()*1.3,z,0,false);b.rotation.x=(rnd()-.5)*.9;b.rotation.z=(rnd()-.5)*.6}}
 for(let i=0;i<3;i++)rubble(x+(rnd()-.5)*(w-4),z+(rnd()-.5)*(d-4),rnd()*3.14,1.4+rnd()*1.4,true);
 soot(x,z,3+rnd()*2);scatter(x,z,Math.max(w,d)*.65,70,.4)}
// collapsed block: jagged stumps of wall round a heap of rubble
function collapsed(x,z,w,d,mat){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2;lots2.push([x0,x1,z0,z1]);
 for(const[axis,p,a,b]of[['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]])for(let q=a;q<b-.5;q+=1.2){const edge=Math.min(q-a,b-q)<1.5,h=(edge?2.4:.4)+rnd()*(edge?2.4:1.8)*(rnd()<.25?0:1);
  if(!edge&&rnd()<.18)continue;axis=='x'?slab(mat,q,q+1.2,0,h,p-.2,p+.2):slab(mat,p-.2,p+.2,0,h,q,q+1.2)}
 for(let i=0;i<8;i++){const bx=x+(rnd()-.5)*(w-4),bz=z+(rnd()-.5)*(d-3),s=1.2+rnd()*1.6,h=.5+rnd()*1.1;slab(rnd()<.5?M.brick:M.stone,bx-s/2,bx+s/2,0,h,bz-s/3,bz+s/3)}
 for(let i=0;i<5;i++){const b=add(box(.3+rnd()*1.4,.18,2+rnd()*2),i%2?M.conc:M.timber,x+(rnd()-.5)*(w-3),.7+rnd()*.9,z+(rnd()-.5)*(d-3),rnd()*3,false);b.rotation.x=(rnd()-.5)*1.1;b.rotation.z=(rnd()-.5)*.8}
 soot(x,z,4);scatter(x,z,Math.max(w,d)*.7,90,.45)}
// church: long nave with tall windows, bell tower, pews and pillars, half the roof gone
function church(x,z,w=18,d=10){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,hh=7.5,t=.55,m=M.brick,tw=4.6;lots2.push([x0-tw,x1,z0,z1]);
 const wins=(a,b,n)=>Array.from({length:n},(_,i)=>[a+(i+.5)*(b-a)/n,1.4,1.6,5.6]);
 wallH(m,'x',z0,x0,x1,0,hh,wins(x0+3,x1-3,4),t,[[x1-4,5,3],[x0+6,1,1.4]]);wallH(m,'x',z1,x0,x1,0,hh,[...wins(x0+3,x1-8,2),[x1-4,2.4,0,3.6]],t,[[x+2,3,2.3],[x1,7,3.2]]);
 wallH(m,'z',x1,z0,z1,0,4.8,[],t,[[z+1,1.6,2]]);
 wallH(m,'z',x0,z0,z1,0,hh+1,[[z,3,0,4.4],[z-3.2,1.1,2.4,4.6],[z+3.2,1.1,2.4,4.6]],t);
 tops(m,'x',z0,x0,x1,hh,3.2,t);tops(m,'x',z1,x0,x1,hh,2.4,t);tops(m,'z',x1,z0,z1,4.8,2.2,t);tops(m,'z',x0,z0,z1,hh+1,3,t);
 // bell tower on the west end, holed near the top
 wallH(m,'x',z0-tw/2+1,x0-tw+.5,x0+.3,0,13,[[x0-tw/2,1.2,5,7.4]],.5,[[x0-1,10,2]]);wallH(m,'x',z0+tw/2+1,x0-tw+.5,x0+.3,0,13,[],.5,[[x0-tw+1,12,2.6]]);wallH(m,'z',x0-tw+.5,z0-tw/2+1,z0+tw/2+1,0,13,[[z0+1,1.2,5,7.4]],.5,[[z0+2,.8,1.2]]);
 tops(m,'x',z0-tw/2+1,x0-tw+.5,x0+.3,13,2.4,.5);tops(m,'x',z0+tw/2+1,x0-tw+.5,x0+.3,13,2.4,.5);
 // roof: only the west end left, plus beams hanging down
 slab(M.roof,x0,x0+w*.3,hh,hh+.3,z0,z1);for(let i=0;i<5;i++){const b=add(box(.25,.3,d*.7),M.timber,x0+w*.35+i*2,hh-.6-rnd()*1.2,z,0,false);b.rotation.x=(rnd()-.5)*.8;b.rotation.z=(rnd()-.5)*.5}
 // pews knocked about, pillars snapped off
 for(let r=0;r<4;r++)for(const s of[-1,1])if(rnd()<.8)slab(M.wood,x0+4+r*2.4,x0+4+r*2.4+.55,0,.9,z+s*1.2-1.1,z+s*1.2+1.1);
 for(let i=0;i<4;i++)for(const s of[-1,1])slab(M.stone,x0+5+i*3-.35,x0+5+i*3+.35,0,i==2&&s>0?1.1:hh-1.2-rnd()*3,z+s*3-.35,z+s*3+.35);
 slab(M.stone,x1-3.2,x1-1.8,0,1.1,z-1,z+1);scatter(x,z,w*.5,90,.5);scatter(x1,z,5,50,.5);scatter(x+2,z1+1,3,30,.4)}
// warehouse: big hall with doors at both ends, high windows, pillars, crates and a pair of containers
function warehouse(x,z,w=15,d=10){const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,hh=5.2,t=.45,m=M.brick;lots2.push([x0,x1,z0,z1]);
 const wins=(a,b,n)=>Array.from({length:n},(_,i)=>[a+(i+.5)*(b-a)/n,1.5,3.1,4.4]);
 wallH(m,'x',z0,x0,x1,0,hh,wins(x0+2,x1-2,4),t,[[x0+3+rnd()*(w-6),3,2.2]]);wallH(m,'x',z1,x0,x1,0,hh,[...wins(x0+2,x1-8,2),[x1-4,3.4,0,3.8]],t,[[x0+4,1,1.6]]);
 wallH(m,'z',x0,z0,z1,0,hh,[[z,4,0,4]],t,[[z1-1,4.5,2]]);wallH(m,'z',x1,z0,z1,0,hh,[[z+.5,4,0,4]],t,[[z0+1,1.2,1.5]]);
 for(const[ax,p,a,b]of[['x',z0,x0,x1],['x',z1,x0,x1],['z',x0,z0,z1],['z',x1,z0,z1]])tops(m,ax,p,a,b,hh,2.2,t);
 slab(M.roof,x0,x0+w*.6,hh,hh+.25,z0,z0+2.4);slab(M.roof,x0+w*.3,x1,hh,hh+.25,z1-2.4,z1);slab(M.roof,x0+2,x0+6,hh,hh+.25,z0+2.4,z1-2.4);
 for(let i=0;i<3;i++)for(const s of[-1,1])slab(M.conc,x0+3+i*(w-6)/2-.3,x0+3+i*(w-6)/2+.3,0,i==1&&s<0?2.2:hh,z+s*1.7-.3,z+s*1.7+.3);
 slab(M.corrRust,x0+.6,x0+2.8,0,2.5,z0+.4,z0+4);slab(M.corrOlive,x1-7,x1-1,0,2.5,z1-2.8,z1-.5);slab(M.corrRust,x1-6.5,x1-2,2.5,4.6,z1-2.8,z1-.5);
 for(let i=0;i<5;i++){const cx=x+(rnd()-.5)*(w-7),cz=z+(rnd()-.5)*(d-7),s=.9+rnd()*.4;slab(M.wood,cx-s/2,cx+s/2,0,s,cz-s/2,cz+s/2)}
 soot(x+1,z,3.5);scatter(x,z,w*.45,60,.4)}
// concrete pillbox: slit facing the enemy (face +1 = toward +z), door at the back, flat roof, cracked open on one side
function bunker(x,z,face){const w=5.4,d=4.4,t=.6,hh=2.5,x0=x-w/2,x1=x+w/2,fz=z+face*d/2,bz=z-face*d/2;lots2.push([x0,x1,Math.min(fz,bz),Math.max(fz,bz)]);
 wallH(M.conc,'x',fz,x0-t/2,x1+t/2,0,hh,[[x,1.8,1.2,1.7]],t);wallH(M.conc,'x',bz,x0-t/2,x1+t/2,0,hh,[[x+1,1.2,0,1.95]],t);
 const s=rnd()<.5;wallH(M.conc,'z',x0,Math.min(fz,bz)+t/2,Math.max(fz,bz)-t/2,0,hh,[],t,s?[[z,1.6,1.3]]:[]);wallH(M.conc,'z',x1,Math.min(fz,bz)+t/2,Math.max(fz,bz)-t/2,0,hh,[],t,s?[]:[[z,1.6,1.3]]);
 slab(M.conc,x0-t/2,x1+t/2,hh,hh+.4,Math.min(fz,bz)-t/2,Math.max(fz,bz)+t/2);scatter(x,fz+face*2,3,20,.3);scatter(s?x0-1:x1+1,z,1.5,20,.3)}
function chimney(x,z,h=8){lots2.push([x-.8,x+.8,z-.8,z+.8]);wallH(M.brick,'x',z,x-.7,x+.7,0,h,[],1.4,[[x+(rnd()<.5?-.8:.8),h*(.35+rnd()*.3),.9]]);tops(M.brick,'x',z,x-.7,x+1,h,2,1.4);scatter(x,z,2.6,30,.35)}
// ---------- wrecks, barricades, wire ----------
// footprint kept clear of other props and shell holes (the holes are dug after)
const claim=(x,z,ry,len,wid)=>{const hx=(Math.abs(Math.cos(ry))*wid+Math.abs(Math.sin(ry))*len)/2,hz=(Math.abs(Math.sin(ry))*wid+Math.abs(Math.cos(ry))*len)/2;lots2.push([x-hx,x+hx,z-hz,z+hz])};
const roomFor=(x,z,r)=>flat(x,z,r)&&!nearLots(x,z,r)&&!bridges.some(b=>Math.hypot(b.x-x,b.z-z)<r+2);
// tank, along its local z. state: 'turret' blown off and lying beside it, 'track' thrown, 'holed' through the side
function tank(x,z,ry,state){const F={x,z,ry};claim(x,z,ry,7,3.6);
 for(const s of[-1,1]){if(state=='track'&&s>0){part(F,M.metal,2.3,.07,-.6,.7,.12,5.2,0,0,.14);part(F,M.metal,2.1,.25,2.5,.7,.1,1.4,-.35,0,.3);
    for(let i=0;i<4;i++)wheel(F,1.2,.42,-2.2+i*1.45,.42);continue}
  part(F,M.metal,s*1.15,.55,0,.62,.95,5.8);part(F,M.char,s*1.15,1.06,0,.68,.08,6.1);for(let i=0;i<4;i++)wheel(F,s*1.5,.45,-2.2+i*1.45,.4)}
 if(state=='holed'){part(F,M.camo,0,1.15,-1.7,2.3,.75,2.2);part(F,M.camo,0,1.15,1.9,2.3,.75,1.8);part(F,M.camo,-.5,1.15,.3,1.3,.75,1.4);part(F,M.char,.4,.8,.3,.8,.2,1.4);
  part(F,M.camo,1.5,.2,.5,.8,.1,1.2,0,.25,.5);part(F,M.char,1.2,1.5,-.45,.15,.5,.3,0,-.6)}
 else part(F,M.camo,0,1.15,0,2.3,.75,5.6);
 part(F,M.camo,0,1.35,2.85,2.2,.12,1,.5,0);
 if(state=='turret'){part(F,M.char,0,1.55,-.3,1.6,.08,1.6);part(F,M.camo,2.9,.55,-1.2,2.1,.85,2.3,.12,.42,.7);part(F,M.metal,3.6,.4,.7,.22,.22,3,.14,0,.45);blockAt(...at(F,2.9,-1.2),ry+.7,2.3,2,0,1.1)}
 else{part(F,M.camo,0,1.95,-.3,2,.8,2.3,0,state=='holed'?.07:0);part(F,M.metal,.45,2.42,-.7,.7,.14,.7);part(F,M.char,.45,2.55,-1.15,.7,.08,.6,-.9,0);
  state=='holed'?part(F,M.metal,0,1.62,2.3,.22,.22,3.4,.27,0):part(F,M.metal,0,2,2.5,.22,.22,3.4,-.04,0)}
 blockAt(x,z,ry,5.8,3,0,1.55);if(state!='turret')blockAt(x,z,ry,2.3,2,1.55,2.4,-.3);
 scatter(x,z,4.5,40,.3);soot(x,z,4.5)}
const PAINT=['rust','olive','blue','red','cream','char','rust'];
// car. state: 'whole' (just shot up), 'burnt', 'half' (back end blown away), 'holed' (through the middle)
function car(x,z,ry,state,col){const F={x,z,ry},m=state=='burnt'?M.char:M[PAINT[col%PAINT.length]];claim(x,z,ry,4.6,2.3);
 const half=state=='half',flatT=half?0:rnd()*3|0;
 part(F,m,0,.66,1.45,1.85,.55,1.35);if(state=='burnt'||half)part(F,m,0,1.1,1.55,1.75,.06,1.3,-.35-rnd()*.4,0);else part(F,m,0,.96,1.45,1.8,.07,1.3);
 if(state=='holed'){part(F,m,-.55,.68,-.05,.75,.6,1.6);part(F,M.char,.35,.45,-.05,1,.18,1.6);part(F,m,1.15,.15,.2,.55,.07,1.1,0,.2,.6)}else part(F,m,0,.68,half?.45:-.05,1.85,.6,half?.65:1.6);
 if(!half){part(F,m,0,.68,-1.45,1.85,.55,1.25);for(const s of[-1,1])wheel(F,s*.95,flatT==1?.3:.4,-1.45,.4);
  for(const s of[-1,1])for(const lz of[.7,-.95])part(F,m,s*.82,1.3,lz,.1,.7,.1,lz>0?-.35:.3,0);
  if(state=='burnt'||rnd()<.35)part(F,m,.25,1.45,-.3,1.5,.07,1.3,0,.28);else part(F,m,0,1.66,-.15,1.72,.08,1.45);
  blockAt(x,z,ry,4.2,1.9,0,1.05);blockAt(x,z,ry,1.7,1.75,1.05,1.65,-.15)}
 else{for(const s of[-1,1])part(F,m,s*.82,1.25,.6,.1,.65,.1,-.35,s*.3);part(F,M.char,0,.5,0,1.7,.25,.3);
  part(F,m,rnd()-.5,.18,-2.3,1.6,.1,1.2,.18,(rnd()-.5)*.5,rnd()*2);part(F,m,1.6,.08,-1.2,.9,.07,.8,0,.1,rnd()*3);wheel(F,-1.7,.18,-1.6,.4,true);blockAt(x,z,ry,2.6,1.9,0,1.05,.85)}
 for(const s of[-1,1])wheel(F,s*.95,flatT==2?.28:.4,1.45,.4);
 if(state=='whole'&&rnd()<.5)part(F,m,-1.3,.7,.5,.07,.75,1.05,0,0,-.85); // a door left hanging open
 scatter(x,z,3,half?30:12,.22);if(state=='burnt'||half||state=='holed')soot(x,z,2.8)}
// bus. state: 'split' in two, or holed
function bus(x,z,ry,state,col){const m=M[PAINT[col%PAINT.length]];
 const body=(F,len,gap)=>{claim(F.x,F.z,F.ry,len+.6,3);part(F,m,0,1.05,0,2.6,1.1,len,0,0,0,!gap);if(gap){part(F,m,0,1.05,-len*.3,2.6,1.1,len*.4);part(F,m,0,1.05,len*.3,2.6,1.1,len*.4);part(F,m,-.9,1.05,0,.8,1.1,len*.2);part(F,M.char,.3,.6,0,1.5,.2,len*.2)}
  part(F,M.char,0,.42,0,2.4,.2,len-.2);for(let lz=-len/2+.12;lz<=len/2;lz+=(len-.24)/Math.max(2,Math.round(len/1.4)))for(const s of[-1,1])if(rnd()<.85)part(F,m,s*1.24,2.1,lz,.12,1.05,.16,0,rnd()<.15?s*-.35:0);
  part(F,m,0,2.72,-len*.12,2.6,.16,len*.76,0,rnd()<.5?.06:0);for(const s of[-1,1]){wheel(F,s*1.25,.45,-len*.32,.48);wheel(F,s*1.25,.45,len*.32,.48)}
  blockAt(F.x,F.z,F.ry,len,2.6,0,1.6);blockAt(F.x,F.z,F.ry,len*.76,2.6,2.6,2.8,-len*.12);scatter(F.x,F.z,3.5,18,.25)};
 const c=Math.cos(ry),s_=Math.sin(ry);
 if(state=='split'){body({x:x-s_*3.4,z:z-c*3.4,ry:ry+.22},4.6);body({x:x+s_*3.5,z:z+c*3.5,ry:ry-.3},4.4);part({x,z,ry},m,1,.12,0,1.6,.08,1.3,0,.15,.8);soot(x,z,3.5);scatter(x,z,3,35,.3)}
 else{body({x,z,ry},9.6,true);soot(x,z,4)}}
function truck(x,z,ry){const F={x,z,ry};claim(x,z,ry,7,3);
 part(F,M.char,0,.75,0,1.9,.3,6);part(F,M.olive,0,1.3,2.5,2.2,.8,1.2);part(F,M.olive,-.55,2.05,2.2,.9,.75,1.1,0,.2);part(F,M.olive,0,1.1,3.3,1.9,.45,.6,-.2,0);
 part(F,M.wood,0,1,-1,2.3,.2,4.2);for(const s of[-1,1])for(let i=0;i<3;i++)if(rnd()<.65)part(F,M.wood,s*1.12,1.45,-2.4+i*1.4,.1,.7,1.25,0,rnd()<.3?s*.7:0);
 for(let i=0;i<4;i++){const a=add(new THREE.TorusGeometry(1.05,.04,6,10,Math.PI*(.5+rnd()*.5)),M.metal,...((q)=>[q[0],1.5,q[1]])(at(F,0,-2.6+i*1.1)),ry,false);a.rotation.z=(rnd()-.5)*.4}
 for(const s of[-1,1]){wheel(F,s*1.1,.52,2.3,.52);if(s<0||rnd()<.5)wheel(F,s*1.1,.52,-1.9,.52)}wheel(F,2.1,.17,-1.2,.52,true);
 blockAt(x,z,ry,6.2,2.3,0,1.5);blockAt(x,z,ry,1.3,2.2,1.5,2.3,2.4);scatter(x,z,3.5,25,.25);soot(x,z,3)}
// sandbag wall at any angle, with the odd bag knocked out
function sandWall(x,z,len,ry,h=1.05){const n=Math.max(1,Math.round(len/1.3)),sx=Math.sin(ry),sz=Math.cos(ry);for(let i=0;i<n;i++){const a=-len/2+(i+.5)*len/n,px=x+sx*a,pz=z+sz*a;if(!roomFor(px,pz,.7))continue;
  if(rnd()<.12){scatter(px,pz,.8,5,.4);continue}const hh=h*(rnd()<.15?.6:1),F={x:px,z:pz,ry};part(F,M.sand,0,hh/2,0,.9,hh,len/n-.04);blockAt(px,pz,ry,len/n,.9,0,hh)}}
function teeth(x,z,len,ry){for(let a=-len/2;a<len/2;a+=1.8){const px=x+Math.sin(ry)*a+(rnd()-.5)*.6,pz=z+Math.cos(ry)*a+(rnd()-.5)*.6;if(!roomFor(px,pz,.6))continue;const s=.9+rnd()*.3;slab(M.conc,px-s/2,px+s/2,0,.75+rnd()*.3,pz-s/2,pz+s/2)}}
function hedgehog(x,z){if(!roomFor(x,z,.8))return;for(let i=0;i<3;i++){const m=add(box(.14,1.4,.14),M.metal,x,.55,z,rnd(),false);m.rotation.x=i==0?.8:i==1?-.8:0;m.rotation.z=i==2?.8:0}blockAt(x,z,0,.6,.6,0,.8)}
function wireLine(x0,z0,x1,z1){const n=Math.max(1,Math.round(Math.hypot(x1-x0,z1-z0)/2.4));for(let i=0;i<=n;i++){const x=x0+(x1-x0)*i/n,z=z0+(z1-z0)*i/n;if(!flat(x,z,.3)||nearLots(x,z,.3))continue;posts.push(x,.55,z,.07,1.1,.07,0,(rnd()-.5)*.5);
  if(i<n&&rnd()<.8){const nx=x0+(x1-x0)*(i+1)/n,nz=z0+(z1-z0)*(i+1)/n,l=Math.hypot(nx-x,nz-z),a=Math.atan2(nx-x,nz-z);if(!flat((x+nx)/2,(z+nz)/2,.3))continue;for(const y of[.3,.62,.95])wire.push((x+nx)/2,y+(rnd()-.5)*.2,(z+nz)/2+(rnd()-.5)*.2,.03,.03,l,a)}}}
// waist-high pile you can crouch behind, at any angle
function rubble(x,z,ry,l=3,inside){if(!(inside?flat(x,z,l/2+.3):roomFor(x,z,l/2+.5)))return;const n=Math.max(2,Math.round(l/.75)),F={x,z,ry};
 for(let i=0;i<n;i++){const a=-l/2+(i+.5)*l/n,h=.8+rnd()*.6,m=rnd()<.6?M.brick:M.stone,off=(rnd()-.5)*.35,w=.8+rnd()*.5;part(F,m,off,h/2,a,w,h,l/n,0,0,(rnd()-.5)*.3);blockAt(...at(F,off,a),ry,l/n,w,0,h)}
 for(let i=0;i<4;i++){const k=(rnd()-.5)*l,s=rnd()<.5?-1:1;part(F,i%2?M.stone:M.char,s*.85,.3,k,rnd()<.6?1:.18,.16,rnd()<.6?.8:2,(rnd()-.5)*.9,(rnd()-.5)*.9,rnd()*3,false)}
 scatter(x,z,l*.8,40,.4)}
// stub of a garden or shop wall
function lowWall(x,z,len,ry,h=1.5){const F={x,z,ry};for(let a=-len/2+.65;a<len/2;a+=1.3){const[px,pz]=at(F,0,a);if(!roomFor(px,pz,.7)||rnd()<.14){scatter(px,pz,1,8,.3);continue}const hh=h*(.4+rnd()*.8);part(F,M.brick,0,hh/2,a,.4,hh,1.3);blockAt(px,pz,ry,1.3,.4,0,hh)}scatter(x,z,len*.5,14,.3)}
function tree(x,z){if(!roomFor(x,z,1)||roadDist(x,z)<1)return;const s=.7+rnd()*.8,snapped=rnd()<.35,h=snapped?1.6*s:3.6*s;
 add(new THREE.CylinderGeometry((snapped?.2:.12)*s,.3*s,h,6),M.bark,x,h/2,z,rnd()*3,'hit');blockAt(x,z,0,.45,.45,0,h);
 if(!snapped)for(let i=0;i<3;i++){const b=add(new THREE.CylinderGeometry(.03,.09,1.6*s,5),M.bark,x,(2.2+i*.55)*s,z,i*2.2+rnd(),false);b.rotation.z=.9;b.translateY(.6*s)}
 else{const b=add(new THREE.CylinderGeometry(.08,.14*s,2.4*s,5),M.bark,x+1.1,.18,z,rnd()*6,false);b.rotation.z=1.5}}
function pole(x,z,lean,ry){if(!roomFor(x,z,.6))return;const g=add(new THREE.CylinderGeometry(.09,.13,6,6),M.timber,x+Math.cos(ry)*Math.sin(lean)*3,Math.cos(lean)*3,z-Math.sin(ry)*Math.sin(lean)*3,ry,'hit');g.rotation.z=-lean;blockAt(x,z,0,.3,.3,0,1.2);
 const c=add(box(1.4,.09,.09),M.timber,x+Math.cos(ry)*Math.sin(lean)*5.4,Math.cos(lean)*5.4,z-Math.sin(ry)*Math.sin(lean)*5.4,ry+1.57,false);c.rotation.z=(rnd()-.5)*.7}
// ---------- the town ----------
// US half (south). No two blocks alike, and the German half is its own layout
house(-14.8,-37.4,9.4,8,2,-1,M.brick,.4);house(-10,-28,9.6,8.4,2,1,M.plaster,.6);house(23.6,-31.5,10,8,2,-1,M.plaster,.35);house(15,-9,9.4,8,1,1,M.brick,.7);house(-53,-7,9,9,2,-1,M.plaster,.5);house(53,-44,9,9.6,2,1,M.brick,.55);
shell(-52,-35,9,11,2,M.plaster,3);shell(27.6,-9.4,11,8,2,M.brick,1);shell(55,4,8,11,2,M.plaster,2);
warehouse(36,-50,15,9);collapsed(-15,-52.8,8,7,M.brick);
// centre and German half (north)
church(-22,14,17,9.5);
house(24,16,11,8.5,2,1,M.brick,.45);house(-30,24,10,8,2,-1,M.brick,.55);house(-53,44,10,9,2,1,M.plaster,.4);house(20,40,9.6,8,2,1,M.plaster,.6);house(40.3,28.1,9,7,1,-1,M.brick,.5);
shell(52,50,9,9,2,M.brick,0);shell(-55,10,7,9,2,M.plaster,1);shell(-9,30,7,8,3,M.brick,3);
warehouse(-39.8,51.4,13,9);collapsed(8,19,8,8,M.plaster);collapsed(52,-9,7,6,M.plaster);collapsed(-34,-10,7.5,7,M.brick);
chimney(-41,-27,9);chimney(34,14,7);chimney(-6,39,10);chimney(46,-28,6.5);chimney(-57,-44,7);chimney(30,56,8);
bunker(-42,-69,1);bunker(38,-68,1);bunker(-13,71,-1);bunker(44,72,-1);
// ---------- wrecks ----------
tank(3.5,-23,.3,'turret');tank(-33,-1.5,1.25,'track');tank(3,37,2.6,'holed');tank(37,9,-.5,'turret');tank(-2,-49,2.9,'holed');tank(-44,13,.2,'track');
bus(-14,-7,1.85,'split',2);bus(32,48,1.3,'holed',3);bus(-44,-16,.15,'holed',4);bus(20,4,1.45,'split',1);
truck(-8,-70,.15);truck(45,-22,.7);truck(5,70,3.05);truck(-45,31,.45);
// cars left along the streets, at whatever angle they ended up
{const states=['half','burnt','holed','whole','half','burnt','whole','holed'];let n=0;
 for(const r of ROADS){let gap=rnd()*12;for(let i=1;i<r.line.length;i++){const[ax,az]=r.line[i-1],[bx,bz]=r.line[i];gap-=Math.hypot(bx-ax,bz-az);if(gap>0)continue;gap=9+rnd()*13;
   const h=Math.atan2(bx-ax,bz-az),off=(rnd()<.5?-1:1)*(r.w/2-1.2+rnd()*.6),x=bx+Math.cos(h)*off,z=bz-Math.sin(h)*off,wild=rnd()<.3;
   if(Math.abs(x)>HX-4||Math.abs(z)>69||!roomFor(x,z,2.5))continue;car(x,z,h+(rnd()-.5)*(wild?3:.4),states[n%states.length],rnd()*7|0);n++}}}
// ---------- street defences ----------
for(const[x,z,len,ry]of[[-6,-58,6,1.4],[9,-30,5,1.9],[2,-1,5,.4],[-9,19,6,1.7],[6,43,5,1],[5,54,6,1.6],[-46,-25,4,1.2],[47,-22,4,1.9],[-40,32,4,2.3],[44,20,4,1.3],[-24,-45,4,.2],[33,-39,4,.3],[-32,-19,5,.7],[24,5,4,-.2]])sandWall(x,z,len,ry);
teeth(1,-45,9,1.6);teeth(-5,9,7,1.2);teeth(36,-2,7,.7);teeth(-42,3,6,2.2);teeth(9,58,8,1.5);
for(const[x,z]of[[6,-12],[-4,-20],[-10,1],[11,2],[-1,25],[4,31],[14,48],[-29,-42],[45,39],[-44,37],[2,-58],[-12,44],[40,-31],[47,6]])hedgehog(x+(rnd()-.5)*2,z+(rnd()-.5)*2);
// sandbag nests and ready ammunition behind the lines
for(const[x,z,ry]of[[-48,-69,1.3],[-20,-70,1.8],[8,-69,1.5],[48,-69,1.2],[-50,69,1.7],[-22,69,1.2],[14,72,1.6],[52,70,1.9],[-10,-41,1.1],[13,33,.4]])sandWall(x,z,4.5,ry);
for(const[x,z]of[[-52,-78],[-33,-80],[31,-78],[47,-77],[9,-80],[-47,78],[-19,80],[24,79],[41,78],[52,75]]){if(!roomFor(x,z,2))continue;slab(M.wood,x-.6,x+.6,0,1.2,z-.6,z+.6);slab(M.wood,x+.7,x+1.9,0,.9,z-.5,z+.5);if(rnd()<.6)slab(M.wood,x-.4,x+.5,1.2,2,z-.4,z+.4)}
// ragged wire belts in front of the trench lines
wireLine(-54,-47,-33,-50);wireLine(-14,-49,-4,-50);wireLine(12,-52,26,-54);wireLine(40,-55,57,-53);
wireLine(-57,53,-46,52);wireLine(-24,52,-7,53);wireLine(24,56,42,58);wireLine(14,-28,27,-28);wireLine(-36,-28,-27,-29);wireLine(-35,27,-25,28);wireLine(14,22,26,22);
// ---------- shell holes ----------
// placed ones first (big hits in the streets and yards), then a scattering over everything else
for(const[x,z,r]of[[1,-33,3.8],[8,-44,2.6],[-2,-12,4.4],[1,-8,2.6],[-16,6,2.8],[0,13,3.6],[-5,23,2.4],[6,40,3.2],[-4,-66,3.4],[12,-19,3],[-38,-33,3.2],[-43,-9,2.8],[46,-12,3.4],[43,23,3],[-28,42,3.2],[34,-33,2.8],[9,54,3.4],[18,9,2.6],[-48,26,3],[38,-42,3],[-22,-9,3.6],[-18,-24,2.6],[30,13,2.4],[-10,-2,2.2]])dig(x,z,r,r*.29);
for(let n=0,t=0;n<85&&t<900;t++){const x=(rnd()*2-1)*(HX-5),z=(rnd()*2-1)*(HZ-10),r=1.5+rnd()*rnd()*3;if(dig(x,z,r,r*(.2+rnd()*.1)))n++}
for(const c of craters)soot(c.x+(rnd()-.5),c.z+(rnd()-.5),c.r*.4);
// ---------- loose cover over the open ground ----------
for(let n=0,t=0;n<90&&t<1500;t++){const x=(rnd()*2-1)*(HX-4),z=(rnd()*2-1)*66,l=1.8+rnd()*2.4,n0=boxes.length;if(roadDist(x,z)<-1.5&&rnd()<.6)continue;rubble(x,z,rnd()*3.14,l);if(boxes.length>n0){claim(x,z,0,1.5,1.5);n++}}
for(let n=0,t=0;n<34&&t<600;t++){const x=(rnd()*2-1)*(HX-5),z=(rnd()*2-1)*55,len=3+rnd()*5,ry=(rnd()<.5?0:1.57)+(rnd()-.5)*.7;if(roadDist(x,z)<1||!roomFor(x,z,len/2))continue;lowWall(x,z,len,ry);n++}
// slabs of fallen wall and floor left leaning on whatever caught them
for(let n=0,t=0;n<30&&t<600;t++){const x=(rnd()*2-1)*(HX-4),z=(rnd()*2-1)*66;if(!roomFor(x,z,1.6))continue;const F={x,z,ry:rnd()*6};part(F,[M.brick,M.plaster,M.conc][n%3],0,.55,0,1.6+rnd()*1.6,.25,1.8+rnd(),-.45-rnd()*.3,(rnd()-.5)*.3);blockAt(x,z,F.ry,1.4,1.8,0,.9);scatter(x,z,2,18,.4);claim(x,z,0,2,2);n++}
for(let n=0;n<90;n++)tree((rnd()*2-1)*(HX-3),(rnd()*2-1)*(HZ-6));
for(const[x,z]of[[-13,-62],[3,-40],[13,-24],[-6,-16],[-15,18],[3,26],[17,45],[-31,-44],[-48,-12],[-40,8],[-44,40],[30,-44],[46,-30],[36,2],[52,33],[30,52],[14,66],[-12,-78]])pole(x,z,rnd()<.4?.5+rnd()*.4:rnd()*.12,rnd()*6);
// blast scatter and clods where trench walls came down
for(const b of breaches)scatter(b.x,b.z,b.r*2.2,22,.3);
for(const b of breaches){for(let i=0;i<6;i++){const x=b.x+(rnd()-.5)*b.r,z=b.z+(rnd()-.5)*b.r,y=terrainH(x,z),k=.25+rnd()*.35;if(y<-.3)i%3?clods.push(x,y+k*.3,z,k,k*.7,k,rnd()*6,(rnd()-.5)*.7):planks.push(x,y+.2,z,1.3+rnd(),.06,.22,rnd()*6,(rnd()-.5)*.6)}}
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
{const SC=[13.3,5,3,3,3],MATS=[M.grass,M.grass,M.grass,M.mud,M.earth],mbs=MATS.map(()=>MB());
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
// shell holes: a smooth bowl, dark and scorched in the middle. Height and shade come from all holes together, so overlapping ones agree
for(const c of craters){const R_=9,G=26,pos=[],col=[],uv=[],idx=[],ro=c.r+.9;
 for(let r=0;r<=R_;r++)for(let a=0;a<G;a++){const d=r/R_*ro,an=a/G*6.2832,x=c.x+Math.cos(an)*d,z=c.z+Math.sin(an)*d,[h,t]=craterAt(x,z);
  pos.push(x,h+(t>.75?.01:0),z);const k=.25+.75*Math.pow(t,.7);col.push(k,k*(.9+.1*t),k*(.8+.2*t));uv.push(x/13.3,z/13.3)}
 for(let r=0;r<R_;r++)for(let a=0;a<G;a++){const a1=(a+1)%G,p=r*G+a,q=r*G+a1,p2=(r+1)*G+a,q2=(r+1)*G+a1;idx.push(p,p2,q,q,p2,q2)}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(new Float32Array(pos),3));g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(col),3));g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array(uv),2));
 // indices wind toward the sky
 const up=[];for(let i=0;i<idx.length;i+=3)up.push(idx[i],idx[i+2],idx[i+1]);g.setIndex(up);g.computeVertexNormals();if(g.attributes.normal.getY(G*4)<0){g.setIndex(idx);g.computeVertexNormals()}
 const m=new THREE.Mesh(g,M.bowl);m.receiveShadow=true;S.add(m);
 for(let i=0;i<22;i++){const a=i/22*6.28+rnd()*.2,k=.2+rnd()*.4,px=c.x+Math.cos(a)*c.r*(.95+rnd()*.25),pz=c.z+Math.sin(a)*c.r*(.95+rnd()*.25);if(terrainH(px,pz)>-.1&&!inTrench(px,pz,0))bits.push([px,k*.15,pz,k,k*.6,k,a,(rnd()-.5)*.8])}scatter(c.x,c.z,c.r*1.9,14,.22)}
// ---------- ground beyond the walls ----------
// four strips around the outside only. A single sheet under the whole map would fill every trench and shell hole with a false floor
{const mb=MB(),X=700,q=(x0,x1,z0,z1)=>mb.quad([x0,-.02,z0],[x1,-.02,z0],[x1,-.02,z1],[x0,-.02,z1],[0,1,0],x0/13.3,z0/13.3,x1/13.3,z1/13.3);
 q(-X,X,-X,-HZ);q(-X,X,HZ,X);q(-X,-HX,-HZ,HZ);q(HX,X,-HZ,HZ);mb.mesh(M.grass)}
// ---------- street surfaces ----------
// laid as strips that follow each curve, broken off wherever a shell or a trench has taken the ground away
const gone=(x,z)=>terrainH(x,z)<-.04||TY[ci(x)+cj(z)*TX]==3||TY[ci(x)+cj(z)*TX]==4;
function ribbon(mb,line,a,b,y,s){const n=Math.max(1,Math.ceil((b-a)/.75)),row=i=>{const p=line[Math.max(0,i-1)],q=line[Math.min(line.length-1,i+1)],l=Math.hypot(q[0]-p[0],q[1]-p[1])||1,nx=(q[1]-p[1])/l,nz=-(q[0]-p[0])/l;
  return Array.from({length:n+1},(_,k)=>{const o=a+(b-a)*k/n;return[line[i][0]+nx*o,y,line[i][1]+nz*o]})};
 let prev=row(0);for(let i=1;i<line.length;i++){const cur=row(i);for(let k=0;k<n;k++){const c=[prev[k],prev[k+1],cur[k+1],cur[k]];
   if(c.some(([x,,z])=>Math.abs(x)>HX||Math.abs(z)>HZ||gone(x,z)))continue;const P_=[0,1,2,0,2,3];
   const up=(c[1][2]-c[0][2])*(c[2][0]-c[0][0])-(c[1][0]-c[0][0])*(c[2][2]-c[0][2])>0;for(const j of up?P_:[0,2,1,0,3,2]){mb.P.push(...c[j]);mb.N.push(0,1,0);mb.U.push(c[j][0]/s,c[j][2]/s)}}prev=cur}}
const over_=(map,f,extra={})=>lam({map,polygonOffset:true,polygonOffsetFactor:f,polygonOffsetUnits:f,...extra});
{const pave=MB(),road=MB(),paint=MB();
 for(const r of ROADS){for(const s of[-1,1])ribbon(pave,r.line,s>0?r.w/2-.1:-r.w/2-1.6,s>0?r.w/2+1.6:-r.w/2+.1,.012,3);ribbon(road,r.line,-r.w/2,r.w/2,.022,5);
  if(r.w>5){let d=0;for(let i=1;i<r.line.length;i++){d+=Math.hypot(r.line[i][0]-r.line[i-1][0],r.line[i][1]-r.line[i-1][1]);if(d%6<2.6&&rnd()<.93&&!ROADS.some(o=>o!==r&&o.line.some(p=>Math.hypot(p[0]-r.line[i][0],p[1]-r.line[i][1])<o.w/2+1)))ribbon(paint,[r.line[i-1],r.line[i]],-.12,.12,.032,1)}}}
 pave.mesh(over_(pavementT,-1));road.mesh(over_(asphaltT,-3));paint.mesh(M.paint)}
// duckboards on the trench floors
{const mb=MB();for(const[x0,x1,z0,z1]of ground2)mb.quad([x0,FL+.02,z0],[x1,FL+.02,z0],[x1,FL+.02,z1],[x0,FL+.02,z1],[0,1,0],x0/2,z0/2,x1/2,z1/2);mb.mesh(duckMat)}
// soot and blast burns
{const mb=MB();scorches.forEach(([x,z,r],i)=>{const y=.04+(i%12)*.0006;mb.quad([x-r,y,z-r],[x+r,y,z-r],[x+r,y,z+r],[x-r,y,z+r],[0,1,0],0,0,1,1)});const m=mb.mesh(M.crater);if(m)m.renderOrder=1}
// ---------- the city edge ----------
// uneven house fronts and broken walls right round the outside
{const mats=[M.brick,M.brick,M.plaster,M.conc,M.stone];
 const edge=(len,put)=>{for(let p=-len;p<len;){const w=Math.min(len-p,3+rnd()*6),h=rnd()<.15?1.8+rnd():3.5+rnd()*rnd()*8,inset=rnd()*1.1,m=mats[rnd()*5|0];put(p,p+w,h,inset,m);p+=w}};
 for(const s of[-1,1]){edge(HX,(a,b,h,i,m)=>{const z=s*(HZ-i*.6);slab(m,a,b,0,h,Math.min(z,s*(HZ+1)),Math.max(z,s*(HZ+1)));tops(m,'x',z,a,b,h,2);
    for(let y=1.6;y<h-1.2;y+=3)for(let x=a+1;x<b-1;x+=2.2)slab(M.dark,x-.45,x+.45,y,y+1.3,z-.04,z+.04,false);if(rnd()<.5)scatter((a+b)/2,z-s*1.6,2.5,35,.45)});
  edge(HZ,(a,b,h,i,m)=>{const x=s*(HX-i*.6);slab(m,Math.min(x,s*(HX+1)),Math.max(x,s*(HX+1)),0,h,a,b);tops(m,'z',x,a,b,h,2);
    for(let y=1.6;y<h-1.2;y+=3)for(let z=a+1;z<b-1;z+=2.2)slab(M.dark,x-.04,x+.04,y,y+1.3,z-.45,z+.45,false);if(rnd()<.5)scatter(x-s*1.6,(a+b)/2,2.5,35,.45)})}}
// distant shelled buildings beyond the wall
{const far=new THREE.MeshLambertMaterial({color:0x3d3833}),hole=new THREE.MeshLambertMaterial({color:0x1c1a18});for(let i=0;i<80;i++){const a=i/80*6.28+rnd()*.1,k=1.25+rnd()*.5,px=Math.cos(a)*(HX+28)*k,pz=Math.sin(a)*(HZ+28)*k,h=5+rnd()*14,w=5+rnd()*8,g=new THREE.Group();g.position.set(px,0,pz);g.rotation.y=Math.atan2(-px,-pz)+Math.PI;S.add(g);
 const part=(m,pw,ph,x,y,z)=>{const p=new THREE.Mesh(box(pw,ph,m==hole?.1:5),m);p.position.set(x,y,z);g.add(p)};part(far,w,h,0,h/2,0);part(far,w*.4,3*rnd()+1,-w*.3,h+.5,0);
 for(let y=2;y<h-1;y+=3)for(let x=-w/2+1.2;x<w/2-.8;x+=2.2)part(hole,.9,1.4,x,y,-2.52)}}
{const im=new THREE.InstancedMesh(box(1,1,1),M.conc,bits.length),o=new THREE.Object3D(),c=new THREE.Color(),cols=[0x9a5a45,0xb0aaa0,0x6e665c,0x80503c];
 bits.forEach(([x,y,z,w,h,d,ry,tilt],i)=>{o.position.set(x,y,z);o.scale.set(w,h,d);o.rotation.set(tilt*.6,ry,tilt);o.updateMatrix();im.setMatrixAt(i,o.matrix);im.setColorAt(i,c.setHex(cols[i%4]))});im.receiveShadow=true;S.add(im)}
// sandbags on top of each parapet: a few lumpy bags so it doesn't read as a plain box
{const sb=batch(M.sand,true);for(const[x,z,l,ry]of sandBits)for(let i=0;i<Math.round(l/.8);i++){const a=-l/2+.4+i*.8;if(rnd()<.85)sb.push(x+Math.cos(ry)*a,.66,z+(ry?a:0),.7,.2,.55,ry+(rnd()-.5)*.4)}sb.flush()}
[lad,rung,duck,posts,planks,wire,clods].forEach(b=>b.flush());
// ---------- merge the static pieces ----------
// one mesh per material per 24m square. The originals stay in `solids` for bullet hits
{const groups=new Map();for(const m of statics){m.updateMatrixWorld();const k=m.material.uuid+'|'+Math.floor(m.position.x/24)+'|'+Math.floor(m.position.z/24);(groups.get(k)||groups.set(k,[]).get(k)).push(m)}
 for(const list of groups.values()){const P=[],N=[],U=[];for(const m of list){const g=m.geometry.index?m.geometry.toNonIndexed():m.geometry.clone();g.applyMatrix4(m.matrixWorld);
    for(const v of g.attributes.position.array)P.push(v);for(const v of g.attributes.normal.array)N.push(v);for(const v of g.attributes.uv.array)U.push(v);g.dispose()}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(U,2));
  const o=new THREE.Mesh(g,list[0].material);o.castShadow=o.receiveShadow=true;S.add(o)}}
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
