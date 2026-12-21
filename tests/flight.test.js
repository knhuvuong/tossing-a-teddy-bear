import assert from 'node:assert/strict';
import {BearPhysics, STEP} from '../physics.js';
let rng=836704;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
const p=new BearPhysics(), degrees=180/Math.PI, results=[];
for(let trial=0;trial<12;trial++){
 p.reset();p.toss();
 const first=p.joints.map(j=>j.angles()),peak=p.joints.map(()=>0);
 let duration=0,velocityPeak=0,maxSeparation=0;
 for(let frame=0;frame<540;frame++){
  const r=p.tick(STEP);if(r.contact)break;duration=p.elapsed;
  const shown=p.renderParts();
  for(const k of ['hips','leftHand','rightShin']){
   const b=p.parts[k],v=shown[k];
   assert(v.position.distanceTo(b.position)<=b.previousPosition.distanceTo(b.position)+1e-6);
   assert(Math.abs(Math.hypot(v.quaternion.x,v.quaternion.y,v.quaternion.z,v.quaternion.w)-1)<1e-5);
  }
  for(let i=0;i<p.joints.length;i++){
   const a=p.joints[i].angles();peak[i]=Math.max(peak[i],Math.hypot(a.theta-first[i].theta,a.bend-first[i].bend));
  }
  maxSeparation=Math.max(maxSeparation,p.jointError());velocityPeak=Math.max(velocityPeak,p.parts.torso.angularVelocity.length());
 }
 const get=k=>p.joints.findIndex(j=>j.bodyB===p.parts[k]);
 const range=names=>names.map(k=>Math.round(peak[get(k)]*degrees));
 results.push({trial:trial+1,flightSeconds:+duration.toFixed(2),peakElbow:range(['leftForearm','rightForearm']),peakKnee:range(['leftShin','rightShin']),peakShoulder:range(['leftArm','rightArm']),maxSeparation:+maxSeparation.toFixed(4),spin:+velocityPeak.toFixed(2)});
}
const means=Object.fromEntries(['peakElbow','peakKnee','peakShoulder'].map(k=>[k,+((results.flatMap(r=>r[k]).reduce((a,b)=>a+b,0))/(results.length*2)).toFixed(1)]));
assert(results.every(r=>r.flightSeconds>1.0&&r.maxSeparation<.07),"flight failed or joint separated");
assert(means.peakElbow>18&&means.peakKnee>18&&means.peakShoulder>25,"airborne joints too stiff");
console.log(JSON.stringify({results,means},null,2));
