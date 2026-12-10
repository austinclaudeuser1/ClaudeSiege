// commands.js: Player commands (follow, cover fire, fall back, regroup), ranks/ranges/override, and how bots carry them out.
// b.cmd = follow or fall back (lasts until ended). b.cvr = cover fire (4s), which sits on top of b.cmd.
const RANGE={follow:18,cover:30,fall:30},COVER_TIME=4;
const matesOf=by=>BOTS.filter(b=>b.team==by.team&&b!==by&&b.alive);
const under=(by,type)=>BOTS.filter(b=>b.alive&&(type=='cover'?b.cvr?.by===by:b.cmd?.by===by&&b.cmd.type==type));
// a reply or a command in the chat: always shown, never held back
const tell=(e,text)=>say(e,text,null,0,true);
// where this soldier goes when pulling back
const baseSpot=b=>openSpot(Math.max(-30,Math.min(30,b.pos.x))+(b.slot-2)*1.5,baseZ(b.team));
// staying alive beats obeying: badly hurt and under fire, or the way there is a long watched stretch with no cover
function pinned(b,type,by){if(b.hp<50&&b.hurtT>0)return true;if(type=='cover'||!b.threat)return false;
 const to=type=='follow'?by.pos:baseSpot(b);if(Math.hypot(to.x-b.pos.x,to.z-b.pos.z)<8)return false;const l=Math.hypot(to.x-b.pos.x,to.z-b.pos.z),n=Math.min(l,12)/l;
 return[.35,.65,1].every(k=>{const x=b.pos.x+(to.x-b.pos.x)*n*k,z=b.pos.z+(to.z-b.pos.z)*n*k;return !hidden({x,z},b.threat)&&!nearestCover({x,z},3)})}
// what to put fire on: the known enemy nearest the one asking, otherwise where they are looking
function coverPoint(by){const q=SQ[by.team];let best=null,bd=60;for(const c of q.contacts.values()){const d=Math.hypot(c.x-by.pos.x,c.z-by.pos.z);if(d<bd){bd=d;best=c}}
 return best?{x:best.x,z:best.z}:{x:by.pos.x-Math.sin(by.yaw)*25,z:by.pos.z-Math.cos(by.yaw)*25}}
// one soldier takes one order. A higher rank (lower number) can't be overridden by a lower one
function giveCmd(b,type,by,at){const cur=type=='cover'?b.cvr:b.cmd;if(!b.alive||cur&&cur.by.rank<by.rank)return false;
 if(type=='cover')b.cvr={by,t:COVER_TIME,at:at||coverPoint(by),spot:null,clock:0};
 else{b.cmd={type,by,to:type=='fall'?baseSpot(b):null};b.cvr=null}
 if(b.order){b.order.help=null;b.order.spot=null}b.dest=null;b.cover=null;b.peeking=false;b.push=0;b.wait=0;return true}
// drop a follow or fall back and go back to the plan from wherever they are
function release(b){b.cmd=null;b.dest=null;b.cover=null;if(b.alive)takeOrder(b)}
function endCmd(type,by){for(const b of under(by,type)){if(type=='cover'){b.cvr=null;b.dest=null}else release(b)}}
// call out to teammates in range. Follow takes the nearest free one; the others take everyone who hears
function command(type,by){if(!by.alive||over)return 0;
 const heard=matesOf(by).filter(b=>b.pos.distanceTo(by.pos)<=RANGE[type]).sort((a,z)=>a.pos.distanceTo(by.pos)-z.pos.distanceTo(by.pos));
 const free=heard.filter(b=>{const c=type=='cover'?b.cvr:b.cmd;return !c||c.by.rank>=by.rank&&!(c.by===by&&c.type==type&&type!='cover')});
 tell(by,{follow:'Follow me',cover:'Cover fire!',fall:'Fall back!'}[type]);
 if(!free.length){tell(by,heard.length?'(nobody else is free)':'(nobody in range)');return 0}
 const at=type=='cover'?coverPoint(by):null,reply={follow:'Following you',cover:'Covering',fall:'Falling back'}[type];let n=0;
 for(const b of free){if(pinned(b,type,by)){tell(b,"Can't, pinned");continue}
  if(giveCmd(b,type,by,at)){tell(b,reply);n++;if(type=='follow')break}}
 return n}
// whole team, any distance, #1 only: the plan ends and everyone works back to base until a new one is picked
function regroup(by){if(by.rank!=1||!by.alive||over||TAC[by.team].regroup)return false;TAC[by.team].regroup=true;
 tell(by,'Regroup!');for(const b of matesOf(by)){b.cmd=b.cvr=null;if(b.order){b.order.help=null;b.order.base=null}b.dest=null;b.cover=null;b.wait=0}
 const m=matesOf(by)[0];if(m)tell(m,'Copy that');return true}
// a new plan from #1 replaces any small orders
function newPlan(by,i){setPlay(by.team,i);for(const b of matesOf(by)){b.cmd=b.cvr=null;b.dest=null}
 tell(by,'New plan: '+TAC[by.team].play.name);const m=matesOf(by)[0];if(m)tell(m,'Copy that')}
// death ends your own orders, and anyone following you is released
function cmdDeath(v){v.cmd=v.cvr=null;for(const b of BOTS)if(b.cmd?.type=='follow'&&b.cmd.by===v)release(b)}
// the spot a soldier is pulling back to (fall back or regroup), if any
function retreatSpot(b){if(b.cmd?.type=='fall')return b.cmd.to;if(b.cmd||!b.order)return null;
 if(!TAC[b.team].regroup){const o=b.order;// arrived but pulled too far from the post in a fight: work back toward it
  if(o.done&&!o.help&&b.hurtT<=0&&Math.hypot(b.pos.x-o.end.x,b.pos.z-o.end.z)>(LEASH[o.job]||12)+8)return o.end;return null}
 return b.order.base||(b.order.base=baseSpot(b))}
// movement for follow / fall back / regroup when not shooting at anyone. null = no such order
function cmdStep(b,dt){if(b.cmd?.type=='follow'){const m=b.cmd.by,d=b.pos.distanceTo(m.pos);
  if(d>(m.moving?3.5:6)){const f={x:-Math.sin(m.yaw),z:-Math.cos(m.yaw)},s=b.slot%2?1.8:-1.8,spot=openSpot(m.pos.x-f.x*3-f.z*s,m.pos.z-f.z*3+f.x*s);
   if(!b.dest||Math.hypot(b.dest.x-spot.x,b.dest.z-spot.z)>2.5)setDest(b,spot);const dir=follow(b,dt);return{dir,sprint:!!dir&&d>9,stance:'crouch'}}
  b.dest=null;return{dir:null,stance:'crouch'}}
 const to=retreatSpot(b);if(!to)return null;return travel(b,to,dt)||{dir:null,stance:'crouch'}}
// cover fire with nobody in sight: get a line toward the spot and shoot at it in bursts
function coverStep(b,dt,eye){const c=b.cvr,dx=c.at.x-b.pos.x,dz=c.at.z-b.pos.z,hd=Math.hypot(dx,dz)||1,y=1.1;
 const line=los(eye.x,b.pos.y+CFG.eye.stand,eye.z,eye.x+dx*.75,b.pos.y+CFG.eye.stand+(y-b.pos.y-CFG.eye.stand)*.75,eye.z+dz*.75);
 if(!line){if(!c.spot)c.spot=firingSpot(b,c.at,6,45)||openSpot(c.at.x,c.at.z);return travel(b,c.spot,dt)||{dir:null,stance:'stand'}}
 b.dest=null;c.clock+=dt;const yaw=Math.atan2(-dx,-dz),pitch=Math.atan2(y-eye.y,hd);turnTo(b,yaw,dt,8);b.pitch=pitch;dryCheck(b);
 if(c.clock%1.1<.7&&Math.abs(angWrap(yaw-b.yaw))<.15&&b.cd<=0&&b.ammo>0&&b.reloading<=0&&b.swapT<=0&&b.flipT<=0&&!reeling(b))
  shoot(b,eye,new THREE.Vector3(-Math.sin(b.yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(b.yaw)*Math.cos(pitch)),.06);
 return{dir:null,stance:'stand',aimed:true}}
// a bot about to push asks teammates within 30m to put fire on the enemy. Nobody has to answer: the pusher goes after 1.5s
let PUSH_COVER=true;
function callCover(b,at){if(!PUSH_COVER)return 0;let n=0;for(const m of matesOf(b)){if(m.pos.distanceTo(b.pos)>RANGE.cover||m.cmd||m.cvr||m.perch||m.target||TAC[m.team].regroup||m.hurtT>0||pinned(m,'cover',b))continue;
 if(giveCmd(m,'cover',b,at)){m.cvr.t=COVER_TIME+1.5;n++}}return n}
// bots ordering each other: a badly hurt bot pulls back for 20s and the nearest free teammate within 18m follows it, then both rejoin the plan
function botOrders(team){const q=SQ[team];for(const b of squadBots(team)){
 if(b.cmd?.until<q.age)release(b);
 if(b.hp<40&&b.hurtT>0&&!b.cmd&&!TAC[team].regroup&&q.age-(b.fbAt??-99)>40&&b.order&&giveCmd(b,'fall',b)){b.fbAt=q.age;b.cmd.until=q.age+20;say(b,'Falling back','fb',20);
  const m=matesOf(b).filter(o=>!o.cmd&&!o.cvr&&!o.target&&o.pos.distanceTo(b.pos)<=RANGE.follow).sort((x,y)=>x.pos.distanceTo(b.pos)-y.pos.distanceTo(b.pos))[0];
  if(m&&giveCmd(m,'follow',b)){m.cmd.until=q.age+20;say(m,'Following you','fol',20)}}}}
