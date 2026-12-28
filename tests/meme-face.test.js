import assert from 'node:assert/strict';
import * as T from '../vendor/three/three.module.min.js';
import {BearPhysics,MEME_RIG,STEP} from '../physics.js';
import {makeMeme,syncMeme} from '../meme.js';
import {overheadView,choosePoseViews} from '../pose-camera.js';
const scene=new T.Scene(),physics=new BearPhysics(MEME_RIG),groups=makeMeme(scene);
syncMeme(groups,physics.parts);
const head=groups.head.getObjectByName('anatomical sculpted rigid head');
assert(head,'missing sculpted head');
const geo=head.geometry,positions=geo.attributes.position.array,rest=positions.slice();
assert(positions.every(Number.isFinite));
assert(geo.attributes.normal.array.every(Number.isFinite));
const links=new Map(),indices=geo.index.array;
for(let i=0;i<indices.length;i+=3)for(let j=0;j<3;j++){
 const a=indices[i+j],b=indices[i+(j+1)%3],k=Math.min(a,b)+':'+Math.max(a,b);
 links.set(k,(links.get(k)||0)+1);
}
assert([...links.values()].every(n=>n===2),'head is not a closed indexed surface');
let triangles=0;scene.traverse(o=>{if(o.isMesh)triangles+=(o.geometry.index?.count||o.geometry.attributes.position.count)/3;});
assert(triangles<100000,'too many character tris');
assert(groups.skin.geometry.index.count/3<25000,'dynamic skin too dense');
let rng=12345;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296};
assert(physics.toss());let result;
for(let i=0;i<1950;i++){result=physics.tick(STEP);if(result.done)break;}
assert(result?.done);syncMeme(groups,physics.parts);
assert.deepEqual(geo.attributes.position.array,rest,'rigid head was CPU-deformed');
assert(groups.head.position.distanceTo(new T.Vector3().copy(physics.parts.head.position))<1e-7,'head transform mismatch');
const view=overheadView(physics.parts,groups.skin,620/440,39);
const camera=new T.OrthographicCamera(-view.height*620/440/2,view.height*620/440/2,view.height/2,-view.height/2,.08,70);
camera.position.copy(view.target).add(view.offset);camera.lookAt(view.target);camera.updateMatrixWorld(true);
for(const p of groups.skin.rigidHeadBounds){
 const q=p.clone().applyQuaternion(physics.parts.head.quaternion).add(physics.parts.head.position).project(camera);
 assert(Math.abs(q.x)<1&&Math.abs(q.y)<1,'new head is cropped by camera');
}
// The alternative angles must keep the head and the wide skirt in frame too.
for(const v of choosePoseViews(physics.parts,groups.skin,620/440,39,physics.rig.parts).slice(1)){
 const cam=new T.PerspectiveCamera(39,620/440,.08,70);cam.position.copy(v.target).add(v.offset);cam.lookAt(v.target);cam.updateMatrixWorld(true);
 const points=groups.skin.rigidHeadBounds.map(p=>p.clone().applyQuaternion(physics.parts.head.quaternion).add(physics.parts.head.position));
 const cloth=groups.skin.clothGeometry.attributes.position;for(let i=0;i<cloth.count;i++)points.push(new T.Vector3().fromBufferAttribute(cloth,i));
 for(const p of points){p.project(cam);assert(Math.abs(p.x)<1&&Math.abs(p.y)<1,'pose view crops the character');}
}
console.log({triangles,head:geo.index.count/3,dynamicSkin:groups.skin.geometry.index.count/3,closedHead:true,rigidHead:true,overheadBounds:true});
