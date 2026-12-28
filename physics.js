import * as C from './vendor/cannon/cannon-es.js';

const V=(x=0,y=0,z=0)=>new C.Vec3(x,y,z);
export const STEP=1/180, MAX_TOSS=10, REQUIRED_STEADY=0.65;
// Original rose-coloured, slender feline toy. The 26 rigid bodies are
// invisible inside a continuous skin; dimensions are metres in simulation units.
export const PARTS={
 hips:{p:[0,1.83,0],m:.66,capsule:[.195,.09],visual:[.265,.29,.215]},
 lumbar:{p:[0,2.09,0],m:.37,capsule:[.16,.09],visual:[.219,.29,.19]},
 spine:{p:[0,2.39,0],m:.40,capsule:[.163,.10],visual:[.21,.31,.19]},
 torso:{p:[0,2.68,0],m:.48,capsule:[.202,.075],visual:[.305,.255,.218]},
 neck:{p:[0,2.96,.015],m:.16,capsule:[.112,.14],visual:[.141,.265,.132]},
 head:{p:[0,3.30,.035],m:.70,r:.34,visual:[.415,.31,.345]}
};
// Last argument defines the bend mode. Balls are internally decomposed into
// swing and twist about a bind-calibrated axis; elbows and knees are limited
// flex hinges with a small amount of soft sideways give.
export const JOINTS=[
 ['hips','lumbar',[0,1.96,0],[0,1,0],.18,.12],
 ['lumbar','spine',[0,2.24,0],[0,1,0],.18,.12],
 ['spine','torso',[0,2.54,0],[0,1,0],.19,.14],
 ['torso','neck',[0,2.81,.01],[0,1,0],.24,.20],
 ['neck','head',[0,3.15,.02],[0,1,0],.35,.24]
];
function limb(key,parent,start,end,r,m,angle,twist,width=r,depth=r,mode='ball'){
 const axis=end.map((v,i)=>v-start[i]),len=Math.hypot(...axis),p=start.map((v,i)=>(v+end[i])/2);
 const half=Math.max(.018,len/2-r*.35);
 PARTS[key]={p,m,capsule:[r,half],axis,visual:[width,half+r,depth],slender:true};
 JOINTS.push([parent,key,start,axis,angle,twist,mode]);
}
for(const [side,sgn] of [['left',-1],['right',1]]){
 const clav=[sgn*.10,2.68,0],shoulder=[sgn*.318,2.66,0],elbow=[sgn*.73,2.07,.025],wrist=[sgn*.96,1.48,.055],handEnd=[sgn*1.09,1.21,.095];
 // Thin velvet-like limbs, still with collision radii close to the skin.
 limb(side+'Shoulder','torso',clav,shoulder,.076,.076,.28,.13,.080,.080);
 limb(side+'Arm',side+'Shoulder',shoulder,elbow,.072,.135,1.22,.30,.079,.079);
 limb(side+'Forearm',side+'Arm',elbow,wrist,.072,.095,.08,1.59,.079,.079,'elbow');
 limb(side+'Hand',side+'Forearm',wrist,handEnd,.080,.080,.34,.20,.102,.079);
 const hip=[sgn*.153,1.71,0],knee=[sgn*.199,.97,.035],ankle=[sgn*.228,.24,.018];
 limb(side+'Leg','hips',hip,knee,.076,.18,.72,.23,.084,.084);
 limb(side+'Shin',side+'Leg',knee,ankle,.076,.115,.075,1.45,.084,.084,'knee');
 const foot=[sgn*.243,.158,.185],axis=[0,-1,.28];
 PARTS[side+'Foot']={p:foot,m:.10,r:.125,visual:[.139,.130,.267]};
 JOINTS.push([side+'Shin',side+'Foot',ankle,axis,.34,.16]);
}
let start=[0,1.89,-.16],parent='hips';
const tailPoints=[[.035,1.79,-.45],[.125,1.69,-.74],[.28,1.65,-1.01],[.48,1.66,-1.25],[.70,1.73,-1.44],[.94,1.85,-1.58]];
for(let i=0;i<tailPoints.length;i++){
 const key='tail'+(i+1),r=.081-i*.0061,m=.047-i*.0055;
 limb(key,parent,start,tailPoints[i],r,m,.55,.21,r+.008,r+.007);
 parent=key;start=tailPoints[i];
}
// A separate humanoid bind rig. Same solver, shorter anatomical lever arms,
 // and restrained shoulders/hips, with no feline tail or muzzle colliders.
// Proportions follow the reference sheet: small round head, narrow bodice,
// natural waist and long straight legs.
export const MEME_PARTS={
 hips:{p:[0,1.98,0],m:.78,capsule:[.19,.07],visual:[.235,.23,.185]},
 lumbar:{p:[0,2.28,0],m:.43,capsule:[.165,.05],visual:[.178,.21,.150]},
 spine:{p:[0,2.50,0],m:.47,capsule:[.165,.05],visual:[.186,.21,.152]},
 torso:{p:[0,2.70,0],m:.58,capsule:[.175,.06],visual:[.212,.215,.165]},
 neck:{p:[0,2.94,-.008],m:.15,capsule:[.08,.06],visual:[.083,.17,.080]},
 head:{p:[0,3.29,.018],m:.62,r:.225,visual:[.24,.293,.228]}
};
export const MEME_JOINTS=[
 ['hips','lumbar',[0,2.14,0],[0,1,0],.15,.10],
 ['lumbar','spine',[0,2.40,0],[0,1,0],.16,.12],
 ['spine','torso',[0,2.59,0],[0,1,0],.17,.12],
 ['torso','neck',[0,2.86,-.005],[0,1,0],.24,.16],
 ['neck','head',[0,3.04,-.005],[0,1,0],.30,.22]
];
function humanLimb(key,parent,start,end,r,m,angle,twist,width=r,depth=r,mode='ball'){
 const axis=end.map((v,i)=>v-start[i]),len=Math.hypot(...axis),p=start.map((v,i)=>(v+end[i])/2);
 const half=Math.max(.018,len/2-r*.44);
 MEME_PARTS[key]={p,m,capsule:[r,half],axis,visual:[width,half+r,depth],slender:true};
 MEME_JOINTS.push([parent,key,start,axis,angle,twist,mode]);
}
for(const [side,sgn] of [['left',-1],['right',1]]){
 const clav=[sgn*.11,2.75,0],shoulder=[sgn*.265,2.745,0],elbow=[sgn*.485,2.36,.018],wrist=[sgn*.725,1.965,.040],handEnd=[sgn*.875,1.765,.062];
 humanLimb(side+'Shoulder','torso',clav,shoulder,.105,.095,.22,.12,.085,.085);
 humanLimb(side+'Arm',side+'Shoulder',shoulder,elbow,.088,.19,1.10,.30,.080,.080);
 humanLimb(side+'Forearm',side+'Arm',elbow,wrist,.068,.125,.08,1.58,.070,.070,'elbow');
 humanLimb(side+'Hand',side+'Forearm',wrist,handEnd,.058,.073,.30,.18,.060,.032);
 const hip=[sgn*.148,1.88,0],knee=[sgn*.172,1.12,.022],ankle=[sgn*.200,.24,.008];
 humanLimb(side+'Leg','hips',hip,knee,.115,.29,.68,.20,.140,.140);
 humanLimb(side+'Shin',side+'Leg',knee,ankle,.088,.19,.065,1.37,.112,.112,'knee');
 MEME_PARTS[side+'Foot']={p:[sgn*.205,.125,.095],m:.105,r:.112,visual:[.110,.115,.205]};
 MEME_JOINTS.push([side+'Shin',side+'Foot',ankle,[0,-1,.28],.30,.14]);
}
export const MEME_RIG={parts:MEME_PARTS,joints:MEME_JOINTS,character:'meme'};
export const FELINE_RIG={parts:PARTS,joints:JOINTS,character:'feline'};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
// Bind-calibrated rotational limits. Cannon's stock cone-twist chooses
// tangents independently in each local frame, which can twist a straight
// limb even at its initial pose. These solver motors activate only when
// the actual relative swing/twist approaches its permitted interval. Within
// that range the low impulse bounds permit genuine free motion. No pose animation.
class AnatomicalJoint extends C.PointToPointConstraint{
 constructor(a,b,p,axis,maxSwing,maxTwist,mode='ball'){
  super(a,a.pointToLocalFrame(p),b,b.pointToLocalFrame(p),1e6);
  this.collideConnected=false;
  const q=a.quaternion.inverse().mult(b.quaternion);
  this.bindRelative=q;this.bindInverse=q.inverse();this.mode=mode;
  const hinge=mode==='elbow'||mode==='knee';
  const worldAxis=hinge?axis.cross(V(0,0,1)):axis.clone();worldAxis.normalize();
  this.axis=a.vectorToLocalFrame(worldAxis);this.axis.normalize();
  this.swingLimit=maxSwing;this.twistMin=hinge?(mode==='elbow'?-.035:-maxTwist):-maxTwist;
  this.twistMax=hinge?(mode==='elbow'?maxTwist:.04):maxTwist;
  this.swingMotor=new C.RotationalMotorEquation(a,b,140);
  this.twistMotor=new C.RotationalMotorEquation(a,b,140);
  this.swingMotor.setSpookParams(2e7,4,STEP);this.twistMotor.setSpookParams(2e7,4,STEP);
  this.equations.push(this.swingMotor,this.twistMotor);
 }
 angles(){
  const a=this.bodyA,b=this.bodyB,rel=a.quaternion.inverse().mult(b.quaternion).mult(this.bindInverse);
  if(rel.w<0){rel.x*=-1;rel.y*=-1;rel.z*=-1;rel.w*=-1;}
  const axis=this.axis,d=rel.x*axis.x+rel.y*axis.y+rel.z*axis.z;
  const twist=new C.Quaternion(axis.x*d,axis.y*d,axis.z*d,rel.w);twist.normalize();
  const theta=2*Math.atan2(d,rel.w);
  const swing=rel.mult(twist.inverse());if(swing.w<0){swing.x*=-1;swing.y*=-1;swing.z*=-1;swing.w*=-1;}
  const len=Math.hypot(swing.x,swing.y,swing.z);
  const bend=2*Math.atan2(len,Math.max(0,swing.w));
  return {theta,bend,swingAxis:len>1e-7?V(swing.x/len,swing.y/len,swing.z/len):V(0,0,1)};
 }
 update(){
  super.update();const a=this.bodyA,{theta,bend,swingAxis}=this.angles();
  // Tiny damping impulses in the free range preserve genuine relative motion.
  // Near a limit, only resist movement outwards: don't lock the joint.
  const drive=(eq,local,value,min,max,free)=>{
   a.vectorToWorldFrame(local,eq.axisA);eq.axisB.copy(eq.axisA);
   const margin=.10,upper=value>max-margin,lower=value<min+margin;
   if(upper){
    eq.minForce=0;eq.maxForce=.155;eq.targetVelocity=clamp((value-max)*22,-4,12);
   }else if(lower){
    eq.minForce=-.155;eq.maxForce=0;eq.targetVelocity=clamp((value-min)*22,-12,4);
   }else{
    eq.minForce=-free;eq.maxForce=free;eq.targetVelocity=0;
   }
  };
  const hinge=this.mode==='elbow'||this.mode==='knee';
  drive(this.swingMotor,swingAxis,bend,-10,this.swingLimit,hinge?.000045:.000020);
  drive(this.twistMotor,this.axis,theta,this.twistMin,this.twistMax,hinge?.000009:.000018);
 }
}
const random=(a,b)=>a+Math.random()*(b-a);
function addCapsule(body,r,half){
 const count=Math.max(2,Math.ceil(2*half/(r*1.75)));
 for(let i=0;i<=count;i++)body.addShape(new C.Sphere(r),V(0,-half+2*half*i/count,0));
}
export class BearPhysics {
 constructor(rig=FELINE_RIG){
  this.rig=rig;const {parts:PARTS,joints:JOINTS}=rig;
  this.world=new C.World({gravity:V(0,-9.81,0),allowSleep:true});
  this.world.broadphase=new C.SAPBroadphase(this.world);
  this.world.solver.iterations=76;this.world.solver.tolerance=0.0001;
  const fabric=new C.Material('plush'), ground=new C.Material('floor');
  this.world.addContactMaterial(new C.ContactMaterial(fabric,ground,{friction:.69,restitution:.035,contactEquationStiffness:1e9,contactEquationRelaxation:2,frictionEquationStiffness:1e7}));
  this.world.addContactMaterial(new C.ContactMaterial(fabric,fabric,{friction:.43,restitution:.015,contactEquationStiffness:1e7,contactEquationRelaxation:4}));
  this.floor=new C.Body({mass:0,material:ground,shape:new C.Plane()});
  this.floor.quaternion.setFromEuler(-Math.PI/2,0,0);
  this.world.addBody(this.floor);
  const wall=(x,z,sx,sz)=>{const b=new C.Body({mass:0,material:ground,shape:new C.Box(V(sx,5,sz)),position:V(x,4,z)});this.world.addBody(b);};
  wall(-3.55,0,.3,3.45);wall(3.55,0,.3,3.45);wall(0,-3.55,3.45,.3);wall(0,3.55,3.45,.3);
  this.parts={};this.joints=[];
  const keys=Object.keys(PARTS),adj=Object.fromEntries(keys.map(k=>[k,[]]));
  for(const [a,b] of JOINTS){adj[a].push(b);adj[b].push(a);}
  for(const [key,d] of Object.entries(PARTS)){
   const b=new C.Body({mass:d.m,material:fabric,position:V(...d.p),linearDamping:.18,angularDamping:.18,allowSleep:true,sleepSpeedLimit:.09,sleepTimeLimit:.7});
   if(d.capsule)addCapsule(b,...d.capsule);else b.addShape(new C.Sphere(d.r));
   // Compound colliders match the head's plush muzzle/ears and foot profile.
   if(key==='head'&&rig.character==='feline'){
    b.addShape(new C.Sphere(.205),V(0,-.09,.35));
    b.addShape(new C.Sphere(.115),V(-.31,.24,-.005));
    b.addShape(new C.Sphere(.115),V(.31,.24,-.005));
   }
   if(key==='head'&&rig.character==='meme'){b.addShape(new C.Sphere(.205),V(0,.080,-.012));b.addShape(new C.Sphere(.150),V(0,-.130,.035));b.addShape(new C.Sphere(.055),V(0,-.110,.180));for(const s of [-1,1])b.addShape(new C.Sphere(.050),V(s*.235,-.080,-.020));}
   if(key.endsWith('Foot'))b.addShape(new C.Sphere(rig.character==='meme'?.101:.125),V(0,0,rig.character==='meme'?.095:.113));

   if(d.axis){
    // Local +Y points toward the anatomical proximal end.
    const a=V(...d.axis);a.negate(a);a.normalize();b.quaternion.setFromVectors(V(0,1,0),a);
   }
   b.collisionFilterGroup=1<<(keys.indexOf(key)+1);
   // Direct neighbours are connected at a seam; all other bodies can collide
   // unless their compound cores already overlap in the sewn bind pose.
   b.collisionFilterMask=-1;
   this.world.addBody(b);this.parts[key]=b;
  }
  // Adjacent seams are intentionally overlapping. For second neighbours,
  // retain collision if their core spheres start separated. This allows a
  // hand to come to rest against its own upper arm and a bent leg against
  // the pelvis, without forcing apart an overlapping sewn shoulder/neck.
  const coreCenters=Object.fromEntries(keys.map(k=>[k,this.parts[k].shapeOffsets.map(o=>this.parts[k].quaternion.vmult(o).vadd(this.parts[k].position))]));
  const excluded=[];
  for(let i=0;i<keys.length;i++)for(let j=i+1;j<keys.length;j++){
   const ka=keys[i],kb=keys[j],a=this.parts[ka],b=this.parts[kb];
   const second=adj[ka].some(k=>adj[k].includes(kb));
   let gap=Infinity;
   if(second)for(let u=0;u<a.shapes.length;u++)for(let v=0;v<b.shapes.length;v++){
    gap=Math.min(gap,coreCenters[ka][u].distanceTo(coreCenters[kb][v])-a.shapes[u].radius-b.shapes[v].radius);
   }
   if(adj[ka].includes(kb)||(second&&gap<.035)){
    a.collisionFilterMask &= ~b.collisionFilterGroup;b.collisionFilterMask &= ~a.collisionFilterGroup;excluded.push([ka,kb]);
   }
  }
  this.excludedPairs=excluded;
  for(const [keyA,keyB,p,axis,angle,twistAngle,mode] of JOINTS){
   const a=this.parts[keyA],b=this.parts[keyB],pWorld=V(...p),axisWorld=V(...axis);axisWorld.normalize();
   const j=new AnatomicalJoint(a,b,pWorld,axisWorld,angle,twistAngle,mode);
   j.collideConnected=false;this.world.addConstraint(j);this.joints.push(j);
  }
  // Descendant rotation preserves the connected chain when a hard stop is hit.
  const collect=b=>[b,...this.joints.filter(j=>j.bodyA===b).flatMap(j=>collect(j.bodyB))];
  for(const j of this.joints)j.subtree=collect(j.bodyB);
  this.initial=Object.fromEntries(Object.entries(this.parts).map(([k,b])=>[k,{p:b.position.clone(),q:b.quaternion.clone()}]));
  this.renderPose=Object.fromEntries(Object.keys(this.parts).map(key=>[key,{position:V(),quaternion:new C.Quaternion()}]));
  this.reset();
 }
 reset(){
  this.active=false;this.elapsed=0;this.steady=0;this.accumulator=0;this.contact=false;this.impact=false;this.timedOut=false;
  for(const [k,b] of Object.entries(this.parts)){
   b.position.copy(this.initial[k].p);b.quaternion.copy(this.initial[k].q);
   b.previousPosition.copy(b.position);b.interpolatedPosition.copy(b.position);b.previousQuaternion.copy(b.quaternion);b.interpolatedQuaternion.copy(b.quaternion);
   b.velocity.setZero();b.angularVelocity.setZero();b.force.setZero();b.torque.setZero();b.aabbNeedsUpdate=true;b.sleep();
  }
  this.world.contacts.length=0;
 }
 toss(){
  if(this.active)return false;
  this.reset();this.active=true;
  const velocity=V(random(-.66,.66),random(7.25,8.05),random(-.65,.65));
  // A relaxed launch: moderate whole-body turn, with independently signed
  // relative joint velocities, matched at shared pivots.
  const spin=V(random(-2.35,2.35),random(-1.5,1.5),random(-2.35,2.35));
  if(spin.length()<2.05)spin.x+=(spin.x<0?-1:1)*2.25;
  const root=this.parts.hips;
  for(const b of Object.values(this.parts))b.wakeUp();
  root.velocity.copy(velocity);root.angularVelocity.copy(spin);
  for(const j of this.joints){
   const a=j.bodyA,b=j.bodyB;
   const axis=a.vectorToWorldFrame(j.axis);
   let rel;
   if(j.mode==='elbow')rel=axis.scale(random(1.4,3.1));
   else if(j.mode==='knee')rel=axis.scale(random(-3.5,-1.7));
   else{
    const child=Object.keys(this.parts).find(k=>this.parts[k]===b);
    const limb=/Arm$|Leg$/.test(child),shoulder=/Shoulder$/.test(child),tail=/^tail/.test(child);
    const spread=limb?1.55:shoulder?.85:tail?1.10:.60;
    rel=V(random(-spread,spread),random(-spread,spread),random(-spread,spread));
    const along=rel.dot(axis);rel.vsub(axis.scale(along*.78),rel);
   }
   b.angularVelocity.copy(a.angularVelocity.vadd(rel));
   const anchor=a.pointToWorldFrame(j.pivotA);
   const anchorVelocity=a.velocity.vadd(a.angularVelocity.cross(anchor.vsub(a.position)));
   b.velocity.copy(anchorVelocity.vadd(b.angularVelocity.cross(b.position.vsub(anchor))));
  }
  // Keep the center-of-mass launch velocity independent of joint motion.
  const momentum=V();let mass=0;
  for(const b of Object.values(this.parts)){momentum.vadd(b.velocity.scale(b.mass),momentum);mass+=b.mass;}
  const offset=velocity.vsub(momentum.scale(1/mass));
  for(const b of Object.values(this.parts))b.velocity.vadd(offset,b.velocity);
  return true;
 }
 enforceLimits(){
  // A bounded position-level correction complements the velocity solver.
  // Only excess joint motion is removed; all in-range poses are simulated.
  for(const j of this.joints){
   const {theta,bend,swingAxis}=j.angles();
   const t=clamp(theta,j.twistMin,j.twistMax),s=Math.min(bend,j.swingLimit);
   const a=j.bodyA,b=j.bodyB,pa=a.pointToWorldFrame(j.pivotA),pb=b.pointToWorldFrame(j.pivotB);
   const excess=Math.abs(theta-t)+Math.abs(bend-s);
   if(excess<.006&&pa.distanceTo(pb)<.025)continue;
   const sq=new C.Quaternion(),tq=new C.Quaternion();
   sq.setFromAxisAngle(swingAxis,s);tq.setFromAxisAngle(j.axis,t);
   const target=a.quaternion.mult(sq.mult(tq).mult(j.bindRelative));
   const delta=target.mult(b.quaternion.inverse());delta.normalize();

   const relative=b.angularVelocity.vsub(a.angularVelocity),remove=V();
   const swingWorld=a.vectorToWorldFrame(swingAxis),twistWorld=a.vectorToWorldFrame(j.axis);
   if(bend>s){const outward=relative.dot(swingWorld);if(outward>0)remove.vadd(swingWorld.scale(outward),remove);}
   if(theta!==t){const outward=relative.dot(twistWorld);if(outward*(theta-t)>0)remove.vadd(twistWorld.scale(outward),remove);}
   for(const child of j.subtree){
    child.position.copy(pa.vadd(delta.vmult(child.position.vsub(pb))));
    delta.mult(child.quaternion,child.quaternion);child.quaternion.normalize();
    // Do not rotate velocities with the positional correction: that could
    // inject kinetic energy into a chain already contacting the floor.
    if(child===b)child.angularVelocity.vsub(remove,child.angularVelocity);
    child.aabbNeedsUpdate=true;
   }
  }
  // Maintain collider clearance when angular stops rearrange a grounded limb.
  let min=0;
  for(const b of Object.values(this.parts))for(let i=0;i<b.shapes.length;i++)min=Math.min(min,b.position.y+b.quaternion.vmult(b.shapeOffsets[i]).y-b.shapes[i].radius);
  if(min<-.028)for(const b of Object.values(this.parts)){b.position.y+=-.018-min;b.aabbNeedsUpdate=true;}
  // Position correction must not add unbounded solver energy at contact.
  const bodies=Object.values(this.parts), grounded=this.contact||min<-.006;
  for(const b of bodies){
   const v=b.velocity.length(),w=b.angularVelocity.length(),vl=grounded?5.5:14,wl=grounded?8:15;
   if(v>vl)b.velocity.scale(vl/v,b.velocity);
   if(w>wl)b.angularVelocity.scale(wl/w,b.angularVelocity);
  }
  // Numerical safety for the perimeter: translate the whole connected pose,
  // never teleport an individual limb.
  for(const axis of ['x','z']){
   const lo=Math.min(...bodies.map(b=>b.position[axis])),hi=Math.max(...bodies.map(b=>b.position[axis]));
   const shift=lo< -3.15?-3.15-lo:hi>3.15?3.15-hi:0;
   if(shift)for(const b of bodies){b.position[axis]+=shift;if(b.velocity[axis]*shift<0)b.velocity[axis]=0;b.aabbNeedsUpdate=true;}
  }
 }
 freeze(timedOut=false){
  this.active=false;this.timedOut=timedOut;
  for(const b of Object.values(this.parts)){
   b.velocity.setZero();b.angularVelocity.setZero();b.force.setZero();b.torque.setZero();b.sleep();
  }
 }
 tick(dt){
  if(!this.active)return {done:false};
  this.accumulator+=Math.min(dt,.25);let freshImpact=false;
  while(this.accumulator>=STEP&&this.active){
   this.world.step(STEP);this.enforceLimits();this.elapsed+=STEP;this.accumulator-=STEP;
   const touching=this.world.contacts.some(c=>c.enabled&&((c.bi===this.floor&&c.bj.mass>0)||(c.bj===this.floor&&c.bi.mass>0)));
   // Initial foot contact is ignored until the launch has cleared the floor.
   if(touching&&this.elapsed>.3){if(!this.contact){freshImpact=true;}this.contact=true;}
   const values=Object.values(this.parts);
   const stopped=values.every(b=>b.velocity.length()<.18&&b.angularVelocity.length()<.40);
   const floorOrSleeping=touching||(this.contact&&values.every(b=>b.sleepState===C.Body.SLEEPING));
   if(this.contact&&floorOrSleeping&&stopped){this.steady+=STEP;}else{this.steady=0;}
   // Gentle extra damping during the settling phase, without modifying pose.
   if(this.contact&&this.elapsed>2.6){
    for(const b of values){b.velocity.scale(.982,b.velocity);b.angularVelocity.scale(.976,b.angularVelocity);}
   }
   if(this.steady>=REQUIRED_STEADY){this.freeze();}
   else if(this.elapsed>=MAX_TOSS){this.freeze(true);}
  }
  return {done:!this.active,impact:freshImpact,contact:this.contact,falling:this.parts.torso.velocity.y<0,timedOut:this.timedOut};
 }
 // Interpolate the solved physical steps for display; freeze/reset are exact.
 renderParts(){
  if(!this.active)return this.parts;
  const alpha=clamp(this.accumulator/STEP,0,1);
  for(const [k,b] of Object.entries(this.parts)){
   const dst=this.renderPose[k];b.previousPosition.lerp(b.position,alpha,dst.position);
   b.previousQuaternion.slerp(b.quaternion,alpha,dst.quaternion);dst.quaternion.normalize();
  }
  return this.renderPose;
 }
 jointError(){
  return Math.max(...this.joints.map(j=>j.bodyA.pointToWorldFrame(j.pivotA).distanceTo(j.bodyB.pointToWorldFrame(j.pivotB))));
 }
}
