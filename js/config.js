// config.js: Tunable settings + shared helpers. Change numbers here first.
// ===== CG Seige — original outdoor FPS. Tunables are in CFG. =====
const CFG={mapSize:140,bots:7,killGoal:25,mag:30,reload:2.1,rpm:650,dmg:28,headDmg:100,
 speed:{stand:5.2,crouch:2.6,prone:1.1,sprint:8},eye:{stand:1.65,crouch:1.05,prone:.42},proneHold:.55};
const touch=matchMedia('(pointer:coarse)').matches;if(touch)document.body.classList.add('touch');
const $=id=>document.getElementById(id);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
