import * as THREE from './vendor/three/three.module.min.js';
import {PARTS} from './physics.js';
import {PlushSkin} from './plush-skin.js';

// An original rose feline toy, rendered as one continuous deformable surface.
// The tiny face accents follow its head, never the joints of the ragdoll.
const sphere=new THREE.SphereGeometry(1,40,28);
const mat=(color,roughness=.62)=>new THREE.MeshStandardMaterial({color,roughness,metalness:0});
export function makeTeddy(scene){
 const skinMat=new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.58,metalness:0});
 const skin=new PlushSkin(skinMat);
 const eyeRim=mat(0xbd6c94),eyeGold=mat(0xffcf53,.35),pupil=mat(0x322038,.20),shine=new THREE.MeshBasicMaterial({color:0xfffaf5}),brow=mat(0x6e3558),berry=mat(0xd54e86,.36),mouthMat=mat(0x874264,.78),whiskerMat=mat(0x794766,.85);
 const groups={};for(const k of Object.keys(PARTS)){const group=new THREE.Group();group.name=k;scene.add(group);groups[k]=group;}
 const g=groups.head;
 function ellipsoid(group,material,sc,p,rot=0){
  const m=new THREE.Mesh(sphere,material);m.scale.set(...sc);m.position.set(...p);m.rotation.z=rot;m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
 }
 function line(group,pts,material,r=.007){
  const curve=new THREE.CatmullRomCurve3(pts.map(p=>new THREE.Vector3(...p)));
  const mesh=new THREE.Mesh(new THREE.TubeGeometry(curve,14,r,6,false),material);group.add(mesh);return mesh;
 }
 for(const side of [-1,1]){
  const x=side*.133;
  ellipsoid(g,eyeRim,[.108,.123,.049],[x,.115,.272],side*-.17);
  ellipsoid(g,eyeGold,[.091,.107,.055],[x,.113,.31],side*-.15);
  ellipsoid(g,pupil,[.042,.064,.027],[x+.015,.100,.362],-.05);
  ellipsoid(g,shine,[.016,.020,.009],[x+.004,.128,.387]);
  ellipsoid(g,shine,[.006,.008,.005],[x+.031,.080,.388]);
  // Curved, expressive rose-brown brows.
  line(g,[[x-.080,.252,.193],[x-.031,.280,.218],[x+.030,.276,.218],[x+.072,.247,.193]],brow,.022);
  for(let j=0;j<2;j++)line(g,[[side*.179,-.129-j*.034,.51],[side*.299,-.116-j*.051,.505],[side*.407,-.085-j*.08,.48]],whiskerMat,.0044);
 }
 // Small rounded heart-shaped berry nose rather than a large separate muzzle.
 ellipsoid(g,berry,[.105,.063,.058],[0,-.056,.527]);
 ellipsoid(g,berry,[.060,.051,.052],[0,-.081,.536]);
 ellipsoid(g,shine,[.029,.010,.006],[-.036,-.034,.583],.23);
 line(g,[[0,-.102,.568],[0,-.154,.56],[.002,-.18,.546]],mouthMat,.007);
 for(const side of [-1,1])line(g,[[0,-.18,.546],[side*.067,-.202,.531],[side*.131,-.194,.523],[side*.184,-.164,.50]],mouthMat,.008);
 // Understated grooves identify paw direction without exposing wrist joints.
 const seam=mat(0xca709b,.9);
 for(const side of ['left','right']){
  const foot=groups[side+'Foot'];
  for(const x of [-.051,.023])line(foot,[[x,.093,.140],[x,.080,.202],[x,.046,.242]],seam,.004);
 }
 const surface=new THREE.Group();surface.name="rose-surface";surface.userData.noShadow=true;surface.add(skin.mesh);scene.add(surface);Object.defineProperty(groups,'skin',{value:skin,enumerable:false});return groups;
}
export function syncTeddy(groups,parts,{contact=false,detail=false}={}){
 for(const k of Object.keys(groups)){const b=parts[k],g=groups[k];g.position.set(b.position.x,b.position.y,b.position.z);g.quaternion.set(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w);}
 groups.skin.update(parts);groups.skin.shade(parts,contact,detail);
}
