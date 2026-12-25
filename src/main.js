import * as THREE from 'three';

const $=s=>document.querySelector(s), game=$('#game');
let scene, camera, renderer;
let started=false, paused=false, dead=false, won=false;
let flashlightOn=true, battery=100, stamina=100, health=100;
let yaw=0, pitch=0, crouched=false, keys={}, inventoryOpen=false;
const player={pos:new THREE.Vector3(0,1.65,23),vel:new THREE.Vector3()};
const items=[], colliders=[], interactables=[], waypoints=[];
const state={chapter:1,hasBasementKey:false,hasCard:false,truth:false,objective:'找到地下室钥匙',messages:[]};

function mat(c,rough=.85,metal=0){return new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:metal})}
function texture(paint,rx=1,ry=1){const canvas=document.createElement('canvas');canvas.width=canvas.height=512;const ctx=canvas.getContext('2d');paint(ctx,512);const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.repeat.set(rx,ry);return tex}
function floorTexture(){return texture((ctx,s)=>{ctx.fillStyle='#4b504b';ctx.fillRect(0,0,s,s);for(let y=0;y<s;y+=128)for(let x=0;x<s;x+=128){ctx.fillStyle=`rgba(${Math.random()<.5?'150,154,145':'15,19,17'},${.025+Math.random()*.045})`;ctx.fillRect(x+2,y+2,124,124);for(let i=0;i<90;i++){ctx.fillStyle=`rgba(${Math.random()<.5?'215,216,203':'0,0,0'},${Math.random()*.10})`;ctx.fillRect(x+Math.random()*128,y+Math.random()*128,1+Math.random()*10,1+Math.random()*2)}}ctx.strokeStyle='rgba(10,14,12,.65)';ctx.lineWidth=3;for(let p=0;p<=s;p+=128){ctx.beginPath();ctx.moveTo(p,0);ctx.lineTo(p,s);ctx.moveTo(0,p);ctx.lineTo(s,p);ctx.stroke()}for(let i=0;i<900;i++){ctx.fillStyle=`rgba(225,228,215,${Math.random()*.06})`;ctx.fillRect(Math.random()*s,Math.random()*s,1,1)}} ,5,5)}
function wallTexture(){return texture((ctx,s)=>{const g=ctx.createLinearGradient(0,0,s,0);g.addColorStop(0,'#626b64');g.addColorStop(.48,'#747b73');g.addColorStop(1,'#59625c');ctx.fillStyle=g;ctx.fillRect(0,0,s,s);for(let i=0;i<5500;i++){const a=Math.random()*.13;ctx.fillStyle=`rgba(${Math.random()<.5?'225,229,217':'10,17,14'},${a})`;ctx.fillRect(Math.random()*s,Math.random()*s,1+Math.random()*5,1+Math.random()*5)}for(let i=0;i<22;i++){const x=Math.random()*s,w=2+Math.random()*10;const run=ctx.createLinearGradient(x,0,x+w,0);run.addColorStop(0,'rgba(15,22,18,0)');run.addColorStop(.5,'rgba(15,22,18,.22)');run.addColorStop(1,'rgba(15,22,18,0)');ctx.fillStyle=run;ctx.fillRect(x,Math.random()*180,w,150+Math.random()*280)}} ,2,2)}
function box(x,y,z,w,h,d,c,collide=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),c?.isMaterial?c:mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);if(collide)colliders.push(m);return m}
function floor(x,z,w,d){const material=mat(0xffffff,.92);material.map=floorTexture();const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),material);m.rotation.x=-Math.PI/2;m.position.set(x,0,z);m.receiveShadow=true;scene.add(m);return m}
function addLight(x,y,z,color=0xb9cbbf,intensity=1.5,d=8,shadow=false){const l=new THREE.PointLight(color,intensity,d,1.65);l.position.set(x,y,z);l.castShadow=shadow;if(shadow)l.shadow.mapSize.set(512,512);scene.add(l);return l}
function glowingPanel(x,y,z,w,d,color=0xc5d8cf){const m=new THREE.Mesh(new THREE.BoxGeometry(w,.08,d),new THREE.MeshStandardMaterial({color:0x9eaaa2,emissive:color,emissiveIntensity:1.4,roughness:.35}));m.position.set(x,y,z);scene.add(m);return m}

function buildHospital(){
  scene.background=new THREE.Color(0x101411);scene.fog=new THREE.FogExp2(0x151a17,.009);
  const wall=mat(0xc3c9c0,.94), wallDark=mat(0x828b83,.9), ceiling=mat(0x464e49,.96), steel=mat(0x58645e,.48,.58);
  wall.map=wallTexture();wallDark.map=wallTexture();
  floor(0,0,46,56);floor(0,-.025,12,48);
  // Hospital shell, open central sightline, and a low, oppressive ceiling
  box(-23,3,0,1,6,56,wall);box(23,3,0,1,6,56,wall);
  box(0,3,-28,46,6,1,wall);box(0,3,28,46,6,1,wall);
  box(0,6,0,46,.35,56,ceiling,false);
  // Side ward partitions leave broad doorways into the main corridor
  [-20,-12,12,20].forEach(x=>{box(x,3,-8,5,6,1,wallDark);box(x,3,8,5,6,1,wallDark)});
  box(-17,3,-18,11,6,1,wall);box(17,3,-18,11,6,1,wall);
  box(-17,3,18,11,6,1,wall);box(17,3,18,11,6,1,wall);
  // Layered wall rails, ceiling conduits, and worn floor seams add readable scale
  for(const side of [-1,1]){
    box(side*21.9,1.12,0,.12,.14,52,steel,false);
    box(side*22,3.45,0,.18,.12,52,steel,false);
    box(side*21.25,5.4,0,.22,.22,52,steel,false);
  }
  for(let z=-26;z<=26;z+=4){box(-0.04,.012,z,.035,.02,3.8,0x77766d,false);box(-5.7,.01,z,.025,.015,3.8,0x50534f,false);box(5.7,.01,z,.025,.015,3.8,0x50534f,false)}
  // Dried spills and drag marks break up the sterile floor
  stain(-1.8,7.5,1.15,.62);stain(2.1,-4.2,.7,1.1);stain(-3.9,-16,.8,.55);stain(3.8,17,.55,.9);
  // Entrance and sealed exit
  box(0,2,27,7,4,.35,0x151918,true).userData.interaction='门锁住了；需要地下室钥匙才能离开。';
  // Flickering fluorescent fixtures illuminate the scene instead of leaving a black void
  for(let z=-23;z<=25;z+=8){glowingPanel(0,5.72,z,2.8,1.35,z===1?0x9b2b20:0xc5d8cf);addLight(0,5.25,z,z===1?0xff4b2e:0xc7e0d3,z===1?5:11,20)}
  [-20,-8,8,20].forEach(z=>{glowingPanel(-13,5.72,z,2.1,1.1,0xb5c9bd);glowingPanel(13,5.72,z,2.1,1.1,0xaec2b6);addLight(-13,5.2,z,0xbcd2c6,5,12);addLight(13,5.2,z,0xbcd2c6,5,12)});
  addLight(0,4.6,-25,0xff3926,8,14);
  // Suspended ceiling cables and broken light housings
  for(let z=-25;z<27;z+=8){box(-.6,5.87,z,.045,.08,4,0x171c19,false);box(.6,5.87,z,.045,.08,4,0x171c19,false)}
  // Furniture and recognizable bedside equipment
  for(let z=-20;z<17;z+=7){bed(-17,z);bed(17,z+.5)}
  // Abandoned gurneys and IV stands frame the corridor without blocking its sightline
  gurney(-3.8,13);gurney(3.7,-3);gurney(-3.8,-20);ivStand(-2.5,14);ivStand(5,-2);
  // A broad, unobstructed sightline through the central ward corridor
  [-20,-10,0,10,20].forEach(z=>{box(21,1,z,1.3,2,.9,0x68736e,false);box(-21,.8,z,1,1.6,.8,0x69736f,false)});
  for(let i=0;i<18;i++){const b=box(-20+(i%2)*40,1.1,-24+i*2.7,.8,.8,.8,i%3?0x3d4642:0x6c211b,false);b.rotation.y=i*.7}
  // Elevator and a legible, backlit ward directory
  box(0,2.8,-27,5,5,.3,wallDark,true).userData.interaction='电梯已断电，显示屏仍在闪烁。';
  hospitalSign(0,5.58,-26.78,'住院部 · B区','WARD B  /  LEVEL 01');
  // Key interactable
  createPickup(-8,1,-13,'地下室钥匙','通往地下实验区的黄铜钥匙',()=>{state.hasBasementKey=true;state.objective='前往地下停车场';$('#objective b').textContent=state.objective;});
  // Card
  createPickup(16,1,-21,'实验室门卡','写有“N-0”编号的旧门禁卡',()=>{state.hasCard=true});
  createDocument(-15,1,5,'护士值班记录','<p>03:17 交接班。</p><p>零号病房不应当再有人进入。呼吸声音仍能在墙后听见。</p><p>“它记得所有人的名字。”</p>');
  createDocument(14,1,-12,'人体实验记录 N-0','<p>项目编号：N-0</p><p>神经重塑实验在地下第二层进行。</p><p>受试者保留了程序记忆，但失去了大脑皮层的疼痛抑制。</p><p>目前禁止观察者靠近其巡逻范围。</p>');
  // exit objective marker
  const exit=box(0,1.2,25.9,3.8,2.5,.25,0x262d29,false);exit.userData.interaction='推开屋顶逃生门';exit.userData.exit=true;interactables.push(exit);
}
function bed(x,z){box(x,.65,z,4,.18,2,0x5e6964,false);box(x,1.15,z-1,4,1,.18,0x8a948f,false);box(x,1.05,z,.9,.55,1.25,0x9ba39e,false)}
function stain(x,z,rx,rz){const shape=new THREE.Shape(),n=22;for(let i=0;i<n;i++){const a=i/n*Math.PI*2,r=.72+Math.random()*.38,px=Math.cos(a)*rx*r,pz=Math.sin(a)*rz*r;if(!i)shape.moveTo(px,pz);else shape.lineTo(px,pz)}shape.closePath();const mesh=new THREE.Mesh(new THREE.ShapeGeometry(shape),new THREE.MeshBasicMaterial({color:0x401a16,transparent:true,opacity:.66,depthWrite:false}));mesh.rotation.x=-Math.PI/2;mesh.position.set(x,.026,z);scene.add(mesh);for(let i=0;i<5;i++){const drop=new THREE.Mesh(new THREE.CircleGeometry(.035+Math.random()*.055,8),new THREE.MeshBasicMaterial({color:0x4a1b15,transparent:true,opacity:.58,depthWrite:false}));drop.rotation.x=-Math.PI/2;drop.position.set(x+(Math.random()-.5)*rx*2,.027,z+(Math.random()-.5)*rz*2);scene.add(drop)}}
function gurney(x,z){const g=new THREE.Group(),frame=mat(0x56635c,.43,.55),sheet=mat(0x929b8f,.97),rubber=mat(0x171b19,.8);function part(geo,material,px,py,pz){const m=new THREE.Mesh(geo,material);m.position.set(px,py,pz);m.castShadow=true;m.receiveShadow=true;g.add(m);return m}part(new THREE.BoxGeometry(1.55,.12,3.45),frame,0,.78,0);part(new THREE.BoxGeometry(1.42,.2,3.22),sheet,0,.94,0);part(new THREE.BoxGeometry(1.18,.15,.5),mat(0xb4b6aa,.95),0,1.12,-1.18);for(const side of [-1,1]){part(new THREE.BoxGeometry(.045,.48,2.55),frame,side*.76,1.2,.05);part(new THREE.BoxGeometry(.09,.08,2.85),frame,side*.78,1.47,.05);for(const zz of [-1.32,1.32]){const wheel=part(new THREE.CylinderGeometry(.13,.13,.1,12),rubber,side*.53,.25,zz);wheel.rotation.z=Math.PI/2}part(new THREE.CylinderGeometry(.035,.035,.65,8),frame,side*.48,.45,-.9)}part(new THREE.BoxGeometry(1.65,.08,.08),frame,0,1.44,-1.72);g.position.set(x,0,z);scene.add(g)}
function ivStand(x,z){const g=new THREE.Group(),metal=mat(0x87918a,.38,.72),bag=new THREE.MeshStandardMaterial({color:0xadb9b0,roughness:.25,transparent:true,opacity:.7});const pole=new THREE.Mesh(new THREE.CylinderGeometry(.025,.035,2.25,8),metal);pole.position.y=1.12;g.add(pole);const base=new THREE.Mesh(new THREE.CylinderGeometry(.34,.34,.06,12),metal);base.position.y=.09;g.add(base);for(const side of [-1,1]){const arm=new THREE.Mesh(new THREE.BoxGeometry(.42,.035,.035),metal);arm.position.set(side*.2,2.12,0);g.add(arm);const pouch=new THREE.Mesh(new THREE.BoxGeometry(.24,.34,.1),bag);pouch.position.set(side*.19,1.84,0);g.add(pouch)}g.position.set(x,0,z);scene.add(g)}
function hospitalSign(x,y,z,title,sub){const c=document.createElement('canvas');c.width=1024;c.height=180;const ctx=c.getContext('2d');ctx.fillStyle='#26312b';ctx.fillRect(0,0,1024,180);ctx.strokeStyle='#aab9ac';ctx.lineWidth=5;ctx.strokeRect(10,10,1004,160);ctx.fillStyle='#c7d1c7';ctx.font='bold 64px sans-serif';ctx.fillText(title,54,88);ctx.fillStyle='#91a398';ctx.font='30px sans-serif';ctx.fillText(sub,58,137);ctx.fillStyle='#a84335';ctx.fillRect(890,42,66,96);ctx.fillStyle='#eee';ctx.font='bold 55px sans-serif';ctx.fillText('B',906,108);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;const backing=new THREE.Mesh(new THREE.BoxGeometry(4.4,.82,.12),mat(0x1d2521,.45,.25));backing.position.set(x,y,z-.04);scene.add(backing);const sign=new THREE.Mesh(new THREE.PlaneGeometry(4.25,.68),new THREE.MeshStandardMaterial({map:tex,emissive:0x233027,emissiveIntensity:.45,roughness:.55}));sign.position.set(x,y,z+.03);scene.add(sign)}

function createPickup(x,y,z,name,desc,onGet){const m=new THREE.Mesh(new THREE.BoxGeometry(.35,.12,.25),mat(0xb4a16e,.3,.45));m.position.set(x,y,z);m.userData={pickup:true,name,desc,onGet};scene.add(m);interactables.push(m);}
function createDocument(x,y,z,title,text){const m=new THREE.Mesh(new THREE.BoxGeometry(.55,.06,.4),mat(0xaaa68f,.9));m.position.set(x,y,z);m.userData={document:true,title,text};scene.add(m);interactables.push(m)}

let monster;
function createMonster(){
  const g=new THREE.Group();
  const skin=mat(0xb4b6aa,.65);const cloth=mat(0xb5b0a1,.9);const dark=mat(0x1a1a18,.8);
  const torso=new THREE.Mesh(new THREE.CapsuleGeometry(.42,.95,5,8),cloth);torso.position.y=1.55;g.add(torso);
  const head=new THREE.Mesh(new THREE.SphereGeometry(.35,12,10),skin);head.scale.set(.82,1.18,.85);head.position.y=2.55;g.add(head);
  for(let x of [-.45,.45]){const arm=new THREE.Mesh(new THREE.CapsuleGeometry(.11,1.15,4,6),skin);arm.position.set(x,1.45,0);arm.rotation.z=x>0?-.18:.18;g.add(arm)}
  for(let x of [-.24,.24]){const leg=new THREE.Mesh(new THREE.CapsuleGeometry(.14,1.15,4,6),dark);leg.position.set(x,.55,0);g.add(leg)}
  const eye=new THREE.Mesh(new THREE.SphereGeometry(.025),mat(0x8f0d0d,.3));eye.position.set(.11,2.58,.31);g.add(eye);const eye2=eye.clone();eye2.position.x=-.11;g.add(eye2);
  g.position.set(0,0,-12);g.userData={state:'PATROL',speed:1.1,search:0};scene.add(g);monster=g;
  waypoints.push(new THREE.Vector3(15,0,-18),new THREE.Vector3(0,0,-14),new THREE.Vector3(-15,0,-5),new THREE.Vector3(0,0,8),new THREE.Vector3(15,0,12));
}

function init(){
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(74,innerWidth/innerHeight,.05,100);camera.rotation.order='YXZ';
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.45;game.appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0xc3d2c8,0x41453f,1.7));
 buildHospital();createMonster();
 camera.position.copy(player.pos);bindControls();animate();
}

let ambience;
function addAudio(){try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.type='sawtooth';o.frequency.value=43;f.type='lowpass';f.frequency.value=120;g.gain.value=.012;o.connect(f).connect(g).connect(ctx.destination);o.start();ambience=ctx}catch(e){}}

function bindControls(){
 window.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Escape')togglePause();if(e.code==='KeyE')interact();if(e.code==='KeyF')toggleLight();if(e.code==='Tab'){e.preventDefault();toggleInventory()}if(e.code==='ControlLeft'||e.code==='ControlRight')crouched=true});
 window.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ControlLeft'||e.code==='ControlRight')crouched=false});
 document.addEventListener('mousedown',()=>{if(started&&!paused&&document.pointerLockElement!==renderer.domElement&&!inventoryOpen)renderer.domElement.requestPointerLock()});
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&!paused&&!inventoryOpen){yaw-=e.movementX*.0022;pitch-=e.movementY*.0020;pitch=Math.max(-1.35,Math.min(1.35,pitch))}});
 $('#startBtn').onclick=()=>startGame();$('#continueBtn').onclick=()=>loadGame();$('#resumeBtn').onclick=()=>togglePause(false);$('#restartBtn').onclick=()=>location.reload();$('#retryBtn').onclick=()=>location.reload();$('#endingRestart').onclick=()=>location.reload();
 $('#closeInventory').onclick=()=>toggleInventory(false);$('#inventoryTouch').onclick=()=>toggleInventory();$('#lightTouch').onclick=toggleLight;$('#flashlightIndicator').onclick=toggleLight;$('#interactTouch').onclick=interact;$('#crouchTouch').onclick=()=>crouched=!crouched;
 $('#closeDocument').onclick=()=>$('#document').classList.remove('active');
 setupTouch();
}

const touch={moveX:0,moveY:0,run:false};
function setupTouch(){const joy=$('#joystick'),stick=joy.querySelector('i');let joyId=null;joy.addEventListener('touchstart',e=>{joyId=e.changedTouches[0].identifier},{passive:true});joy.addEventListener('touchmove',e=>{for(const t of e.touches){if(t.identifier===joyId){const r=joy.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;touch.moveX=Math.max(-1,Math.min(1,(t.clientX-cx)/38));touch.moveY=Math.max(-1,Math.min(1,(t.clientY-cy)/38));stick.style.transform=`translate(${touch.moveX*26}px,${touch.moveY*26}px)`}}},{passive:false});joy.addEventListener('touchend',()=>{joyId=null;touch.moveX=touch.moveY=0;stick.style.transform=''},{passive:true});
 $('#runTouch').ontouchstart=()=>touch.run=true;$('#runTouch').ontouchend=()=>touch.run=false;
 let lx,ly;$('#lookArea').addEventListener('touchstart',e=>{lx=e.touches[0].clientX;ly=e.touches[0].clientY},{passive:true});$('#lookArea').addEventListener('touchmove',e=>{const t=e.touches[0];yaw-=((t.clientX-lx)*.006);pitch-=((t.clientY-ly)*.006);pitch=Math.max(-1.35,Math.min(1.35,pitch));lx=t.clientX;ly=t.clientY},{passive:true});}

function startGame(){
  $('#mainmenu').classList.remove('active');
  $('#hud').classList.add('active');
  started=true;
  if(!ambience)addAudio();
  try{if(ambience?.resume)ambience.resume()}catch(e){}
  try{if(!matchMedia('(pointer:coarse)').matches)renderer.domElement.requestPointerLock()}catch(e){}
  camera.position.copy(player.pos);
  renderer.render(scene,camera);
}
function loadGame(){startGame();try{const s=JSON.parse(localStorage.getItem('midnightSave'));if(s){player.pos.set(s.x,s.y,s.z);state.chapter=s.chapter||1}}catch(e){}}
function saveGame(){localStorage.setItem('midnightSave',JSON.stringify({x:player.pos.x,y:player.pos.y,z:player.pos.z,chapter:state.chapter,truth:state.truth,hasBasementKey:state.hasBasementKey}))}
function togglePause(force){paused=force??!paused;$('#pause').classList.toggle('active',paused);if(!paused&&document.pointerLockElement===null&&started&&!matchMedia('(pointer:coarse)').matches)renderer.domElement.requestPointerLock();}
function toggleLight(){flashlightOn=!flashlightOn}
function toggleInventory(force){inventoryOpen=force??!inventoryOpen;$('#inventory').classList.toggle('active',inventoryOpen);if(inventoryOpen&&document.pointerLockElement)document.exitPointerLock();renderInventory()}
function renderInventory(){const box=$('#items');box.innerHTML='';const inv=[{icon:'▣',name:'物品栏状态',desc:'生存者背包'},{icon:'🔋',name:'手电筒电池',desc:'剩余'+Math.ceil(battery)+'%'},...(state.hasBasementKey?[{icon:'⚿',name:'地下室钥匙',desc:'腐蚀的黄铜钥匙'}]:[]),...(state.hasCard?[{icon:'▤',name:'实验室门卡',desc:'门禁编号 N-0'}]:[])];inv.forEach((it,i)=>{const b=document.createElement('button');b.className='item'+(i?'':' selected');b.innerHTML=`<span class="icon">${it.icon}</span>${it.name}<small>${it.desc}</small>`;b.onclick=()=>{box.querySelectorAll('.item').forEach(x=>x.classList.remove('selected'));b.classList.add('selected');$('#itemDetail h3').textContent=it.name;$('#itemDetail p:last-child').textContent=it.desc};box.appendChild(b)})}

function interact(){if(!started||paused||inventoryOpen)return;const origin=camera.position.clone(),dir=new THREE.Raycaster();dir.setFromCamera(new THREE.Vector2(0,0),camera);const hits=dir.intersectObjects(interactables,true);if(!hits.length||hits[0].distance>3)return;const m=hits[0].object,u=m.userData;
 if(u.pickup){u.onGet?.();scene.remove(m);interactables.splice(interactables.indexOf(m),1);showToast(u.name+' 已拾取');saveGame()}
 else if(u.document){$('#docTitle').textContent=u.title;$('#docText').innerHTML=u.text;$('#document').classList.add('active');state.truth=true}
 else if(u.exit){if(state.hasBasementKey){won=true;$('#ending').classList.add('active');$('#endingTitle').textContent=state.truth?'真相揭露结局':'普通逃生结局';$('#endingText').textContent=state.truth?'你带着实验记录离开了医院。零号仍在门内，广播最后播出你的名字。':'你逃离了，但地下设施的秘密仍埋在黑暗中。'}else showToast('门被电磁锁封死')}
}

let toastEl;
function showToast(text){if(!toastEl){toastEl=document.createElement('div');toastEl.style.cssText='position:fixed;z-index:25;left:50%;bottom:12%;transform:translateX(-50%);padding:10px 16px;background:#111714;border-left:2px solid #aebcb5;font-size:12px';document.body.appendChild(toastEl)}toastEl.textContent=text;toastEl.style.opacity=1;clearTimeout(toastEl.timer);toastEl.timer=setTimeout(()=>toastEl.style.opacity=0,2200)}

let wanderIndex=0, monsterSeen=0;
function updatePlayer(dt){
 if(!started||paused||inventoryOpen||won||dead)return;
 camera.rotation.set(pitch,yaw,0);
 let forward=(keys.KeyW||keys.ArrowUp?1:0)-(keys.KeyS||keys.ArrowDown?1:0)-touch.moveY;
 let right=(keys.KeyD?1:0)-(keys.KeyA?1:0)+touch.moveX;
 const moving=Math.abs(forward)+Math.abs(right)>.05;const running=(keys.ShiftLeft||keys.ShiftRight||touch.run)&&moving&&stamina>2&&!crouched;
 if(running)stamina=Math.max(0,stamina-dt*18);else stamina=Math.min(100,stamina+dt*10);
 const speed=crouched?1.15:(running?5.2:2.65);
 const dir=new THREE.Vector3(right,0,-forward).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw);
 const next=player.pos.clone().addScaledVector(dir,speed*dt);next.y=crouched?1.12:1.65;
 if(!blocked(next)){player.pos.copy(next)}
 camera.position.lerp(player.pos,.85);camera.position.y=crouched?1.12:1.65;
 $('#staminaFill').style.width=stamina+'%';
 if(flashlightOn&&battery>0){battery=Math.max(0,battery-dt*.32);$('#batteryText').textContent=Math.ceil(battery)+'%'}else $('#batteryText').textContent='OFF';
 updateInteraction();
}

function blocked(p){for(const c of colliders){const box=new THREE.Box3().setFromObject(c);if(p.x>box.min.x-.25&&p.x<box.max.x+.25&&p.z>box.min.z-.25&&p.z<box.max.z+.25&&p.y<box.max.y)return true}return false}
function updateInteraction(){const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(0,0),camera);const hit=ray.intersectObjects(interactables,true)[0];const el=$('#interaction');if(hit&&hit.distance<3){el.classList.add('visible');el.querySelector('span').textContent=hit.object.userData.exit?'逃生门':hit.object.userData.document?'阅读档案':hit.object.userData.pickup?'拾取 '+hit.object.userData.name:'检查'}else el.classList.remove('visible')}

let spot;
function updateLight(){if(!spot){spot=new THREE.SpotLight(0xd7e6dc,flashlightOn&&battery>0?4:0,18,Math.PI/7,.55,1.4);spot.position.copy(camera.position);spot.target.position.set(0,0,-1);camera.add(spot);camera.add(spot.target);scene.add(camera)}spot.intensity=flashlightOn&&battery>0?4:0;spot.position.copy(camera.position);spot.target.position.copy(camera.position).add(new THREE.Vector3(0,0,-1).applyEuler(camera.rotation));}

function updateMonster(dt){if(!monster||dead||won)return;const mp=monster.position.clone(),pp=player.pos.clone();pp.y=mp.y;const dist=mp.distanceTo(pp);const canSee=dist<14&&hasLineOfSight(monster.position,camera.position);if(canSee){monster.userData.state='CHASE';monsterSeen=3}else if(monsterSeen>0){monsterSeen-=dt;if(monster.userData.state==='CHASE')monster.userData.state='SEARCH'}else if(monster.userData.state==='CHASE'||monster.userData.state==='SEARCH')monster.userData.state='RETURN';
 if(monster.userData.state==='CHASE'){monster.lookAt(player.pos.x,monster.position.y,player.pos.z);moveMonsterToward(player.pos,dt,(dist<6?3.5:2.8));if(dist<1.05)killPlayer()}
 else{if(monster.position.distanceTo(waypoints[wanderIndex])<1.2)wanderIndex=(wanderIndex+1)%waypoints.length;monster.lookAt(waypoints[wanderIndex].x,monster.position.y,waypoints[wanderIndex].z);moveMonsterToward(waypoints[wanderIndex],dt,1.15)}
}
function moveMonsterToward(target,dt,speed){const d=target.clone().sub(monster.position);d.y=0;if(d.lengthSq()<.01)return;d.normalize();const next=monster.position.clone().addScaledVector(d,speed*dt);if(!blocked(next))monster.position.copy(next)}
function hasLineOfSight(a,b){const ray=new THREE.Raycaster(a,b.clone().sub(a).normalize(),0,a.distanceTo(b));return ray.intersectObjects(colliders,false).length===0}
function killPlayer(){dead=true;$('#death').classList.add('active');$('#hud').classList.remove('active')}

let previousFrame=performance.now();
function animate(now=performance.now()){requestAnimationFrame(animate);const dt=Math.min((now-previousFrame)/1000,.05);previousFrame=now;updatePlayer(dt);updateMonster(dt);updateLight();if(Math.random()<.0008&&started&&!paused){$('#vignette').animate([{opacity:.2},{opacity:1}],{duration:150,direction:'alternate',iterations:3})}renderer.render(scene,camera)}

init();
