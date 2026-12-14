// scene.js: Renderer, camera, sky shader, lighting, procedural textures and materials.
// ---------- renderer / scene ----------
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,touch?1.5:2));
R.outputEncoding=THREE.sRGBEncoding;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
document.body.prepend(R.domElement);
const S=new THREE.Scene();const HORIZON=new THREE.Color(0xbdb3a4);S.fog=new THREE.Fog(HORIZON,30,170);
const cam=new THREE.PerspectiveCamera(72,1,.03,600);S.add(cam);
function rs(){R.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}addEventListener('resize',rs);rs();
const SUN=new THREE.Vector3(.55,.62,.35).normalize();
// sky dome with gradient, sun and drifting clouds
const sky=new THREE.Mesh(new THREE.SphereGeometry(500,32,16),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{t:{value:0},sun:{value:SUN}},
 vertexShader:`varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying vec3 d;uniform float t;uniform vec3 sun;
 float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}
 float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
 float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*n(p);p*=2.03;a*=.5;}return v;}
 void main(){float y=d.y;vec3 zen=vec3(.34,.39,.46),hor=vec3(.74,.70,.64);
  vec3 c=mix(hor,zen,pow(clamp(y,0.,1.),.55));
  float s=max(dot(d,sun),0.);c+=vec3(1.,.85,.6)*pow(s,8.)*.35+vec3(1.,.95,.85)*smoothstep(.9985,.9993,s)*3.;
  if(y>0.){vec2 uv=d.xz/(y+.15)*1.6+vec2(t*.01,t*.004);float cl=smoothstep(.5,.8,fbm(uv));c=mix(c,vec3(.5,.47,.45)*(.85+.3*s),cl*smoothstep(0.,.25,y)*.85);}
  else c=mix(hor,vec3(.4,.36,.32),clamp(-y*4.,0.,1.));
  gl_FragColor=vec4(c,1.);}`}));
S.add(sky);
S.add(new THREE.HemisphereLight(0xd8d4cc,0x5c5044,.75));
const sunL=new THREE.DirectionalLight(0xffe0bc,1.25);sunL.castShadow=true;sunL.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);
const sc=sunL.shadow.camera;sc.left=sc.bottom=-45;sc.right=sc.top=45;sc.far=200;sunL.shadow.bias=-.0005;S.add(sunL,sunL.target);
// ---------- procedural textures ----------
function tex(w,draw,rep){const c=document.createElement('canvas');c.width=c.height=w;const g=c.getContext('2d');draw(g,w);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep,rep);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
function noise(g,w,cols,n,s){for(let i=0;i<n;i++){g.fillStyle=cols[(Math.random()*cols.length)|0];g.globalAlpha=.15+Math.random()*.35;const r=Math.random()*s+1;g.fillRect(Math.random()*w,Math.random()*w,r,r)}g.globalAlpha=1}
const grassT=tex(512,(g,w)=>{g.fillStyle='#6b5f4b';g.fillRect(0,0,w,w);noise(g,w,['#544a3a','#80735c','#46402f','#6c6a45','#8d8575'],9000,4)});
const brickT=tex(256,(g,w)=>{g.fillStyle='#8c8174';g.fillRect(0,0,w,w);for(let y=0,r=0;y<w;y+=16,r++)for(let x=-(r%2)*20;x<w;x+=40){g.fillStyle=['#8e4a37','#7c3f30','#9b5a42','#6e463a'][(Math.random()*4)|0];g.fillRect(x+1,y+1,38,14)}noise(g,w,['#2a211c','#b5a898'],1800,4)});
const plasterT=tex(256,(g,w)=>{g.fillStyle='#bcae92';g.fillRect(0,0,w,w);noise(g,w,['#a89a80','#cdc0a6','#6f6455'],3500,4);for(let i=0;i<3;i++){const x=40+Math.random()*170,y=40+Math.random()*170;for(let k=0;k<45;k++){g.fillStyle=Math.random()<.5?'#8a645066':'#6f605066';g.fillRect(x+(Math.random()-.5)*44,y+(Math.random()-.5)*28,4+Math.random()*10,3+Math.random()*7)}}g.strokeStyle='#4a3c3099';for(let i=0;i<5;i++){let x=Math.random()*w,y=Math.random()*w;g.beginPath();g.moveTo(x,y);for(let k=0;k<5;k++){x+=Math.random()*16-4;y+=Math.random()*22;g.lineTo(x,y)}g.stroke()}const gr=g.createLinearGradient(0,0,0,w);gr.addColorStop(0,'#0000');gr.addColorStop(1,'#2a201855');g.fillStyle=gr;g.fillRect(0,0,w,w)});
const roadT=tex(256,(g,w)=>{g.fillStyle='#4c4a46';g.fillRect(0,0,w,w);for(let y=0,r=0;y<w;y+=16,r++)for(let x=-(r%2)*10;x<w;x+=21){const v=80+Math.random()*40|0;g.fillStyle=`rgb(${v+6},${v+2},${v-4})`;g.fillRect(x+1,y+1,19,14)}noise(g,w,['#6b5a42','#2c2a27'],1500,6)});
const craterT=tex(128,(g,w)=>{const r=g.createRadialGradient(64,64,4,64,64,64);r.addColorStop(0,'#0e0b09');r.addColorStop(.55,'#2a2018');r.addColorStop(.85,'#4a3a28');r.addColorStop(1,'#5a4a3800');g.fillStyle=r;g.fillRect(0,0,w,w)});
const dirtT=tex(256,(g,w)=>{g.fillStyle='#8a7353';g.fillRect(0,0,w,w);noise(g,w,['#6e5a40','#a08a66','#5a4a35'],4000,3)});
const concT=tex(256,(g,w)=>{g.fillStyle='#a9a59c';g.fillRect(0,0,w,w);noise(g,w,['#8f8b83','#bfbbb2','#77736c'],5000,3);g.strokeStyle='#0002';g.strokeRect(1,1,w-2,w-2)});
const woodT=tex(256,(g,w)=>{g.fillStyle='#a5763f';g.fillRect(0,0,w,w);for(let y=0;y<w;y+=4){g.fillStyle=`rgba(80,45,15,${Math.random()*.25})`;g.fillRect(0,y,w,2)}g.strokeStyle='#5a3a18';g.lineWidth=14;g.strokeRect(7,7,w-14,w-14);g.beginPath();g.moveTo(0,0);g.lineTo(w,w);g.stroke()});
const sandT=tex(256,(g,w)=>{g.fillStyle='#b9a679';g.fillRect(0,0,w,w);g.strokeStyle='#8d7c55';g.lineWidth=3;for(let y=0;y<w;y+=32)for(let x=(y/32%2)*32;x<w+64;x+=64){g.beginPath();g.ellipse(x,y+16,30,14,0,0,7);g.stroke()}noise(g,w,['#a08f64','#c9b88c'],2000,2)});
// war-torn city and trench textures. The map builds its own UVs (one unit = one tile), so these do not repeat on their own
const asphaltT=tex(256,(g,w)=>{g.fillStyle='#3d3d3e';g.fillRect(0,0,w,w);noise(g,w,['#2c2c2d','#4e4e4f','#55524c','#25252a'],6000,3);g.strokeStyle='#161617';g.lineWidth=1.5;for(let i=0;i<6;i++){let x=Math.random()*w,y=Math.random()*w;g.beginPath();g.moveTo(x,y);for(let k=0;k<6;k++){x+=Math.random()*40-20;y+=Math.random()*40-20;g.lineTo(x,y)}g.stroke()}});
const pavementT=tex(256,(g,w)=>{g.fillStyle='#8f8b82';g.fillRect(0,0,w,w);noise(g,w,['#7c786f','#a29e94','#6a665e'],4000,3);g.strokeStyle='#3a3833';g.lineWidth=2;for(let i=0;i<=w;i+=64){g.beginPath();g.moveTo(i,0);g.lineTo(i,w);g.moveTo(0,i);g.lineTo(w,i);g.stroke()}});
const earthT=tex(256,(g,w)=>{g.fillStyle='#6a553c';g.fillRect(0,0,w,w);for(let y=0;y<w;y+=20){g.fillStyle=['#5b472f55','#7a634a55','#4a3a2955'][(y/20|0)%3];g.fillRect(0,y+Math.random()*8,w,6+Math.random()*10)}noise(g,w,['#4a3a29','#8a7253','#3a2d20','#9a8b72'],5000,3)});
const mudT=tex(256,(g,w)=>{g.fillStyle='#4a3b2a';g.fillRect(0,0,w,w);noise(g,w,['#3a2d20','#5a4a36','#2e2418'],4500,4);for(let i=0;i<7;i++){g.fillStyle='#2b241b99';g.beginPath();g.ellipse(Math.random()*w,Math.random()*w,10+Math.random()*26,5+Math.random()*10,0,0,7);g.fill()}});
const plankT=tex(256,(g,w)=>{for(let y=0;y<w;y+=32){const v=120+Math.random()*40|0;g.fillStyle=`rgb(${v+30},${v},${v-45})`;g.fillRect(0,y,w,32);g.fillStyle='#2a1c0e';g.fillRect(0,y,w,2);for(let k=0;k<5;k++){g.fillStyle=`rgba(60,35,12,${Math.random()*.3})`;g.fillRect(0,y+4+Math.random()*24,w,1)}g.fillStyle='#1c1208';for(const x of[10,w-10]){g.fillRect(x,y+14,3,3)}}});
const scorchT=tex(256,(g,w)=>{g.fillStyle='#4a3e32';g.fillRect(0,0,w,w);noise(g,w,['#2a2119','#6a5c4a','#1a1511','#80725e'],7000,4)});
// dirty, chipped paint for wrecks (tinted by each material's colour) and ribbed steel for containers
const grimeT=tex(256,(g,w)=>{g.fillStyle='#e8e4dc';g.fillRect(0,0,w,w);noise(g,w,['#c8beac','#ffffff','#a89a88'],1600,6);for(let i=0;i<7;i++){const x=Math.random()*w,y=Math.random()*w,r=8+Math.random()*22,q=g.createRadialGradient(x,y,1,x,y,r);q.addColorStop(0,'#5a3418aa');q.addColorStop(1,'#5a341800');g.fillStyle=q;g.fillRect(x-r,y-r,r*2,r*2)}noise(g,w,['#6a4a30','#3a332c'],160,3)},1);
const corrT=tex(128,(g,w)=>{g.fillStyle='#d8d4cc';g.fillRect(0,0,w,w);for(let x=0;x<w;x+=16){g.fillStyle='#00000055';g.fillRect(x,0,5,w);g.fillStyle='#ffffff55';g.fillRect(x+8,0,3,w)}noise(g,w,['#8a5a38','#5a4632','#3a332c'],900,4)},3);
const lam=o=>new THREE.MeshLambertMaterial(o);
const M={grass:lam({map:grassT}),conc:lam({map:concT}),wood:lam({map:woodT,color:0x8a7d70}),stone:lam({map:concT,color:0x8c847a}),sand:lam({map:sandT}),brick:lam({map:brickT}),plaster:lam({map:plasterT}),road:lam({map:roadT}),
 crater:lam({map:craterT,transparent:true,depthWrite:false}),roof:lam({color:0x4a3b35}),bark:lam({color:0x3a2e26}),metal:lam({map:grimeT,color:0x45433a}),char:lam({map:grimeT,color:0x282421}),
 asphalt:lam({map:asphaltT}),pavement:lam({map:pavementT}),earth:lam({map:earthT,side:THREE.DoubleSide}),mud:lam({map:mudT}),plank:lam({map:plankT}),bowl:lam({map:scorchT,vertexColors:true}),
 timber:lam({color:0x4a3624}),rust:lam({map:grimeT,color:0x7a4c32}),olive:lam({map:grimeT,color:0x5a6040}),camo:lam({map:grimeT,color:0x626044}),blue:lam({map:grimeT,color:0x3a505c}),red:lam({map:grimeT,color:0x7c3a30}),cream:lam({map:grimeT,color:0x9a9076}),corrRust:lam({map:corrT,color:0x8a5038}),corrOlive:lam({map:corrT,color:0x5c6244}),paint:lam({color:0xd8cfa8,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-4}),wire:new THREE.MeshBasicMaterial({color:0x2a2a2a}),dark:lam({color:0x14120f})};
