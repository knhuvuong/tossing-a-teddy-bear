// Meme: rigid sculpted head, hands and shoes, a deforming body and a pink
// pleated dress. Everything is generated in code; no texture or model file.
import {face} from './face.js';
import * as THREE from './vendor/three/three.module.min.js';
import {MEME_PARTS as PARTS} from './physics.js';
import {MemeSkin,PALETTE,surfaceNets,trunkRay} from './meme-skin.js';
const smallSphere=new THREE.SphereGeometry(1,14,10);
const mat=(color,roughness=.78)=>new THREE.MeshStandardMaterial({color,roughness,metalness:0});
const painted=(roughness=.78)=>new THREE.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness,metalness:0,side:THREE.DoubleSide});
const cloth=painted(.82),leather=painted(.42),skinMaterial=painted(.60);
const {skin:SKIN,rose:ROSE,cream:CREAM}=PALETTE;
const RIBBON=new THREE.Color(0xd07280),TIGHTS=new THREE.Color(0xcf7482);
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const S=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const smin=(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k*.25;};
const smax=(a,b,k)=>-smin(-a,-b,k);
const ellipsoid=(x,y,z,rx,ry,rz)=>(Math.hypot(x/rx,y/ry,z/rz)-1)*Math.min(rx,ry,rz);
function finish(group,geometry,material,name){
 const m=new THREE.Mesh(geometry,material);m.name=name;m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
function ell(g,m,s,p,rz=0){const o=finish(g,smallSphere,m,'detail');o.scale.set(...s);o.position.set(...p);o.rotation.z=rz;return o;}
// Regular parametric patch; wrap closes it in u without a shading seam.
// at(u,v,color) returns [x,y,z] and may tint the vertex color it receives.
function patch(group,name,nu,nv,at,{wrap=false,color=ROSE,material=cloth,outward=null}={}){
 const cols=wrap?nu:nu+1,p=[],c=[],idx=[],tint=new THREE.Color();
 for(let j=0;j<=nv;j++)for(let i=0;i<cols;i++){p.push(...at(i/nu,j/nv,tint.copy(color)));c.push(tint.r,tint.g,tint.b);}
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){
  const a=j*cols+i,b=j*cols+(i+1)%cols;idx.push(a,b,a+cols,b,b+cols,a+cols);
 }
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(idx);g.computeVertexNormals();
 // Face the winding outwards: shadow bias is applied along the vertex normal.
 const n=g.attributes.normal.array,mid=[0,1,2].map(k=>p.reduce((s,x,i)=>i%3===k?s+x:s,0)/(p.length/3));let facing=0;
 for(let i=0;i<p.length;i+=3){const d=outward?outward(p[i],p[i+1],p[i+2]):[p[i]-mid[0],p[i+1]-mid[1],p[i+2]-mid[2]];facing+=n[i]*d[0]+n[i+1]*d[1]+n[i+2]*d[2];}
 if(facing<0){for(let i=0;i<idx.length;i+=3)[idx[i+1],idx[i+2]]=[idx[i+2],idx[i+1]];g.setIndex(idx);g.computeVertexNormals();}
 return finish(group,g,material,name);
}
const fromSpine=(x,y,z)=>[x,0,z],forward=()=>[0,0,1];
// Closed rigid sculpt extracted from an implicit volume.
function sculpted(group,name,step,sdf,lo,hi,paint,material){
 const {verts,tris}=surfaceNets(step,sdf,lo,hi),c=new Float32Array(verts.length),tint=new THREE.Color();
 for(let i=0;i<verts.length;i+=3){paint(verts[i],verts[i+1],verts[i+2],tint);c[i]=tint.r;c[i+1]=tint.g;c[i+2]=tint.b;}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(verts,3));g.setAttribute('color',new THREE.BufferAttribute(c,3));g.setIndex(new THREE.BufferAttribute(tris,1));
 // Exact field gradients shade smoother than normals averaged from a coarse grid.
 const n=new Float32Array(verts.length),e=step*.6;
 for(let i=0;i<n.length;i+=3){
  const x=verts[i],y=verts[i+1],z=verts[i+2],a=sdf(x+e,y,z)-sdf(x-e,y,z),b=sdf(x,y+e,z)-sdf(x,y-e,z),d=sdf(x,y,z+e)-sdf(x,y,z-e),l=Math.hypot(a,b,d)||1;
  n[i]=a/l;n[i+1]=b/l;n[i+2]=d/l;
 }
 g.setAttribute('normal',new THREE.BufferAttribute(n,3));
 return finish(group,g,material,name);
}
// Folded ribbon: two hollow-looking loops, a pinched knot and two cut tails.
function bow(group,x,y,z,{w,h,d,tail,tailWidth,spread,lean=0}){
 const g=new THREE.Group();g.position.set(x,y,z);group.add(g);
 for(const s of [-1,1]){
  patch(g,'bow loop',18,11,(u,v,c)=>{
   const a=u*Math.PI*2,end=v>.88?Math.sqrt(Math.max(0,1-((v-.88)/.12)**2)):1;
   const hh=h*(.30+.70*S(0,.80,v))*(.30+.70*end),dd=d*(.42+.58*Math.sin(Math.PI*Math.min(v*.92+.06,1)))*end;
   const cy=Math.cos(a),cz=Math.sin(a),yy=Math.sign(cy)*Math.abs(cy)**.8*hh;
   // Creases radiate from the knot and fade towards the open end.
   const fold=Math.cos(yy/hh*7.5)*(1-S(.15,.85,v));
   c.multiplyScalar(1-.13*Math.max(0,-fold)-.10*(1-S(0,.22,v)));
   return [s*(w*v),yy+h*.16*v,cz*dd*(1+.22*fold)];
  },{wrap:true,color:RIBBON});
  patch(g,'bow tail',8,10,(u,v,c)=>{
   const side=u*2-1,ww=tailWidth*(.45+.55*S(0,.65,v)),cut=side*s*tailWidth*.42*S(.6,1,v);
   const down=v*tail-cut*.9,cx=s*spread*v;
   c.multiplyScalar(1-.12*(1-S(0,.3,v))-.05*Math.cos(side*4));
   return [cx+side*ww,-down-.1*h,-d*.25+.13*tailWidth*Math.cos(side*3.6+s)*(.4+v)+lean*v];
  },{color:RIBBON,outward:forward});
 }
 patch(g,'bow knot',14,8,(u,v,c)=>{
  const a=u*Math.PI*2,t=v*2-1,r=Math.sqrt(Math.max(0,1-t**4));
  c.multiplyScalar(.93+.07*Math.cos(a*3));
  return [w*.17*Math.cos(a)*(.55+.45*r)*(v===0||v===1?0:1),h*.52*t,d*(.35+.80*Math.sin(a)*(.35+.65*r)*(v===0||v===1?0:1))];
 },{wrap:true,color:RIBBON});
}
// A-line skirt with knife pleats. The waistband follows the lumbar body, the
// middle follows the pelvis and the hem is partly carried by both thighs.
const PLEATS=22,PLEAT_AT=[0,.22,.46,.70,.80,.88,.95];
class Dress{
 constructor(scene){
  this.rest=[];this.mix=[];const indices=[],colors=[],N=PLEATS*PLEAT_AT.length,L=22,c=new THREE.Color();
  for(let j=0;j<=L;j++)for(let i=0;i<N;i++){
   const t=j/L,phase=PLEAT_AT[i%PLEAT_AT.length],theta=(Math.floor(i/PLEAT_AT.length)+phase)/PLEATS*Math.PI*2;
   const lift=phase<=.80?phase/.80:(1-phase)/.20;
   const r=.187+.445*(1-(1-t)**1.28)+(.006+.036*t)*(lift-.5);
   const x=Math.cos(theta)*r,z=Math.sin(theta)*r*(.80+.12*t),y=2.385-.80*t-.010*lift*t;
   const left=S(-.45,.45,-Math.cos(theta));
   this.rest.push(x,y,z);this.mix.push(1-S(.04,.34,t),t*t*.39,left);
   c.copy(ROSE).multiplyScalar(1-.24*(phase>.84||phase===0?1:0)*(.5+.5*t)+.05*lift);colors.push(c.r,c.g,c.b);
   if(j<L){const p=j*N+i,q=j*N+(i+1)%N;indices.push(p,q,p+N,q,q+N,p+N);}
  }
  this.geo=new THREE.BufferGeometry();this.geo.setAttribute('position',new THREE.Float32BufferAttribute(this.rest,3));this.geo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));this.geo.setIndex(indices);this.geo.computeVertexNormals();
  this.group=new THREE.Group();this.group.name='meme-skirt';this.group.userData.noShadow=true;
  finish(this.group,this.geo,cloth,'pleated skirt').frustumCulled=false;scene.add(this.group);
  this.bind={};for(const k of ['hips','lumbar','leftLeg','rightLeg']){const d=PARTS[k];this.bind[k]={p:V(...d.p),q:d.axis?new THREE.Quaternion().setFromUnitVectors(V(0,1,0),V(...d.axis).negate().normalize()).invert():new THREE.Quaternion(),m:new THREE.Matrix4()};}
 }
 update(parts){
  const q=new THREE.Quaternion(),one=V(1,1,1),t=V(0,0,0),b=this.bind;
  for(const k of Object.keys(b)){
   const body=parts[k];q.copy(body.quaternion).multiply(b[k].q);
   t.copy(b[k].p).applyQuaternion(q).negate();t.x+=body.position.x;t.y+=body.position.y;t.z+=body.position.z;
   b[k].m.compose(t,q,one);
  }
  const pos=this.geo.attributes.position,rest=V(0,0,0),v=V(0,0,0),w=V(0,0,0);
  for(let i=0;i<pos.count;i++){
   rest.fromArray(this.rest,i*3);const waist=this.mix[i*3],legs=this.mix[i*3+1],left=this.mix[i*3+2];
   v.copy(rest).applyMatrix4(b.hips.m);
   if(waist>0)v.lerp(w.copy(rest).applyMatrix4(b.lumbar.m),waist);
   if(legs>0){w.copy(rest).applyMatrix4(b.rightLeg.m).lerp(t.copy(rest).applyMatrix4(b.leftLeg.m),left);v.lerp(w,legs);}
   pos.setXYZ(i,v.x,Math.max(.008,v.y),v.z);
  }
  pos.needsUpdate=true;this.geo.computeVertexNormals();this.geo.computeBoundingSphere();
 }
}
function bodice(groups){
 const chest=groups.torso,cy=PARTS.torso.p[1];
 // Fit on the bodice: angle a around the spine, world height y.
 const fit=(a,y,off)=>{const s=Math.sin(a),c=Math.cos(a),r=trunkRay(0,y,0,s,0,c)+off;return [s*r,y-cy,c*r];};
 // U-shaped bib outline in (angle,height), t from the left to the right strap.
 const curve=t=>{
  const a=Math.PI*(1-t),x=Math.cos(a),y=Math.max(0,Math.sin(a));
  return [Math.sign(x)*Math.abs(x)**.72*.92,2.845-.265*y**.72];
 };
 // Even spacing along the edge keeps every scallop the same size.
 const track=[[0,...curve(0)]];for(let i=1;i<=400;i++){const p=curve(i/400),q=track[i-1];track.push([q[0]+Math.hypot((p[0]-q[1])*.19,p[1]-q[2]),...p]);}
 const outline=t=>{
  const s=t*track[400][0];let i=1;while(i<400&&track[i][0]<s)i++;
  const a=track[i-1],b=track[i],f=(s-a[0])/(b[0]-a[0]||1);return [a[1]+(b[1]-a[1])*f,a[2]+(b[2]-a[2])*f];
 };
 patch(chest,'bib',28,10,(u,v)=>{const [a,y]=outline(u);return fit(a*v,2.845+(y-2.845)*v,.011);},{color:CREAM,outward:fromSpine});
 const FR=17;
 patch(chest,'bib frill',FR*8,4,(u,v,c)=>{
  const [a,y]=outline(u),[a0,y0]=outline(Math.max(0,u-.004)),[a1,y1]=outline(Math.min(1,u+.004));
  let nx=y1-y0,ny=-(a1-a0)*.19;const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;
  const scallop=Math.abs(Math.sin(u*Math.PI*FR)),w=-.007+(.032+.015*Math.sqrt(scallop))*v;
  c.multiplyScalar(1-.13*(1-scallop)*v-.12*(1-S(0,.25,v)));
  return fit(a+nx*w/.19,y+ny*w,.013+.017*Math.sin(v*Math.PI*.62)*(.45+.55*scallop));
 },{color:CREAM,outward:fromSpine});
 // Two rounded Peter Pan collar halves, wrapped around the neck.
 for(const s of [-1,1])patch(chest,'collar',26,7,(u,v,c)=>{
  const az=.02+u*(Math.PI-.02),corner=.30+.70*S(0,.13,u),edge=.92-.68*Math.sqrt(corner)*(1-.18*S(.3,1,u));
  const el=1.02+(edge-1.02)*v,dx=s*Math.sin(az)*Math.cos(el),dy=Math.sin(el),dz=Math.cos(az)*Math.cos(el);
  const oy=2.79,r=trunkRay(0,oy,-.004,dx,dy,dz)+.018*S(0,.22,v)+.012*Math.sin(Math.PI*Math.min(1,v*1.1))+(v>.93?-.008:0);
  c.multiplyScalar(1-.10*S(.8,1,v));
  return [dx*r,oy+dy*r-cy,dz*r-.004];
 },{color:CREAM,outward:fromSpine});
 bow(chest,0,2.825-cy,.176,{w:.108,h:.047,d:.030,tail:.105,tailWidth:.024,spread:.066,lean:.012});
 // Embroidered teddy with its own tiny bow.
 const [,,tz]=fit(0,2.675,.012),ty=2.680-cy;
 const fur=mat(0xb98a5e),dark=mat(0x4a2d22),muzzle=mat(0xdcb68c),inner=mat(0xcf9f78),ribbon=mat(RIBBON);
 for(const d of [-1,1]){ell(chest,fur,[.019,.019,.007],[d*.036,ty+.031,tz-.003]);ell(chest,inner,[.010,.010,.004],[d*.036,ty+.031,tz+.003]);}
 ell(chest,fur,[.047,.039,.011],[0,ty,tz]);ell(chest,muzzle,[.021,.016,.006],[0,ty-.012,tz+.008]);
 for(const d of [-1,1])ell(chest,dark,[.0050,.0058,.003],[d*.020,ty+.003,tz+.010]);
 ell(chest,dark,[.0065,.0048,.003],[0,ty-.006,tz+.014]);
 for(const d of [-1,1])ell(chest,dark,[.0062,.0016,.002],[d*.0052,ty-.0185,tz+.0125],d*.45);
 for(const d of [-1,1])ell(chest,ribbon,[.019,.0115,.006],[d*.019,ty-.043,tz+.006],d*.22);
 ell(chest,ribbon,[.007,.008,.007],[0,ty-.043,tz+.010]);
 // Waistband and its large bow.
 const waist=groups.lumbar,wy=PARTS.lumbar.p[1];
 patch(waist,'waistband',44,5,(u,v,c)=>{
  const a=u*Math.PI*2,y=2.362+.088*v,r=trunkRay(0,y,0,Math.sin(a),0,Math.cos(a))+.007+.007*Math.sin(Math.PI*v);
  c.multiplyScalar(v===0||v===1?.80:1.03);return [Math.sin(a)*r,y-wy,Math.cos(a)*r];
 },{wrap:true});
 bow(waist,0,2.408-wy,.186,{w:.172,h:.066,d:.046,tail:.265,tailWidth:.044,spread:.130,lean:.165});
}
function sleeve(arm){
 // Balloon sleeve gathered at the shoulder and into a frilled cuff.
 const G=12,top=.345,cuff=-.028;
 patch(arm,'puff sleeve',60,18,(u,v,c)=>{
  const a=u*Math.PI*2,turn=Math.PI*.90*v,y=top+(cuff-top)*(1-Math.cos(turn))/(1-Math.cos(Math.PI*.90)),bell=Math.sin(turn)**.80;
  const gather=S(.55,1,v)+.35*(1-S(.1,.45,v)),fold=Math.cos(a*G)*.6+Math.cos(a*7+1.3)*.4;
  const r=v===0?0:v>.99?.086:.165*bell*(1-.10*S(.75,1,v))*(1+.035*Math.cos(a*5+.6))+.0105*gather*fold;
  c.multiplyScalar(1-.10*gather*Math.max(0,-fold)-.12*S(.90,1,v));
  return [Math.cos(a)*r,y,Math.sin(a)*r];
 },{wrap:true});
 patch(arm,'sleeve frill',G*8,5,(u,v,c)=>{
  const a=u*Math.PI*2,fold=Math.cos(a*G),r=.078+.037*v**.8+.0105*v*fold;
  c.multiplyScalar(1-.16*Math.max(0,-fold)*v-.14*(1-S(0,.25,v)));
  return [Math.cos(a)*r,cuff+.006-.068*v-.005*fold*v,Math.sin(a)*r];
 },{wrap:true,color:RIBBON});
}
function capsule(x,y,z,[ax,ay,az],[bx,by,bz],ra,rb){
 const ux=bx-ax,uy=by-ay,uz=bz-az,t=clamp(((x-ax)*ux+(y-ay)*uy+(z-az)*uz)/(ux*ux+uy*uy+uz*uz),0,1);
 return Math.hypot(x-ax-ux*t,y-ay-uy*t,z-az-uz*t)-(ra+(rb-ra)*t);
}
function handSculpt(hand,inner){
 // Slim relaxed hand: +Y is the wrist, `inner` points to the thumb side.
 const fingers=[[.0375,.142,.0138],[.0130,.162,.0143],[-.0115,.152,.0140],[-.0345,.122,.0124]];
 sculpted(hand,'sculpted hand',.0098,(x,y,z)=>{
  x*=inner;
  let d=capsule(x,y,z,[0,.150,0],[0,.075,0],.0240,.0410);
  d=smin(d,ellipsoid(x,y-.020,z,.051,.082,.026),.045);
  let f=10;
  for(const [fx,len,r] of fingers){
   const k=[fx*1.02,-.030,.002],m=[fx*1.16,-.030-len*.52,.008],e=[fx*1.18,-.030-len,.030];
   f=Math.min(f,capsule(x,y,z,k,m,r*1.06,r),capsule(x,y,z,m,e,r,r*.74));
  }
  d=smin(d,f,.012);
  return smin(d,Math.min(capsule(x,y,z,[.028,.060,.008],[.072,.000,.024],.0215,.0170),capsule(x,y,z,[.072,.000,.024],[.082,-.052,.034],.0170,.0120)),.022);
 },[-.12,-.23,-.08],[.12,.17,.09],(x,y,z,c)=>c.copy(SKIN),skinMaterial).userData.softSkin=true;
}
function shoe(foot,outer){
 // Cream Mary Jane over the pink tights; the sole rests at y=-.125.
 const last=(x,y,z)=>smin(ellipsoid(x,y+.062,z-.085,.108,.078,.128),ellipsoid(x,y+.040,z+.090,.082,.096,.098),.07);
 const ankle=(x,y,z)=>smin(capsule(x,y,z,[0,.150,-.087],[0,.02,-.085],.0380,.066),ellipsoid(x,y+.030,z-.030,.082,.064,.135),.05);
 sculpted(foot,'foot in tights',.019,ankle,[-.13,-.13,-.20],[.13,.24,.20],(x,y,z,c)=>c.copy(TIGHTS),cloth);
 sculpted(foot,'mary jane shoe',.0145,(x,y,z)=>{
  const body=smax(last(x,y,z)-.004,-ellipsoid(x,y-.045,z+.010,.077,.092,.128),.012);
  const sole=smax(last(x,-.075,z)-.008,Math.abs(y+.111)-.013,.010);
  return Math.min(smax(body,-(y+.112),.01),sole);
 },[-.15,-.15,-.24],[.15,.10,.26],(x,y,z,c)=>{c.copy(CREAM);if(y<-.096)c.multiplyScalar(.86);},leather);
 patch(foot,'shoe strap',36,6,(u,v)=>{
  const a=u*Math.PI*2,b=v*Math.PI*2,r=.0765+.0065*Math.cos(b);
  return [Math.sin(a)*r,.028+.020*Math.sin(b)+.012*Math.cos(a),-.080+Math.cos(a)*(r+.002)];
 },{wrap:true,color:CREAM,material:leather});
 ell(foot,mat(CREAM,.35),[.010,.017,.017],[outer*.086,.032,-.062]);
}
export function makeMeme(scene){
 const groups={};for(const k of Object.keys(PARTS)){const g=new THREE.Group();g.name=k;scene.add(g);groups[k]=g;}
 const skin=new MemeSkin(new THREE.MeshStandardMaterial({vertexColors:true,color:0xffffff,roughness:.64}),.0275);
 skin.mesh.userData.softSkin=true;
 const surf=new THREE.Group();surf.name='meme-surface';surf.userData.noShadow=true;surf.add(skin.mesh);scene.add(surf);
 face(groups.head);
 // Camera framing includes the head even though it is no longer in the
 // deforming body geometry. Use conservative local bounds transformed by
 // the live head quaternion at the moment the pose camera is selected.
 const bounds=new THREE.Box3().setFromObject(groups.head);
 skin.rigidHeadBounds=[];
 for(const x of [bounds.min.x,bounds.max.x])for(const y of [bounds.min.y,bounds.max.y])for(const z of [bounds.min.z,bounds.max.z])skin.rigidHeadBounds.push(V(x,y,z));
 // Soft frontal bounce light, so the rounded face is not split by the key light.
 const bounce=new THREE.DirectionalLight(0xffe6da,1.25);bounce.position.set(.9,-1.3,6);scene.add(bounce);
 bodice(groups);
 for(const [side,s] of [['left',-1],['right',1]]){sleeve(groups[side+'Arm']);handSculpt(groups[side+'Hand'],-s);shoe(groups[side+'Foot'],s);}
 const dress=new Dress(scene);skin.clothGeometry=dress.geo;
 Object.defineProperties(groups,{skin:{value:skin},dress:{value:dress}});return groups;
}
export function syncMeme(groups,parts,{contact=false,detail=false}={}){
 for(const k of Object.keys(groups)){const b=parts[k],g=groups[k];g.position.copy(b.position);g.quaternion.copy(b.quaternion);}
 groups.skin.update(parts);groups.skin.shade(parts,contact,detail);groups.dress.update(parts);
}
