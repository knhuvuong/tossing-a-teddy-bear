import {face} from './face.js';
import * as THREE from './vendor/three/three.module.min.js';
import {MEME_PARTS as PARTS} from './physics.js';
import {MemeSkin} from './meme-skin.js';
const smallSphere=new THREE.SphereGeometry(1,12,8),mediumSphere=new THREE.SphereGeometry(1,18,12),sphere=new THREE.SphereGeometry(1,26,18);
const mat=(color,roughness=.74)=>new THREE.MeshStandardMaterial({color,roughness,metalness:0});
const pink=mat(0xe9a6bf),trim=mat(0xf5b9d0),cream=mat(0xffecd5),skinTone=mat(0xdcb390,.58),dark=mat(0x39231e,.68);
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
function ell(g,m,s,p,rz=0){const radius=Math.max(...s);const o=new THREE.Mesh(radius<.09?smallSphere:radius<.20?mediumSphere:sphere,m);o.scale.set(...s);o.position.set(...p);o.rotation.z=rz;o.castShadow=true;o.receiveShadow=true;g.add(o);return o;}
function line(g,pts,m,r=.006){const o=new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map(p=>V(...p))),20,r,8,false),m);o.castShadow=true;g.add(o);return o;}
function bow(g,x,y,z,s=1){
 for(const d of [-1,1]){ell(g,trim,[.071*s,.034*s,.022*s],[x+d*.068*s,y,z],d*.30);
 ell(g,trim,[.029*s,.065*s,.018*s],[x+d*.037*s,y-.058*s,z-.002],d*.38);}
 ell(g,pink,[.028*s,.029*s,.026*s],[x,y,z+.01*s]);
}
function heart(g,x,y,z,size=.031){
 const m=mat(0xe9a3b7);ell(g,m,[size*.65,size*.47,.006],[x-size*.26,y+.009,z],-.35);
 ell(g,m,[size*.65,size*.47,.006],[x+size*.26,y+.009,z],.35);
 const o=ell(g,m,[size*.57,size*.7,.006],[x,y-.005,z],Math.PI/4);return o;
}
// The skirt follows the actual pelvis and upper legs, not a pre-authored pose.
// A continuous pleated mesh, with a soft floor contact clamp and leg-weighted hem.
class Dress{
 constructor(scene){
  this.rest=[];this.mix=[];const indices=[],colors=[],N=112,L=30;
  const a=new THREE.Color(0xe5a1bb),b=new THREE.Color(0xf4bfd2);
  for(let j=0;j<=L;j++)for(let i=0;i<=N;i++){
   const t=j/L,k=i%N,theta=k/N*Math.PI*2,pleat=Math.cos(theta*16),ruffle=Math.sin(theta*25),hem=Math.max(0,(t-.82)/.18);
   const r=.246+.326*t+.030*pleat*Math.sin(t*Math.PI*.72)+.020*ruffle*hem+.025*Math.sin(hem*Math.PI*.85);
   const x=Math.cos(theta)*r,z=Math.sin(theta)*r*.78,y=2.06-.66*t+.013*ruffle*hem;
   this.rest.push(x,y,z);this.mix.push(t*t*.39,Math.cos(theta)<0?'leftLeg':'rightLeg');
   const c=a.clone().lerp(b,.24+.20*pleat+.18*hem);if(Math.abs(t-.82)<.019)c.multiplyScalar(.89);colors.push(c.r,c.g,c.b);
   if(j<L&&i<N){const p=j*(N+1)+i;indices.push(p,p+1,p+N+1,p+1,p+N+2,p+N+1);}
  }
  this.geo=new THREE.BufferGeometry();this.geo.setAttribute('position',new THREE.Float32BufferAttribute(this.rest,3));this.geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));this.geo.setIndex(indices);this.geo.computeVertexNormals();
  const mesh=new THREE.Mesh(this.geo,new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.87,side:THREE.DoubleSide}));mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
  this.group=new THREE.Group();this.group.name='meme-skirt';this.group.userData.noShadow=true;this.group.add(mesh);scene.add(this.group);
  this.bind={};for(const k of ['hips','leftLeg','rightLeg']){const d=PARTS[k];this.bind[k]={p:V(...d.p),q:d.axis?new THREE.Quaternion().setFromUnitVectors(V(0,1,0),V(...d.axis).negate().normalize()).invert():new THREE.Quaternion()};}
 }
 update(parts){
  const pos=this.geo.attributes.position,trans={};
  for(const [k,bind] of Object.entries(this.bind)){const ob=parts[k],q=new THREE.Quaternion().copy(ob.quaternion).multiply(bind.q),p=V(ob.position.x,ob.position.y,ob.position.z).sub(bind.p.clone().applyQuaternion(q));trans[k]={p,q};}
  const v=V(0,0,0),w=V(0,0,0),h=trans.hips;
  for(let i=0;i<pos.count;i++){v.fromArray(this.rest,i*3);const mix=this.mix[i*2],k=this.mix[i*2+1];const t=trans[k];w.copy(v).applyQuaternion(t.q).add(t.p);v.applyQuaternion(h.q).add(h.p).lerp(w,mix);pos.setXYZ(i,v.x,Math.max(.008,v.y),v.z);}
  pos.needsUpdate=true;this.geo.computeVertexNormals();this.geo.computeBoundingSphere();
 }
}
export function makeMeme(scene){
 const groups={};for(const k of Object.keys(PARTS)){const g=new THREE.Group();g.name=k;scene.add(g);groups[k]=g;}
 const skin=new MemeSkin(new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.64}),.0275);
 const surf=new THREE.Group();surf.name='meme-surface';surf.userData.noShadow=true;surf.add(skin.mesh);scene.add(surf);
 face(groups.head);
 // Camera framing includes the head even though it is no longer in the
 // deforming body geometry. Use conservative local bounds transformed by
 // the live head quaternion at the moment the pose camera is selected.
 const bounds=new THREE.Box3().setFromObject(groups.head);
 skin.rigidHeadBounds=[];
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])skin.rigidHeadBounds.push(V(x,y,z));
 // Bib, collar and teddy patch, physically following the chest.
 const chest=groups.torso;
 ell(chest,trim,[.224,.244,.035],[0,-.044,.197]);ell(chest,cream,[.205,.224,.037],[0,-.042,.219]);
 for(const d of [-1,1])ell(chest,trim,[.108,.048,.020],[d*.092,.212,.181],-d*.22);
 const teddy=mat(0xbb8b5d),muzzle=mat(0xe7bf8d);
 for(const d of [-1,1])ell(chest,teddy,[.038,.035,.015],[d*.064,.026,.257]);
 ell(chest,teddy,[.079,.068,.018],[0,-.024,.262]);ell(chest,muzzle,[.041,.030,.010],[0,-.047,.283]);
 for(const d of [-1,1])ell(chest,dark,[.008,.009,.005],[d*.028,-.020,.284]);ell(chest,dark,[.012,.009,.006],[0,-.039,.295]);
 for(const [x,y] of [[-.133,.083],[.133,.083],[-.15,-.036],[.15,-.036],[-.097,-.133],[.097,-.133]])heart(chest,x,y,.254,.022);
 bow(groups.lumbar,0,.025,.205,.85);
 for(const side of ['left','right']){
  const arm=groups[side+'Arm'];ell(arm,pink,[.164,.215,.155],[0,.155,0]);ell(arm,trim,[.135,.038,.125],[0,-.013,0]);bow(arm,0,-.024,.131,.53);
  // Small, rounded anatomical fingers with embedded roots; all follow the
  // wrist rigidly so the ragdoll remains stable and people can copy the pose.
  const hand=groups[side+'Hand'],finger=mat(new THREE.Color(0xdab292).lerp(new THREE.Color(0xf4cfac),.38),.64);
  for(const [i,x] of [-.055,-.018,.018,.055].entries()){
   const len=[.076,.102,.108,.085][i];
   ell(hand,finger,[.018,len*.64,.020],[x,-.104-len*.29,.004],x*1.25);
  }
  const sign=side==='left'?1:-1;
  ell(hand,finger,[.023,.061,.026],[sign*.069,-.035,.018],sign*.53);
  const foot=groups[side+'Foot'];
  ell(foot,cream,[.125,.085,.195],[0,-.026,.025]);ell(foot,mat(0xd99db4),[.091,.025,.097],[0,.065,-.028]);ell(foot,cream,[.116,.028,.035],[0,.081,-.024]);bow(foot,0,.068,.145,.48);
 }
 const dress=new Dress(scene);
 Object.defineProperties(groups,{skin:{value:skin},dress:{value:dress}});return groups;
}
export function syncMeme(groups,parts,{contact=false,detail=false}={}){
 for(const k of Object.keys(groups)){const b=parts[k],g=groups[k];g.position.copy(b.position);g.quaternion.copy(b.quaternion);}
 groups.skin.update(parts);groups.skin.shade(parts,contact,detail);groups.dress.update(parts);
}
