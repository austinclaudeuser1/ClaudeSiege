// settings.js: Controls editor: drag buttons, resize them, set look sensitivity. Saved on this device.
let editing=false,picked='bf';
const copyControls=o=>JSON.parse(JSON.stringify(o));
let SET=copyControls(CONTROLS);
try{const s=JSON.parse(localStorage.getItem('cg-controls'));if(s&&s.version==CONTROLS.version)SET={...SET,...s}}catch(e){}
const BTN_NAME={bf:'Fire',br:'Reload',ba:'Aim',bj:'Jump',bc:'Crouch'};
function saveControls(){try{localStorage.setItem('cg-controls',JSON.stringify(SET))}catch(e){}}
function applyControls(){for(const id in SET.buttons){const{x,y,s}=SET.buttons[id],st=$(id).style;
 st.right=`calc(var(--r) + ${x-s/2}*var(--u))`;st.bottom=`calc(var(--bm) + ${y-s/2}*var(--u))`;st.width=st.height=`calc(${s}*var(--u))`;st.fontSize=`calc(${s*.19}*var(--u))`}}
// typed numbers next to the look-speed sliders (percent)
const numSet=(id,k)=>{$(id+'n').onchange=e=>{const v=Math.max(5,Math.min(1000,+e.target.value||100));SET[k]=v/100;showPicked();saveControls()}};
function showPicked(){for(const id in SET.buttons)$(id).classList.toggle('sel',id==picked);
 $('sname').textContent=BTN_NAME[picked]+' size';$('size').value=SET.buttons[picked].s;$('sizev').textContent=Math.round(SET.buttons[picked].s);
 $('sens').value=Math.round(SET.sens*100);$('sensn').value=Math.round(SET.sens*100);
 $('ads').value=Math.round(SET.ads*100);$('adsn').value=Math.round(SET.ads*100)}
numSet('sens','sens');numSet('ads','ads');
function openEditor(){if(ctlOpen)setControls(false);editing=true;fire=false;aiming=false;joy.id=null;joy.dx=joy.dy=0;jShow(0);look.id=null;for(const k in K)K[k]=0;document.exitPointerLock?.();
 document.body.classList.add('editing');$('copied').hidden=true;showPicked()}
function closeEditor(){editing=false;document.body.classList.remove('editing');for(const id in SET.buttons)$(id).classList.remove('sel','on');saveControls()}
// size of one layout unit in pixels
const unitPx=()=>$('unit').offsetWidth/100||2.7;
for(const id in CONTROLS.buttons){const el=$(id);let from=null;
 el.addEventListener('pointerdown',e=>{if(!editing)return;picked=id;from={x:e.clientX,y:e.clientY,b:copyControls(SET.buttons[id])};el.setPointerCapture?.(e.pointerId);showPicked();e.preventDefault()});
 el.addEventListener('pointermove',e=>{if(!editing||!from)return;const u=unitPx(),b=SET.buttons[id],h=b.s/2,lim=(v,max)=>Math.round(Math.max(h-2,Math.min(max/u-h-2,v))*2)/2;
  b.x=lim(from.b.x-(e.clientX-from.x)/u,innerWidth);b.y=lim(from.b.y-(e.clientY-from.y)/u,innerHeight);applyControls()});
 const end=()=>{from=null;if(editing)saveControls()};el.addEventListener('pointerup',end);el.addEventListener('pointercancel',end)}
$('gear').onclick=openEditor;$('done').onclick=closeEditor;
$('size').oninput=e=>{SET.buttons[picked].s=+e.target.value;applyControls();showPicked();saveControls()};
$('sens').oninput=e=>{SET.sens=e.target.value/100;showPicked();saveControls()};
$('ads').oninput=e=>{SET.ads=e.target.value/100;showPicked();saveControls()};
$('reset').onclick=()=>{SET=copyControls(CONTROLS);applyControls();showPicked();saveControls()};
// copy the numbers so they can be made the built-in defaults
$('copy').onclick=()=>{const text=`sens ${SET.sens}, ads ${SET.ads}, `+Object.entries(SET.buttons).map(([id,b])=>`${BTN_NAME[id]} x${b.x} y${b.y} s${b.s}`).join(', ');
 const box=$('copied');box.hidden=false;box.value=text;box.select();navigator.clipboard?.writeText(text).then(()=>$('copy').textContent='Copied!',()=>{});setTimeout(()=>$('copy').textContent='Copy numbers',1500)};
applyControls();
// ---------- computer key bindings (saved on this device) ----------
const KEYDEF={fwd:'KeyW',back:'KeyS',left:'KeyA',right:'KeyD',sprint:'ShiftLeft',jump:'Space',crouch:'KeyC',reload:'KeyR',swap:'KeyQ',follow:'Digit1',cover:'Digit2',fall:'Digit3',regroup:'Digit4',view:'Tab',next:'KeyF',help:'KeyH'};
const KEYLABEL={fwd:'Move forward',back:'Move back',left:'Move left',right:'Move right',sprint:'Sprint (hold, moving forward)',jump:'Jump / stand up',crouch:'Crouch, again prone, again stand (Ctrl also works)',reload:'Reload',swap:'Swap weapon',follow:'Follow me (again to end)',cover:'Cover fire (again to cancel)',fall:'Fall back (again to cancel)',regroup:'Regroup',view:'Switch plan / chat',next:'Next plan (squad leader only)',help:'Show / hide this controls list'};
let KEYS={...KEYDEF};
try{const s=JSON.parse(localStorage.getItem('cg-keys'));if(s)for(const a in KEYDEF)if(typeof s[a]=='string')KEYS[a]=s[a]}catch(e){}
const saveKeys=()=>{try{localStorage.setItem('cg-keys',JSON.stringify(KEYS))}catch(e){}};
const keyName=c=>c.replace(/^Key/,'').replace(/^Digit/,'').replace(/^Numpad/,'Num ').replace(/(Left|Right)$/,m=>c.startsWith('Arrow')?m:'').replace(/^Control$/,'Ctrl').replace('ArrowUp','↑').replace('ArrowDown','↓').replace('ArrowLeft','←').replace('ArrowRight','→').replace('Backquote','`')||c;
// which action a key code is bound to
const keyAct=c=>Object.keys(KEYS).find(a=>KEYS[a]==c);
let rebinding=null,rebindM=null;
const MOUSEDEF={fire:0,aim:2},MOUSELABEL={fire:'Fire (click once to capture the mouse)',aim:'Aim down sights (hold)'};
let MOUSE={...MOUSEDEF};
try{const s=JSON.parse(localStorage.getItem('cg-mouse'));if(s)for(const a in MOUSEDEF)if(Number.isInteger(s[a]))MOUSE[a]=s[a]}catch(e){}
const saveMouse=()=>{try{localStorage.setItem('cg-mouse',JSON.stringify(MOUSE))}catch(e){}};
const mouseName=b=>['Left click','Middle click','Right click','Back button','Forward button'][b]||'Button '+(b+1);
function keyHints(){const h=(id,a)=>{const s=document.querySelector('#'+id+' .k');if(s)s.textContent=' ('+keyName(KEYS[a])+')'};
 h('c1','follow');h('c2','cover');h('c3','fall');h('x1','follow');h('x2','cover');h('x3','fall');h('regroup','regroup');h('nextplay','next');if(typeof showTac=='function')showTac()}
function buildKeys(){const t=$('keys');if(!t)return;
 const fixed=(k,v)=>`<tr><td>${k}</td><td>${v}</td></tr>`;
 t.innerHTML=fixed('Mouse','Aim')+fixed('Esc','Free the mouse')+Object.keys(MOUSEDEF).map(a=>`<tr><td><button class="kbtn${rebindM==a?' wait':''}" data-m="${a}">${rebindM==a?'click a button…':mouseName(MOUSE[a])}</button></td><td>${MOUSELABEL[a]}</td></tr>`).join('')+
  Object.keys(KEYDEF).map(a=>`<tr><td><button class="kbtn${rebinding==a?' wait':''}" data-a="${a}">${rebinding==a?'press a key…':keyName(KEYS[a])}</button></td><td>${KEYLABEL[a]}</td></tr>`).join('')+
  `<tr><td colspan="2"><button id="keyreset">Reset keys</button></td></tr>`;
 t.querySelectorAll('.kbtn[data-a]').forEach(b=>b.onclick=()=>{rebinding=rebinding==b.dataset.a?null:b.dataset.a;rebindM=null;buildKeys()});
 t.querySelectorAll('.kbtn[data-m]').forEach(b=>b.onclick=()=>{rebindM=rebindM==b.dataset.m?null:b.dataset.m;rebinding=null;buildKeys()});
 $('keyreset').textContent='Reset keys and mouse';$('keyreset').onclick=()=>{KEYS={...KEYDEF};MOUSE={...MOUSEDEF};rebinding=rebindM=null;saveKeys();saveMouse();buildKeys();keyHints()}}
// capture the next key press while a row is waiting (runs before the game's own key handlers)
addEventListener('keydown',e=>{if(!rebinding)return;e.preventDefault();e.stopImmediatePropagation();
 if(e.code!='Escape'){const old=KEYS[rebinding],other=keyAct(e.code);if(other&&other!=rebinding)KEYS[other]=old; // swap if it was already used
  KEYS[rebinding]=e.code;saveKeys();keyHints()}
 rebinding=null;buildKeys()},true);
// capture the next mouse button while a mouse row is waiting
addEventListener('mousedown',e=>{if(!rebindM)return;e.preventDefault();e.stopImmediatePropagation();
 const other=Object.keys(MOUSE).find(a=>MOUSE[a]==e.button&&a!=rebindM);if(other)MOUSE[other]=MOUSE[rebindM];
 MOUSE[rebindM]=e.button;saveMouse();rebindM=null;buildKeys()},true);
addEventListener('keydown',e=>{if(rebindM&&e.code=='Escape'){e.preventDefault();e.stopImmediatePropagation();rebindM=null;buildKeys()}},true);
buildKeys();
// ---------- controls list: shows every control as it is set right now ----------
let ctlOpen=false;
function fillControls(){const row=(k,v)=>`<tr><td>${k}</td><td>${v}</td></tr>`;let h='';
 if(touch){h=row('Left thumb','Move (push all the way forward to sprint)')+row('Right thumb','Look around')+row('FIRE','Shoot (drag to keep looking)')+row('AIM','Tap on / tap off (drag to look)')+row('RELOAD','Reload')+row('JUMP','Jump / stand up')+row('CROUCH','Crouch, again prone, again stand')+row('Weapon boxes','Tap the other one to swap')+row('PLAN / CHAT','Switch the top-right box')+row('FOLLOW, COVER FIRE, FALL BACK, REGROUP','Squad commands (in the chat view)')}
 else{h=row('Mouse','Aim')+Object.keys(MOUSEDEF).map(a=>row(mouseName(MOUSE[a]),MOUSELABEL[a])).join('')+row('Esc','Free the mouse')+Object.keys(KEYDEF).map(a=>row(keyName(KEYS[a]),KEYLABEL[a])).join('')}
 $('ctlrows').innerHTML=h;$('ctlnote').textContent=touch?'Change button positions and sizes in the ⚙ settings.':'Change any key or mouse button in the ⚙ settings.'}
function setControls(on){if(on==ctlOpen||(on&&editing))return;ctlOpen=on;$('ctl').hidden=!on;
 if(on){fillControls();fire=false;aiming=false;joy.id=null;joy.dx=joy.dy=0;jShow(0);look.id=null;for(const k in K)K[k]=0;document.exitPointerLock?.();editing=true}
 else editing=false}
$('ctlbtn').onclick=()=>setControls(!ctlOpen);$('ctlclose').onclick=()=>setControls(false);$('ctlsettings').onclick=()=>{setControls(false);openEditor()};
addEventListener('keydown',e=>{if(e.repeat||rebinding||rebindM||/INPUT|TEXTAREA/.test(e.target.tagName))return;
 if(e.code==KEYS.help&&(ctlOpen||!editing)){e.preventDefault();setControls(!ctlOpen)}else if(ctlOpen&&e.code=='Escape')setControls(false)});
