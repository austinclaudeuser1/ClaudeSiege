// nav.js: Bot navigation: walkable grid, A* paths, cover spots and a cheap line-of-sight test.
const NW=CFG.mapSize,blocked=new Uint8Array(NW*NW),coverSpots=[];
const cellOf=v=>Math.max(0,Math.min(NW-1,Math.floor(v+H)));
const isFree=(x,z)=>!blocked[cellOf(x)+cellOf(z)*NW];
for(const b of boxes){if(b.min.y>1.6||b.deck)continue;for(let i=cellOf(b.min.x-1);i<=cellOf(b.max.x+1);i++)for(let j=cellOf(b.min.z-1);j<=cellOf(b.max.z+1);j++){
 const x=i-H+.5,z=j-H+.5;if(Math.hypot(x-Math.max(b.min.x,Math.min(x,b.max.x)),z-Math.max(b.min.z,Math.min(z,b.max.z)))<.45)blocked[i+j*NW]=1}}
// trench floors are a lower level: soldiers only get in or out by a ladder (gate cells), and bridge decks are ground level over the top
const low=new Uint8Array(NW*NW),gate=new Uint8Array(NW*NW);
for(let i=0;i<NW;i++)for(let j=0;j<NW;j++)if(inTrench(i-H+.5,j-H+.5))low[i+j*NW]=1;
for(const[x0,x1,z0,z1]of decks)for(let i=cellOf(x0);i<=cellOf(x1);i++)for(let j=cellOf(z0);j<=cellOf(z1);j++){const x=i-H+.5,z=j-H+.5;if(x>x0&&x<x1&&z>z0&&z<z1)low[i+j*NW]=blocked[i+j*NW]=0}
for(const l of ladders){if(l.roof)continue;for(let i=cellOf(l.bx-2);i<=cellOf(l.bx+l.dx*(l.L+2)+2);i++)for(let j=cellOf(l.bz-2);j<=cellOf(l.bz+l.dz*(l.L+2)+2);j++){const x=i-H+.5,z=j-H+.5,u=(x-l.bx)*l.dx+(z-l.bz)*l.dz,s=-(x-l.bx)*l.dz+(z-l.bz)*l.dx;
 if(u>-.6&&u<l.L+1.6&&Math.abs(s)<.9){gate[i+j*NW]=1;if(u>-.2&&u<l.L+1&&Math.abs(s)<.55)blocked[i+j*NW]=0}}}
const isGround=(x,z)=>isFree(x,z)&&!low[cellOf(x)+cellOf(z)*NW];
// cover spot = free cell right beside something at least waist high
for(let i=2;i<NW-2;i++)for(let j=2;j<NW-2;j++){if(blocked[i+j*NW])continue;const x=i-H+.5,z=j-H+.5;
 if(boxes.some(b=>b.max.y>=.9&&b.min.y<1&&Math.hypot(x-Math.max(b.min.x,Math.min(x,b.max.x)),z-Math.max(b.min.z,Math.min(z,b.max.z)))<1))coverSpots.push({x,z})}
// true if nothing solid sits between the two points
function los(ax,ay,az,bx,by,bz){const hn=Math.ceil(Math.hypot(bx-ax,bz-az)/1.2);for(let i=1;i<hn;i++){const t=i/hn,y=ay+(by-ay)*t;if(y<hillAt(ax+(bx-ax)*t,az+(bz-az)*t,y))return false}
 const o=[ax,ay,az],d=[bx-ax,by-ay,bz-az],K3=['x','y','z'];
 for(const b of boxes){let t0=0,t1=1,hit=true;for(let k=0;k<3;k++){const lo=b.min[K3[k]],hi=b.max[K3[k]];
   if(Math.abs(d[k])<1e-9){if(o[k]<lo||o[k]>hi){hit=false;break}continue}
   let a=(lo-o[k])/d[k],c=(hi-o[k])/d[k];if(a>c){const s=a;a=c;c=s}if(a>t0)t0=a;if(c<t1)t1=c;if(t0>t1){hit=false;break}}
  if(hit)return false}return true}
function walkLine(ax,az,bx,bz){const n=Math.ceil(Math.hypot(bx-ax,bz-az)/.5);let pc=cellOf(ax)+cellOf(az)*NW;for(let i=1;i<=n;i++){const x=ax+(bx-ax)*i/n,z=az+(bz-az)*i/n;if(!isFree(x,z))return false;const c=cellOf(x)+cellOf(z)*NW;
 if(c!==pc){if(low[c]!=low[pc]&&!gate[c]&&!gate[pc])return false;pc=c}}return true}
// A* over the grid; returns a list of {x,z} waypoints
function findPath(ax,az,bx,bz,extra){const s=cellOf(ax)+cellOf(az)*NW,g=cellOf(bx)+cellOf(bz)*NW,gx=g%NW,gz=(g/NW)|0;
 const cost=new Float32Array(NW*NW).fill(1e9),from=new Int32Array(NW*NW).fill(-1),heap=[[0,s]];cost[s]=0;
 const push=n=>{let i=heap.push(n)-1;while(i){const p=(i-1)>>1;if(heap[p][0]<=n[0])break;heap[i]=heap[p];i=p}heap[i]=n};
 const pop=()=>{const top=heap[0],n=heap.pop();if(heap.length){let i=0;for(;;){let c=i*2+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=n[0])break;heap[i]=heap[c];i=c}heap[i]=n}return top};
 const done=new Uint8Array(NW*NW);
 while(heap.length){const c=pop()[1];if(c===g)break;if(done[c])continue;done[c]=1; /* each cell once, or rounding makes it redo the same ones */const cx=c%NW,cz=(c/NW)|0;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++){if(!dx&&!dz)continue;const x=cx+dx,z=cz+dz;if(x<0||z<0||x>=NW||z>=NW)continue;const n=x+z*NW;
   if(done[n]||(blocked[n]&&n!==g))continue;if(low[n]!=low[c]&&!gate[n]&&!gate[c])continue;if(dx&&dz&&(blocked[x+cz*NW]||blocked[cx+z*NW]||low[x+cz*NW]!=low[c]||low[cx+z*NW]!=low[c]))continue;const v=cost[c]+(dx&&dz?1.414:1)+(extra?extra[n]:0);
   if(v<cost[n]){cost[n]=v;from[n]=c;const hx=Math.abs(x-gx),hz=Math.abs(z-gz);push([v+Math.max(hx,hz)+.414*Math.min(hx,hz),n])}}}
 if(from[g]<0)return[{x:bx,z:bz}];const path=[];for(let c=g;c!==s;c=from[c])path.push({x:c%NW-H+.5,z:((c/NW)|0)-H+.5});return pull(ax,az,path.reverse())}
// string pulling: from each point, jump straight to the furthest later point that can be walked to directly
function pull(ax,az,path){const out=[];let cx=ax,cz=az,i=0;while(i<path.length){let j=Math.min(path.length-1,i+60);while(j>i&&!walkLine(cx,cz,path[j].x,path[j].z))j--;out.push(path[j]);cx=path[j].x;cz=path[j].z;i=j+1}return out}
