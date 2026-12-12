// plays.js: The playbook (hand-drawn plans), team ranks, which soldier has which route, and turning waypoints into walkable lines.
// Waypoints are [x,z] written from the US side: US base is -z, and +x is the US team's LEFT. The Germans use them turned 180 degrees.
// Jobs: gun, wall, reticle, shield (see PLAN.md). "aim" is what the plan is attacking or watching; reticle ends must be able to see it.
const PLAYS=[
 {name:'RIGHT STRONGPOINT',aim:[0,0],routes:[
  {job:'reticle',pts:[[-24,-43],[-21.6,-11],[-21.6,-23]],ptsDe:[[14,-43],[16.4,-11],[16.4,-20.5]]},
  {job:'reticle',pts:[[2,-43],[-7,-20],[3,12]],ptsDe:[[0,-43],[9,-22],[-3,-16]]},
  {job:'gun',pts:[[-3,-43],[-5,-27],[-7,-6],[-1,2]]},
  {job:'wall',pts:[[4,-43],[5,-24],[3,-9.5]]},
  {job:'shield',pts:[[15,-43],[8,-31],[10,-22]]}]},
 {name:'LEFT HOOK',aim:[15,6],routes:[
  {job:'gun',pts:[[22,-43],[31,-28],[40,-8],[36,4],[23,6]]},
  {job:'gun',pts:[[34,-43],[45,-22],[45,10],[36,24],[22,21]]},
  {job:'wall',pts:[[10,-43],[24,-24],[27,-7],[23,0]]},
  {job:'reticle',pts:[[-24,-43],[-21.6,-11],[-21.6,-23]],ptsDe:[[14,-43],[16.4,-11],[16.4,-20.5]]},
  {job:'shield',pts:[[-10,-43],[-9,-27],[-8,-14]]}]},
 {name:'PINCER',aim:[0,6],routes:[
  {job:'gun',pts:[[22,-43],[31,-24],[33,0],[22,8]]},
  {job:'gun',pts:[[-24,-43],[-40,-24],[-40,0],[-24,7]]},
  {job:'wall',pts:[[10,-43],[24,-20],[22,-3]]},
  {job:'reticle',pts:[[2,-43],[-7,-20],[3,12]],ptsDe:[[0,-43],[9,-22],[-3,-16]]},
  {job:'shield',pts:[[1,-43],[-2,-33],[2,-24]]}]},
 {name:'HAMMER',aim:[0,10],routes:[
  {job:'gun',pts:[[-2,-43],[-4,-26],[-6,-8],[-5,4],[0,15]]},
  {job:'wall',pts:[[5,-43],[5,-24],[3,-10],[3,3]]},
  {job:'reticle',pts:[[-24,-43],[-21.6,-11],[-21.6,-23]],ptsDe:[[14,-43],[16.4,-11],[16.4,-20.5]]},
  {job:'shield',pts:[[28,-43],[27,-24],[24,-5]]},
  {job:'shield',pts:[[-20,-43],[-23,-26],[-22,-6]]}]},
 {name:'HOLD THE LINE',aim:[0,0],routes:[
  {job:'reticle',pts:[[2,-43],[-7,-20],[3,12]],ptsDe:[[0,-43],[9,-22],[-3,-16]]},
  {job:'reticle',pts:[[-24,-43],[-21.6,-11],[-21.6,-23]],ptsDe:[[14,-43],[16.4,-11],[16.4,-20.5]]},
  {job:'shield',pts:[[-30,-43],[-38,-33],[-36,-23]]},
  {job:'shield',pts:[[1,-43],[-2,-33],[1,-22]]},
  {job:'gun',pts:[[24,-43],[33,-27],[36,-12],[34,-1]]}]}];
// ---------- stage 2: the advance ----------
// Yellow lines from the end of each white line to where that soldier finally holds: cover near the enemy spawn, or (reticle) the next
// building forward. Each point is one hop. Listed in the same order as the routes above. See PLAN.md stage 6.
const ADV=[
 [[[-14,3],[-15,11]],[[-24,2],[-18,10]],[[-3,16],[-3,31],[-8,37]],[[2,17],[-1,29],[-4,34]],[[5,8],[5,23]]],
 [[[24,18],[29,36],[29,41]],[[16,28],[17,37]],[[23,20],[24,26],[23,35]],[[15,13]],[[2,5],[5,23]]],
 [[[23,22],[29,36],[29,41]],[[-24,20],[-23,32],[-23,41]],[[23,18],[24,26],[23,36]],[[-14,3],[-15,11]],[[2,5],[3,23]]],
 [[[-3,31],[-1,38],[3,43]],[[1,20],[-1,32],[-4,34]],[[15,13]],[[24,10],[24,25]],[[-24,8],[-20,21]]],
 [[[-14,3],[-15,11]],[[14,4],[15,13]],[[-38,-8],[-40,16]],[[1,6],[2,17]],[[38,12],[38,31]]]];
ADV.forEach((rs,i)=>rs.forEach((a,k)=>PLAYS[i].routes[k].adv=a));
// the town isn't symmetrical, so a few posts differ for the Germans (written from their side, like all waypoints)
[[1,0,[[24,18],[28,32],[19.5,36]]],[[2],0,[[23,22],[26,32],[19.5,36]]],[3,3,[[24,10],[26.5,19.5]]],[3,4,[[-24,8],[-17.5,26.5]]]].forEach(([i,k,a])=>PLAYS[[].concat(i)[0]].routes[k].advDe=a);
// the walkable yellow line: from the end of the white line on through the hops
function advLine(route,team){const e=routeLine(route,team).at(-1),s=team=='us'?1:-1;return routeLine({job:route.job=='reticle'?'reticle':'wall',pts:[[e.x*s,e.z*s],...(team=='de'&&route.advDe||route.adv)]},team)}
// ---------- ranks ----------
// #1 leads. The player is always US #1; the German #1 is one of their bots
for(const team in TEAMS){const m=ALL.filter(e=>e.team==team).sort((a,b)=>b.isPlayer-a.isPlayer||(team==P.team?0:Math.random()-.5));m.forEach((e,i)=>e.rank=i+1)}
// ---------- routes ----------
// the German side may have its own waypoints (ptsDe, written from their side) where the town isn't symmetrical
const rpts=(r,team)=>team=='de'&&r.ptsDe||r.pts;
const nearestCover=(p,max)=>{let best=null,bd=max;for(const s of coverSpots){const d=Math.hypot(s.x-p.x,s.z-p.z);if(d<bd){bd=d;best=s}}return best};
function snapFree(p){if(isGround(p.x,p.z))return p;for(let r=.5;r<6;r+=.5)for(let a=0;a<16;a++){const x=p.x+Math.cos(a*.3927)*r,z=p.z+Math.sin(a*.3927)*r;if(isGround(x,z))return{x,z}}return p}
// the walkable line for a route: around walls and cover, through doors, with the zigzags of the grid pulled straight
const routeCache=new Map();
function routeLine(route,team){const rp=rpts(route,team),key=team+rp.join(';')+route.job;if(routeCache.has(key))return routeCache.get(key);
 const s=team=='us'?1:-1,w=rp.map(([x,z])=>snapFree({x:x*s,z:z*s})),n=w.length-1;
 // wall and shield lines end right beside solid cover
 if(route.job=='wall'||route.job=='shield')w[n]=nearestCover(w[n],6)||w[n];
 const line=[w[0]];for(let i=0;i<n;i++){const from=line[line.length-1],path=[from,...findPath(from.x,from.z,w[i+1].x,w[i+1].z)];let a=0;
  while(a<path.length-1){let c=path.length-1;while(c>a+1&&!walkLine(path[a].x,path[a].z,path[c].x,path[c].z))c--;line.push(path[c]);a=c}}
 routeCache.set(key,line);return line}
// ---------- current plans ----------
// per team: which play, and which route each soldier has (by entity)
const TAC={};
// jobs go to whoever is closest to that route (the dead count as standing at their base). Shortest pairs are settled first,
// so a job already claimed by someone closer is taken
function setPlay(team,i){const play=PLAYS[i],s=team=='us'?1:-1,mates=ALL.filter(e=>e.team==team),pairs=[];
 mates.forEach(e=>{const p=e.alive?e.pos:{x:0,z:baseZ(team)};play.routes.forEach((r,k)=>pairs.push([Math.min(...rpts(r,team).map(([x,z])=>Math.hypot(x*s-p.x,z*s-p.z))),e,k]))});
 pairs.sort((a,b)=>a[0]-b[0]);const route=new Map(),used=new Set();
 for(const[,e,k]of pairs)if(!route.has(e)&&!used.has(k)){route.set(e,play.routes[k]);used.add(k)}
 TAC[team]={i,play,route}}
function newMatchPlans(){for(const team in TEAMS)setPlay(team,Math.random()*PLAYS.length|0)}
newMatchPlans();
