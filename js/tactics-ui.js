// tactics-ui.js: The top-right team chat box and the follow / cover fire / fall back buttons. (No plans any more, just chat.)
function showTac(){$('radio').hidden=false}
function chatArrived(){}
const CMDS=['follow','cover','fall'];
// END / CANCEL appears under whichever command is active
function cmdSync(){CMDS.forEach((t,i)=>{const on=under(P,t).length>0;$('x'+(i+1)).style.visibility=on?'visible':'hidden';$('c'+(i+1)).classList.toggle('on',on)})}
const press=i=>{if(editing||over||!P.alive)return;command(CMDS[i],P);cmdSync()};
const stop=i=>{if(editing||over||!P.alive)return;endCmd(CMDS[i],P);cmdSync()};
// keyboard: pressing again ends or cancels. Follow adds another while someone else is free to join
function cmdKey(i){if(editing||over||!P.alive)return;const t=CMDS[i],mine=under(P,t);
 const more=t=='follow'&&matesOf(P).some(b=>!mine.includes(b)&&b.pos.distanceTo(P.pos)<=RANGE.follow);
 mine.length&&!more?stop(i):press(i)}
for(const[id,fn]of CMDS.flatMap((t,i)=>[['c'+(i+1),()=>press(i)],['x'+(i+1),()=>stop(i)]]))$(id).addEventListener('pointerdown',e=>{if(editing)return;e.preventDefault();e.stopPropagation();fn()});
addEventListener('keydown',e=>{if(e.repeat||editing)return;const i=[KEYS.follow,KEYS.cover,KEYS.fall].indexOf(e.code);if(i>=0)cmdKey(i)});
showTac();cmdSync();keyHints();
