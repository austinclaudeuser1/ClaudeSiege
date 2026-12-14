// plays.js: The playbook (hand-drawn plans), team ranks, which soldier has which route, and turning waypoints into walkable lines.
// Waypoints are [x,z] written from the US side: US base is -z, and +x is the US team's LEFT. The Germans use them turned 180 degrees.
// Jobs: gun, wall, reticle, shield (see PLAN.md). "aim" is what the plan is attacking or watching; reticle ends must be able to see it.
const PLAYS=[
 {name:'RIGHT STRONGPOINT',aim:[0,0],routes:[
  {job:'reticle',pts:[[-20,-77],[-18,-58],[-20,-40],[-17,-11]]},
  {job:'reticle',pts:[[-40,-77],[-38,-58],[-37,-25],[-46,-11]]},
  {job:'gun',pts:[[-4,-77],[-5,-58],[-6,-35],[-7,-8],[-1,2]]},
  {job:'wall',pts:[[4,-77],[5,-58],[5,-30],[3,-9]]},
  {job:'shield',pts:[[14,-77],[10,-58],[10,-28]]}]},
 {name:'LEFT HOOK',aim:[15,6],routes:[
  {job:'gun',pts:[[24,-77],[30,-58],[40,-22],[38,-6],[26,6]]},
  {job:'gun',pts:[[34,-77],[40,-58],[33,-40],[33,-12],[24,12]]},
  {job:'wall',pts:[[10,-77],[22,-58],[28,-30],[24,-2]]},
  {job:'reticle',pts:[[2,-77],[8,-58],[10,-25],[16,-11]]},
  {job:'shield',pts:[[-10,-77],[-9,-58],[-8,-30]]}]},
 {name:'PINCER',aim:[0,6],routes:[
  {job:'gun',pts:[[22,-77],[28,-58],[32,-40],[33,-10],[22,8]]},
  {job:'gun',pts:[[-24,-77],[-32,-58],[-34,-30],[-33,-5],[-22,7]]},
  {job:'wall',pts:[[10,-77],[22,-58],[24,-24],[22,-4]]},
  {job:'reticle',pts:[[-10,-77],[-12,-58],[-16,-30],[-17,-11]]},
  {job:'shield',pts:[[1,-77],[0,-58],[0,-40]]}]},
 {name:'HAMMER',aim:[0,10],routes:[
  {job:'gun',pts:[[-2,-77],[-2,-58],[-4,-30],[-5,-6],[0,15]]},
  {job:'wall',pts:[[5,-77],[5,-58],[3,-28],[3,3]]},
  {job:'reticle',pts:[[12,-77],[10,-58],[12,-25],[16,-11]]},
  {job:'shield',pts:[[28,-77],[27,-58],[27,-24],[26,-5]]},
  {job:'shield',pts:[[-20,-77],[-22,-58],[-22,-24],[-22,-6]]}]},
 {name:'HOLD THE LINE',aim:[0,0],routes:[
  {job:'reticle',pts:[[-10,-77],[-12,-58],[-16,-30],[-17,-11]]},
  {job:'reticle',pts:[[10,-77],[10,-58],[12,-25],[16,-11]]},
  {job:'shield',pts:[[-30,-77],[-34,-62],[-30,-46]]},
  {job:'shield',pts:[[1,-77],[0,-58],[0,-47]]},
  {job:'gun',pts:[[24,-77],[33,-58],[36,-40],[34,-12]]}]}];
// ---------- stage 2: the advance ----------
// Yellow lines from the end of each white line to where that soldier finally holds: cover near the enemy spawn, or (reticle) the next
// building forward. Each point is one hop. Listed in the same order as the routes above. See PLAN.md stage 6.
const ADV=[
 [[[-18,-3],[-17,11]],[[-46,0],[-47,12]],[[-3,10],[-3,28],[-6,34]],[[2,10],[0,26],[-3,32]],[[8,2],[6,22]]],
 [[[34,0],[32,20],[30,40]],[[26,14],[22,30]],[[24,-2],[24,14],[20,30]],[[17,2],[17,12]],[[-5,0],[3,20]]],
 [[[28,14],[30,40]],[[-28,14],[-26,36]],[[22,6],[22,24],[20,32]],[[-18,-2],[-17,11]],[[2,0],[2,22]]],
 [[[-3,28],[-1,38],[3,48]],[[1,20],[-1,34]],[[17,2],[17,12]],[[27,4],[26,22]],[[-22,4],[-20,22]]],
 [[[-18,-3],[-17,11]],[[17,2],[17,12]],[[-36,-30],[-40,0],[-40,16]],[[1,8],[2,20]],[[38,0],[38,30]]]];
ADV.forEach((rs,i)=>rs.forEach((a,k)=>PLAYS[i].routes[k].adv=a));
// the walkable yellow line: from the end of the white line on through the hops
function advLine(route,team){const e=routeLine(route,team).at(-1),s=team=='us'?1:-1;return routeLine({job:route.job=='reticle'?'reticle':'wall',of:route.pts.join(';'),pts:[[e.x*s,e.z*s],...route.adv]},team)}
// ---------- ranks ----------
// #1 leads. The player is always US #1; the German #1 is one of their bots
for(const team in TEAMS){const m=ALL.filter(e=>e.team==team).sort((a,b)=>b.isPlayer-a.isPlayer||(team==P.team?0:Math.random()-.5));m.forEach((e,i)=>e.rank=i+1)}
// ---------- routes ----------
const nearestCover=(p,max)=>{let best=null,bd=max;for(const s of coverSpots){const d=Math.hypot(s.x-p.x,s.z-p.z);if(d<bd){bd=d;best=s}}return best};
function snapFree(p){if(isFree(p.x,p.z))return p;for(let r=.5;r<6;r+=.5)for(let a=0;a<16;a++){const x=p.x+Math.cos(a*.3927)*r,z=p.z+Math.sin(a*.3927)*r;if(isFree(x,z))return{x,z}}return p}
// the walkable line for a route: around walls and cover, through doors, with the zigzags of the grid pulled straight
const routeCache=new Map(),Lof=p=>p.L!==undefined?p.L:free[0][cellOf(p.x,p.z)]?0:1;
// long range must end inside a building: the waypoint says roughly where, this picks the house and a window facing what the plan attacks.
// taken = houses already claimed by another long-range route in the same plan
function reticleSpot(x,z,aim,taken){let best=-1,bd=1e9;lots.forEach(([a,b,c,d],i)=>{const v=Math.hypot((a+b)/2-x,(c+d)/2-z)+(taken.has(i)?30:0);if(v<bd){bd=v;best=i}});taken.add(best);
 const[a,b,c,d]=lots[best],dx=aim.x-(a+b)/2,dz=aim.z-(c+d)/2,l=Math.hypot(dx,dz)||1;let w=null,ws=-1e9;
 for(const o of windowsOf(best,false)){const v=(o.nx*dx+o.nz*dz)/l;if(v>ws){ws=v;w=o}}return{x:w.x,z:w.z}}
const reticleEnds=new Map();
for(const team in TEAMS)for(const play of PLAYS){const s=team=='us'?1:-1,aim={x:play.aim[0]*s,z:play.aim[1]*s},first=new Set(),later=new Set();
 for(const r of play.routes)if(r.job=='reticle'){const p=r.pts.at(-1),q=r.adv.at(-1);reticleEnds.set(team+r.pts.join(';'),[reticleSpot(p[0]*s,p[1]*s,aim,first),reticleSpot(q[0]*s,q[1]*s,aim,later)])}}
function routeLine(route,team){const key=team+route.pts.join(';')+route.job;if(routeCache.has(key))return routeCache.get(key);
 const s=team=='us'?1:-1,w=route.pts.map(([x,z])=>snapFree({x:x*s,z:z*s})),n=w.length-1;
 if(route.job=='reticle'){const e=reticleEnds.get(team+(route.of||route.pts.join(';')));if(e)w[n]=snapFree(e[route.of?1:0])}
 // wall and shield lines end right beside solid cover
 if(route.job=='wall'||route.job=='shield')w[n]=nearestCover(w[n],6)||w[n];
 const line=[w[0]];for(let i=0;i<n;i++){const from=line[line.length-1],path=[from,...findPath(from.x,from.z,w[i+1].x,w[i+1].z)];let a=0;
  while(a<path.length-1){let c=path.length-1;while(c>a+1&&!(Lof(path[a])===Lof(path[c])&&walkLine(path[a].x,path[a].z,path[c].x,path[c].z,Lof(path[a]))))c--;line.push(path[c]);a=c}}
 routeCache.set(key,line);return line}
// ---------- current plans ----------
// per team: which play, and which route each soldier has (by entity)
const TAC={};
// jobs go to whoever is closest to that route (the dead count as standing at their base). Shortest pairs are settled first,
// so a job already claimed by someone closer is taken
function setPlay(team,i){const play=PLAYS[i],s=team=='us'?1:-1,mates=ALL.filter(e=>e.team==team),pairs=[];
 mates.forEach(e=>{const p=e.alive?e.pos:{x:0,z:baseZ(team)};play.routes.forEach((r,k)=>pairs.push([Math.min(...r.pts.map(([x,z])=>Math.hypot(x*s-p.x,z*s-p.z))),e,k]))});
 pairs.sort((a,b)=>a[0]-b[0]);const route=new Map(),used=new Set();
 for(const[,e,k]of pairs)if(!route.has(e)&&!used.has(k)){route.set(e,play.routes[k]);used.add(k)}
 TAC[team]={i,play,route}}
function newMatchPlans(){for(const team in TEAMS)setPlay(team,Math.random()*PLAYS.length|0)}
newMatchPlans();
