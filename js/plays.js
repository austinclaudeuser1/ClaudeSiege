// plays.js: The playbook (hand-drawn plans), team ranks, which soldier has which route, and turning waypoints into walkable lines.
// Waypoints are [x,z] written from the US side: US base is -z, and +x is the US team's LEFT. The Germans use them turned 180 degrees.
// Jobs: gun, wall, reticle, shield (see PLAN.md). "aim" is what the plan is attacking or watching; reticle ends must be able to see it.
const PLAYS=[
 {name:'RIGHT STRONGPOINT',aim:[0,0],routes:[
  {job:'reticle',pts:[[-10,-43],[-8,-24],[-11.5,-11]]},
  {job:'reticle',pts:[[-30,-43],[-31,-25],[-28,-11.5]]},
  {job:'gun',pts:[[-3,-43],[-5,-27],[-7,-6],[-1,2]]},
  {job:'wall',pts:[[4,-43],[5,-24],[3,-9.5]]},
  {job:'shield',pts:[[15,-43],[8,-31],[10,-22]]}]},
 {name:'LEFT HOOK',aim:[15,6],routes:[
  {job:'gun',pts:[[22,-43],[31,-28],[40,-8],[36,4],[23,6]]},
  {job:'gun',pts:[[34,-43],[45,-22],[45,10],[36,24],[22,21]]},
  {job:'wall',pts:[[10,-43],[24,-24],[27,-7],[23,0]]},
  {job:'reticle',pts:[[2,-43],[8,-22],[17,-9.5]]},
  {job:'shield',pts:[[-10,-43],[-9,-27],[-8,-14]]}]},
 {name:'PINCER',aim:[0,6],routes:[
  {job:'gun',pts:[[22,-43],[31,-24],[33,0],[22,8]]},
  {job:'gun',pts:[[-24,-43],[-40,-24],[-40,0],[-24,7]]},
  {job:'wall',pts:[[10,-43],[24,-20],[22,-3]]},
  {job:'reticle',pts:[[-10,-43],[-8,-24],[-11.5,-11]]},
  {job:'shield',pts:[[1,-43],[-2,-33],[2,-24]]}]},
 {name:'HAMMER',aim:[0,10],routes:[
  {job:'gun',pts:[[-2,-43],[-4,-26],[-6,-8],[-5,4],[0,15]]},
  {job:'wall',pts:[[5,-43],[5,-24],[3,-10],[3,3]]},
  {job:'reticle',pts:[[12,-43],[8,-22],[13,-9.5]]},
  {job:'shield',pts:[[28,-43],[27,-24],[24,-5]]},
  {job:'shield',pts:[[-20,-43],[-23,-26],[-22,-6]]}]},
 {name:'HOLD THE LINE',aim:[0,0],routes:[
  {job:'reticle',pts:[[-10,-43],[-8,-24],[-11.5,-11]]},
  {job:'reticle',pts:[[10,-43],[8,-22],[13,-9.5]]},
  {job:'shield',pts:[[-30,-43],[-38,-33],[-36,-23]]},
  {job:'shield',pts:[[1,-43],[-2,-33],[1,-22]]},
  {job:'gun',pts:[[24,-43],[33,-27],[36,-12],[34,-1]]}]}];
// ---------- ranks ----------
// #1 leads. The player is always US #1; the German #1 is one of their bots
for(const team in TEAMS){const m=ALL.filter(e=>e.team==team).sort((a,b)=>b.isPlayer-a.isPlayer||(team==P.team?0:Math.random()-.5));m.forEach((e,i)=>e.rank=i+1)}
// ---------- routes ----------
const nearestCover=(p,max)=>{let best=null,bd=max;for(const s of coverSpots){const d=Math.hypot(s.x-p.x,s.z-p.z);if(d<bd){bd=d;best=s}}return best};
function snapFree(p){if(isFree(p.x,p.z))return p;for(let r=.5;r<6;r+=.5)for(let a=0;a<16;a++){const x=p.x+Math.cos(a*.3927)*r,z=p.z+Math.sin(a*.3927)*r;if(isFree(x,z))return{x,z}}return p}
// the walkable line for a route: around walls and cover, through doors, with the zigzags of the grid pulled straight
const routeCache=new Map();
function routeLine(route,team){const key=team+route.pts.join(';')+route.job;if(routeCache.has(key))return routeCache.get(key);
 const s=team=='us'?1:-1,w=route.pts.map(([x,z])=>snapFree({x:x*s,z:z*s})),n=w.length-1;
 // wall and shield lines end right beside solid cover
 if(route.job=='wall'||route.job=='shield')w[n]=nearestCover(w[n],6)||w[n];
 const line=[w[0]];for(let i=0;i<n;i++){const from=line[line.length-1],path=[from,...findPath(from.x,from.z,w[i+1].x,w[i+1].z)];let a=0;
  while(a<path.length-1){let c=path.length-1;while(c>a+1&&!walkLine(path[a].x,path[a].z,path[c].x,path[c].z))c--;line.push(path[c]);a=c}}
 routeCache.set(key,line);return line}
// ---------- current plans ----------
// per team: which play, and which route each soldier has (by entity)
const TAC={};
function setPlay(team,i){const play=PLAYS[i],mates=ALL.filter(e=>e.team==team).sort((a,b)=>a.rank-b.rank),order=play.routes.map((r,k)=>k);
 for(let k=order.length-1;k>0;k--){const j=Math.random()*(k+1)|0;[order[k],order[j]]=[order[j],order[k]]} // jobs are dealt at random
 TAC[team]={i,play,route:new Map(mates.map((e,k)=>[e,play.routes[order[k]]]))}}
function newMatchPlans(){for(const team in TEAMS)setPlay(team,Math.random()*PLAYS.length|0)}
newMatchPlans();
