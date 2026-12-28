// CPU fallback for browsers with no WebGL2. This is a genuine software 3D
// rasterizer: transformed Three.js triangles, per-pixel depth test,
// interpolated normals/lighting, plus projected ground shadows. No sprites.
import * as THREE from './vendor/three/three.module.min.js';

const tmp=new THREE.Vector3(),light=new THREE.Vector3(-.45,.82,.52).normalize(),fill=new THREE.Vector3(.7,.3,-.65).normalize();
const lowSphere=new THREE.SphereGeometry(1,22,16),tinySphere=new THREE.SphereGeometry(1,12,8);
const M=new THREE.Matrix4(),N=new THREE.Matrix3(),pv=new THREE.Matrix4();
function screen(v,camera,w,h){
 v.project(camera);return [(v.x*.5+.5)*w,(-v.y*.5+.5)*h,v.z];
}
function colorSRGB(c){return Math.max(0,Math.min(255,Math.round((c<=.0031308?12.92*c:1.055*Math.pow(c,1/2.4)-.055)*255)));}
export class SoftwareRenderer{
 constructor(){
  this.domElement=document.createElement('canvas');this.ctx=this.domElement.getContext('2d',{alpha:false,willReadFrequently:true});
  this.shadowMap={};this.isSoftwareRenderer=true;this.w=1;this.h=1;this.moving=false;this.cssW=1;this.cssH=1;
 }
 setPixelRatio(){}
 setMoving(moving){if(this.moving!==moving){this.moving=moving;this.setSize(this.cssW,this.cssH);}}
 setSize(w,h){
  this.cssW=w;this.cssH=h;
  const ratio=Math.min(1,(this.moving?590:820)/w,(this.moving?430:620)/h);
  const nw=Math.max(1,Math.round(w*ratio)),nh=Math.max(1,Math.round(h*ratio));
  if(nw===this.w&&nh===this.h&&this.depth)return;
  this.w=nw;this.h=nh;this.domElement.width=this.w;this.domElement.height=this.h;this.depth=new Float32Array(this.w*this.h);
 }
 render(scene,camera){
  const ctx=this.ctx,w=this.w,h=this.h;if(w<2||h<2)return;
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);pv.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
  const grad=ctx.createLinearGradient(0,0,0,h);grad.addColorStop(0,'#a7dadb');grad.addColorStop(.62,'#e1f5f1');grad.addColorStop(1,'#abd8d5');ctx.fillStyle=grad;ctx.fillRect(0,0,w,h);
  const floorCircle=(r)=>{
   ctx.beginPath();for(let i=0;i<=96;i++){const a=i*2*Math.PI/96;const q=screen(tmp.set(Math.cos(a)*r,0,Math.sin(a)*r),camera,w,h);if(i===0)ctx.moveTo(q[0],q[1]);else ctx.lineTo(q[0],q[1]);}ctx.closePath();
  };
  // Draw the physical arena's projected floor markings.
  floorCircle(3.3);ctx.fillStyle='#e0f5f1';ctx.fill();
  floorCircle(3.22);ctx.lineWidth=1.3;ctx.strokeStyle='#8bbdbb';ctx.stroke();
  floorCircle(2.98);ctx.strokeStyle='#b6deda';ctx.stroke();
  const parts=scene.children.filter(o=>o.isGroup);
  // Soft, fading contact shadows placed by the actual 3D part positions.
  for(const g of parts){
   if(g.userData.noShadow)continue;
   const p=g.position;let r=g.name==='torso'||g.name==='lumbar'||g.name==='hips'?.47:g.name==='head'?.49:.23;
   const shadowX=p.x+p.y*.17,shadowZ=p.z-p.y*.14;
   const q=screen(tmp.set(shadowX,.002,shadowZ),camera,w,h),a=screen(tmp.set(shadowX+r,.002,shadowZ),camera,w,h),b=screen(tmp.set(shadowX,.002,shadowZ+r),camera,w,h);
   const rx=Math.max(4,Math.hypot(a[0]-q[0],a[1]-q[1])*(1+p.y*.12)),ry=Math.max(2,Math.abs(b[1]-q[1])*(1+p.y*.14));
   if(!Number.isFinite(rx+ry))continue;
   ctx.save();ctx.translate(q[0],q[1]);ctx.scale(rx,ry);
   const shade=ctx.createRadialGradient(0,0,0,0,0,1.7);shade.addColorStop(0,'rgba(58,103,108,'+Math.max(.035,.35/(1+p.y*1.65))+')');shade.addColorStop(1,'rgba(58,103,108,0)');ctx.fillStyle=shade;ctx.fillRect(-1.7,-1.7,3.4,3.4);ctx.restore();
  }
  const image=ctx.getImageData(0,0,w,h),data=image.data,zbuf=this.depth;zbuf.fill(Infinity);
  for(const g of parts)g.traverse(mesh=>{
   if(!mesh.isMesh||!mesh.visible)return;
   const isSphere=mesh.geometry.type==='SphereGeometry';const geom=isSphere?(Math.max(mesh.scale.x,mesh.scale.y,mesh.scale.z)<.085?tinySphere:lowSphere):mesh.geometry;
   const attr=geom.getAttribute('position'),nor=geom.getAttribute('normal'),indices=geom.index?.array,vertexColor=mesh.material.vertexColors?geom.getAttribute('color'):null;
   if(!attr||!nor||!indices)return;
   M.multiplyMatrices(pv,mesh.matrixWorld);N.getNormalMatrix(mesh.matrixWorld);
   const e=M.elements,n=N.elements,material=mesh.material,base=material.color||new THREE.Color(0xffffff);
   const vcount=attr.count,fur=mesh.userData.fur,strideV=mesh.userData.tuftVertices||5,strideI=mesh.userData.tuftIndices||9,lod=fur?(this.moving?3:2):1;
   const verts=new Float32Array(vcount*6);
   for(let i=0;i<vcount;i++){
    if(fur&&Math.floor(i/strideV)%lod!==0)continue;
    const x=attr.getX(i),y=attr.getY(i),z=attr.getZ(i),ww=e[3]*x+e[7]*y+e[11]*z+e[15],k=i*6;
    if(ww<=.04){verts[k+2]=Infinity;continue;}
    verts[k]=((e[0]*x+e[4]*y+e[8]*z+e[12])/ww*.5+.5)*w;
    verts[k+1]=(.5-(e[1]*x+e[5]*y+e[9]*z+e[13])/ww*.5)*h;
    verts[k+2]=(e[2]*x+e[6]*y+e[10]*z+e[14])/ww;
    const nx=n[0]*nor.getX(i)+n[3]*nor.getY(i)+n[6]*nor.getZ(i),ny=n[1]*nor.getX(i)+n[4]*nor.getY(i)+n[7]*nor.getZ(i),nz=n[2]*nor.getX(i)+n[5]*nor.getY(i)+n[8]*nor.getZ(i),len=Math.hypot(nx,ny,nz)||1;
    let l=.43+Math.max(0,(nx*light.x+ny*light.y+nz*light.z)/len)*.94+Math.max(0,(nx*fill.x+ny*fill.y+nz*fill.z)/len)*.23;
    if(mesh.userData.softSkin)l=.68+Math.max(0,(nx*light.x+ny*light.y+nz*light.z)/len)*.65+Math.max(0,(nx*fill.x+ny*fill.y+nz*fill.z)/len)*.12;
    if(material.isMeshBasicMaterial)l=1;
    verts[k+3]=colorSRGB((vertexColor?vertexColor.getX(i)*base.r:base.r)*l);verts[k+4]=colorSRGB((vertexColor?vertexColor.getY(i)*base.g:base.g)*l);verts[k+5]=colorSRGB((vertexColor?vertexColor.getZ(i)*base.b:base.b)*l);
   }
   // Opaque triangle rasterization, depth tested per pixel.
   for(let j=0;j<indices.length;j+=3){
    if(fur&&Math.floor(j/strideI)%lod!==0)continue;
    const a=indices[j]*6,b=indices[j+1]*6,c=indices[j+2]*6;
    if(!Number.isFinite(verts[a+2]+verts[b+2]+verts[c+2]))continue;
    const ax=verts[a],ay=verts[a+1],bx=verts[b],by=verts[b+1],cx=verts[c],cy=verts[c+1];
    const det=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(det)<.001||(material.side!==THREE.DoubleSide&&det>=-.001))continue;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
    if(x1<x0||y1<y0)continue;const inv=1/det;
    const za=verts[a+2],zb=verts[b+2],zc=verts[c+2],ra=verts[a+3],rb=verts[b+3],rc=verts[c+3],ga=verts[a+4],gb=verts[b+4],gc=verts[c+4],ba=verts[a+5],bb=verts[b+5],bc=verts[c+5];
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const px=x+.5,py=y+.5,u=((by-cy)*(px-cx)+(cx-bx)*(py-cy))*inv,v=((cy-ay)*(px-cx)+(ax-cx)*(py-cy))*inv,t=1-u-v;
     if(u<0||v<0||t<0)continue;
     const z=za*u+zb*v+zc*t,idx=y*w+x;if(z>=zbuf[idx])continue;zbuf[idx]=z;
     const noise=material.bumpMap?(((x*73856093 ^ y*19349663)>>>0)%7-3):0,p=idx*4;
     data[p]=ra*u+rb*v+rc*t+noise;data[p+1]=ga*u+gb*v+gc*t+noise;data[p+2]=ba*u+bb*v+bc*t+noise;data[p+3]=255;
    }
   }
  });
  ctx.putImageData(image,0,0);
 }
}
