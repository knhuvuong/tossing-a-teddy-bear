import assert from 'node:assert/strict';
import {BearPhysics,MEME_RIG,STEP} from '../physics.js';
let rng=0x5f0317;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
const bear=new BearPhysics(MEME_RIG),poses=[];
const centerY=()=>{let y=0,m=0;for(const b of Object.values(bear.parts)){y+=b.position.y*b.mass;m+=b.mass;}return y/m;};const initialY=centerY();

assert.equal(Object.keys(bear.parts).length,20);
assert.equal(bear.joints.length,19);
const flexPairs=[["hips","lumbar"],["lumbar","spine"],["spine","torso"],["torso","leftShoulder"],["leftShoulder","leftArm"],["leftArm","leftForearm"],["rightLeg","rightShin"]];
let minFlex=Infinity,maxTwistOvershoot=0,maxSwingOvershoot=0,maxFootHeight=-Infinity,minFootHeadDistance=Infinity;
let minHeight=Infinity,maxHeight=0,maxError=0,minColliderSurface=Infinity,timeouts=0,settleTimes=[];
for(let i=0;i<12;i++){
 assert(bear.toss());
 assert(!bear.toss());
 let result,peak=0,maxSpin=0,relativeMotion=0,hit=false,worst=0;
 const flex=flexPairs.map(()=>0);
 for(let frame=0;frame<1950;frame++){
  result=bear.tick(STEP);const t=bear.parts.torso;
  peak=Math.max(peak,centerY());
  maxSpin=Math.max(maxSpin,t.angularVelocity.length());
  relativeMotion=Math.max(relativeMotion,t.angularVelocity.vsub(bear.parts.leftArm.angularVelocity).length());
  hit ||= !!result.contact;
  flexPairs.forEach(([a,b],j)=>{flex[j]=Math.max(flex[j],bear.parts[a].angularVelocity.vsub(bear.parts[b].angularVelocity).length())});
  for(const b of Object.values(bear.parts)){
    assert(Number.isFinite(b.position.x)&&Number.isFinite(b.quaternion.w),'Invalid rigid body');
    assert(Math.abs(b.position.x)<3.7&&Math.abs(b.position.z)<3.7,'escaped arena');
    minHeight=Math.min(minHeight,b.position.y);
    assert(b.position.y>-.04,'body tunneled below floor');
    b.shapes.forEach((shape,j)=>{
      if(typeof shape.radius==='number'){const offset=b.quaternion.vmult(b.shapeOffsets[j]);const surface=b.position.y+offset.y-shape.radius;
      minColliderSurface=Math.min(minColliderSurface,surface);assert(surface>-.13,'excessive sphere penetration '+surface);}
    });
  }
  for(const side of ['left','right']){
    const foot=bear.parts[side+'Foot'];
    maxFootHeight=Math.max(maxFootHeight,bear.parts.hips.pointToLocalFrame(foot.position).y);
    minFootHeadDistance=Math.min(minFootHeadDistance,foot.position.distanceTo(bear.parts.head.position));
  }
  worst=Math.max(worst,bear.jointError());
  for(const j of bear.joints){const a=j.angles();maxTwistOvershoot=Math.max(maxTwistOvershoot,a.theta-j.twistMax,j.twistMin-a.theta);maxSwingOvershoot=Math.max(maxSwingOvershoot,a.bend-j.swingLimit);}
  if(result.done)break;
 }
 assert(result?.done,'simulation never stopped');
 assert(hit,'no ground contact');
 assert(peak>initialY+1,'insufficient center-of-mass launch: '+peak);
 assert(maxSpin>2.0,'insufficient spin');
 assert(relativeMotion>0.6,'articulation absent');
 assert(flex.every(v=>v>.35),'a waist/shoulder/elbow/knee joint did not flex: '+flex);
 minFlex=Math.min(minFlex,...flex);
 assert(worst<.15,'joint detached: '+worst);
 maxError=Math.max(maxError,worst);maxHeight=Math.max(maxHeight,peak);timeouts+=Number(result.timedOut);settleTimes.push(bear.elapsed);
 poses.push(Object.values(bear.parts).map(b=>[b.position.x,b.position.y,b.position.z,b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w].map(x=>x.toFixed(1)).join(',')).join(';'));
 const pose=poses.at(-1);bear.tick(1);assert.equal(Object.values(bear.parts).map(b=>[b.position.x,b.position.y,b.position.z,b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w].map(x=>x.toFixed(1)).join(',')).join(';'),pose);
 bear.reset();for(const [name,b] of Object.entries(bear.parts))assert(b.position.distanceTo(bear.initial[name].p)<1e-6);
}
assert(new Set(poses).size===poses.length,'repeated poses');
assert(maxSwingOvershoot<.012&&maxTwistOvershoot<.012,'joint exceeded human-like limits');
assert(maxFootHeight<.30&&minFootHeadDistance>1,'foot folded over upper body');
console.log(JSON.stringify({trials:poses.length,maxTwistOvershoot,maxSwingOvershoot,maxFootHeight,minFootHeadDistance,uniquePoses:new Set(poses).size,maxCenterOfMassHeight:maxHeight,minimumArticulationAngularDelta:minFlex,lowestBodyCenter:minHeight,maxJointSeparation:maxError,minColliderSurface,timeouts,averageSettleSeconds:settleTimes.reduce((a,b)=>a+b,0)/poses.length},null,2));
