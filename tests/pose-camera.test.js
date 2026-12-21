import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.min.js';
import {PlushSkin} from '../plush-skin.js';
import {BearPhysics,STEP} from '../physics.js';
import {choosePoseViews} from '../pose-camera.js';
const skin=new PlushSkin(new THREE.MeshStandardMaterial()),physics=new BearPhysics();
let seed=0x53199;Math.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
let samples=0,worst=0,occlusionMin=1;
const state=()=>Object.values(physics.parts).map(b=>[b.position.x,b.position.y,b.position.z,b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w].join(',')).join(';');
for(let t=0;t<6;t++){
 physics.toss();for(let i=0;i<1950;i++){if(physics.tick(STEP).done)break;}
 assert(!physics.active,'simulation did not freeze');
 skin.update(physics.parts);skin.shade(physics.parts,true,true);
 const before=state(),p=skin.geometry.attributes.position.array;
 for(const o of skin.occlusion){assert(Number.isFinite(o)&&o>=.56&&o<=1);occlusionMin=Math.min(occlusionMin,o);}
 for(const [aspect,fov] of [[1.7,39],[.76,47]]){
  const views=choosePoseViews(physics.parts,skin,aspect,fov);
  assert(views.length>=2);
  assert(views[0].orthographic&&views[0].direction.y>0.999999,'default camera is not overhead');
  assert.equal(state(),before,'camera changed the physics pose');
  for(const view of views){
   const cam=view.orthographic?new THREE.OrthographicCamera(-view.height*aspect/2,view.height*aspect/2,view.height/2,-view.height/2,.08,70):new THREE.PerspectiveCamera(fov,aspect,.08,70);cam.position.copy(view.target).add(view.offset);cam.lookAt(view.target);cam.updateMatrixWorld(true);
   let max=0;const v=new THREE.Vector3();
   for(let i=0;i<p.length;i+=15){v.set(p[i],p[i+1],p[i+2]).project(cam);max=Math.max(max,Math.abs(v.x),Math.abs(v.y));}
   if(view.orthographic){
    const head=new THREE.Vector3().copy(physics.parts.head.position).project(cam),hip=new THREE.Vector3().copy(physics.parts.hips.position).project(cam);
    assert(head.y>=hip.y-.10,'head-up framing failed');
   }
   assert(Number.isFinite(max)&&max<1.01,'body clipped from camera view: '+max);samples++;worst=Math.max(worst,max);
  }
 }
}
console.log(JSON.stringify({poses:6,selectedViews:samples,maximumNormalizedScreenExtent:worst,minimumContactOcclusion:occlusionMin,physicalPoseUnchanged:true},null,2));
