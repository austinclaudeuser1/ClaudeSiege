// config.js: Tunable settings + shared helpers. Change numbers here first.
// ===== CG Seige — original outdoor FPS. Tunables are in CFG. =====
const CFG={mapSize:140,bots:7,holdGoal:100,zone:{x:10,z:8},swapTime:.5,
 weapons:{rifle:{name:'CG-7 rifle',mag:30,spare:5,reload:2.1,rpm:650,body:75,limb:35,head:100,auto:true},
  pistol:{name:'P9 pistol',mag:12,spare:4,reload:1.4,rpm:360,body:40,limb:25,head:100,auto:false}},
 speed:{stand:6.2,crouch:3.1,prone:1.3,sprint:9.6},eye:{stand:1.65,crouch:1.05,prone:.5},slideTime:.85,slideSpeed:11,flipTime:.8,rollEarly:.35,wobble:3,adsWobble:1.7};
const touch=matchMedia('(pointer:coarse)').matches;if(touch)document.body.classList.add('touch');
const $=id=>document.getElementById(id);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// Default phone controls. x,y = button centre measured left of the right margin and up from the bottom margin, s = size.
// Units are --u (about 1% of screen height). Bump "version" after changing these so saved custom layouts reset.
const CONTROLS={version:1,sens:1,buttons:{
 bf:{x:32.5,y:33,s:28},   // fire (centre of the cluster)
 br:{x:57,y:33,s:17},     // reload, left
 ba:{x:15.5,y:50,s:17},   // aim, top right
 bj:{x:8.5,y:33,s:17},    // jump, right
 bc:{x:28,y:9,s:17}}};    // crouch, bottom
