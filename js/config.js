// config.js: Tunable settings + shared helpers. Change numbers here first.
// ===== CG Seige — original outdoor FPS. Tunables are in CFG. =====
const CFG={mapSize:140,bots:7,holdGoal:100,zone:{x:10,z:8},mag:30,reload:2.1,rpm:650,bodyDmg:75,limbDmg:35,headDmg:100,
 speed:{stand:6.2,crouch:3.1,prone:1.3,sprint:9.6},eye:{stand:1.65,crouch:1.05,prone:.5},slideTime:.85,slideSpeed:11,flipTime:.8,rollEarly:.35,wobble:3,adsWobble:1.7,breath:3};
const touch=matchMedia('(pointer:coarse)').matches;if(touch)document.body.classList.add('touch');
const $=id=>document.getElementById(id);
let seed=7;const rnd=()=>(seed=(seed*16807)%2147483647)/2147483647;
