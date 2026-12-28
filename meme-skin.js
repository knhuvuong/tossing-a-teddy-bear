// One continuous, indexed plush surface, extracted from a smooth implicit union
// in the rest pose and deformed by dual-quaternion skeletal skinning. CPU
// geometry deformation is intentional: the exact same skin works in WebGL and
// the software 3D renderer. Physics bodies are never rendered as shells.
import * as THREE from './vendor/three/three.module.min.js';
import {MEME_PARTS as PARTS,MEME_JOINTS as JOINTS} from './physics.js';

const keys=Object.keys(PARTS),indexOf=new Map(keys.map((k,i)=>[k,i]));
const q0=keys.map(k=>{
 const d=PARTS[k];
 return d.axis?new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(...d.axis).negate().normalize()):new THREE.Quaternion();
});
const p0=keys.map(k=>new THREE.Vector3(...PARTS[k].p));
const adj=keys.map(()=>[]);
for(const [a,b] of JOINTS){const i=indexOf.get(a),j=indexOf.get(b);adj[i].push(j);adj[j].push(i);}
const near=adj.map((ns,i)=>new Set([i,...ns,...ns.flatMap(j=>adj[j])]));
const parentIndex=new Int8Array(keys.length).fill(-1);for(const [a,b] of JOINTS)parentIndex[indexOf.get(b)]=indexOf.get(a);
const INFLUENCES=6;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function smoothstep(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}
function smin(a,b,k){const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;}
const field=[];
function primitive(bone,p,q,rx,ry,rz,half=0,taper=0){
 const rot=new THREE.Matrix4().makeRotationFromQuaternion(q.clone().invert()).elements;
 field.push({bone,p:p.toArray(),rx,ry,rz,half,taper,min:Math.min(rx,ry,rz),r:Array.from(rot)});
}
for(let i=0;i<keys.length;i++){
 const d=PARTS[keys[i]], [rx,ry,rz]=d.visual;
 if(keys[i]==='head')primitive(i,new THREE.Vector3(0,3.085,-.008),q0[i],.080,.075,.078);
 // Hands and shoes are separate rigid sculpts (meme.js); the skin only
 // keeps a small core inside them so that wrist and ankle stay closed.
 else if(keys[i].endsWith("Hand"))primitive(i,p0[i],q0[i],.030,.070,.020,.030);
 else if(keys[i].endsWith("Foot"))primitive(i,p0[i],q0[i],.058,.060,.120);
 else if(d.slender){const uniform=/Arm$|Forearm$|Leg$|Shin$/.test(keys[i]);primitive(i,p0[i],q0[i],rx,Math.min(rx,rz),rz,uniform?Math.hypot(...d.axis)/2:d.capsule[1],keys[i].endsWith("Shin")?.14:0);}
 else primitive(i,p0[i],q0[i],rx,ry,rz);
}
// Sloping shoulders under the collar.
primitive(indexOf.get('torso'),new THREE.Vector3(0,2.822,-.012),new THREE.Quaternion(),.185,.070,.095);
// The high-detail skull is rigid and separate. This internal overlap
// leaves the neck deformable and prevents a seam when the head tilts.
const headIndex=indexOf.get('head');

function dist(f,x,y,z){
 if(f.shaft)return shaftDistance(f.shaft,x,y,z);
 const dx=x-f.p[0],dy=y-f.p[1],dz=z-f.p[2],r=f.r;
 const a=r[0]*dx+r[4]*dy+r[8]*dz,b=r[1]*dx+r[5]*dy+r[9]*dz,c=r[2]*dx+r[6]*dy+r[10]*dz;
 const d=Math.max(0,Math.abs(b)-f.half);
 const rscale=1+f.taper*clamp(b/(f.half||1),-1,1);
 return (Math.sqrt((a/(f.rx*rscale))**2+(d/f.ry)**2+(c/(f.rz*rscale))**2)-1)*f.min;
}
// Same radius on both segments, and a non-additive union at the shared
// elbow/knee. This removes the thick rings caused by overlapping smooth caps.
const chains=['left','right'].flatMap(side=>[['Arm','Forearm','Hand'],['Leg','Shin','Foot']].map(names=>{
 const ids=names.map(k=>indexOf.get(side+k)),points=ids.map(i=>new THREE.Vector3(...JOINTS.find(j=>j[1]===keys[i])[2]));
 return {ids,points,fields:ids.slice(0,2).map(i=>field.find(f=>f.bone===i)),radius:PARTS[keys[ids[0]]].visual[0]};
}));
// A localized rounded joint. Away from the bend, the path is exactly a
// straight shaft, and its tangent is constant. Only this short fillet bends.
const JOINT_ROUND=.15;
function limbPath(p,u,v,s,center,tangent){
 const r=JOINT_ROUND;
 if(s<=-r){center.copy(p).addScaledVector(u,s);tangent.copy(u);}
 else if(s>=r){center.copy(p).addScaledVector(v,s);tangent.copy(v);}
 else{
  const t=(s+r)/(2*r),q=1-t;
  center.copy(p).addScaledVector(u,-r*q*q).addScaledVector(v,r*t*t);
  tangent.copy(u).multiplyScalar(q).addScaledVector(v,t).normalize();
 }
}
for(const c of chains){
 c.u=c.points[1].clone().sub(c.points[0]).normalize();
 c.v=c.points[2].clone().sub(c.points[1]).normalize();
 c.l=c.points[0].distanceTo(c.points[1]);c.m=c.points[1].distanceTo(c.points[2]);
}
// Anatomical radius along a whole limb, indexed by the signed distance from
// the elbow/knee. Both segments share it, so the joint stays continuous.
const LIMB_RADIUS={
 Arm:[[-.45,.078],[-.22,.075],[-.06,.066],[.08,.067],[.20,.063],[.36,.049],[.47,.044]],
 Leg:[[-.77,.150],[-.55,.146],[-.32,.127],[-.12,.103],[.04,.096],[.16,.103],[.31,.113],[.48,.100],[.68,.074],[.82,.061],[.90,.061]]
};
function radiusAt(table,s){
 let i=0;while(i<table.length-2&&s>table[i+1][0])i++;
 const [a,ra]=table[i],[b,rb]=table[i+1];return ra+(rb-ra)*smoothstep(a,b,s);
}
function shaftDistance({c,lower},x,y,z){
 const a=c.points[lower?1:0],d=lower?c.v:c.u,len=lower?c.m:c.l;
 const dx=x-a.x,dy=y-a.y,dz=z-a.z,t=clamp(dx*d.x+dy*d.y+dz*d.z,0,len);
 return Math.hypot(dx-d.x*t,dy-d.y*t,dz-d.z*t)-radiusAt(c.table,lower?t:t-len);
}
for(const c of chains){
 c.table=LIMB_RADIUS[keys[c.ids[0]].endsWith('Arm')?'Arm':'Leg'];
 c.fields.forEach((f,i)=>f.shaft={c,lower:i===1});
}
const regular=field.filter(f=>!chains.some(c=>c.fields.includes(f)));
function sdf(x,y,z){
 let a=10;
 for(const f of regular)a=smin(a,dist(f,x,y,z),f.soft);
 for(const c of chains)a=smin(a,Math.min(...c.fields.map(f=>dist(f,x,y,z))),.026);
 return a;
}

const trunk=field.filter(f=>['hips','lumbar','spine','torso','neck'].includes(keys[f.bone]));
for(const f of regular)f.soft=trunk.includes(f)?.062:.045;
// Distance from an interior point to the bind-pose bodice along a ray. Clothing
// panels are fitted on the real surface instead of floating in front of it.
export function trunkRay(ox,oy,oz,dx,dy,dz){
 let t=.75;
 for(let i=0;i<90;i++){
  let d=10;for(const f of trunk)d=smin(d,dist(f,ox+dx*t,oy+dy*t,oz+dz*t),.062);
  if(d<.0004)break;t-=d*.6;if(t<=0)return 0;
 }
 return t;
}
const edges=[[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
const corners=[[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
export function surfaceNets(step,sdf,lo,hi){
 // Padding guarantees no boundary holes. The full mesh is the zero isosurface.
 const [nx,ny,nz]=hi.map((v,i)=>Math.ceil((v-lo[i])/step)+1);
 const stride=nx*ny,total=nx*ny*nz,grid=new Float32Array(total),cell=new Int32Array(total).fill(-1);
 const idx=(x,y,z)=>x+nx*y+stride*z;
 for(let z=0;z<nz;z++)for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)grid[idx(x,y,z)]=sdf(lo[0]+x*step,lo[1]+y*step,lo[2]+z*step);
 const verts=[],tris=[],values=new Float64Array(8);
 for(let z=0;z<nz-1;z++)for(let y=0;y<ny-1;y++)for(let x=0;x<nx-1;x++){
  let mask=0;for(let c=0;c<8;c++){const p=corners[c];const v=grid[idx(x+p[0],y+p[1],z+p[2])];values[c]=v;if(v<0)mask|=1<<c;}
  if(mask===0||mask===255)continue;
  let px=0,py=0,pz=0,n=0;
  for(const [a,b] of edges){
   const va=values[a],vb=values[b];if((va<0)===(vb<0))continue;
   const ta=va/(va-vb),pa=corners[a],pb=corners[b];
   px+=pa[0]+(pb[0]-pa[0])*ta;py+=pa[1]+(pb[1]-pa[1])*ta;pz+=pa[2]+(pb[2]-pa[2])*ta;n++;
  }
  if(!n)continue;
  // One vertex per active grid cell, shared by all incident faces.
  cell[idx(x,y,z)]=verts.length/3;verts.push(lo[0]+(x+px/n)*step,lo[1]+(y+py/n)*step,lo[2]+(z+pz/n)*step);
 }
 function quad(a,b,c,d,forward){
  if(Math.min(a,b,c,d)<0)return;
  if(forward)tris.push(a,b,c,a,c,d);else tris.push(a,d,c,a,c,b);
 }
 for(let z=1;z<nz-1;z++)for(let y=1;y<ny-1;y++)for(let x=1;x<nx-1;x++){
  const i=idx(x,y,z),inside=grid[i]<0;
  if(inside!==(grid[i+1]<0))quad(cell[idx(x,y-1,z-1)],cell[idx(x,y,z-1)],cell[idx(x,y,z)],cell[idx(x,y-1,z)],inside);
  if(inside!==(grid[i+nx]<0))quad(cell[idx(x-1,y,z-1)],cell[idx(x-1,y,z)],cell[idx(x,y,z)],cell[idx(x,y,z-1)],inside);
  if(inside!==(grid[i+stride]<0))quad(cell[idx(x-1,y-1,z)],cell[idx(x,y-1,z)],cell[idx(x,y,z)],cell[idx(x-1,y,z)],inside);
 }
 // Pull the averaged cell vertices onto the exact isosurface. This removes
 // the stair-step ripple along thin arms, legs and fingers.
 const e=step*.25,limit=step*.45;
 for(let pass=0;pass<2;pass++)for(let i=0;i<verts.length;i+=3){
  const x=verts[i],y=verts[i+1],z=verts[i+2],d=sdf(x,y,z);
  const a=(sdf(x+e,y,z)-sdf(x-e,y,z))/(2*e),b=(sdf(x,y+e,z)-sdf(x,y-e,z))/(2*e),c=(sdf(x,y,z+e)-sdf(x,y,z-e))/(2*e);
  const move=clamp(-d/Math.max(.25,a*a+b*b+c*c),-limit,limit);
  verts[i]+=a*move;verts[i+1]+=b*move;verts[i+2]+=c*move;
 }
 return {verts:new Float32Array(verts),tris:new Uint32Array(tris)};
}
// Palette shared by the head, hands and clothes.
export const PALETTE={skin:new THREE.Color(0xd99a6c),rose:new THREE.Color(0xc96674),cream:new THREE.Color(0xe9d5b8)};
const tights=new THREE.Color(0xcf7482);
function paint(x,y,z,bone,color){
 const k=keys[bone];
 if(/Leg$|Shin$|Foot$/.test(k)) color.copy(tights);
 else if(['hips','lumbar','spine','torso'].includes(k)||k.endsWith('Shoulder')) color.copy(PALETTE.rose);
 else color.copy(PALETTE.skin);
 return 0;
}
function influence(x,y,z){
 const ds=new Float64Array(keys.length).fill(Infinity);
 for(const f of field)ds[f.bone]=Math.min(ds[f.bone],dist(f,x,y,z));
 let first=0;for(let k=1;k<ds.length;k++)if(ds[k]<ds[first])first=k;
 const candidates=[];
 for(const i of near[first]){
  const delta=ds[i]-ds[first];if(delta>.23)continue;
  const w=Math.exp(-delta*delta/(2*.085*.085));
  candidates.push([i,w]);
 }
 candidates.sort((a,b)=>b[1]-a[1]);candidates.length=Math.min(candidates.length,INFLUENCES);
 const total=candidates.reduce((a,b)=>a+b[1],0);
 return {first,entries:candidates.map(([i,w])=>[i,w/total])};
}

export class MemeSkin{
 constructor(material,meshStep=.0328){
  const {verts,tris}=surfaceNets(meshStep,sdf,[-1.10,-.12,-.40],[1.10,3.40,.45]);
  this.rest=verts;this.indices=tris;const n=verts.length/3;
  this.bones=new Uint8Array(n*INFLUENCES);this.weights=new Float32Array(n*INFLUENCES);
  const uv=new Float32Array(n*2),colors=new Float32Array(n*3),color=new THREE.Color();
  this.furMask=new Float32Array(n);this.occlusion=new Float32Array(n).fill(1);this.shadeTick=0;this.shadeActive=false;
  const count=keys.length,locked=new Uint8Array(n),neighbors=Array.from({length:n},()=>new Set());
  let dense=new Float32Array(n*count),next=new Float32Array(n*count);
  const firstBones=new Uint8Array(n);
  for(let i=0;i<n;i++){
   const x=verts[i*3],y=verts[i*3+1],z=verts[i*3+2],{first,entries}=influence(x,y,z);
   firstBones[i]=first;
   for(const [k,w] of entries)dense[i*count+k]=w;
   // Features above the neck must move rigidly with the head. At the lower
   // cheek there is a gradual transition, not a hard collar.
   if(first===headIndex||keys[first]==='neck'){
    const lock=smoothstep(2.99,3.075,y);
    for(let j=0;j<count;j++)dense[i*count+j]*=(1-lock);
    dense[i*count+headIndex]+=lock;if(lock>.998)locked[i]=1;
   }
   this.furMask[i]=paint(x,y,z,first,color);colors.set([color.r,color.g,color.b],i*3);
   uv[i*2]=x*.84+z*.40;uv[i*2+1]=y*.79+z*.19;
  }
  for(let i=0;i<tris.length;i+=3)for(let j=0;j<3;j++){
   const a=tris[i+j],b=tris[i+(j+1)%3];neighbors[a].add(b);neighbors[b].add(a);
  }
  const rings=neighbors.map(s=>Array.from(s));this.rings=rings;this.normalScratch=new Float32Array(n*3);
  const links=[];
  for(let i=0;i<n;i++)for(const j of rings[i])if(j>i){
   const a=i*3,b=j*3,len=Math.hypot(verts[a]-verts[b],verts[a+1]-verts[b+1],verts[a+2]-verts[b+2]);
   links.push(a,b,Math.max(.054,len*1.95+.02));
  }
  this.links=new Float32Array(links);
  this.mobility=new Float32Array(n);
  // The hidden stuffing supports the cloth at the midsection of each bone.
  // Radius and longitudinal coordinate are measured from the original
  // surface, so the support never inflates or changes the bind pose.
  this.padding=new Float32Array(n*4);
  this.slim=new Float32Array(n*8);this.slimChain=new Int8Array(n).fill(-1);
  this.chainFrames=chains.map(c=>({p:c.points.map(v=>v.clone()),a:new THREE.Vector3(),b:new THREE.Vector3(),upper:new THREE.Quaternion(),lower:new THREE.Quaternion()}));
  this.pathCenter=new THREE.Vector3();this.pathTangent=new THREE.Vector3();this.offsetVector=new THREE.Vector3();
  this.restTangent=new THREE.Vector3();this.alignRotation=new THREE.Quaternion();this.pathRotation=new THREE.Quaternion();
  this.boneFrames=new Float64Array(keys.length*6);
  // Surface-geodesic diffusion eliminates abrupt weight changes along the
  // continuous mesh, including the armpit, shoulder/clavicle and neck.
  // Distant parts that happened to be spatially close in bind pose cannot
  // borrow each other's cloth weights through the disconnected air gap.
  for(let iter=0;iter<12;iter++){
   for(let i=0;i<n;i++){
    const row=i*count,ns=rings[i],mix=locked[i]?0:.48;
    for(let j=0;j<count;j++){
     let sum=0;for(const k of ns)sum+=dense[k*count+j];
     next[row+j]=dense[row+j]*(1-mix)+(ns.length?sum/ns.length:dense[row+j])*mix;
    }
   }
   [dense,next]=[next,dense];
  }
  for(let i=0;i<n;i++){
   const row=i*count,v=new THREE.Vector3(verts[i*3],verts[i*3+1],verts[i*3+2]),first=firstBones[i];
   let terminalLock=0;
   const ci=chains.findIndex(c=>c.ids.includes(first));
   // Restrict the cloth weights around the shoulder/wrist and ankle. The
   // palm/sole remains rigid except a narrow seam at its physical pivot.
   if(ci>=0){
    const c=chains[ci],[a,b,d]=c.points,partIndex=c.ids.indexOf(first);
    if(partIndex===2){
     const axis=p0[first].clone().sub(d).normalize(),along=v.clone().sub(d).dot(axis);
     const palm=.5+.5*smoothstep(0,.12,along);
     for(let j=0;j<count;j++)dense[row+j]=0;
     dense[row+c.ids[1]]=1-palm;dense[row+first]=palm;
     terminalLock=smoothstep(.08,.15,along);
    }else{
     const t1=clamp(v.clone().sub(a).dot(c.u),0,c.l),t2=clamp(v.clone().sub(b).dot(c.v),0,c.m);
     const r1=a.clone().addScaledVector(c.u,t1),r2=b.clone().addScaledVector(c.v,t2);
     const left=v.distanceToSquared(r1)<v.distanceToSquared(r2),s=left?t1-c.l:t2;
     const start=s+c.l,end=c.m-s;
     const weight=smoothstep(.025,.145,start)*smoothstep(.015,.115,end);
     if(weight>.001){
      const center=new THREE.Vector3(),tangent=new THREE.Vector3();
      limbPath(b,c.u,c.v,s,center,tangent);
      const off=v.clone().sub(center);
      this.slimChain[i]=ci;
      this.slim.set([s,off.x,off.y,off.z,tangent.x,tangent.y,tangent.z,weight],i*8);
     }
     // Use the actual distal shaft and terminal body only in the wrist seam,
     // rather than allowing the elbow/torso to pull on the hand.
     const terminal=1-smoothstep(.035,.18,end);
     if(terminal>.001){
      const palm=.5*(1-smoothstep(0,.115,end));
      for(let j=0;j<count;j++)dense[row+j]*=1-terminal;
      dense[row+c.ids[1]]+=terminal*(1-palm);
      dense[row+c.ids[2]]+=terminal*palm;
     }
    }
   }
   const entries=[];for(let j=0;j<count;j++)if(dense[row+j]>.001)entries.push([j,dense[row+j]]);
   entries.sort((a,b)=>b[1]-a[1]);entries.length=Math.min(INFLUENCES,entries.length);
   const total=entries.reduce((a,b)=>a+b[1],0)||1;
   for(let j=0;j<INFLUENCES;j++){this.bones[i*INFLUENCES+j]=entries[j]?.[0]??0;this.weights[i*INFLUENCES+j]=(entries[j]?.[1]??0)/total;}
   this.mobility[i]=locked[i]?0:(.16+.84*(1-this.weights[i*INFLUENCES]))*(1-this.slim[i*8+7])*(1-terminalLock);
   const bi=this.bones[i*INFLUENCES],part=PARTS[keys[bi]],wt=this.weights[i*INFLUENCES];
   // The muzzle, eyes, fingers and soles are excluded. At the ends of limb
   // bones the support eases out, allowing a natural fold at each joint.
   if(!locked[i]&&this.furMask[i]>.55&&!keys[bi].endsWith('Hand')&&!keys[bi].endsWith('Foot')&&keys[bi]!=='head'&&keys[bi]!=='neck'){
    const v=new THREE.Vector3(verts[i*3],verts[i*3+1],verts[i*3+2]).sub(p0[bi]).applyQuaternion(q0[bi].clone().invert());
    const radial=Math.hypot(v.x,v.z),span=part.slender?part.capsule[1]+.065:part.visual[1];
    const middle=1-smoothstep(span*.48,span*.99,Math.abs(v.y));
    const k=i*4;this.padding[k]=radial;this.padding[k+1]=middle*smoothstep(.43,.82,wt);this.padding[k+2]=v.x/(radial||1);this.padding[k+3]=v.z/(radial||1);
   }
  }
  this.geometry=new THREE.BufferGeometry();
  this.geometry.setIndex(new THREE.BufferAttribute(tris,1));
  this.geometry.setAttribute('position',new THREE.BufferAttribute(new Float32Array(verts),3).setUsage(THREE.DynamicDrawUsage));
  this.geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  this.baseColors=colors.slice();this.geometry.setAttribute('color',new THREE.BufferAttribute(colors,3).setUsage(THREE.DynamicDrawUsage));
  this.geometry.computeVertexNormals();
  this.mesh=new THREE.Mesh(this.geometry,material);this.mesh.name='continuous-plush-skin';
  this.mesh.castShadow=true;this.mesh.receiveShadow=true;this.mesh.frustumCulled=false;
  this.transforms=new Float64Array(keys.length*8);
  this.rot=new THREE.Quaternion();this.trans=new THREE.Vector3();this.inverse=q0.map(q=>q.clone().invert());
 }
 shade(parts,contact=false,detail=false){
  // A pose-space contact-occlusion approximation. Darkens only a small
  // neighborhood when separate cloth-covered bones block the outward
  // normal. Connected seams are exempt, so no artificial black rings.
  if(!contact&&!detail){
   if(this.shadeActive){this.occlusion.fill(1);this.geometry.attributes.color.array.set(this.baseColors);this.geometry.attributes.color.needsUpdate=true;this.shadeActive=false;}
   return;
  }
  if(!detail&&++this.shadeTick%4!==0)return;
  this.shadeActive=true;
  const pos=this.geometry.attributes.position.array,nor=this.geometry.attributes.normal.array,c=this.geometry.attributes.color.array,base=this.baseColors,frames=this.boneFrames;
  const lookup=keys.map(k=>{const d=PARTS[k];return [d.slender?d.capsule[1]:d.capsule?.[1]||0,d.slender?Math.min(d.visual[0],d.visual[2]):Math.min(...d.visual)];});
  for(let v=0,i=0;v<this.occlusion.length;v++,i+=3){
   const own=this.bones[v*INFLUENCES],p=pos[i],q=pos[i+1],r=pos[i+2],nx=nor[i],ny=nor[i+1],nz=nor[i+2];let occ=0;
   for(let b=0;b<keys.length;b++){
    if(b===own||adj[own].includes(b))continue;
    const f=b*6,half=lookup[b][0],rad=lookup[b][1];
    let x=frames[f]-p,y=frames[f+1]-q,z=frames[f+2]-r;
    const max=half+rad+.20;if(x*x+y*y+z*z>max*max)continue;
    const t=clamp(-(x*frames[f+3]+y*frames[f+4]+z*frames[f+5]),-half,half);
    x+=t*frames[f+3];y+=t*frames[f+4];z+=t*frames[f+5];
    const len=Math.hypot(x,y,z)||.0001,gap=len-rad;
    if(gap>.19)continue;
    const facing=clamp((x*nx+y*ny+z*nz)/len,0,1);
    const dark=(1-smoothstep(-.035,.19,gap))*(.28+.72*facing);
    occ=Math.max(occ,dark);
   }
   // The underside touching the floor is warmer/darker, while the rest
   // stays softly lit. This also works in the software rasterizer.
   const floor=contact?(1-smoothstep(.005,.10,q))*Math.max(0,-ny)*.35:0;
   const f=1-.43*Math.max(occ,floor);
   this.occlusion[v]=f;c[i]=base[i]*f;c[i+1]=base[i+1]*f;c[i+2]=base[i+2]*f;
  }
  this.geometry.attributes.color.needsUpdate=true;
 }
 update(parts){
  // Each dual quaternion encodes the world delta of a physical bone relative
  // to the bind pose. Blending these preserves volume much better than LBS.
  for(let i=0;i<keys.length;i++){
   const b=parts[keys[i]],j=i*8,r=this.rot.set(b.quaternion.x,b.quaternion.y,b.quaternion.z,b.quaternion.w).multiply(this.inverse[i]).normalize();
   const t=this.trans.copy(p0[i]).applyQuaternion(r).negate();t.x+=b.position.x;t.y+=b.position.y;t.z+=b.position.z;
   const parent=parentIndex[i],pp=parent*8;
   // Consistent quaternion hemispheres along the actual skeletal hierarchy,
   // avoiding a sudden sign change when dominant vertex weights exchange.
   const sign=parent>=0&&r.x*this.transforms[pp]+r.y*this.transforms[pp+1]+r.z*this.transforms[pp+2]+r.w*this.transforms[pp+3]<0?-1:1;
   const x=r.x*sign,y=r.y*sign,z=r.z*sign,w=r.w*sign,tx=t.x,ty=t.y,tz=t.z;
   this.transforms.set([x,y,z,w,.5*(tx*w+ty*z-tz*y),.5*(-tx*z+ty*w+tz*x),.5*(tx*y-ty*x+tz*w),-.5*(tx*x+ty*y+tz*z)],j);
   const q=b.quaternion,ix=q.x,iy=q.y,iz=q.z,iw=q.w,f=i*6;
   this.boneFrames.set([b.position.x,b.position.y,b.position.z,2*(ix*iy-iw*iz),1-2*(ix*ix+iz*iz),2*(iy*iz+iw*ix)],f);
  }
  // Sample the posed continuous limb path at the actual physical anchors.
  for(let j=0;j<chains.length;j++){
   const c=chains[j],f=this.chainFrames[j];
   c.points.forEach((p,i)=>{
    const bi=c.ids[i===0?0:1],body=parts[keys[bi]];
    const v=f.p[i].copy(p).sub(p0[bi]).applyQuaternion(this.inverse[bi]).applyQuaternion(body.quaternion);
    v.x+=body.position.x;v.y+=body.position.y;v.z+=body.position.z;
    // Shared elbow/knee anchors may differ slightly due to solver tolerance;
    // use their midpoint to keep both shaft lengths consistent.
    if(i===1){
     const upper=c.ids[0],ub=parts[keys[upper]],other=this.offsetVector.copy(p).sub(p0[upper]).applyQuaternion(this.inverse[upper]).applyQuaternion(ub.quaternion);
     other.x+=ub.position.x;other.y+=ub.position.y;other.z+=ub.position.z;v.lerp(other,.5);
    }
   });
   f.a.subVectors(f.p[1],f.p[0]).normalize();f.b.subVectors(f.p[2],f.p[1]).normalize();
   const a=c.ids[0]*8,b=c.ids[1]*8;
   f.upper.set(this.transforms[a],this.transforms[a+1],this.transforms[a+2],this.transforms[a+3]);
   f.lower.set(this.transforms[b],this.transforms[b+1],this.transforms[b+2],this.transforms[b+3]);
  }
  const dest=this.geometry.attributes.position.array,src=this.rest,bones=this.bones,weights=this.weights,a=this.transforms;
  for(let i=0,k=0;i<src.length;i+=3,k+=INFLUENCES){
   const root=bones[k]*8,ax=a[root],ay=a[root+1],az=a[root+2],aw=a[root+3];
   let x=0,y=0,z=0,w=0,dx=0,dy=0,dz=0,dw=0;
   for(let j=0;j<INFLUENCES;j++){
    let wt=weights[k+j];if(!wt)continue;const b=bones[k+j]*8;
    if(ax*a[b]+ay*a[b+1]+az*a[b+2]+aw*a[b+3]<0)wt=-wt;
    x+=a[b]*wt;y+=a[b+1]*wt;z+=a[b+2]*wt;w+=a[b+3]*wt;dx+=a[b+4]*wt;dy+=a[b+5]*wt;dz+=a[b+6]*wt;dw+=a[b+7]*wt;
   }
   const coherence=Math.hypot(x,y,z,w);const inv=1/(coherence||1);x*=inv;y*=inv;z*=inv;w*=inv;dx*=inv;dy*=inv;dz*=inv;dw*=inv;
   const px=src[i],py=src[i+1],pz=src[i+2];
   const cx=2*(y*pz-z*py),cy=2*(z*px-x*pz),cz=2*(x*py-y*px);
   const tx=2*(-dw*x+dx*w-dy*z+dz*y),ty=2*(-dw*y+dx*z+dy*w-dz*x),tz=2*(-dw*z-dx*y+dy*x+dz*w);
   let xx=px+w*cx+y*cz-z*cy+tx,yy=py+w*cy+z*cx-x*cz+ty,zz=pz+w*cz+x*cy-y*cx+tz;
   // DQ retains volume in ordinary articulation; in a violent, multi-axis
   // fold the linear blend is better conditioned. Crossfade based on
   // rotational coherence to avoid long spikes around the armpits.
   const blend=1-smoothstep(.69,.91,coherence);
   if(blend>.001){
    let lx=0,ly=0,lz=0;
    for(let j=0;j<INFLUENCES;j++){
     const wt=weights[k+j];if(!wt)continue;const b=bones[k+j]*8,rx=a[b],ry=a[b+1],rz=a[b+2],rw=a[b+3],ux=a[b+4],uy=a[b+5],uz=a[b+6],uw=a[b+7];
     const vx=2*(ry*pz-rz*py),vy=2*(rz*px-rx*pz),vz=2*(rx*py-ry*px);
     lx+=wt*(px+rw*vx+ry*vz-rz*vy+2*(-uw*rx+ux*rw-uy*rz+uz*ry));
     ly+=wt*(py+rw*vy+rz*vx-rx*vz+2*(-uw*ry+ux*rz+uy*rw-uz*rx));
     lz+=wt*(pz+rw*vz+rx*vy-ry*vx+2*(-uw*rz-ux*ry+uy*rx+uz*rw));
    }
    xx+=(lx-xx)*blend;yy+=(ly-yy)*blend;zz+=(lz-zz)*blend;
   }
   // Bulk-preserving stuffing: keep shaft cross sections plump even
   // when linear fallback or combined joint turns would collapse the cloth.
   const vi=i/3,slim=this.slimChain[vi],si=vi*8,weight=slim>=0?this.slim[si+7]:0;
   const pad=vi*4,hold=this.padding[pad+1]*(1-weight);
   if(hold>.01){
    const f=bones[k]*6,F=this.boneFrames;
    let rx=xx-F[f],ry=yy-F[f+1],rz=zz-F[f+2];
    const axial=rx*F[f+3]+ry*F[f+4]+rz*F[f+5];
    rx-=axial*F[f+3];ry-=axial*F[f+4];rz-=axial*F[f+5];
    const radius=Math.hypot(rx,ry,rz),want=this.padding[pad]*.96;
    if(radius>.00001&&radius<want){
     const add=Math.min(.078,(want-radius)*hold*.88)/radius;
     xx+=rx*add;yy+=ry*add;zz+=rz*add;
    }
   }
   if(weight>.001){
    // Reconstruct the cross-section around the physical shaft itself rather
    // than merely clamping a distorted blended vertex. Its length, radial
    // thickness, and twist are preserved. The rest surface is unchanged.
    const f=this.chainFrames[slim],s=this.slim[si],center=this.pathCenter,tangent=this.pathTangent;
    limbPath(f.p[1],f.a,f.b,s,center,tangent);
    const q=this.pathRotation.copy(f.upper).slerp(f.lower,smoothstep(-JOINT_ROUND,JOINT_ROUND,s));
    const oldT=this.restTangent.set(this.slim[si+4],this.slim[si+5],this.slim[si+6]).applyQuaternion(q).normalize();
    this.alignRotation.setFromUnitVectors(oldT,tangent);
    const offset=this.offsetVector.set(this.slim[si+1],this.slim[si+2],this.slim[si+3]).applyQuaternion(q).applyQuaternion(this.alignRotation).add(center);
    xx+=(offset.x-xx)*weight;yy+=(offset.y-yy)*weight;zz+=(offset.z-zz)*weight;
   }
   // Small visual squash on the contact patch: lift the compressed cloth
   // above the floor and distribute a fraction of the indent sideways.
   // The real rest pose and the physics bone transforms remain untouched.
   if(yy<.005&&hold>.01){
    const f=bones[k]*6,F=this.boneFrames,dx=xx-F[f],dz=zz-F[f+2],l=Math.hypot(dx,dz)||1;
    const squash=Math.min(.034,(.005-yy)*.20)*hold;
    xx+=dx/l*squash;zz+=dz/l*squash;
   }
   dest[i]=xx;dest[i+1]=Math.max(.005,yy);dest[i+2]=zz;
  }
  // Visual cloth strain limiting: relax only overly stretched mesh edges.
  // This does not impose a new pose on the physics skeleton. It keeps a
  // heavily folded shoulder/waist from producing needle-like triangles.
  const links=this.links,mob=this.mobility;
  for(let pass=0;pass<26;pass++){
   let stretched=0;
   const reverse=pass%2===1;
   for(let j=reverse?links.length-3:0;reverse?j>=0:j<links.length;j+=reverse?-3:3){
    const a=links[j],b=links[j+1],limit=links[j+2],vx=dest[b]-dest[a],vy=dest[b+1]-dest[a+1],vz=dest[b+2]-dest[a+2];
    const square=vx*vx+vy*vy+vz*vz;if(square<=limit*limit)continue;
    const ma=mob[a/3],mb=mob[b/3],total=ma+mb;if(total<.001)continue;
    const factor=(1-limit/Math.sqrt(square))*.88/total;
    dest[a]+=vx*factor*ma;dest[a+1]=Math.max(.005,dest[a+1]+vy*factor*ma);dest[a+2]+=vz*factor*ma;
    dest[b]-=vx*factor*mb;dest[b+1]=Math.max(.005,dest[b+1]-vy*factor*mb);dest[b+2]-=vz*factor*mb;stretched++;
   }
   if(!stretched)break;
  }
  this.geometry.attributes.position.needsUpdate=true;
  this.geometry.computeVertexNormals();
  // Low-pass the normals over geodesic neighbours. Joint folds still retain
  // their shape, but thin noisy bands from stretched triangles do not make
  // the stuffed body appear corrugated or rigid. Geometry itself is unchanged.
  const normals=this.geometry.attributes.normal.array,smooth=this.normalScratch;
  for(let pass=0;pass<3;pass++){
   for(let v=0,i=0;v<this.rings.length;v++,i+=3){
    if(this.mobility[v]===0&&this.bones[v*INFLUENCES]===headIndex){smooth[i]=normals[i];smooth[i+1]=normals[i+1];smooth[i+2]=normals[i+2];continue;}
    const ns=this.rings[v];let x=0,y=0,z=0;
    for(const j of ns){x+=normals[j*3];y+=normals[j*3+1];z+=normals[j*3+2];}
    const k=ns.length||1;x=x/k*.57+normals[i]*.43;y=y/k*.57+normals[i+1]*.43;z=z/k*.57+normals[i+2]*.43;
    const l=Math.hypot(x,y,z)||1;smooth[i]=x/l;smooth[i+1]=y/l;smooth[i+2]=z/l;
   }
   normals.set(smooth);
  }
  this.geometry.attributes.normal.needsUpdate=true;
 }
}
