// squad.js: Team brain: shared enemy sightings, carrying out the plan's routes and jobs, helping out, German plan changes, and the radio feed.
// The plan (plays.js) is a plan, not a script: bots fight, detour, help each other and then pick their job back up.
const SQ={};
const newSquad=()=>({contacts:new Map(),danger:new Float32Array(NN),streak:0,changed:0,age:0,helpT:0,said:{},tick:0});
function resetSquads(){for(const t in TEAMS)SQ[t]=newSquad();radioClear()}
// ---------- map knowledge ----------
// "forward" is toward the enemy; left/right are as seen by a team facing that way
const fwdOf=team=>-Math.sign(baseZ(team));
const LANE=33,laneX=(team,lane)=>lane*LANE*fwdOf(team); // lane: 1 left, 0 centre, -1 right
function areaName(team,p){const f=fwdOf(team),s=p.x*f,d=p.z*f;
 if(Math.abs(p.x)<12&&Math.abs(p.z)<12)return'the crossroads';
 return(s>16?'left side':s<-16?'right side':'centre')+(d>16?', their end':d<-16?', our end':'')}
// nearest walkable point
function openSpot(x,z){x=Math.max(-HX+3,Math.min(HX-3,x));z=Math.max(-HZ+3,Math.min(HZ-3,z));if(free[0][cellOf(x,z)])return{x,z};
 for(let r=.6;r<9;r+=.6)for(let a=0;a<12;a++){const px=x+Math.cos(a*.5236)*r,pz=z+Math.sin(a*.5236)*r;if(free[0][cellOf(px,pz)])return{x:px,z:pz}}return{x,z}}
// extra path cost for one bot: where teammates have been dying, and where teammates are right now (so they take different ways)
const pathCost=new Float32Array(NN);
function stampCost(grid,x,z,r,v){for(let i=ci(x-r);i<=ci(x+r);i++)for(let j=cj(z-r);j<=cj(z+r);j++){const k=1-Math.hypot(ccx(i)-x,ccz(j)-z)/r;if(k>0)grid[i+j*NX]+=v*k}}
// shortest route first, safety only a nudge: a cell never costs more than 1.12x normal because of danger (1.15x with teammates in the way),
// so a safer way is only taken when it is just a little longer. spread=false leaves teammates out (the map's lines)
function costFor(b,spread=true){const q=SQ[b.team];if(!q)return null;pathCost.set(q.danger);
 for(let i=0;i<pathCost.length;i++)if(pathCost[i]>.12)pathCost[i]=.12;
 if(spread)for(const o of ALL){if(o===b||o.team!=b.team||!o.alive)continue;stampCost(pathCost,o.pos.x,o.pos.z,3.5,.08);if(o.dest)stampCost(pathCost,o.dest.x,o.dest.z,3.5,.05)}
 for(let i=0;i<pathCost.length;i++)if(pathCost[i]>.15)pathCost[i]=.15;
 return pathCost}
// ---------- the route line, shared by the bot and the map ----------
// from where a soldier is now: straight to the next route point when it can be walked to, otherwise round whatever is in the way,
// then the rest of the route. Bots walk exactly this and the plan map draws exactly this, so the line is the path taken
const lineState=new Map();
function routeTail(e,r){const pts=routeLine(r,e.team),now=performance.now()/1000;let s=lineState.get(e);
 if(!s||s.r!==r||!e.alive){s={r,seg:null,ni:-1,tail:pts.slice(1),t:0};lineState.set(e,s)}
 if(!e.alive||pts.length<2)return s;
 const p=e.pos,last=pts.length-2;
 // progress along the route is the segment you are nearest to, and it only moves forward, so you are never sent back for a point you cut past
 const sd=(a,b)=>{const dx=b.x-a.x,dz=b.z-a.z,l=dx*dx+dz*dz||1,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.z-a.z)*dz)/l));return Math.hypot(a.x+dx*t-p.x,a.z+dz*t-p.z)};
 if(s.seg==null){let bd=1e9;for(let k=0;k<=last;k++){const d=sd(pts[k],pts[k+1]);if(d<bd){bd=d;s.seg=k}}}
 else{let bd=sd(pts[s.seg],pts[s.seg+1]);for(let k=s.seg+1;k<=Math.min(last,s.seg+3);k++){const d=sd(pts[k],pts[k+1]);if(d<bd-.5){bd=d;s.seg=k}}}
 // reaching a point counts it as done, or a route that doubles back would have you pacing to and fro at the corner
 if(s.seg<last&&Math.hypot(pts[s.seg+1].x-p.x,pts[s.seg+1].z-p.z)<3)s.seg++;const ni=s.seg+1;
 if(now>=s.t||s.ni!==ni||!s.tail.length){s.t=now+.8+Math.random()*.4;s.ni=ni;const w=pts[ni];
  s.tail=(w.L===undefined&&walkLine(p.x,p.z,w.x,w.z,layerOf(e))?[w]:findPath(p.x,p.z,w.x,w.z,costFor(e,false),e.pos.y,w.L)).concat(pts.slice(ni+1))}
 while(s.tail.length>1&&(Math.hypot(s.tail[0].x-p.x,s.tail[0].z-p.z)<.8||Math.hypot(s.tail[1].x-p.x,s.tail[1].z-p.z)<3.5&&(s.tail[1].L===undefined||s.tail[1].L===layerOf(e))&&walkLine(p.x,p.z,s.tail[1].x,s.tail[1].z,layerOf(e))))s.tail.shift();
 return s}
// the point a set distance ahead along [here, ...tail]
function along(p,tail,dist){let ax=p.x,az=p.z;for(const q of tail){const l=Math.hypot(q.x-ax,q.z-az);if(l>=dist){const k=dist/l;return{x:ax+(q.x-ax)*k,z:az+(q.z-az)*k}}dist-=l;ax=q.x;az=q.z}return{x:ax,z:az}}
// how crowded a spot is: distance to the nearest teammate (or where a teammate is headed)
function room(b,x,z){let m=30;for(const o of ALL){if(o===b||o.team!=b.team||!o.alive)continue;m=Math.min(m,Math.hypot(o.pos.x-x,o.pos.z-z));const d=o.dest||o.order?.spot;if(d)m=Math.min(m,Math.hypot(d.x-x,d.z-z))}return m}
// a place to shoot at a point from: hidden when crouched, can see it standing, not next to a teammate
function firingSpot(b,at,min,max,side){const c=[];for(const s of coverSpots){const d=Math.hypot(s.x-at.x,s.z-at.z);if(d<min||d>max)continue;
  const walk=Math.hypot(s.x-b.pos.x,s.z-b.pos.z);if(walk>45)continue;const crowd=room(b,s.x,s.z);if(crowd<6)continue;
  c.push({s,v:Math.min(crowd,16)-walk*.5-((s.L||0)!==layerOf(b)?14:0)+(side?Math.max(-12,Math.min(12,(s.x-at.x)*side*.6)):0)+Math.random()*4})}
 c.sort((a,z)=>z.v-a.v);let fallback=null;
 for(let i=0;i<c.length&&i<40;i++){const s=c[i].s;if(!los(s.x,(s.y||0)+CFG.eye.stand,s.z,at.x,1.2,at.z))continue;if(!los(s.x,(s.y||0)+.95,s.z,at.x,1.4,at.z))return s;fallback=fallback||s}
 return fallback}
// ---------- radio ----------
const radioLog=[];let radioGap=0;
function radioClear(){radioLog.length=0;radioGap=0;radioDraw()}
function radioDraw(){const el=$('radiolog');if(!el)return;
 el.innerHTML='<div>'+radioLog.map(m=>`<p${m.t<4?' class="old"':''}${m.hot?' data-hot':''}><em>${m.who}</em> ${m.text}</p>`).join('')+'</div>'}
// only your own team's radio is shown. key + every = don't repeat the same kind of message too often
function say(b,text,key,every=8,hot=false){const q=SQ[b.team];if(!q||b.team!=P.team)return;
 if(!hot&&(!P.alive||b.pos.distanceTo(P.pos)>25||radioGap>0))return;
 if(key){if(q.said[key]>q.age)return;q.said[key]=q.age+every}
 if(!hot)radioGap=2;radioLog.push({who:b.name,text,t:14,hot});if(radioLog.length>6)radioLog.shift();radioDraw();if(typeof chatArrived=='function')chatArrived()}
// ---------- shared sightings ----------
function report(b,enemy,pos,seen){const q=SQ[b.team];if(!q||!enemy.alive)return;const old=q.contacts.get(enemy),fresh=!old||old.t>6;
 if(!seen&&old&&old.seen&&old.t<3)return;
 q.contacts.set(enemy,{x:pos.x,z:pos.z,t:0,seen});}
// where most of the known enemies are, newest sightings counting most
function enemyFocus(q){let best=null,bs=0;for(const c of q.contacts.values()){let v=0;for(const o of q.contacts.values())if(Math.hypot(o.x-c.x,o.z-c.z)<16)v+=1-o.t/20;if(v>bs){bs=v;best=c}}return best&&{x:best.x,z:best.z}}
// ---------- carrying out the plan ----------
const squadBots=team=>BOTS.filter(b=>b.team==team&&b.alive);
const playAim=team=>{const[x,z]=TAC[team].play.aim,s=team=='us'?1:-1;return{x:x*s,z:z*s}};
// the point this team is working toward: the enemy if known, otherwise what the plan is aimed at
const objective=team=>enemyFocus(SQ[team])||openSpot(playAim(team).x,playAim(team).z);
const lotAt=p=>lots.findIndex(([a,b,c,d])=>p.x>a&&p.x<b&&p.z>c&&p.z<d);
const upstairsOf=i=>houses.find(h=>lotAt(h.route[0])==i);
// the drawn line cut into short legs
function legs(line){const out=[];for(let i=1;i<line.length;i++){const a=line[i-1],c=line[i],n=Math.ceil(Math.hypot(c.x-a.x,c.z-a.z)/9);for(let k=1;k<=n;k++)out.push(openSpot(a.x+(c.x-a.x)*k/n,a.z+(c.z-a.z)*k/n))}
 return out.length?out:[line[0]]}
// a fresh order from the current plan. Joining part way along picks the nearest stretch of the line
function takeOrder(b){const tac=TAC[b.team],r=tac.route.get(b),line=routeLine(r,b.team),path=legs(line);let i=0,bd=1e9;
 path.forEach((p,k)=>{const d=Math.hypot(p.x-b.pos.x,p.z-b.pos.z);if(d<bd){bd=d;i=k}});
 const end=path[path.length-1];
 b.order={tac,job:r.job,path,i,end,done:false,spot:null,hold:0,help:null,house:r.job=='reticle'?lotAt(end):-1,idle:0};b.dest=null;b.cover=null;b.wait=rand(0,.2)}
// make sure the order matches the current plan (a new plan takes effect at once)
function checkOrder(b){if(!b.order||b.order.tac!==TAC[b.team])takeOrder(b)}
// walk to a spot, cover to cover when there is danger. Returns null once there
function travel(b,spot,dt,near=1.8){const left=Math.hypot(spot.x-b.pos.x,spot.z-b.pos.z);if(left<near){b.dest=null;return null}
 if(!b.dest){if(b.wait>0){b.wait-=dt;return{dir:null,stance:'crouch'}}setDest(b,(b.threat&&left>12&&nextHop(b,spot,b.threat))||spot)}
 else if(!b.threat&&Math.hypot(b.dest.x-spot.x,b.dest.z-spot.z)>4)setDest(b,spot);
 const dir=follow(b,dt);if(!dir)b.wait=b.threat?rand(.15,.5)/nerveOf(b):0;return{dir,sprint:!!dir&&(left>10||!!b.threat),stance:'crouch'}}
// go to a spot, stay a while, then pick another
function roam(b,dt,pick,lo,hi){const o=b.order;if(!o.spot){o.spot=pick();o.hold=rand(lo,hi);b.dest=null}
 const m=travel(b,o.spot,dt);if(m)return m;o.hold-=dt;if(o.hold<=0)o.spot=null;return{dir:null,stance:'crouch'}}
// the attacker a support soldier sticks with (the player counts)
function attackerFor(b){let best=null,bd=1e9;for(const[e,r]of b.order.tac.route){if(r.job!='gun'||!e.alive||e===b)continue;const p=routeLine(r,b.team),end=p[p.length-1],d=Math.hypot(end.x-b.order.end.x,end.z-b.order.end.z);if(d<bd){bd=d;best=e}}return best}
// cover a little behind a teammate, with a view of the enemy
function behind(b,m,at){const f=fwdOf(b.team);let best=null,bs=-1e9;for(const s of coverSpots){const d=Math.hypot(s.x-m.pos.x,s.z-m.pos.z);if(d<3.5||d>11||(s.z-m.pos.z)*f>2||room(b,s.x,s.z)<3)continue;
  const v=-d-((s.L||0)!==layerOf(b)?10:0)+(los(s.x,(s.y||0)+CFG.eye.stand,s.z,at.x,1.2,at.z)?8:0)+Math.random()*3;if(v>bs){bs=v;best=s}}
 return best||openSpot(m.pos.x,m.pos.z-f*5)}
// ground-floor and upstairs window positions of a building, each with the way it faces
function windowsOf(i,up){const[x0,x1,z0,z1]=lots[i],cx=(x0+x1)/2,cz=(z0+z1)/2,w=x1-x0,d=z1-z0,h=upstairsOf(i),front=h?h.front:Math.sign(-cz)||1,fz=cz+front*(d/2-.75);
 const list=up?[[cx-w*.28,fz,0,front],[cx+w*.2,fz,0,front],[x1-.75,cz-d*.18,1,0],[x1-.75,cz+d*.22,1,0]]
  :[[cx-w*.31,fz,0,front],[cx+w*.31,fz,0,front],[x0+.75,cz+front*.8,-1,0]];
 return list.map(([x,z,nx,nz])=>({x,z,nx,nz}))}
// the window that best faces a point
function windowFor(i,up,at){const[x0,x1,z0,z1]=lots[i],dx=at.x-(x0+x1)/2,dz=at.z-(z0+z1)/2,l=Math.hypot(dx,dz)||1;let best=null,bs=-1e9;
 for(const w of windowsOf(i,up)){const v=(w.nx*dx+w.nz*dz)/l+Math.random()*.5;if(v>bs){bs=v;best=w}}return best}
const seesFrom=(i,at)=>[false,!!upstairsOf(i)].some((up,k)=>(k==0||up)&&windowsOf(i,up).some(w=>los(w.x,up?4.8:CFG.eye.stand,w.z,at.x,1.2,at.z)));
// no view of the fight from here: is there a better building that nobody else is using?
function betterHouse(b,at){const o=b.order;let best=-1,bd=1e9;lots.forEach(([x0,x1,z0,z1],i)=>{if(i==o.house||squadBots(b.team).some(m=>m!==b&&m.order&&m.order.house==i))return;
  const x=(x0+x1)/2,z=(z0+z1)/2,d=Math.hypot(x-b.pos.x,z-b.pos.z),r=Math.hypot(x-at.x,z-at.z);if(d<bd&&d<40&&r<45&&seesFrom(i,at)){bd=d;best=i}});return best}
function longRange(b,dt){const o=b.order,at=objective(b.team);if(o.house<0)return roam(b,dt,()=>firingSpot(b,at,20,45)||o.end,8,14);
 o.idle=b.target?0:o.idle+dt;
 if(o.idle>14){o.idle=0;if(enemyFocus(SQ[b.team])&&!seesFrom(o.house,at)){const n=betterHouse(b,at);if(n>=0){o.house=n;o.spot=null}}}
 if(b.perch)return{dir:null,stance:'stand'}; // perchStep (bots.js) does the climbing and the windows
 const h=upstairsOf(o.house),inside=lotAt(b.pos)==o.house;
 if(h&&inside){b.perch={h,i:0,down:false,t:0,win:null,winT:0};setDest(b,h.route[0]);return{dir:null,stance:'stand'}}
 if(!o.spot){o.spot=snapFree(windowFor(o.house,false,at));o.hold=rand(6,11);b.dest=null}
 const m=travel(b,o.spot,dt,.8);if(m)return m;o.hold-=dt;if(o.hold<=0)o.spot=null;return{dir:null,stance:'stand'}}
// how far from their post each job may wander (gun, wall, reticle, shield)
const LEASH={gun:12,wall:10,reticle:8,shield:15};
const leash=(b,s)=>{const e=b.order.end,L=LEASH[b.order.job]||12,d=Math.hypot(s.x-e.x,s.z-e.z);return d<=L?s:openSpot(e.x+(s.x-e.x)*L/d,e.z+(s.z-e.z)*L/d)};
// returns {dir, sprint, stance} for a bot with nothing more urgent to do
function orderStep(b,dt){b.tailNext=null;checkOrder(b);const o=b.order,team=b.team;
 if(o.help){o.help.t-=dt;if(!o.help.spot)o.help.spot=leash(b,firingSpot(b,o.help.at,8,32,Math.sign(b.pos.x-o.help.at.x)||1)||openSpot(o.help.at.x,o.help.at.z-fwdOf(team)*8));
  const m=travel(b,o.help.spot,dt);if(!m)o.help.t=Math.min(o.help.t,4);if(o.help.t<=0){takeOrder(b);return{dir:null,stance:'crouch'}}return m||{dir:null,stance:'crouch'}}
 // (an attacker who has only just respawned, far back, is left to catch up on their own)
 let mate=o.job=='wall'?attackerFor(b):null;if(mate&&mate.pos.distanceTo(b.pos)>26&&(b.pos.z-mate.pos.z)*fwdOf(team)>0)mate=null;
 if(!o.done){const near=o.job=='reticle'?1:2.2,left=Math.hypot(o.end.x-b.pos.x,o.end.z-b.pos.z);
  let slow=false;
  // support doesn't run off ahead of its attacker (eases off rather than freezing), and goes straight to them once they are past
  if(mate){const gap=mate.pos.distanceTo(b.pos),ahead=(b.pos.z-mate.pos.z)*fwdOf(team);
   if(gap>20&&ahead>10)return{dir:null,stance:'crouch'};if(gap>14&&ahead>6)slow=true;if(gap>16&&ahead<-8){o.done=true;b.dest=null;return{dir:null,stance:'crouch'}}}
  if(left<near){o.done=true;b.dest=null;return{dir:null,stance:'stand'}}
  const s=routeTail(b,o.tac.route.get(b)||{pts:[[o.end.x,o.end.z]],job:o.job});
  // under fire: bound cover to cover toward a point further along the line
  if(b.threat){const m=travel(b,along(b.pos,s.tail,14),dt);if(m)return m;return{dir:null,stance:'crouch'}}
  b.dest=null;b.tailNext=s.tail.slice(0,3);if(b.wait>0){b.wait-=dt;return{dir:null,stance:'crouch'}}
  // walk the drawn line, steering at a point a little ahead so corners are rounded like the line on the map
  let c=along(b.pos,s.tail,2.4);if(!walkLine(b.pos.x,b.pos.z,c.x,c.z,layerOf(b)))c=s.tail[0]||o.end;
  const dx=c.x-b.pos.x,dz=c.z-b.pos.z,l=Math.hypot(dx,dz)||1;return{dir:{x:dx/l,z:dz/l},sprint:!slow&&left>10,stance:'crouch'}}
 if(o.job=='reticle')return longRange(b,dt);
 // support: keep cover just behind the attacker
 if(mate){if(o.spot&&Math.hypot(o.spot.x-mate.pos.x,o.spot.z-mate.pos.z)>12)o.spot=null;return roam(b,dt,()=>leash(b,behind(b,mate,objective(team))),3,6)}
 // attacker: keep pressing, onto known enemies or through the target area
 if(o.job=='gun'){const q=SQ[team],f=enemyFocus(q);
  if(o.push){o.push-=dt;if(o.push>0)return{dir:null,stance:'crouch'};o.push=0}
  else if(!o.spot&&f&&q.age-(b.pushAt??-99)>14&&Math.hypot(f.x-b.pos.x,f.z-b.pos.z)<60){b.pushAt=q.age;o.push=1.5;callCover(b,f);say(b,b.pushLines?b.pushLines[Math.random()*b.pushLines.length|0]:"I'm pushing, cover me",'push',8);return{dir:null,stance:'crouch'}}}
 if(o.job=='gun')return roam(b,dt,()=>{const f=enemyFocus(SQ[team]);if(f)return leash(b,firingSpot(b,f,5,18)||openSpot(f.x,f.z));const a=playAim(team);return leash(b,openSpot(a.x+rand(-12,12),a.z+rand(-6,14)*fwdOf(team)))},1.5,4);
 // guard (and support with nobody left to support): hold cover near the end of the line
 return roam(b,dt,()=>{const c0=coverSpots.filter(s=>Math.hypot(s.x-o.end.x,s.z-o.end.z)<7&&room(b,s.x,s.z)>3),c1=c0.filter(s=>s.L===layerOf(b)),c=c1.length?c1:c0;return c[Math.random()*c.length|0]||o.end},7,13)}
// ---------- helping out ----------
// someone is in trouble: the nearest free teammate moves to get an angle on the shooter
function callHelp(v,from){const q=SQ[v.team];if(!q)return;const pos={x:from.pos.x,z:from.pos.z};
 if(!v.isPlayer)report(v,from,pos,false);else q.contacts.set(from,{...pos,t:0,seen:true});
 if(q.helpT>0)return;
 const h=squadBots(v.team).filter(o=>o!==v&&!o.target&&o.hurtT<=0&&!o.cmd&&!o.cvr&&!TAC[o.team].regroup&&o.order&&!o.order.help&&o.pos.distanceTo(v.pos)<45).sort((a,b)=>a.pos.distanceTo(v.pos)-b.pos.distanceTo(v.pos))[0];
 if(!h)return;q.helpT=6;
 h.order.help={at:pos,t:12,spot:null};h.order.spot=null;h.dest=null;h.cover=null;h.wait=0;}
function squadDeath(v,from){const q=SQ[v.team],e=SQ[from.team];if(!q||!e)return;
 stampCost(q.danger,v.pos.x,v.pos.z,7,5);
 // mood: the killer is fired up, mates who saw it nearby are shaken (the careful ones most)
 if(!from.isPlayer)from.mood=Math.min(.5,(from.mood||0)+.2);
 for(const o of squadBots(v.team))if(o!==v&&o.pos.distanceTo(v.pos)<22)o.mood=Math.max(-.5,(o.mood||0)-.18*(1.6-(o.nerve||1)*.6));
 q.contacts.delete(v);e.contacts.delete(v);
 const mate=squadBots(v.team).filter(o=>o!==v).sort((a,b)=>a.pos.distanceTo(v.pos)-b.pos.distanceTo(v.pos))[0];
 if(mate)report(mate,from,from.pos,false);
 cmdDeath(v);v.order=null;q.streak++;e.streak=0}
// the German #1 keeps a plan until it is clearly failing: 4 deaths with nothing to show for it, and at most one change per 45s
// (your team's plan only changes when you change it)
function enemyLeader(team){const q=SQ[team];if(team==P.team||q.streak<4||q.age-q.changed<45||!BOTS.some(b=>b.team==team&&b.rank==1&&b.alive))return;
 q.streak=0;q.changed=q.age;setPlay(team,(TAC[team].i+1+(Math.random()*(PLAYS.length-1)|0))%PLAYS.length)}
function squadUpdate(dt){radioGap-=dt;let redraw=false;
 for(let i=radioLog.length-1;i>=0;i--){const m=radioLog[i],was=m.t<4;m.t-=dt;if(m.t<=0){radioLog.splice(i,1);redraw=true}else if(!was&&m.t<4)redraw=true}
 for(const team in TEAMS){const q=SQ[team];q.age+=dt;q.helpT-=dt;
  for(const[e,c]of q.contacts){c.t+=dt;if(c.t>18||!e.alive)q.contacts.delete(e)}
  q.tick+=dt;if(q.tick>1){const k=Math.exp(-q.tick/30);for(let i=0;i<q.danger.length;i++)q.danger[i]*=k;q.tick=0}
  enemyLeader(team);botOrders(team)}
 if(redraw)radioDraw();if(typeof cmdSync=='function')cmdSync();if(typeof planUpdate=='function')planUpdate(dt)}
resetSquads();
