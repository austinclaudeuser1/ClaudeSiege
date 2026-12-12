// tactics-ui.js: The top-right box: plan view (playbook map) or team chat, the swap-view button and the next-plan button.
let tacView='plan',unread=false;
const planCv=$('plancv');
// job symbols, drawn centred on 0,0 in a box about 2 units across
function jobIcon(g,job){g.fillStyle=g.strokeStyle='#fff';g.lineWidth=.22;
 if(job=='gun'){g.beginPath();[[-1,-.65],[1,-.65],[1,-.1],[.05,-.1],[-.1,.15],[-.35,.15],[-.45,.75],[-.95,.75],[-.7,-.1],[-1,-.1]].forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.fill()}
 else if(job=='wall'){for(let r=0;r<3;r++)for(let x=-1-(r%2)*.45;x<1;x+=.9){const a=Math.max(-1,x),b=Math.min(1,x+.74);if(b-a>.1)g.fillRect(a,-.8+r*.58,b-a,.44)}}
 else if(job=='reticle'){g.beginPath();g.arc(0,0,.68,0,7);g.moveTo(-1.1,0);g.lineTo(-.25,0);g.moveTo(1.1,0);g.lineTo(.25,0);g.moveTo(0,-1.1);g.lineTo(0,-.25);g.moveTo(0,1.1);g.lineTo(0,.25);g.stroke()}
 else{g.beginPath();g.moveTo(-.85,-.8);g.quadraticCurveTo(0,-1.15,.85,-.8);g.quadraticCurveTo(.85,.45,0,1);g.quadraticCurveTo(-.85,.45,-.85,-.8);g.fill()}}
// each soldier's live line. The safe way round (shortest, avoiding where teammates have died) is worked out about once a second,
// then resampled to a fixed number of points that glide toward it every frame, so the line flows instead of jumping
const NS=22,live=new Map();let planDt=0,planAcc=0;
function resample(poly,n){const c=[0];let L=0;for(let i=1;i<poly.length;i++){L+=Math.hypot(poly[i].x-poly[i-1].x,poly[i].z-poly[i-1].z);c.push(L)}
 const out=[];let j=1;for(let k=0;k<n;k++){const d=L*k/(n-1);while(j<poly.length-1&&c[j]<d)j++;const a=poly[j-1],b=poly[j],t=Math.max(0,Math.min(1,(d-c[j-1])/((c[j]-c[j-1])||1)));out.push({x:a.x+(b.x-a.x)*t,z:a.z+(b.z-a.z)*t})}return out}
function liveLine(e,r){const pts=routeLine(r,e.team),end=pts[pts.length-1];let s=live.get(e);
 if(!s||s.r!==r||s.alive!==e.alive){s={r,alive:e.alive,seg:null,tail:[],t:0,sm:null};live.set(e,s)}
 if(!e.alive)return pts; // waiting to respawn: the plain route
 const p={x:e.pos.x,z:e.pos.z};
 // progress along the route is the segment you are nearest to, and it only ever moves forward, so the line never sends you back for a point you cut past
 const sd=(a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l));return Math.hypot(a.x+dx*t-p.x,a.z+dz*t-p.z)},last=pts.length-2;
 if(s.seg==null){let bd=1e9;for(let k=0;k<=last;k++){const d=sd(pts[k],pts[k+1]);if(d<bd){bd=d;s.seg=k}}}
 else{let bd=sd(pts[s.seg],pts[s.seg+1]);for(let k=s.seg+1;k<=Math.min(last,s.seg+3);k++){const d=sd(pts[k],pts[k+1]);if(d<bd-.5){bd=d;s.seg=k}}}
 let ni=s.seg+1;if(ni<pts.length-1&&Math.hypot(pts[ni].x-p.x,pts[ni].z-p.z)<3)ni++;
 s.t-=planDt;if(s.t<=0||!s.tail.length){s.t=.8+Math.random()*.4;const w=pts[ni];
  s.tail=(walkLine(p.x,p.z,w.x,w.z)?[w]:findPath(p.x,p.z,w.x,w.z,costFor(e,false))).concat(pts.slice(ni+1))}
 while(s.tail.length>1&&Math.hypot(s.tail[0].x-p.x,s.tail[0].z-p.z)<3)s.tail.shift();
 const tgt=resample([p,...s.tail],NS);
 if(!s.sm)s.sm=tgt.map(q=>({...q}));else{const k=Math.min(1,planDt*6);s.sm.forEach((q,i)=>{let dx=(tgt[i].x-q.x)*k,dz=(tgt[i].z-q.z)*k;const l=Math.hypot(dx,dz);if(l>.6){dx*=.6/l;dz*=.6/l}q.x+=dx;q.z+=dz})}
 s.sm[0]={x:p.x,z:p.z};s.sm[NS-1]={x:end.x,z:end.z};return s.sm}
function planUpdate(dt){planAcc+=dt;if(tacView!='plan'||over||planAcc<1/30)return;planDt=Math.min(planAcc,.1);planAcc=0;drawPlan()}
// the whole town, flat and plain, with your base at the bottom
function drawPlan(){const g=planCv.getContext?.('2d');if(!g)return;const css=planCv.clientWidth||160,size=Math.round(css*Math.min(devicePixelRatio||1,3));if(planCv.width!=size)planCv.width=planCv.height=size;
 const k=size/(H*2),X=x=>(H-x)*k,Y=z=>(H-z)*k,u=size/100;
 g.setTransform(1,0,0,1,0,0);g.clearRect(0,0,size,size);
 g.fillStyle='#5b6470';for(const[x0,x1,z0,z1]of lots)g.fillRect(X(x1),Y(z1),(x1-x0)*k,(z1-z0)*k);
 const mine=TAC[P.team];if(!mine||mine.regroup)return;
 // your route last so it sits on top
 const list=[...mine.route].sort((a,b)=>a[0].isPlayer-b[0].isPlayer);
 // the yellow advance lines go underneath, from each symbol to where that soldier finally holds
 for(const[e,r]of list){const ay=advLine(r,P.team).map(p=>[X(p.x),Y(p.z)]),m=ay.length-1;g.lineJoin=g.lineCap='round';g.strokeStyle=e.isPlayer?'#ffd23a':'#ffd23ac0';g.lineWidth=u*(e.isPlayer?1.5:1);
  g.beginPath();g.moveTo(...ay[0]);for(let i=1;i<m;i++){const[x,y]=ay[i],[nx,ny]=ay[i+1];g.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2)}g.lineTo(...ay[m]);g.stroke();
  g.save();g.translate(...ay[m]);g.fillStyle='#0e1116e6';g.strokeStyle='#ffd23a';g.lineWidth=u*.8;g.beginPath();g.arc(0,0,u*3.2,0,7);g.fill();g.stroke();g.scale(u*2.3,u*2.3);jobIcon(g,r.job);g.restore()}
 for(const[e,r]of list){const pts=(TAC[P.team].regroup?[]:liveLine(e,r)).map(p=>[X(p.x),Y(p.z)]),n=pts.length-1;
  g.lineJoin=g.lineCap='round';g.strokeStyle=e.isPlayer?'#fff':'#ffffffa8';g.lineWidth=u*(e.isPlayer?1.7:1);
  const off=!e.isPlayer&&e.alive&&!!(e.order?.help||e.cmd||e.cvr);g.setLineDash(off?[u*2,u*2]:[]);g.beginPath();g.moveTo(...pts[0]);for(let i=1;i<n;i++){const[x,y]=pts[i],[nx,ny]=pts[i+1];g.quadraticCurveTo(x,y,(x+nx)/2,(y+ny)/2)}g.lineTo(...pts[n]);g.stroke();g.setLineDash([]);
  g.fillStyle=e.isPlayer?'#35e06a':'#4fa3ff';g.beginPath();g.arc(...pts[0],u*(e.isPlayer?3:2.3),0,7);g.fill();if(off){g.strokeStyle='#ffb02e';g.lineWidth=u*.9;g.beginPath();g.arc(...pts[0],u*4,0,7);g.stroke()}
  // the symbol at the tip, on a dark disc so it reads over lines and buildings
  g.save();g.translate(...pts[n]);g.fillStyle='#0e1116e6';g.beginPath();g.arc(0,0,u*4.6,0,7);g.fill();g.scale(u*3.3,u*3.3);jobIcon(g,r.job);g.restore()}}
function showTac(){const plan=tacView=='plan';if(!plan)unread=false;$('plan').hidden=!plan;$('radio').hidden=plan;
 $('swapview').innerHTML=(plan?'CHAT':'PLAN')+'<span class="k"><br>('+keyName(KEYS.view)+')</span>'+(unread?'<i></i>':'');const re=!!TAC[P.team].regroup;$('nextplay').classList.toggle('hot',re);if(plan){$('planname').textContent=re?'REGROUP':TAC[P.team].play.name;drawPlan()}}
function chatArrived(){if(tacView=='plan'&&!unread){unread=true;showTac()}}
function toggleView(){tacView=tacView=='plan'?'chat':'plan';showTac()}
// only #1 can change the plan
function nextPlay(){if(P.rank!=1||over||!P.alive)return;newPlan(P,(TAC[P.team].i+1)%PLAYS.length);tacView='plan';showTac()}
// regroup clears the routes, so show the plan view with the swap button lit
function callRegroup(){if(!editing&&regroup(P)){tacView='plan';showTac()}}
const CMDS=['follow','cover','fall'];
// END / CANCEL appears under whichever command is active
function cmdSync(){CMDS.forEach((t,i)=>{const on=under(P,t).length>0;$('x'+(i+1)).style.visibility=on?'visible':'hidden';$('c'+(i+1)).classList.toggle('on',on)})}
const press=i=>{if(editing||over||!P.alive)return;command(CMDS[i],P);cmdSync()};
const stop=i=>{if(editing||over||!P.alive)return;endCmd(CMDS[i],P);cmdSync()};
// keyboard: pressing again ends or cancels. Follow adds another while someone else is free to join
function cmdKey(i){if(editing||over||!P.alive)return;const t=CMDS[i],mine=under(P,t);
 const more=t=='follow'&&matesOf(P).some(b=>!mine.includes(b)&&b.pos.distanceTo(P.pos)<=RANGE.follow);
 mine.length&&!more?stop(i):press(i)}
for(const[id,fn]of[['swapview',toggleView],['nextplay',nextPlay],['regroup',callRegroup],...CMDS.flatMap((t,i)=>[['c'+(i+1),()=>press(i)],['x'+(i+1),()=>stop(i)]])])$(id).addEventListener('pointerdown',e=>{if(editing)return;e.preventDefault();e.stopPropagation();fn()});
addEventListener('keydown',e=>{if(e.code==KEYS.view){if(editing)return;e.preventDefault();if(!e.repeat)toggleView()}else if(e.repeat||editing)return;else if(e.code==KEYS.next)nextPlay();else if(e.code==KEYS.regroup)callRegroup();else{const i=[KEYS.follow,KEYS.cover,KEYS.fall].indexOf(e.code);if(i>=0)cmdKey(i)}});
addEventListener('resize',()=>{if(tacView=='plan')drawPlan()});
showTac();cmdSync();keyHints();
