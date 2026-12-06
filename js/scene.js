// scene.js: Renderer, camera, sky shader, lighting, procedural textures and materials.
// ---------- renderer / scene ----------
const R=new THREE.WebGLRenderer({antialias:true});R.setPixelRatio(Math.min(devicePixelRatio,touch?1.5:2));
R.outputEncoding=THREE.sRGBEncoding;R.shadowMap.enabled=true;R.shadowMap.type=THREE.PCFSoftShadowMap;R.toneMapping=THREE.ACESFilmicToneMapping;R.toneMappingExposure=1.05;
document.body.prepend(R.domElement);
const S=new THREE.Scene();const HORIZON=new THREE.Color(0xcfe0ee);S.fog=new THREE.Fog(HORIZON,40,190);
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
 void main(){float y=d.y;vec3 zen=vec3(.16,.38,.72),hor=vec3(.81,.88,.93);
  vec3 c=mix(hor,zen,pow(clamp(y,0.,1.),.55));
  float s=max(dot(d,sun),0.);c+=vec3(1.,.85,.6)*pow(s,8.)*.35+vec3(1.,.95,.85)*smoothstep(.9985,.9993,s)*3.;
  if(y>0.){vec2 uv=d.xz/(y+.15)*1.6+vec2(t*.01,t*.004);float cl=smoothstep(.5,.8,fbm(uv));c=mix(c,vec3(1.)*(.85+.15*s),cl*smoothstep(0.,.25,y)*.85);}
  else c=mix(hor,vec3(.55,.6,.55),clamp(-y*4.,0.,1.));
  gl_FragColor=vec4(c,1.);}`}));
S.add(sky);
S.add(new THREE.HemisphereLight(0xcfe3ff,0x5a6b3a,.65));
const sunL=new THREE.DirectionalLight(0xfff1dc,1.5);sunL.castShadow=true;sunL.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);
const sc=sunL.shadow.camera;sc.left=sc.bottom=-45;sc.right=sc.top=45;sc.far=200;sunL.shadow.bias=-.0005;S.add(sunL,sunL.target);
// ---------- procedural textures ----------
function tex(w,draw,rep){const c=document.createElement('canvas');c.width=c.height=w;const g=c.getContext('2d');draw(g,w);const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;if(rep)t.repeat.set(rep,rep);t.encoding=THREE.sRGBEncoding;t.anisotropy=8;return t}
function noise(g,w,cols,n,s){for(let i=0;i<n;i++){g.fillStyle=cols[(Math.random()*cols.length)|0];g.globalAlpha=.15+Math.random()*.35;const r=Math.random()*s+1;g.fillRect(Math.random()*w,Math.random()*w,r,r)}g.globalAlpha=1}
const grassT=tex(512,(g,w)=>{g.fillStyle='#5d7a35';g.fillRect(0,0,w,w);noise(g,w,['#4a6a28','#71913f','#86a34c','#3f5a22','#8a7a4a'],9000,4)},45);
const dirtT=tex(256,(g,w)=>{g.fillStyle='#8a7353';g.fillRect(0,0,w,w);noise(g,w,['#6e5a40','#a08a66','#5a4a35'],4000,3)});
const concT=tex(256,(g,w)=>{g.fillStyle='#a9a59c';g.fillRect(0,0,w,w);noise(g,w,['#8f8b83','#bfbbb2','#77736c'],5000,3);g.strokeStyle='#0002';g.strokeRect(1,1,w-2,w-2)});
const woodT=tex(256,(g,w)=>{g.fillStyle='#a5763f';g.fillRect(0,0,w,w);for(let y=0;y<w;y+=4){g.fillStyle=`rgba(80,45,15,${Math.random()*.25})`;g.fillRect(0,y,w,2)}g.strokeStyle='#5a3a18';g.lineWidth=14;g.strokeRect(7,7,w-14,w-14);g.beginPath();g.moveTo(0,0);g.lineTo(w,w);g.stroke()});
const sandT=tex(256,(g,w)=>{g.fillStyle='#b9a679';g.fillRect(0,0,w,w);g.strokeStyle='#8d7c55';g.lineWidth=3;for(let y=0;y<w;y+=32)for(let x=(y/32%2)*32;x<w+64;x+=64){g.beginPath();g.ellipse(x,y+16,30,14,0,0,7);g.stroke()}noise(g,w,['#a08f64','#c9b88c'],2000,2)});
function contT(col){return tex(256,(g,w)=>{g.fillStyle=col;g.fillRect(0,0,w,w);for(let x=0;x<w;x+=16){g.fillStyle='#0003';g.fillRect(x,0,6,w);g.fillStyle='#fff1';g.fillRect(x+8,0,3,w)}noise(g,w,['#5a3a20','#0008'],600,3)})}
const M={grass:new THREE.MeshLambertMaterial({map:grassT}),conc:new THREE.MeshLambertMaterial({map:concT}),wood:new THREE.MeshLambertMaterial({map:woodT}),sand:new THREE.MeshLambertMaterial({map:sandT}),
 cont:['#2f6a8f','#9c3b2b','#3f7d4a','#c28a2c'].map(c=>new THREE.MeshLambertMaterial({map:contT(c)})),bark:new THREE.MeshLambertMaterial({color:0x5b4330}),
 leaf:new THREE.MeshLambertMaterial({color:0x3d6b2f}),leaf2:new THREE.MeshLambertMaterial({color:0x4f7d36}),metal:new THREE.MeshLambertMaterial({color:0x6c7278}),dirt:new THREE.MeshLambertMaterial({map:dirtT}),
 barrel:new THREE.MeshLambertMaterial({color:0x7a2f22})};
