// settings.js: Controls editor: drag buttons, resize them, set look sensitivity. Saved on this device.
let editing=false,picked='bf';
const copyControls=o=>JSON.parse(JSON.stringify(o));
let SET=copyControls(CONTROLS);
try{const s=JSON.parse(localStorage.getItem('cg-controls'));if(s&&s.version==CONTROLS.version)SET={...SET,...s}}catch(e){}
const BTN_NAME={bf:'Fire',br:'Reload',ba:'Aim',bj:'Jump',bc:'Crouch'};
function saveControls(){try{localStorage.setItem('cg-controls',JSON.stringify(SET))}catch(e){}}
function applyControls(){for(const id in SET.buttons){const{x,y,s}=SET.buttons[id],st=$(id).style;
 st.right=`calc(var(--r) + ${x-s/2}*var(--u))`;st.bottom=`calc(var(--bm) + ${y-s/2}*var(--u))`;st.width=st.height=`calc(${s}*var(--u))`;st.fontSize=`calc(${s*.19}*var(--u))`}}
function showPicked(){for(const id in SET.buttons)$(id).classList.toggle('sel',id==picked);
 $('sname').textContent=BTN_NAME[picked]+' size';$('size').value=SET.buttons[picked].s;$('sizev').textContent=Math.round(SET.buttons[picked].s);
 $('sens').value=Math.round(SET.sens*100);$('sensv').textContent=Math.round(SET.sens*100)+'%';
 $('ads').value=Math.round(SET.ads*100);$('adsv').textContent=Math.round(SET.ads*100)+'%'}
function openEditor(){editing=true;fire=false;aiming=false;joy.id=null;joy.dx=joy.dy=0;jShow(0);look.id=null;for(const k in K)K[k]=0;document.exitPointerLock?.();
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
