// nav.js: Bot navigation: two walkable layers (surface and trench floor) joined by ladders, A* paths, and cover spots. Sight tests (los) are in map.js.
// Same grid as the terrain (CS metres a cell). Layer 0 = ground, bridges and shell holes; layer 1 = trench floors and fire steps.
const NX=TX,NZ=TZ,NN=NX*NZ;
const free=[new Uint8Array(NN),new Uint8Array(NN)],blk=[new Uint8Array(NN),new Uint8Array(NN)],H0=new Float32Array(NN),BR=new Uint8Array(NN),hOf=[H0,TH],coverSpots=[];
const cellOf=(x,z)=>ci(x)+cj(z)*NX;
// which layer a soldier is on: in a trench (not on a bridge over it) or on the surface
const layerOf=e=>e.pos.y<-.5&&(TY[cellOf(e.pos.x,e.pos.z)]==3||TY[cellOf(e.pos.x,e.pos.z)]==4)?1:0;
const isFree=(x,z,L)=>{const k=cellOf(x,z);return L===undefined?!!(free[0][k]||free[1][k]):!!free[L][k]};
// bridge decks make the trench cells under them walkable on the surface layer too
for(const b of boxes)if(b.deck)cells(b.min.x,b.max.x,b.min.z,b.max.z,k=>{if(TY[k]>=3)BR[k]=1});
for(let k=0;k<NN;k++)H0[k]=BR[k]?0:TH[k];
// solid things block the cells close to them, on the layer they stand in
for(const b of boxes){if(b.deck||b.max.y<=.4||b.min.y>1.6)continue;const L=b.min.y<-1?1:0;
 for(let j=cj(b.min.z-1);j<=cj(b.max.z+1);j++)for(let i=ci(b.min.x-1);i<=ci(b.max.x+1);i++){const x=ccx(i),z=ccz(j);
  if(Math.hypot(x-Math.max(b.min.x,Math.min(x,b.max.x)),z-Math.max(b.min.z,Math.min(z,b.max.z)))<.45)blk[L][i+j*NX]=1}}
// in a trench, the two cells beside a wall are too tight to walk
for(let j=1;j<NZ-1;j++)for(let i=1;i<NX-1;i++){const k=i+j*NX;if(TY[k]!=3&&TY[k]!=4)continue;for(const n of[k-1,k+1,k-NX,k+NX])if(TH[n]>TH[k]+.35)blk[1][k]=1}
for(let k=0;k<NN;k++){const t=TY[k],i=k%NX,j=(k/NX)|0,edge=i<2||j<2||i>NX-3||j>NZ-3;
 free[0][k]=!edge&&(t<3||t==5||BR[k])&&!blk[0][k]?1:0;free[1][k]=(t==3||t==4)&&!blk[1][k]?1:0}
// ladders join the trench floor to the ground above: [node, node] both ways
const links=new Map();
for(const l of ladders){const b=cellOf(l.bx,l.bz),t=cellOf(l.tx,l.tz);if(!free[1][b]||!free[0][t])continue;l.ok=true;
 (links.get(b+NN)||links.set(b+NN,[]).get(b+NN)).push(t);(links.get(t)||links.set(t,[]).get(t)).push(b)}
// cover spot = free cell right beside something at least waist high (surface), plus spots along every trench and on every fire step
for(let j=2;j<NZ-2;j+=2)for(let i=2;i<NX-2;i+=2){const k=i+j*NX;
 if(free[0][k]){const x=ccx(i),z=ccz(j);if(boxesNear(x-1,z-1,x+1,z+1).some(b=>b.max.y>=.9&&b.min.y<1&&b.min.y>-1&&Math.hypot(x-Math.max(b.min.x,Math.min(x,b.max.x)),z-Math.max(b.min.z,Math.min(z,b.max.z)))<1))coverSpots.push({x,z,L:0,y:0})}
 else if(free[1][k]&&(i/2%2==0&&j/2%2==0||TY[k]==4&&TH[k]==FS))coverSpots.push({x:ccx(i),z:ccz(j),L:1,y:TH[k],step:TY[k]==4&&TH[k]==FS})}
// true if the straight line between the points stays on walkable cells of one layer, with no step bigger than a stair
function walkLine(ax,az,bx,bz,L=0){const n=Math.ceil(Math.hypot(bx-ax,bz-az)/.3);let pk=-1;
 for(let i=1;i<=n;i++){const k=cellOf(ax+(bx-ax)*i/n,az+(bz-az)*i/n);if(!free[L][k])return false;if(pk>=0&&Math.abs(hOf[L][k]-hOf[L][pk])>.35)return false;pk=k}return true}
// scratch space for the search, reused (a stamp says whether a node was touched in this search)
const stamp=new Uint32Array(2*NN),gcost=new Float32Array(2*NN),from=new Int32Array(2*NN),doneAt=new Uint32Array(2*NN);let gen=0;
// A*; returns a list of {x,z,L}. ay = where the walker's feet are (so it knows its layer); bL = layer of the goal if it matters. A ladder shows up as two
// neighbouring points on different layers (the foot, then the top, or the other way).
function findPath(ax,az,bx,bz,extra,ay,bL){gen++;const sc=cellOf(ax,az),gc=cellOf(bx,bz),gx=gc%NX,gz=(gc/NX)|0,sL=ay!==undefined?(ay<-.5&&(TY[sc]==3||TY[sc]==4)?1:0):(!free[0][sc]&&free[1][sc]?1:0),s=sc+sL*NN;
 const heap=[[0,s]];stamp[s]=gen;gcost[s]=0;from[s]=-1;
 const push=n=>{let i=heap.push(n)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=n[0])break;heap[i]=heap[p];i=p}heap[i]=n};
 const pop=()=>{const top=heap[0],n=heap.pop();if(heap.length){let i=0;for(;;){let c=i*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=n[0])break;heap[i]=heap[c];i=c}heap[i]=n}return top};
 const relax=(c,n,step)=>{const v=gcost[c]+step+(extra?extra[n%NN]:0);if(stamp[n]!==gen||v<gcost[n]){stamp[n]=gen;gcost[n]=v;from[n]=c;const nc=n%NN,hx=Math.abs(nc%NX-gx),hz=Math.abs(((nc/NX)|0)-gz);push([v+Math.max(hx,hz)+.414*Math.min(hx,hz),n])}};
 let goal=-1,steps=0;
 while(heap.length&&steps++<90000){const c=pop()[1];if(doneAt[c]===gen)continue;doneAt[c]=gen;const cc=c%NN,L=(c/NN)|0;
  if(cc===gc&&(bL===undefined||bL===L)){goal=c;break}
  const cx=cc%NX,cz=(cc/NX)|0,hh=hOf[L],fr=free[L];
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){if(!dx&&!dz)continue;const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=NX||z>=NZ)continue;const nc=x+z*NX,n=nc+L*NN;
   // someone already standing in a cell marked too tight may step out through its neighbours (only right by the start)
   const out=!fr[cc]&&Math.abs(cx-sc%NX)<3&&Math.abs(cz-((sc/NX)|0))<3;
   if(doneAt[n]===gen||(!fr[nc]&&nc!==gc&&!out)||Math.abs(hh[nc]-hh[cc])>.35)continue;
   if(dx&&dz&&!out){const a=x+cz*NX,b=cx+z*NX;if(!fr[a]||!fr[b]||Math.abs(hh[a]-hh[cc])>.35||Math.abs(hh[b]-hh[cc])>.35)continue}
   relax(c,n,dx&&dz?1.414:1)}
  const lk=links.get(c);if(lk)for(const t of lk){const n=L==1?t:t+NN;if(doneAt[n]!==gen)relax(c,n,16)}}
 if(goal<0)return[{x:bx,z:bz,L:sL}];const path=[];for(let c=goal;c!==s;c=from[c]){const cc=c%NN;path.push({x:ccx(cc%NX),z:ccz((cc/NX)|0),L:(c/NN)|0})}
 return pull(ax,az,path.reverse(),sL)}
// string pulling: from each point, jump straight to the furthest later point on the same layer that can be walked to directly.
// The first point after a ladder is always kept, so walkers head for the ladder itself.
function pull(ax,az,path,sL){const out=[];let cx=ax,cz=az,L=sL,i=0;
 while(i<path.length){if(path[i].L!==L){out.push(path[i]);cx=path[i].x;cz=path[i].z;L=path[i].L;i++;continue}
  let lim=i;while(lim+1<path.length&&path[lim+1].L===L)lim++;let j=Math.min(lim,i+60);while(j>i&&!walkLine(cx,cz,path[j].x,path[j].z,L))j--;
  out.push(path[j]);cx=path[j].x;cz=path[j].z;i=j+1}
 return out}
