// squad.js: Team brain: shared enemy sightings, team plans, per-soldier jobs and routes, helping out, and the radio feed.
// Nobody follows a leader. Each bot has its own job and route; they only share what they know.
const SQ={};
const newSquad=()=>({contacts:new Map(),danger:new Float32Array(NW*NW),plan:null,planT:1,age:0,focus:null,helpT:0,said:{},tick:0});
function resetSquads(){for(const t in TEAMS)SQ[t]=newSquad();radioClear()}
// ---------- map knowledge ----------
// "forward" is toward the enemy; left/right are as seen by a team facing that way
const fwdOf=team=>-Math.sign(baseZ(team));
const LANE=33,laneX=(team,lane)=>lane*LANE*fwdOf(team); // lane: 1 left, 0 centre, -1 right
function areaName(team,p){const f=fwdOf(team),s=p.x*f,d=p.z*f;
 if(Math.abs(p.x)<12&&Math.abs(p.z)<12)return'the crossroads';
 return(s>16?'left side':s<-16?'right side':'centre')+(d>16?', their end':d<-16?', our end':'')}
// nearest walkable point
function openSpot(x,z){x=Math.max(-H+3,Math.min(H-3,x));z=Math.max(-H+3,Math.min(H-3,z));if(isFree(x,z))return{x,z};
 for(let r=1;r<9;r++)for(let a=0;a<8;a++){const px=x+Math.cos(a*.785)*r,pz=z+Math.sin(a*.785)*r;if(isFree(px,pz))return{x:px,z:pz}}return{x,z}}
// extra path cost for one bot: where teammates have been dying, and where teammates are right now (so they take different ways)
const pathCost=new Float32Array(NW*NW);
function stampCost(grid,x,z,r,v){for(let i=cellOf(x-r);i<=cellOf(x+r);i++)for(let j=cellOf(z-r);j<=cellOf(z+r);j++){const k=1-Math.hypot(i-H+.5-x,j-H+.5-z)/r;if(k>0)grid[i+j*NW]+=v*k}}
function costFor(b){const q=SQ[b.team];if(!q)return null;pathCost.set(q.danger);
 for(const o of ALL){if(o===b||o.team!=b.team||!o.alive)continue;stampCost(pathCost,o.pos.x,o.pos.z,5,2.5);if(o.dest)stampCost(pathCost,o.dest.x,o.dest.z,5,1.5)}
 return pathCost}
// how crowded a spot is: distance to the nearest teammate (or where a teammate is headed)
function room(b,x,z){let m=30;for(const o of ALL){if(o===b||o.team!=b.team||!o.alive)continue;m=Math.min(m,Math.hypot(o.pos.x-x,o.pos.z-z));const d=o.dest||o.order?.spot;if(d)m=Math.min(m,Math.hypot(d.x-x,d.z-z))}return m}
// a place to shoot at a point from: hidden when crouched, can see it standing, not next to a teammate
function firingSpot(b,at,min,max,side){const c=[];for(const s of coverSpots){const d=Math.hypot(s.x-at.x,s.z-at.z);if(d<min||d>max)continue;
  const walk=Math.hypot(s.x-b.pos.x,s.z-b.pos.z);if(walk>45)continue;const crowd=room(b,s.x,s.z);if(crowd<6)continue;
  c.push({s,v:Math.min(crowd,16)-walk*.5+(side?Math.max(-12,Math.min(12,(s.x-at.x)*side*.6)):0)+Math.random()*4})}
 c.sort((a,z)=>z.v-a.v);let fallback=null;
 for(let i=0;i<c.length&&i<40;i++){const s=c[i].s;if(!los(s.x,CFG.eye.stand,s.z,at.x,1.2,at.z))continue;if(!los(s.x,.95,s.z,at.x,1.4,at.z))return s;fallback=fallback||s}
 return fallback}
// ---------- radio ----------
const radioLog=[];let radioGap=0;
function radioClear(){radioLog.length=0;radioGap=0;radioDraw()}
function radioDraw(){const el=$('radio');if(!el)return;const q=SQ[P.team];
 el.innerHTML=`<b>${q&&q.plan?'PLAN: '+q.plan.title:'TEAM RADIO'}</b><div>`+radioLog.map(m=>`<p${m.t<4?' class="old"':''}${m.hot?' data-hot':''}><em>${m.who}</em> ${m.text}</p>`).join('')+'</div>'}
// only your own team's radio is shown. key + every = don't repeat the same kind of message too often
function say(b,text,key,every=8,hot=false){const q=SQ[b.team];if(!q)return;if(key){if(q.said[key]>q.age)return;q.said[key]=q.age+every}
 if(b.team!=P.team)return;if(!hot&&radioGap>0)return;radioGap=1.2;radioLog.push({who:b.name,text,t:14,hot});if(radioLog.length>6)radioLog.shift();radioDraw()}
// ---------- shared sightings ----------
function report(b,enemy,pos,seen){const q=SQ[b.team];if(!q||!enemy.alive)return;const old=q.contacts.get(enemy),fresh=!old||old.t>6;
 if(!seen&&old&&old.seen&&old.t<3)return;
 q.contacts.set(enemy,{x:pos.x,z:pos.z,t:0,seen});
 if(seen&&fresh){const near=[...q.contacts.values()].filter(c=>c.t<6&&Math.hypot(c.x-pos.x,c.z-pos.z)<14).length;
  say(b,`${near>1?near+' enemies':'Contact'}, ${areaName(b.team,pos)}`,'c'+areaName(b.team,pos),9)}}
// where most of the known enemies are, newest sightings counting most
function enemyFocus(q){let best=null,bs=0;for(const c of q.contacts.values()){let v=0;for(const o of q.contacts.values())if(Math.hypot(o.x-c.x,o.z-c.z)<16)v+=1-o.t/20;if(v>bs){bs=v;best=c}}return best&&{x:best.x,z:best.z}}
// ---------- plans ----------
const PLANS={
 pincer:{title:'PINCER',jobs:['left','right','support','assault','left'],call:a=>`Pincer ${a}. Hit them from both sides`},
 left:{title:'LEFT HOOK',jobs:['left','support','left','assault','support'],call:a=>`Left hook on ${a}, others pin them`},
 right:{title:'RIGHT HOOK',jobs:['right','support','right','assault','support'],call:a=>`Right hook on ${a}, others pin them`},
 sweep:{title:'SPREAD SWEEP',jobs:['left','right','assault','support','left'],call:()=>`Spread out and sweep every lane`},
 ambush:{title:'AMBUSH',jobs:['support','hold','hold','support','hold'],call:()=>`Hold up. Find cover and let them come`}};
const JOBSAY={left:'Taking the left flank',right:'Taking the right flank',assault:'Pushing up the middle',support:"I'll overwatch",hold:'Digging in here'};
const JOBLANE={left:1,right:-1,assault:0,support:0,hold:0};
const squadBots=team=>BOTS.filter(b=>b.team==team&&b.alive);
function makePlan(team){const q=SQ[team],mates=squadBots(team);if(!mates.length)return;
 const f=enemyFocus(q),up=ALL.filter(e=>e.team==team&&e.alive).length,foes=ALL.filter(e=>e.team!=team&&e.alive).length,last=q.plan&&q.plan.name;
 let names=f?['pincer','left','right']:['sweep','sweep','pincer'];
 if(up<=2&&foes>up)names=['ambush'];else if(Math.random()<.1)names=['ambush'];
 names=names.filter(n=>n!=last||names.length<2);const name=names[(Math.random()*names.length)|0],P_=PLANS[name];
 q.plan={name,title:P_.title,jobs:P_.jobs};q.planT=name=='ambush'?rand(14,20):rand(25,38);q.focus=f;
 say(mates[(Math.random()*mates.length)|0],P_.call(f?areaName(team,f):'their end'),null,0,true);
 // hand out jobs: whoever is already closest to a lane takes it
 const free=[...mates];for(const job of P_.jobs){if(!free.length)break;const x=laneX(team,JOBLANE[job]);
  free.sort((a,b)=>Math.abs(a.pos.x-x)-Math.abs(b.pos.x-x));giveJob(free.shift(),job)}
 radioDraw()}
function giveJob(b,job){b.order={job,stage:0,spot:null,t:0,hold:0};b.dest=null;b.cover=null;b.wait=rand(0,1.2);b.jobSay=rand(1,5)}
// a bot with no job (just respawned) takes whichever part of the plan is thinnest
function joinPlan(b){const q=SQ[b.team],jobs=q.plan?q.plan.jobs:PLANS.sweep.jobs,have={};for(const o of squadBots(b.team))if(o.order)have[o.order.job]=(have[o.order.job]||0)+1;
 let best=jobs[0],bs=-1e9;const want={};for(const j of jobs)want[j]=(want[j]||0)+1;for(const j in want){const v=want[j]-(have[j]||0);if(v>bs){bs=v;best=j}}giveJob(b,best)}
// ---------- carrying out a job ----------
// the point this team is working toward: the enemy if known, otherwise further into their half
function objective(team){const q=SQ[team];return enemyFocus(q)||q.focus||openSpot(0,fwdOf(team)*(q.age%90<45?8:28))}
// next place this bot wants to be
function nextSpot(b){const o=b.order,team=b.team,f=fwdOf(team),at=objective(team),lane=JOBLANE[o.job];
 if(o.job=='help')return firingSpot(b,o.at,8,32,Math.sign(b.pos.x-o.at.x)||1)||openSpot(o.at.x,o.at.z-f*8);
 if(o.job=='hold'){const x=laneX(team,((b.slot%3)-1))+rand(-9,9),z=-f*rand(8,24);return firingSpot(b,openSpot(x*.5,z+f*18),8,30,Math.sign(x))||openSpot(x,z)}
 if(o.job=='support')return firingSpot(b,at,16,42)||openSpot(at.x+rand(-14,14),at.z-f*20);
 if(o.job=='assault')return o.stage?firingSpot(b,at,5,18)||openSpot(at.x,at.z):openSpot(rand(-7,7),at.z-f*18);
 // flanks: run wide first, then come at the enemy from the side
 if(!o.stage)return openSpot(laneX(team,lane)+rand(-6,6),at.z-f*rand(4,14));
 return firingSpot(b,at,6,24,lane*f)||openSpot(at.x+lane*f*10,at.z)}
// returns {dir, sprint, stance} for a bot with nothing more urgent to do
function orderStep(b,dt){if(!b.order)joinPlan(b);const o=b.order,q=SQ[b.team];
 if(b.jobSay>0){b.jobSay-=dt;if(b.jobSay<=0&&JOBSAY[o.job])say(b,JOBSAY[o.job],'j'+o.job,10)}
 if(o.job=='help'&&(o.t+=dt)>12){joinPlan(b);return{dir:null,stance:'crouch'}}
 if(!o.spot){b.wait-=dt;if(b.wait>0)return{dir:null,stance:'crouch'};o.spot=nextSpot(b);o.hold=0;b.dest=null}
 const left=Math.hypot(o.spot.x-b.pos.x,o.spot.z-b.pos.z);
 if(left<1.8){ // arrived
  if(!o.hold){o.hold=o.job=='support'||o.job=='hold'?rand(7,13):o.job=='help'?rand(3,6):o.stage?rand(2.5,5):rand(.4,1.2);b.dest=null;
   if(o.job=='support')say(b,`Watching ${areaName(b.team,objective(b.team))}`,'watch',14);else if(o.stage&&(o.job=='left'||o.job=='right'))say(b,`In position on the ${o.job}`,'pos'+o.job,12)}
  o.hold-=dt;if(o.hold<=0){o.spot=null;o.stage=1;if(o.job=='help')joinPlan(b)}return{dir:null,stance:'crouch'}}
 // move there cover to cover
 if(!b.dest){if(b.wait>0){b.wait-=dt;return{dir:null,stance:'crouch'}}
  setDest(b,(left>18&&nextHop(b,o.spot,b.threat))||o.spot)}
 const dir=follow(b,dt);if(!dir)b.wait=b.threat?rand(.4,1.4):rand(0,.3);
 return{dir,sprint:!!dir&&(left>10||!!b.threat),stance:'crouch'}}
// ---------- helping out ----------
// someone is in trouble: the nearest free teammate moves to get an angle on the shooter
function callHelp(v,from){const q=SQ[v.team];if(!q)return;const pos={x:from.pos.x,z:from.pos.z};
 if(!v.isPlayer)report(v,from,pos,false);else q.contacts.set(from,{...pos,t:0,seen:true});
 if(q.helpT>0)return;
 const h=squadBots(v.team).filter(o=>o!==v&&!o.target&&o.hurtT<=0&&o.order&&o.order.job!='help'&&o.pos.distanceTo(v.pos)<45).sort((a,b)=>a.pos.distanceTo(v.pos)-b.pos.distanceTo(v.pos))[0];
 if(!h)return;q.helpT=6;
 if(!v.isPlayer)say(v,`Taking fire, ${areaName(v.team,v.pos)}!`,'hurt',7,true);
 giveJob(h,'help');h.order.at=pos;h.wait=0;h.jobSay=0;h.perch=null;
 say(h,v.isPlayer?`Hang on, coming to cover you`:`Moving to help ${v.name}`,null,0,true)}
function squadDeath(v,from){const q=SQ[v.team],e=SQ[from.team];if(!q||!e)return;
 stampCost(q.danger,v.pos.x,v.pos.z,7,5);
 q.contacts.delete(v);e.contacts.delete(v);
 const mate=squadBots(v.team).filter(o=>o!==v).sort((a,b)=>a.pos.distanceTo(v.pos)-b.pos.distanceTo(v.pos))[0];
 if(mate){report(mate,from,from.pos,false);say(mate,`${v.isPlayer?'You went':v.name+' is'} down, ${areaName(v.team,v.pos)}`,'down',4,true)}
 if(!from.isPlayer&&e.contacts.size<2)say(from,'Got one!','kill',9);
 v.order=null}
function squadUpdate(dt){radioGap-=dt;let redraw=false;
 for(let i=radioLog.length-1;i>=0;i--){const m=radioLog[i],was=m.t<4;m.t-=dt;if(m.t<=0){radioLog.splice(i,1);redraw=true}else if(!was&&m.t<4)redraw=true}
 for(const team in TEAMS){const q=SQ[team];q.age+=dt;q.planT-=dt;q.helpT-=dt;
  for(const[e,c]of q.contacts){c.t+=dt;if(c.t>18||!e.alive)q.contacts.delete(e)}
  q.tick+=dt;if(q.tick>1){const k=Math.exp(-q.tick/30);for(let i=0;i<q.danger.length;i++)q.danger[i]*=k;q.tick=0;
   // fresh sightings with no plan built around them: don't wait for the timer
   const f=enemyFocus(q);if(f&&q.plan&&!q.focus&&q.planT>6)q.planT=rand(2,5)}
  if(q.planT<=0)makePlan(team)}
 if(redraw)radioDraw()}
resetSquads();
