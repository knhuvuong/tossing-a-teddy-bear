import assert from 'node:assert/strict';
import * as THREE from '../vendor/three/three.module.min.js';
import {PlushSkin} from '../plush-skin.js';
import {BearPhysics,STEP} from '../physics.js';
const skin=new PlushSkin(new THREE.MeshStandardMaterial({vertexColors:true})),physics=new BearPhysics();
const n=skin.rest.length/3,tri=skin.indices,neighbors=Array.from({length:n},()=>[]),edges=new Map(),visited=new Uint8Array(n);
const len=(a,i,j)=>Math.hypot(a[i*3]-a[j*3],a[i*3+1]-a[j*3+1],a[i*3+2]-a[j*3+2]);
for(let i=0;i<tri.length;i+=3)for(let j=0;j<3;j++){
 const a=tri[i+j],b=tri[i+(j+1)%3],k=Math.min(a,b)*n+Math.max(a,b);
 neighbors[a].push(b);neighbors[b].push(a);const old=edges.get(k);
 if(old)old.count++;else edges.set(k,{a,b,count:1,rest:len(skin.rest,a,b)});
}
let components=0;for(let i=0;i<n;i++)if(!visited[i]){components++;const q=[i];visited[i]=1;for(let j=0;j<q.length;j++)for(const k of neighbors[q[j]])if(!visited[k]){visited[k]=1;q.push(k);}}
const boundaryEdges=[...edges.values()].filter(x=>x.count!==2).length;
assert.equal(components,1,'plush skin must be one connected surface');assert.equal(boundaryEdges,0,'surface is not watertight');skin.update(physics.parts);
let restError=0;for(let i=0;i<skin.rest.length;i++)restError=Math.max(restError,Math.abs(skin.rest[i]-skin.geometry.attributes.position.array[i]));
assert(restError<.0001,'bind pose unexpectedly distorted');
let rng=0x5f0317;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
// Signed mesh volume is translation invariant for a closed oriented mesh.
// Self-contact can affect the estimate, so it is a regression proxy rather
// than a physical soft-body volume measurement.
function volume(p){let v=0;for(let t=0;t<tri.length;t+=3){const a=tri[t]*3,b=tri[t+1]*3,c=tri[t+2]*3;v+=p[a]*(p[b+1]*p[c+2]-p[b+2]*p[c+1])+p[a+1]*(p[b+2]*p[c]-p[b]*p[c+2])+p[a+2]*(p[b]*p[c+1]-p[b+1]*p[c]);}return Math.abs(v/6);}
const restVolume=volume(skin.rest);let minVolumeRatio=Infinity,maxVolumeRatio=0;
let maxEdge=0,maxRest=0,frames=0,minY=Infinity,overstretched=0,shaftSamples=0,maxShaftRadialError=0,maxShaftAxialError=0;
for(const e of edges.values())maxRest=Math.max(maxRest,e.rest);
for(let i=0;i<6;i++){
 physics.toss();for(let f=0;f<1850;f++){
  const result=physics.tick(STEP);if(f%120===0||result.done){
   skin.update(physics.parts);const p=skin.geometry.attributes.position.array;
   assert(p.every(Number.isFinite),'nonfinite skin vertex');
   const ratio=volume(p)/restVolume;minVolumeRatio=Math.min(minVolumeRatio,ratio);maxVolumeRatio=Math.max(maxVolumeRatio,ratio);
   for(let j=1;j<p.length;j+=3)minY=Math.min(minY,p[j]);
   for(const {a,b} of edges.values()){const l=len(p,a,b);maxEdge=Math.max(maxEdge,l);if(l>.14)overstretched++;}
   // Measure actual shaft vertices (not just total mesh volume): the long
   // sections must keep their thickness and axial coordinate through motion.
   for(let v=0;v<n;v++){
    const ci=skin.slimChain[v],k=v*8,i=v*3,z=skin.slim[k],weight=skin.slim[k+7];
    if(ci<0||weight<.9999||Math.abs(z)<.205||p[i+1]<.008)continue;
    const frame=skin.chainFrames[ci],a=z<0?frame.a:frame.b,c=frame.p[1];
    const ox=skin.slim[k+1],oy=skin.slim[k+2],oz=skin.slim[k+3],oldAx=ox*skin.slim[k+4]+oy*skin.slim[k+5]+oz*skin.slim[k+6];
    const rx=p[i]-c.x-a.x*z,ry=p[i+1]-c.y-a.y*z,rz=p[i+2]-c.z-a.z*z,axial=rx*a.x+ry*a.y+rz*a.z;
    const oldRadius=Math.sqrt(Math.max(0,ox*ox+oy*oy+oz*oz-oldAx*oldAx)),radius=Math.sqrt(Math.max(0,rx*rx+ry*ry+rz*rz-axial*axial));
    maxShaftRadialError=Math.max(maxShaftRadialError,Math.abs(radius-oldRadius));maxShaftAxialError=Math.max(maxShaftAxialError,Math.abs(axial-oldAx));shaftSamples++;
   }
   frames++;
  }
  if(result.done)break;
 }
}
assert(minY>=0,'cloth below floor');assert(minVolumeRatio>.55,'stuffing lost too much signed mesh volume: '+minVolumeRatio);assert(maxEdge<.35,'visible skin spikes / excessive edge stretch: '+maxEdge);
assert(shaftSamples>10000&&maxShaftRadialError<.006&&maxShaftAxialError<.006,'shaft distorted away from a joint');
console.log(JSON.stringify({shaftSamples,maxShaftRadialError,maxShaftAxialError,vertices:n,triangles:tri.length/3,connectedComponents:components,boundaryEdges,restError,restVolume,minVolumeRatio,maxVolumeRatio,poseSamples:frames,maxRestEdge:maxRest,maxDeformedEdge:maxEdge,edgesOverPoint14AcrossSamples:overstretched,minimumSkinY:minY},null,2));
