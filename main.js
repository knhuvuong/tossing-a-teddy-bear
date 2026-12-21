import * as THREE from 'three';
import {OrbitControls} from './vendor/three/OrbitControls.js';
import {BearPhysics,MEME_RIG} from './physics.js';
import {makeTeddy,syncTeddy} from './teddy.js';
import {makeMeme,syncMeme} from './meme.js';
import {SoftwareRenderer} from './software-renderer.js';
import {choosePoseViews} from './pose-camera.js';

const el=id=>document.getElementById(id);
const ui={status:el('status'),dot:el('status-dot'),phase:el('phase-label'),title:el('phase-title'),message:el('message'),toss:el('toss'),tossLabel:el('toss-label'),tossIcon:el('toss-icon'),round:el('round'),timer:el('timer'),timerWrap:el('timer-display'),timerProgress:el('timer-progress'),icon:el('challenge-icon')};
let activeCharacter='feline';
let state='ready',round=1,finishAt=0,lastCount=15;
let soundOn=true, audio;
try{soundOn=localStorage.getItem('teddy-sound')!=='off';}catch{}
function renderSound(){el('sound').setAttribute('aria-pressed',String(soundOn));el('sound-text').textContent='Âm thanh: '+(soundOn?'Bật':'Tắt');el('sound-icon').textContent=soundOn?'♫':'♪';}
renderSound();
function getAudio(){if(!soundOn)return null;try{audio??=new(window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});return audio;}catch{return null;}}
function tone(type){
 const a=getAudio();if(!a)return;
 const now=a.currentTime;
 const make=(f0,f1,dur,vol,kind='sine',offset=0)=>{
  const o=a.createOscillator(),g=a.createGain();o.type=kind;o.frequency.setValueAtTime(f0,now+offset);o.frequency.exponentialRampToValueAtTime(f1,now+offset+dur);
  g.gain.setValueAtTime(.001,now+offset);g.gain.exponentialRampToValueAtTime(vol,now+offset+.025);g.gain.exponentialRampToValueAtTime(.001,now+offset+dur);
  o.connect(g);g.connect(a.destination);o.start(now+offset);o.stop(now+offset+dur);
 };
 if(type==='toss'){
  make(180,900,.26,.075,'sine');make(300,1200,.22,.025,'triangle');
 }else if(type==='impact'){make(125,45,.2,.19,'sine');make(85,42,.14,.06,'triangle');}
 else if(type==='finish'){make(523,523,.18,.065,'sine',0);make(659,659,.18,.065,'sine',.12);make(784,784,.35,.075,'sine',.24);}
 else{make(550,670,.19,.055,'sine');make(784,784,.23,.048,'sine',.12);}
}
el('sound').addEventListener('click',()=>{soundOn=!soundOn;try{localStorage.setItem('teddy-sound',soundOn?'on':'off');}catch{}if(soundOn)tone('ready');renderSound();});
function setState(next){
 state=next;
 let s={ready:['Chờ tung','SẴN SÀNG','Tới lượt<br>bạn rồi!','Chú báo hồng đã sẵn sàng. Bạn thử tung xem nào!','✦',0],flying:['Đang bay...','ĐANG TUNG','Báo đang<br>bay lên!','Quan sát chú báo xoay tự do trên không trung.','↑',1],falling:['Đang rơi...','ĐANG TUNG','Chuẩn bị<br>tiếp đất!','Báo đang rơi xuống dưới tác động của trọng lực.','↓',1],landing:['Đang tiếp đất','ĐANG TIẾP ĐẤT','Chờ báo hồng<br>nằm yên!','Chú báo đang nảy, lăn và dần ổn định.','✧',1],pose:['Đang thực hiện thử thách','THỬ THÁCH TẠO DÁNG','TƯ THẾ<br>CUỐI CÙNG!','Hãy bắt chước tư thế tay chân của chú báo trong khả năng của bạn nhé!','★',2],finish:['Hoàn thành','HẾT GIỜ','Tuyệt vời!','Hết giờ! Bạn đã bắt chước được tư thế chưa?','✓',2]}[next];
 if(activeCharacter==='meme'){s[2]=s[2].replace(/Báo/g,'Meme').replace('báo hồng','Meme');s[3]=s[3].replace(/Chú báo hồng|Chú báo|Báo|chú báo/g,'Meme');}
 document.querySelectorAll('[data-character]').forEach(b=>{b.disabled=!['ready','finish'].includes(next);b.setAttribute('aria-pressed',String(b.dataset.character===activeCharacter));});
 ui.status.textContent=s[0];ui.phase.textContent=s[1];ui.title.innerHTML=s[2];ui.message.textContent=s[3];ui.icon.textContent=s[4];
 document.querySelectorAll('.step').forEach((x,i)=>x.classList.toggle('active',i<=s[5]));
 ui.dot.className='status-dot'+(['flying','falling','landing'].includes(next)?' busy':['pose','finish'].includes(next)?' done':'');
 ui.toss.disabled=!['ready','finish'].includes(next);ui.tossLabel.textContent=next==='finish'?'TUNG LẠI!':['flying','falling','landing','pose'].includes(next)?'ĐANG CHƠI…':(activeCharacter==='meme'?'TUNG MEME!':'TUNG BÁO!');ui.tossIcon.textContent=next==='finish'?'↻':'🚀';
 ui.timerWrap.hidden=next!=='pose';if(next==='pose'){finishAt=performance.now()+15000;lastCount=15;ui.timer.innerHTML='15<small>s</small>';ui.timerProgress.style.width='100%';tone('ready');}
 if(next==='finish')tone('finish');
}
function init(){
 const box=el('canvas-box'),stage=el('stage');
 const scene=new THREE.Scene();scene.background=new THREE.Color(0xc3e9e6);scene.fog=new THREE.Fog(0xc3e9e6,12,27);
 const glCanvas=document.createElement('canvas');
 let gl=null;try{gl=glCanvas.getContext('webgl2',{antialias:true,alpha:false,powerPreference:'high-performance'});}catch{}
 let renderer;try{renderer=gl?new THREE.WebGLRenderer({canvas:glCanvas,context:gl,antialias:true,alpha:false,powerPreference:'high-performance'}):new SoftwareRenderer();}catch{renderer=new SoftwareRenderer();}
 renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.7));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.18;box.appendChild(renderer.domElement);
 renderer.domElement.setAttribute('aria-label','Mô hình báo hồng 3D tương tác');renderer.domElement.setAttribute('role','img');
 const perspective=new THREE.PerspectiveCamera(37,1,.08,70);
 const overhead=new THREE.OrthographicCamera(-2,2,2,-2,.08,70);
 let camera=perspective,orthoHeight=4;
 const setOrthoFrustum=(height,aspect)=>{orthoHeight=height;overhead.top=height/2;overhead.bottom=-height/2;overhead.left=-height*aspect/2;overhead.right=height*aspect/2;overhead.updateProjectionMatrix();};
 const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.07;controls.enablePan=false;controls.minDistance=3.25;controls.maxDistance=13;controls.minPolarAngle=.00001;controls.maxPolarAngle=Math.PI*.482;controls.rotateSpeed=.72;controls.zoomSpeed=.7;controls.minZoom=.45;controls.maxZoom=3.5;
 const defaultPosition=new THREE.Vector3(2.00,3.58,7.18),defaultTarget=new THREE.Vector3(0,1.94,0);camera.position.copy(defaultPosition);controls.target.copy(defaultTarget);controls.update();
 const ambient=new THREE.HemisphereLight(0xfff6f9,0x9d8fa6,1.5);scene.add(ambient);
 const key=new THREE.DirectionalLight(0xfff3fa,3.0);key.position.set(-3.8,7,4.5);key.castShadow=true;key.shadow.mapSize.set(1536,1536);key.shadow.camera.left=-5;key.shadow.camera.right=5;key.shadow.camera.top=5;key.shadow.camera.bottom=-5;key.shadow.camera.near=.5;key.shadow.camera.far=18;key.shadow.normalBias=.025;key.shadow.bias=-.0002;key.shadow.radius=4;scene.add(key);
 const fill=new THREE.DirectionalLight(0xd6faff,.95);fill.position.set(5,3,-3);scene.add(fill);
 const floor=new THREE.Mesh(new THREE.PlaneGeometry(60,60),new THREE.MeshStandardMaterial({color:0xa7dbd8,roughness:1}));floor.rotation.x=-Math.PI/2;floor.position.y=-.012;floor.receiveShadow=true;scene.add(floor);
 const rug=new THREE.Mesh(new THREE.CircleGeometry(3.3,100),new THREE.MeshStandardMaterial({color:0xe0f5f1,roughness:1}));rug.rotation.x=-Math.PI/2;rug.position.y=-.005;rug.receiveShadow=true;scene.add(rug);
 for(const [rad,col,w] of [[3.22,0x91c6c5,.014],[2.98,0xb8dfda,.011]]){
  const ring=new THREE.Mesh(new THREE.RingGeometry(rad-w,rad,128),new THREE.MeshBasicMaterial({color:col,side:THREE.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.y=.002;scene.add(ring);
 }
 // Soft woven floor marker and light studio background, all real 3D geometry.
 const models=new Map();
 function getModel(id){
  if(models.has(id))return models.get(id);
  const before=new Set(scene.children),meme=id==='meme',physics=new BearPhysics(meme?MEME_RIG:undefined),groups=(meme?makeMeme:makeTeddy)(scene);
  const model={physics,groups,nodes:scene.children.filter(x=>!before.has(x)),sync:meme?syncMeme:syncTeddy};
  models.set(id,model);return model;
 }
 let model=getModel(activeCharacter),bear=model.physics,groups=model.groups;
 const sync=(parts,opts)=>model.sync(groups,parts,opts);
 sync(bear.parts,{detail:true});
 let prevW=0,prevH=0;
 let dragging=false,manualView=false,resultCameraRemaining=0,views=[],viewIndex=0,selectedView=null,dirty=true,autoFrom=null;
 const currentAspect=()=>perspective.aspect;
 function switchCamera(next){
  if(camera===next)return;
  next.position.copy(camera.position);next.quaternion.copy(camera.quaternion);
  camera=next;controls.object=next;
 }
 function resize(){
  const w=box.clientWidth,h=box.clientHeight;if(!w||!h||(w===prevW&&h===prevH))return;
  prevW=w;prevH=h;renderer.setSize(w,h,false);perspective.aspect=w/h;perspective.fov=perspective.aspect<1.1?47:39;perspective.updateProjectionMatrix();
  setOrthoFrustum(orthoHeight,w/h);
  if(selectedView&&!manualView&&['pose','finish'].includes(state))selectView(viewIndex,true);
  dirty=true;renderer.render(scene,camera);
 }
 new ResizeObserver(resize).observe(box);resize();
 controls.addEventListener('start',()=>{dragging=true;manualView=true;resultCameraRemaining=0;});controls.addEventListener('end',()=>{dragging=false;dirty=true;});controls.addEventListener('change',()=>dirty=true);
 let shake=0,stepStamp=performance.now(),lastDraw=0,tossStarted=0;
 function cameraControls(result){
  el('pose-view').hidden=!result;el('camera-label').textContent=result?'Nhìn từ trên':'Góc nhìn mặc định';
  el('camera').setAttribute('aria-label',result?'Nhìn từ trên cao':'Góc nhìn mặc định');el('camera').title=result?'Trở về góc nhìn từ trên cao':'Góc nhìn mặc định';
 }
 function home(){
  resultCameraRemaining=0;selectedView=null;views=[];viewIndex=0;manualView=false;cameraControls(false);
  switchCamera(perspective);camera.position.copy(defaultPosition);controls.target.copy(defaultTarget);controls.update();dirty=true;
 }
 function selectView(index,refresh=false){
  if(refresh||!views.length)views=choosePoseViews(bear.parts,groups.skin,currentAspect(),perspective.fov,bear.rig.parts);
  viewIndex=(index+views.length)%views.length;selectedView=views[viewIndex];manualView=false;
  switchCamera(perspective);
  // Tween around the world-up axis instead of following a straight chord
  // through the model. At the zenith its yaw already points head-up.
  const start=new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const end=new THREE.Spherical().setFromVector3(selectedView.offset);
  const turn=Math.atan2(Math.sin(end.theta-start.theta),Math.cos(end.theta-start.theta));
  end.theta=start.theta+turn;
  autoFrom={target:controls.target.clone(),start,end};
  resultCameraRemaining=.95;cameraControls(true);dirty=true;
 }
 el('camera').addEventListener('click',()=>{if(['pose','finish'].includes(state)){selectView(0,true);}else home();});
 el('pose-view').addEventListener('click',()=>{if(['pose','finish'].includes(state))selectView(viewIndex+1);});
 document.querySelectorAll('[data-character]').forEach(button=>button.addEventListener('click',()=>{
  const id=button.dataset.character;if(id===activeCharacter||!['ready','finish'].includes(state))return;
  const previous=model;
  try{
   const next=getModel(id);previous.nodes.forEach(x=>scene.remove(x));
   next.nodes.forEach(x=>scene.add(x));model=next;bear=model.physics;groups=model.groups;activeCharacter=id;
   bear.reset();sync(bear.parts,{detail:true});renderer.setMoving?.(false);finishAt=0;home();setState('ready');
   renderer.domElement.setAttribute('aria-label',id==='meme'?'Mô hình Meme 3D tương tác':'Mô hình báo hồng 3D tương tác');
   dirty=true;
  }catch(e){console.error(e);el('error').hidden=false;}
 }));
 el('toss').addEventListener('click',()=>{
  if(!['ready','finish'].includes(state))return;
  if(state==='finish'){round++;ui.round.textContent=String(round).padStart(2,'0');}
  home();renderer.setMoving?.(true);getAudio();if(bear.toss()){tossStarted=performance.now();setState('flying');tone('toss');}
 });
 el('reset').addEventListener('click',()=>{bear.reset();renderer.setMoving?.(false);sync(bear.parts,{detail:true});finishAt=0;round=1;ui.round.textContent='01';home();setState('ready');});
 function animate(now){
  requestAnimationFrame(animate);const dt=Math.max(0,Math.min((now-stepStamp)/1000,.25));stepStamp=now;
  if(bear.active){
   const event=bear.tick(dt);
   // Extra wall-clock guard for software/low-FPS browsers; only after a
   // genuine ground impact and at least 4 seconds of physical simulation.
   if(!event.done&&event.contact&&bear.elapsed>=4&&now-tossStarted>16500){bear.freeze(true);event.done=true;event.timedOut=true;}
   sync(bear.renderParts(),{contact:event.contact,detail:event.done});dirty=true;
   if(event.impact){tone('impact');shake=.13;el('impact').classList.remove('pop');void el('impact').offsetWidth;el('impact').classList.add('pop');}
   if(event.done){renderer.setMoving?.(false);selectView(0,true);setState('pose');finishAt+=950;}
   else if(event.contact&&state!=='landing')setState('landing');
   else if(event.falling&&state==='flying')setState('falling');
  }
  if(state==='pose'){
   const remain=Math.max(0,Math.min(15000,finishAt-performance.now())),sec=Math.ceil(remain/1000);ui.timerProgress.style.width=(remain/150)+'%';if(sec!==lastCount){lastCount=sec;ui.timer.innerHTML=sec+'<small>s</small>';}
   if(remain<=0)setState('finish');
  }
  // Active flight follows the physical bounding-box center. Once frozen,
  // the selected smart view frames the *deformed* surface and never changes
  // the pose. Manual orbit remains free and cancels automatic easing.
  if(!dragging){
   if(selectedView&&['pose','finish'].includes(state)){
    if(resultCameraRemaining>0){
     resultCameraRemaining=Math.max(0,resultCameraRemaining-dt);
     const progress=1-resultCameraRemaining/.95,t=progress*progress*(3-2*progress);
     const {start,end,target}=autoFrom;
     controls.target.copy(target).lerp(selectedView.target,t);
     const sph=new THREE.Spherical(THREE.MathUtils.lerp(start.radius,end.radius,t),THREE.MathUtils.lerp(start.phi,end.phi,t),THREE.MathUtils.lerp(start.theta,end.theta,t));
     camera.position.copy(controls.target).add(new THREE.Vector3().setFromSpherical(sph));dirty=true;
     if(resultCameraRemaining===0){
      controls.target.copy(selectedView.target);
      camera.position.copy(selectedView.target).add(selectedView.offset);
      if(selectedView.orthographic){
       // The transition ends in a true orthographic projection, so arm and
       // leg lengths do not vary with height above the floor.
       overhead.zoom=1;setOrthoFrustum(selectedView.height,currentAspect());switchCamera(overhead);
      }
     }
    }
   }else if(state==='ready'||bear.active){
    const bounds=new THREE.Box3();
    for(const body of Object.values(bear.renderParts()))bounds.expandByPoint(new THREE.Vector3(body.position.x,body.position.y,body.position.z));
    const center=bounds.getCenter(new THREE.Vector3()),h=state==='ready'?1.94:Math.max(1.55,center.y);
    const desired=new THREE.Vector3(state==='ready'?0:center.x,h,state==='ready'?0:center.z);
    const delta=desired.sub(controls.target).multiplyScalar(1-Math.exp(-dt*3.2));
    if(delta.lengthSq()>1e-8){controls.target.add(delta);camera.position.add(delta);dirty=true;}
   }
  }
  controls.update();
  if(shake>0){shake=Math.max(0,shake-dt);box.style.transform='translate('+Math.sin(now*.095)*shake*11+'px,'+Math.cos(now*.11)*shake*8+'px)';}else box.style.transform='';
  if((dirty||bear.active||dragging||resultCameraRemaining>0)&&(!renderer.isSoftwareRenderer||now-lastDraw>24)){renderer.render(scene,camera);lastDraw=now;dirty=false;}
 }
 renderer.domElement.addEventListener('webglcontextlost',e=>{e.preventDefault();el('error').hidden=false;ui.toss.disabled=true;});
 renderer.domElement.addEventListener('webglcontextrestored',()=>location.reload());
 setState('ready');requestAnimationFrame(animate);
}
try{init();}catch(e){console.error(e);el('error').hidden=false;ui.toss.disabled=true;el('reset').disabled=true;}
