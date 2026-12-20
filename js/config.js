// config.js: Tunable settings + shared helpers. Change numbers here first.
// ===== CG Seige — original outdoor FPS. Tunables are in CFG. =====
const CFG={mapX:120,mapZ:168,teamSize:5,rounds:5,roundsToWin:3,swapTime:.5,hitGrace:0,
 weapons:{rifle:{name:'CG-7 rifle',mag:30,spare:5,reload:2.1,rpm:650,body:75,head:100,auto:true},
  pistol:{name:'P9 pistol',mag:12,spare:4,reload:1.4,rpm:360,body:75,head:100,auto:false}},
 // limb hits, same for both guns. armSide = shot from the side. shin = below the knee (knee and thigh count as a chest hit)
 limb:{arm:51,armSide:75,shin:51},
 speed:{stand:6.2,crouch:3.1,prone:1.3,sprint:9.6},eye:{stand:1.65,crouch:1.05,prone:.5},slideTime:.85,slideSpeed:11,flipTime:.8,rollEarly:.35,wobble:3,adsWobble:1.7,
 recoil:{pitch:.0052,yaw:.00104,spread:.0006},pistolRecoil:3.2,pistolWobble:1.92,hipMore:.3}; // pistol: x climb/kick per shot, x sway; hipMore: extra sway and recoil (fraction) when not aimed in (a handgun is much harder to hold steady than a rifle)
//  // per shot: vertical climb, horizontal kick (random left/right), spread added per shot of the burst. Same for player and bots
const touch=matchMedia('(pointer:coarse)').matches;if(touch)document.body.classList.add('touch');else document.body.classList.add('kb');
const $=id=>document.getElementById(id);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
// Default phone controls. x,y = button centre measured left of the right margin and up from the bottom margin, s = size.
// Units are --u (about 1% of screen height). Bump "version" after changing these so saved custom layouts reset.
const CONTROLS={version:3,sens:1.5,ads:1,buttons:{
 bf:{x:45.5,y:46,s:30},   // fire
 br:{x:64,y:21,s:22},     // reload
 ba:{x:20,y:66,s:20},     // aim
 bj:{x:18,y:38.5,s:22},   // jump
 bc:{x:34,y:19.5,s:22},
 bp:{x:66.5,y:67,s:22}}}; // plant / disarm: up and to the left of fire, only shown next to the crate // crouch
