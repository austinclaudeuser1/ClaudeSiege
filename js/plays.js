// plays.js: Team ranks and a few walking helpers. (The old plan playbook is gone: bots now work from the round objective, see objective.js.)
// ---------- ranks ----------
// #1 leads. The player is always US #1; the German #1 is one of their bots
for(const team in TEAMS){const m=ALL.filter(e=>e.team==team).sort((a,b)=>b.isPlayer-a.isPlayer||(team==P.team?0:Math.random()-.5));m.forEach((e,i)=>e.rank=i+1)}
const nearestCover=(p,max)=>{let best=null,bd=max;for(const s of coverSpots){const d=Math.hypot(s.x-p.x,s.z-p.z);if(d<bd){bd=d;best=s}}return best};
function snapFree(p){if(isFree(p.x,p.z))return p;for(let r=.5;r<6;r+=.5)for(let a=0;a<16;a++){const x=p.x+Math.cos(a*.3927)*r,z=p.z+Math.sin(a*.3927)*r;if(isFree(x,z))return{x,z}}return p}
// no plans any more, but older code still asks whether a team is regrouping
const TAC={us:{regroup:false},de:{regroup:false}};
