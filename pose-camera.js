// Choose camera directions from the *actual* frozen ragdoll. This only
// observes geometry: it cannot move, animate, or modify a physical body.
import * as THREE from './vendor/three/three.module.min.js';
import {PARTS} from './physics.js';
const V=(p)=>new THREE.Vector3(p.x,p.y,p.z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const up=new THREE.Vector3(0,1,0);
const endpoints=['leftHand','rightHand','leftFoot','rightFoot'];
const chains=[['leftShoulder','leftArm','leftForearm','leftHand'],['rightShoulder','rightArm','rightForearm','rightHand'],['hips','leftLeg','leftShin','leftFoot'],['hips','rightLeg','rightShin','rightFoot']];
// Orthographic overhead framing, with the actual head projected towards the
// top of the screen. A near-vertical tilt of 1e-5 rad is below a pixel and
// lets OrbitControls retain a well-defined yaw when the player drags.
export function overheadView(parts,skin,aspect=1.5,fov=39){
 const a=V(parts.head.position).sub(V(parts.hips.position));a.y=0;
 if(a.lengthSq()<.017) a.set(0,0,-1); else a.normalize();
 const direction=new THREE.Vector3(-a.x*1e-5,1,-a.z*1e-5).normalize();
 const right=new THREE.Vector3().crossVectors(up,direction).normalize();
 const vertical=new THREE.Vector3().crossVectors(direction,right).normalize();
 const verts=skin.geometry.attributes.position.array;
 let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minH=Infinity,maxH=-Infinity;
 const v=new THREE.Vector3();
 for(let i=0;i<verts.length;i+=3){
  v.set(verts[i],verts[i+1],verts[i+2]);
  const x=v.dot(right),y=v.dot(vertical),h=v.dot(direction);
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);minH=Math.min(minH,h);maxH=Math.max(maxH,h);
 }
 // The new sculpted Meme head is a static local-space mesh rather
 // than a high-density piece of the dynamic skin. Include its corners.
 if(skin.rigidHeadBounds)for(const corner of skin.rigidHeadBounds){
  v.copy(corner).applyQuaternion(parts.head.quaternion).add(parts.head.position);
  const x=v.dot(right),y=v.dot(vertical),h=v.dot(direction);
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);minH=Math.min(minH,h);maxH=Math.max(maxH,h);
 }
 const target=new THREE.Vector3().addScaledVector(right,(minX+maxX)/2).addScaledVector(vertical,(minY+maxY)/2).addScaledVector(direction,(minH+maxH)/2);
 const height=Math.max((maxX-minX+.38)/Math.max(.40,aspect),maxY-minY+.38)*1.14;
 const distance=Math.max(3.4,height/(2*Math.tan(fov*Math.PI/360)));
 return {target,offset:direction.clone().multiplyScalar(distance),direction,orthographic:true,height,score:Infinity};
}
export function choosePoseViews(parts,skin,aspect=1.5,fov=39,rigParts=PARTS){
 const entries=Object.entries(parts).map(([name,b])=>{
  const d=rigParts[name],p=V(b.position),r=d.slender?Math.max(d.visual[0],d.visual[2]):Math.max(d.visual[0],d.visual[2]);
  return {name,p,r,half:d.slender?d.capsule[1]:0,axis:new THREE.Vector3(0,1,0).applyQuaternion(b.quaternion)};
 });
 const byName=Object.fromEntries(entries.map(o=>[o.name,o])),points=entries.map(e=>e.p);
 const box=new THREE.Box3().setFromPoints(points),center=box.getCenter(new THREE.Vector3());
 const front=new THREE.Vector3(0,0,1).applyQuaternion(parts.head.quaternion).normalize();
 // A few real capsule samples approximate screen-space obstruction and
 // end-point visibility. Face/wrist/sole priority is stronger than keeping
 // the original camera yaw, which used to hide the entire pose.
 const probes=[];
 for(const o of entries){
  probes.push({name:o.name,p:o.p,r:o.r});
  if(o.half>.13)for(const s of [-1,1])probes.push({name:o.name,p:o.p.clone().addScaledVector(o.axis,s*o.half*.77),r:o.r*.85});
 }
 function score(dir){
  const right=new THREE.Vector3().crossVectors(up,dir).normalize(),vert=new THREE.Vector3().crossVectors(dir,right).normalize();
  const project=p=>({x:p.dot(right),y:p.dot(vert),z:p.dot(dir)});
  const projectBy=Object.fromEntries(entries.map(e=>[e.name,project(e.p)]));
  const discs=probes.map(e=>({...project(e.p),name:e.name,r:e.r}));
  let sum=0,hidden=0;
  for(const name of endpoints){
   const p=projectBy[name],radius=byName[name].r;
   let cover=0;
   for(const d of discs){
    // Ignore the distal limb's own sections near its seam. Torso, opposing
    // limbs and head can occlude a paw and should be penalized.
    if(d.name===name||d.name===name.replace('Hand','Forearm')||d.name===name.replace('Foot','Shin')||d.z<p.z+.075)continue;
    const gap=Math.hypot(d.x-p.x,d.y-p.y);
    cover=Math.max(cover,clamp((d.r+radius*.50-gap)/(radius*.95+.10),0,1));
   }
   hidden+=cover;sum+=(1-cover)*1.9;
  }
  // Projected chain lengths favour a readable outline and avoid flattering
  // but heavily foreshortened views.
  for(const chain of chains){
   let visible=0,total=0;
   for(let i=1;i<chain.length;i++){
    const a=projectBy[chain[i-1]],b=projectBy[chain[i]];
    visible+=Math.hypot(a.x-b.x,a.y-b.y);total+=byName[chain[i-1]].p.distanceTo(byName[chain[i]].p);
   }
   sum+=1.30*visible/(total||1);
  }
  for(let i=0;i<endpoints.length;i++)for(let j=i+1;j<endpoints.length;j++){
   const a=projectBy[endpoints[i]],b=projectBy[endpoints[j]],d=Math.hypot(a.x-b.x,a.y-b.y);
   sum+=.55*clamp(d/.72,0,1);
  }
  const face=front.dot(dir);
  sum+=1.7*Math.max(0,face)+.18*face;
  // Soft preference for an overhead three-quarter angle and a useful
  // head-to-feet slope over extreme side-on floor views.
  sum+=.6*dir.y;
  const head=projectBy.head;
  const hip=projectBy.hips;
  sum+=.30*clamp((head.y-hip.y)/1.2,-1,1);
  return sum;
 }
 const candidates=[];
 for(const elevation of [34,48,61,73,81]){
  const pitch=elevation*Math.PI/180;
  for(let a=0;a<24;a++){
   const yaw=a*Math.PI/12,dir=new THREE.Vector3(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch));
   candidates.push({dir,score:score(dir),yaw,elevation});
  }
 }
 candidates.sort((a,b)=>b.score-a.score);
 const chosen=[];
 for(const candidate of candidates){if(chosen.every(v=>v.dir.dot(candidate.dir)<.82)){chosen.push(candidate);if(chosen.length===3)break;}}
 const verts=skin.geometry.attributes.position.array,tan=Math.tan(fov*Math.PI/360);
 function frame(candidate){
  const dir=candidate.dir,right=new THREE.Vector3().crossVectors(up,dir).normalize(),vert=new THREE.Vector3().crossVectors(dir,right).normalize();
  let minX=Infinity,maxX=-Infinity,minY=Infinity,maxY=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(let i=0;i<verts.length;i+=3){const x=verts[i]-center.x,y=verts[i+1]-center.y,z=verts[i+2]-center.z,a=x*right.x+y*right.y+z*right.z,b=x*vert.x+y*vert.y+z*vert.z,c=x*dir.x+y*dir.y+z*dir.z;
   minX=Math.min(minX,a);maxX=Math.max(maxX,a);minY=Math.min(minY,b);maxY=Math.max(maxY,b);minZ=Math.min(minZ,c);maxZ=Math.max(maxZ,c);
  }
  const target=center.clone().addScaledVector(right,(maxX+minX)/2).addScaledVector(vert,(maxY+minY)/2);
  const distance=clamp(Math.max((maxX-minX+.34)/(2*tan*Math.max(.50,aspect)),(maxY-minY+.34)/(2*tan))*1.17+Math.max(0,maxZ)*.85,3.45,9.5);
  return {target,offset:dir.clone().multiplyScalar(distance),direction:dir.clone(),score:candidate.score};
 }
 return [overheadView(parts,skin,aspect,fov),...chosen.map(frame)];
}
