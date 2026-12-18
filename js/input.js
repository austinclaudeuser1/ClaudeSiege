// input.js: Keyboard, mouse and touch controls, including crouch/prone button.
// ---------- input ----------
const K={};let touchAct=false,fire=false,aiming=false,locked=false,crouchDown=0,crouchHeld=false;
function startSlide(){const sn=Math.sin(P.yaw),cs=Math.cos(P.yaw);let mx=joy.dx,mz=joy.dy;if(K[KEYS.fwd])mz=-1;if(K[KEYS.back])mz=1;if(K[KEYS.left])mx=-1;if(K[KEYS.right])mx=1;
 let wx=mx*cs+mz*sn,wz=-mx*sn+mz*cs;const l=Math.hypot(wx,wz)||1;slide(P,wx/l,wz/l)}
function stancePress(){if(!P.alive)return;
 if(P.stance=='prone'){standUp();return}
 if(P.stance=='stand'){if(P.moving&&onGround(P))startSlide();else P.stance='crouch'}
 else{P.stance='prone';P.supine=false;P.bodyYaw=P.yaw}}
function stanceRelease(){}
function standUp(){if(P.alive&&!P.down&&!onSill(P)){ // a knockdown has to play out first
 P.stance='stand';P.supine=false;P.slideT=0;P.flipT=0;P.fallT=0}}
function jumpOrStand(){P.stance=='stand'?jump(P):standUp()}
addEventListener('keydown',e=>{if(e.repeat||editing)return;K[e.code]=1;if(e.code==KEYS.reload)reload(P);if(e.code==KEYS.swap)swapWeapon(P);if(e.code==KEYS.crouch||e.code=='ControlLeft')stancePress();if(e.code==KEYS.jump)jumpOrStand()});
addEventListener('blur',()=>{for(const k in K)K[k]=0;fire=false;aiming=false;crouchHeld=false});
addEventListener('keyup',e=>{K[e.code]=0;if(e.code==KEYS.crouch||e.code=='ControlLeft')stanceRelease()});
R.domElement.addEventListener('mousedown',e=>{if(touch)return;if(!locked)R.domElement.requestPointerLock?.();else if(e.button==MOUSE.aim)aiming=true;else if(e.button==MOUSE.fire)fire=true;if(e.button==1)e.preventDefault()});
addEventListener('mouseup',e=>{if(e.button==MOUSE.aim)aiming=false;else if(e.button==MOUSE.fire)fire=false});addEventListener('contextmenu',e=>e.preventDefault());
document.addEventListener('pointerlockchange',()=>locked=document.pointerLockElement==R.domElement);
const lookBy=(dx,dy,s)=>{s*=SET.sens*(aiming?SET.ads:1)/(typeof zoom=='number'?zoom:1);P.yaw-=dx*s;P.pitch=Math.max(-1.45,Math.min(1.45,P.pitch-dy*s))};
addEventListener('mousemove',e=>{if(locked)lookBy(e.movementX,e.movementY,.0021)});
const joy={id:null,x:0,y:0,dx:0,dy:0};
function jShow(on){const b=$('jb'),k=$('jk');b.style.display=k.style.display=on?'block':'none';if(on){b.style.left=joy.x+'px';b.style.top=joy.y+'px';const l=Math.hypot(joy.dx,joy.dy)||1,c=Math.min(1,l);k.style.left=joy.x+joy.dx/l*c*55+'px';k.style.top=joy.y+joy.dy/l*c*55+'px'}}
const look={id:null,x:0,y:0};
R.domElement.addEventListener('touchstart',e=>{for(const t of e.changedTouches){if(t.clientX<innerWidth*.39&&joy.id==null){Object.assign(joy,{id:t.identifier,x:t.clientX,y:t.clientY,dx:0,dy:0});jShow(1)}else if(look.id==null)Object.assign(look,{id:t.identifier,x:t.clientX,y:t.clientY})}e.preventDefault()},{passive:false});
R.domElement.addEventListener('touchmove',e=>{for(const t of e.changedTouches){if(t.identifier==joy.id){joy.dx=Math.max(-1,Math.min(1,(t.clientX-joy.x)/55));joy.dy=Math.max(-1,Math.min(1,(t.clientY-joy.y)/55));jShow(1)}
 if(t.identifier==look.id){lookBy(t.clientX-look.x,t.clientY-look.y,.0055);look.x=t.clientX;look.y=t.clientY}}e.preventDefault()},{passive:false});
const endT=e=>{for(const t of e.changedTouches){if(t.identifier==joy.id){joy.id=null;joy.dx=joy.dy=0;jShow(0)}if(t.identifier==look.id)look.id=null}};R.domElement.addEventListener('touchend',endT);R.domElement.addEventListener('touchcancel',endT);
function tbtn(id,down,up,aim){const el=$(id);let tid=null,lx=0,ly=0;
 el.addEventListener('touchstart',e=>{if(editing){e.preventDefault();return}const t=e.changedTouches[0];tid=t.identifier;lx=t.clientX;ly=t.clientY;down();el.classList.add('on');e.preventDefault();e.stopPropagation()},{passive:false});
 el.addEventListener('touchmove',e=>{if(!aim)return;for(const t of e.changedTouches)if(t.identifier==tid){lookBy(t.clientX-lx,t.clientY-ly,.0055);lx=t.clientX;ly=t.clientY}e.preventDefault()},{passive:false});
 const u=()=>{el.classList.remove('on');up&&up()};el.addEventListener('touchend',u);el.addEventListener('touchcancel',u)}
tbtn('bf',()=>fire=true,()=>fire=false,true);tbtn('br',()=>reload(P),null,true);tbtn('bc',stancePress,stanceRelease);tbtn('bj',jumpOrStand);tbtn('bp',()=>touchAct=true,()=>touchAct=false);
// tap the other weapon box to swap to it. AIM is tap on / tap off; you can drag from FIRE, AIM or RELOAD to keep looking around
tbtn('ba',()=>aiming=!aiming,null,true);tbtn('w2',()=>swapWeapon(P));
