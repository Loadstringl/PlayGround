import * as THREE from 'three';

const $=s=>document.querySelector(s), game=$('#game');
let scene, camera, renderer, clock;
let started=false, paused=false, dead=false, won=false;
let flashlightOn=true, battery=100, stamina=100, health=100;
let yaw=0, pitch=0, crouched=false, keys={}, inventoryOpen=false;
const player={pos:new THREE.Vector3(0,1.65,11),vel:new THREE.Vector3()};
const items=[], colliders=[], interactables=[], waypoints=[];
const state={chapter:1,hasBasementKey:false,hasCard:false,truth:false,objective:'找到地下室钥匙',messages:[]};

function mat(c,rough=.85,metal=0){return new THREE.MeshStandardMaterial({color:c,roughness:rough,metalness:metal})}
function box(x,y,z,w,h,d,c,collide=true){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(c));m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;scene.add(m);if(collide)colliders.push(m);return m}
function floor(x,z,w,d,c=0x171c1a){const m=new THREE.Mesh(new THREE.PlaneGeometry(w,d),mat(c,.95));m.rotation.x=-Math.PI/2;m.position.set(x,0,z);m.receiveShadow=true;scene.add(m);return m}
function addLight(x,y,z,color=0xb9cbbf,intensity=1.5,d=8){const l=new THREE.PointLight(color,intensity,d,2);l.position.set(x,y,z);l.castShadow=true;l.shadow.mapSize.set(512,512);scene.add(l);return l}

function buildHospital(){
  scene.background=new THREE.Color(0x020303);scene.fog=new THREE.FogExp2(0x030505,.035);
  floor(0,0,46,56,0x171a18); floor(0,-.02,14,44,0x0d1010);
  // Outer shell
  box(-23,3,0,1,6,56,0x252927);box(23,3,0,1,6,56,0x252927);
  box(0,3,-28,46,6,1,0x252927);box(0,3,28,46,6,1,0x252927);
  // Main corridor and room walls
  box(0,3,0,1,6,38,0x313632,false); // central divider visual
  [-20,-12,-4,4,12,20].forEach((x)=>{box(x,3,-8,5,6,1,0x323934);box(x,3,8,5,6,1,0x323934)});
  // openings and wall segments create real connected rooms
  box(-17,3,-18,11,6,1,0x252927);box(-6,3,-18,11,6,1,0x252927);box(7,3,-18,11,6,1,0x252927);box(18,3,-18,11,6,1,0x252927);
  box(-17,3,18,11,6,1,0x252927);box(-6,3,18,11,6,1,0x252927);box(7,3,18,11,6,1,0x252927);box(18,3,18,11,6,1,0x252927);
  // entrance and exit
  box(0,2,27,7,4,.35,0x151918,true).userData.interaction='门锁住了；需要地下室钥匙才能离开。';
  // ceiling fixtures
  [-22,-14,-6,2,10,18,26].forEach(z=>addLight(-14,5.2,z,0xc3d8cf,.7,13));
  [-22,-14,-6,2,10,18,26].forEach(z=>addLight(14,5.2,z,0x9ab1a5,.5,11));
  addLight(0,5,-25,0xb84d3b,1.2,7);
  // furniture
  for(let z=-20;z<17;z+=7){bed(-17,z);bed(17,z+.5)}
  [ -21,-13,-5,5,13,21].forEach(z=>{const c=box(0,1.1,z,3.2,.15,.5,0x7b8580,false);c.rotation.y=.08});
  // medical props and corridor detail
  [-20,-10,0,10,20].forEach(z=>{box(21,1,z,1.3,2,.9,0x68736e,false);box(-21,.8,z,1,1.6,.8,0x69736f,false)});
  for(let i=0;i<18;i++){const b=box(-20+(i%2)*40,1.1,-24+i*2.7,.8,.8,.8,i%3?0x3d4642:0x6c211b,false);b.rotation.y=i*.7}
  // Elevator
  box(0,2.8,-27,5,5,.3,0x4a524e,true).userData.interaction='电梯已断电，显示屏仍在闪烁。';
  // Key interactable
  createPickup(-8,1,-13,'地下室钥匙','通往地下实验区的黄铜钥匙',()=>{state.hasBasementKey=true;state.objective='前往地下停车场';document.query('#objective b')?.replaceChildren();});
  // Card
  createPickup(16,1,-21,'实验室门卡','写有“N-0”编号的旧门禁卡',()=>{state.hasCard=true});
  createDocument(-15,1,5,'护士值班记录','<p>03:17 交接班。</p><p>零号病房不应当再有人进入。呼吸声音仍能在墙后听见。</p><p>“它记得所有人的名字。”</p>');
  createDocument(14,1,-12,'人体实验记录 N-0','<p>项目编号：N-0</p><p>神经重塑实验在地下第二层进行。</p><p>受试者保留了程序记忆，但失去了大脑皮层的疼痛抑制。</p><p>目前禁止观察者靠近其巡逻范围。</p>');
  // exit objective marker
  const exit=box(0,1.2,25.9,3.8,2.5,.25,0x262d29,false);exit.userData.interaction='推开屋顶逃生门';exit.userData.exit=true;interactables.push(exit);
}
function bed(x,z){box(x,.65,z,4,.18,2,0x5e6964,false);box(x,1.15,z-1,4,1,.18,0x8a948f,false);box(x,1.05,z,.9,.55,1.25,0x9ba39e,false)}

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
  g.position.set(15,0,-18);g.userData={state:'PATROL',speed:1.1,search:0};scene.add(g);monster=g;
  waypoints.push(new THREE.Vector3(15,0,-18),new THREE.Vector3(0,0,-14),new THREE.Vector3(-15,0,-5),new THREE.Vector3(0,0,8),new THREE.Vector3(15,0,12));
}

function init(){
 scene=new THREE.Scene();camera=new THREE.PerspectiveCamera(74,innerWidth/innerHeight,.05,100);camera.rotation.order='YXZ';
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.72;game.appendChild(renderer.domElement);
 scene.add(new THREE.HemisphereLight(0x718078,0x080908,.18));
 buildHospital();createMonster();
 clock=new THREE.Clock();camera.position.copy(player.pos);addAudio();bindControls();animate();
}

let ambience;
function addAudio(){try{const ctx=new (window.AudioContext||window.webkitAudioContext)();const o=ctx.createOscillator(),g=ctx.createGain(),f=ctx.createBiquadFilter();o.type='sawtooth';o.frequency.value=43;f.type='lowpass';f.frequency.value=120;g.gain.value=.012;o.connect(f).connect(g).connect(ctx.destination);o.start();ambience=ctx}catch(e){}}

function bindControls(){
 window.addEventListener('keydown',e=>{keys[e.code]=true;if(e.code==='Escape')togglePause();if(e.code==='KeyE')interact();if(e.code==='KeyF')toggleLight();if(e.code==='Tab'){e.prevent;toggleInventory()}if(e.code==='ControlLeft'||e.code==='ControlRight')crouched=true});
 window.addEventListener('keyup',e=>{keys[e.code]=false;if(e.code==='ControlLeft'||e.code==='ControlRight')crouched=false});
 document.addEventListener('mousedown',()=>{if(started&&!paused&&document.pointerLockElement!==renderer.domElement&&!inventoryOpen)renderer.domElement.requestPointerLock()});
 document.addEventListener('mousemove',e=>{if(document.pointerLockElement===renderer.domElement&&!paused&&!inventoryOpen){yaw-=e.movementX*.0022;pitch-=e.movementY*.0020;pitch=Math.max(-1.35,Math.min(1.35,pitch))}});
 $('#startBtn').onclick=()=>startGame();$('#continueBtn').onclick=()=>loadGame();$('#resumeBtn').onclick=()=>togglePause(false);$('#restartBtn').onclick=()=>location.reload();$('#retryBtn').onclick=()=>location.reload();$('#endingRestart').onclick=()=>location.reload();
 $('#closeInventory').onclick=()=>toggleInventory(false);$('#inventoryTouch').onclick=()=>toggleInventory();$('#lightTouch').onclick=toggleLight;$('#interactTouch').onclick=interact;$('#crouchTouch').onclick=()=>crouched=!crouched;
 $('#closeDocument').onclick=()=>$('#document').classList.remove('active');
 setupTouch();
}

const touch={moveX:0,moveY:0,run:false};
function setupTouch(){const joy=$('#joystick'),stick=joy.querySelector('i');let joyId=null;joy.addEventListener('touchstart',e=>{joyId=e.changedTouches[0].identifier},{passive:true});joy.addEventListener('touchmove',e=>{for(const t of e.touches){if(t.identifier===joyId){const r=joy.getBoundingRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;touch.moveX=Math.max(-1,Math.min(1,(t.clientX-cx)/38));touch.moveY=Math.max(-1,Math.min(1,(t.clientY-cy)/38));stick.style.transform=`translate(${touch.moveX*26}px,${touch.moveY*26}px)`}}},{passive:false});joy.addEventListener('touchend',()=>{joyId=null;touch.moveX=touch.moveY=0;stick.style.transform=''},{passive:true});
 $('#runTouch').ontouchstart=()=>touch.run=true;$('#runTouch').ontouchend=()=>touch.run=false;
 let lx,ly;$('#lookArea').addEventListener('touchstart',e=>{lx=e.touches[0].clientX;ly=e.touches[0].clientY},{passive:true});$('#lookArea').addEventListener('touchmove',e=>{const t=e.touches[0];yaw-=((t.clientX-lx)*.006);pitch-=((t.clientY-ly)*.006);pitch=Math.max(-1.35,Math.min(1.35,pitch));lx=t.clientX;ly=t.clientY},{passive:true});}

function startGame(){
  $('#mainmenu').classList.remove('active');
  $('#hud').classList.add('active');
  started=true;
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
 else if(u.exit){if(state.hasBasementKey){won=true;$('#ending').classList.add('active');$('#endingTitle').textContent=state.truth?'真相揭露结局':'普通逃生结局';$('#endingText').textContent=state.truth?'你带着实验记录离开了医院。零号仍在门内，广播最后播出你的名字。':'你逃离了，但地下设施的秘密仍埂在黑暗中。'}else showToast('门被电磁锁封死')}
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

function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.05);updatePlayer(dt);updateMonster(dt);updateLight();if(Math.random()<.0008&&started&&!paused){$('#vignette').animate([{opacity:.2},{opacity:1}],{duration:150,direction:'alternate',iterations:3})}renderer.render(scene,camera)}

init();
