import * as T from './vendor/three/three.module.min.js';
import {PALETTE} from './meme-skin.js';

// An original, adult-proportioned stylized sculpt. The head is one indexed,
// closed mesh with a nonuniform grid: high resolution in the facial zone,
// lower resolution at the scalp/back. It moves rigidly with the head body.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const S=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const G=(x,y,w,h)=>Math.exp(-((((x/w)**2+(y/h)**2))));
const skin=PALETTE.skin;
const blush=new T.Color(0xd9604c),lipTint=new T.Color(0xc4604e),creaseTint=new T.Color(0x8a4638);
const eyeWhite=new T.Color(0xfbf3ea),eyeCorner=new T.Color(0xd9b3a2);
const irisA=new T.Color(0x2e140d),irisB=new T.Color(0x683522),irisRim=new T.Color(0x1f0f0b),pupil=new T.Color(0x0d0706);
const lash=0x2a1512;
// The sculpt is authored in a .77 unit tall space and scaled to the rig.
const HEAD_SCALE=.76;

// Anatomical transverse sections: Y, lateral radius, anterior extent,
// posterior extent. The jaw tapers independently of the cranium.
const profile=[
 [-.385,0,.040,.040],[-.378,.060,.100,-.030],[-.362,.108,.150,-.075],
 [-.335,.151,.190,-.115],[-.295,.192,.222,-.155],[-.245,.228,.243,-.195],
 [-.190,.258,.256,-.230],[-.125,.284,.264,-.260],[-.055,.303,.270,-.284],
 [.015,.314,.276,-.300],[.085,.316,.278,-.306],[.150,.308,.270,-.300],
 [.210,.287,.250,-.280],[.265,.251,.216,-.246],[.310,.206,.174,-.202],
 [.347,.150,.124,-.148],[.372,.090,.072,-.092],[.385,.032,.022,-.036],[.388,0,-.006,-.006]
];
// Monotone cubic Hermite along the section sequence; prevents ridged
// transitions and the profile overshoot produced by ordinary splines.
function section(y){
 const n=profile.length;let i=0;
 while(i<n-2&&y>profile[i+1][0])i++;
 const a=profile[i],b=profile[i+1],h=b[0]-a[0],u=clamp((y-a[0])/h,0,1);
 const slope=(k,j)=>{
  if(k===0)return (profile[1][j]-profile[0][j])/(profile[1][0]-profile[0][0]);
  if(k===n-1)return (profile[k][j]-profile[k-1][j])/(profile[k][0]-profile[k-1][0]);
  const p=profile[k-1],c=profile[k],q=profile[k+1],m=(c[j]-p[j])/(c[0]-p[0]),v=(q[j]-c[j])/(q[0]-c[0]);
  return m*v<=0?0:2*m*v/(m+v);
 };
 return [1,2,3].map(j=>(2*u*u*u-3*u*u+1)*a[j]+(u*u*u-2*u*u+u)*h*slope(i,j)+(-2*u*u*u+3*u*u)*b[j]+(u*u*u-u*u)*h*slope(i+1,j));
}
// Large upturned eyes, set low and wide on the face.
const E={cx:.168,cy:-.004,w:.098,upper:.067,lower:.038};
const LID=.54; // lower values give a rounder, more open eye
const eyeTilt=(s,u)=>.022*s*u;
function eyeShape(s,x,y){
 const u=(x-s*E.cx)/E.w,v=y-E.cy-eyeTilt(s,u),h=v>=0?E.upper:E.lower;
 return Math.sqrt(u*u+Math.abs(v/h)**(1/LID));
}
// Shallow globe cap tilted to follow the side of the face.
function eyeZ(s,x,y){
 const dx=x-s*E.cx,dy=y-E.cy;
 return .237-.56*s*dx+Math.sqrt(Math.max(.0001,.175**2-dx*dx-dy*dy))-.175;
}
// Closed, slightly lopsided smile with raised corners.
const mouthW=.108;
function mouthLine(x){
 const u=clamp(x/mouthW,-1,1);
 return -.250+.036*Math.abs(u)**1.9+.0085*u-.0020*Math.exp(-(((u/.16)**2)));
}
function mouthEnvelope(x){return Math.max(0,1-(x/mouthW)**2)**1.25;}

// Smooth facial volumes: each term has its own anatomical scale and
// position. Lips and nostrils are sculpted as relief in the same surface.
function sculpt(x,y,z0){
 const a=Math.abs(x),side=x<0?-1:1;
 const u=a-E.cx,v=y-E.cy;
 let z=z0;
 // Soft brow volume, eye sockets and round apple cheeks.
 z+=.003*G(u,v-.105,.120,.045)
    -.004*G(u,v,.110,.070)
    +.018*G(a-.165,y+.140,.095,.080);
 // Low bridge and a small button nose.
 z+=.005*G(x,y+.030,.050,.090)
    +.008*G(x,y+.100,.044,.060)
    +.038*G(x,y+.148,.034,.038)
    +.007*G(a-.029,y+.157,.019,.024);
 // Muzzle, philtrum, thin lips, dimples and chin.
 z+=.010*G(x,y+.235,.150,.090)-.0025*G(x,y+.200,.011,.018);
 const d=y-mouthLine(x),w=mouthEnvelope(x),p=Math.exp(-((((a-.024)/.022)**2)));
 z+=(.0075+.0025*p)*Math.exp(-((((d-.010)/.011)**2)))*w
    +.0135*Math.exp(-((((d+.013)/.014)**2)))*w
    -.0030*Math.exp(-(((d/.0050)**2)))*S(0,.25,w);
 z+=-.003*G(a-.112,d,.013,.014)+.003*G(a-.140,d-.004,.030,.036)
    +.010*G(x,y+.325,.080,.045);
 // An integrated eyelid volume: inside the aperture skin is recessed;
 // the edge softly wraps the globe and fades into the orbital structure.
 const r=eyeShape(side,x,y);
 if(r<1.85){
  // Follow the globe inside the opening. Outside the opening continue the
  // boundary elevation toward the brow/cheek, rather than following a sphere
  // past its equator (which had produced a hard raised oval around each eye).
  const eu=(x-side*E.cx)/E.w,ey=y-E.cy-eyeTilt(side,eu);
  const du=eu/Math.max(1,r),dv=ey/Math.max(1,r)**1.32;
  const bx=side*E.cx+du*E.w,by=E.cy+eyeTilt(side,du)+dv;
  const globe=r<=1?eyeZ(side,x,y):eyeZ(side,bx,by)-(side*(x-bx)>0?.50:.10)*side*(x-bx);
  const lid=ey>0?.0045:.0010;
  const rim=globe+lid-.016*(1-S(.72,1.02,r))+.0020*G(r-1.10,0,.20,1);
  const blend=(1-S(1.02,1.80,r))*S(.010,.075,a);
  z+=(rim-z)*blend;
 }
 return z;
}
function skinColor(x,y,z,out,front){
 const c=out.copy(skin);
 const a=Math.abs(x);
 if(front){
  c.lerp(blush,.50*G(a-.200,y+.142,.080,.056));
  c.lerp(blush,.20*G(x,y+.152,.052,.032));
  c.lerp(blush,.10*G(x,y+.335,.080,.036));
  const w=mouthEnvelope(x),d=y-mouthLine(x);
  const mask=S(0,.35,w)*Math.exp(-((((d+.004)/(.018*w+.004))**4)));
  c.lerp(lipTint,.62*mask);
  c.lerp(creaseTint,.40*G(a-.030,y+.177,.012,.0050));
  const r=eyeShape(x<0?-1:1,x,y);
  c.lerp(blush,.16*Math.exp(-((((r-1.10)/.22)**2))));
 }
 return c;
}
function addMesh(group,name,p,idx,colors,roughness=.65){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.setIndex(idx);g.computeVertexNormals();g.computeBoundingSphere();
 const m=new T.Mesh(g,new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness,metalness:0,side:T.FrontSide}));
 m.name=name;m.userData.softSkin=name.includes("sculpted")||name.includes("pinna");m.castShadow=true;m.receiveShadow=true;group.add(m);return m;
}
function headSurface(group){
 const ang=[],ys=[];
 // More angular samples at the face, fewer at the back; seam is at back.
 for(let i=0;i<20;i++)ang.push(-Math.PI+(Math.PI-1.32)*i/20);
 for(let i=0;i<104;i++)ang.push(-1.32+2.64*i/104);
 for(let i=0;i<20;i++)ang.push(1.32+(Math.PI-1.32)*i/20);
 // Poles included only once to avoid degenerate triangles.
 for(let i=1;i<=10;i++)ys.push(-.385+(.105*i/10));
 for(let i=1;i<=78;i++)ys.push(-.280+.440*i/78);
 for(let i=1;i<17;i++)ys.push(.160+(.388-.160)*Math.sin(i/17*Math.PI*.5));
 const p=[],colors=[],idx=[],N=ang.length,c=new T.Color();
 function push(x,y,z,front){p.push(x,y,z);skinColor(x,y,z,c,front);colors.push(c.r,c.g,c.b);}
 push(0,-.385,.040,false);
 for(const y of ys){
  const [rx,f,b]=section(y),middle=(f+b)*.5,rz=(f-b)*.5;
  for(const t of ang){
   const ct=Math.cos(t),x=rx*Math.sin(t),z=middle+rz*ct;
   const w=S(.04,.45,ct);
   push(x,y,z+w*(sculpt(x,y,z)-z),ct>0);
  }
 }
 const top=p.length/3;push(0,.388,-.006,false);
 for(let i=0;i<N;i++){
  const j=(i+1)%N;idx.push(0,1+j,1+i);
  for(let k=0;k<ys.length-1;k++){
   const a=1+k*N+i,b=1+k*N+j;idx.push(a,b,a+N,b,b+N,a+N);
  }
  const a=1+(ys.length-1)*N+i,b=1+(ys.length-1)*N+j;idx.push(a,b,top);
 }
 return addMesh(group,'anatomical sculpted rigid head',p,idx,colors,.67);
}
function frontDepth(x,y){
 const [rx,f,b]=section(y),ct=Math.sqrt(Math.max(0,1-(x/rx)**2));
 const z=(f+b)*.5+(f-b)*.5*ct;
 return z+S(.04,.45,ct)*(sculpt(x,y,z)-z);
}
function crease(group,label,N,width,curve,colorCenter,strength=.75){
 const p=[],c=[],idx=[],base=new T.Color(),center=new T.Color(colorCenter);
 for(let j=0;j<=6;j++)for(let i=0;i<=N;i++){
  const u=2*i/N-1,t=j/6,[x,y]=curve(u);
  const envelope=Math.max(0,1-u*u)**.66,yy=y+(t-.5)*width*envelope;
  const z=frontDepth(x,yy)+.0022;
  p.push(x,yy,z);skinColor(x,yy,z,base,true);
  base.lerp(center,strength*Math.sin(Math.PI*t)*S(0,.16,envelope));c.push(base.r,base.g,base.b);
  const k=j*(N+1)+i;if(j<6&&i<N)idx.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1);
 }
 const m=addMesh(group,label,p,idx,c,.74);m.material.side=T.DoubleSide;m.castShadow=false;m.userData.softSkin=true;
}
function almond(s,u,up){
 const f=Math.max(0,1-u*u)**LID;
 return E.cy+eyeTilt(s,u)+f*(up?E.upper:-E.lower);
}
function eyes(group,s){
 const p=[],c=[],idx=[],N=72,M=26;
 // Irises rest slightly towards the nose, which gives Meme its sly look.
 const ix=s*(E.cx-.020),iy=E.cy+.009;
 // One continuous convex patch with sclera, iris and pupil as vertex
 // colors. No overlapping flat eye discs and no thick separate eyelid.
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const u=2*i/N-1,x=s*E.cx+E.w*u,lo=almond(s,u,false),hi=almond(s,u,true),y=T.MathUtils.lerp(lo,hi,j/M);
  p.push(x,y,eyeZ(s,x,y)+.0004);
  const dx=x-ix,dy=y-iy,r=Math.hypot(dx,dy),ar=Math.atan2(dy,dx);
  const grain=.5+.18*Math.sin(ar*24)+.12*Math.sin(ar*41);
  const color=irisA.clone().lerp(irisB,clamp(grain*.35+.75*S(.030,-.045,dy),0,1)*.85);
  color.lerp(irisRim,S(.044,.058,r)*.92);
  color.lerp(pupil,1-S(.026,.033,r));
  const white=eyeWhite.clone().lerp(eyeCorner,S(.72,1,Math.abs(u))*.45);
  color.lerp(white,S(.0585,.0635,r));
  // Shadow cast by the upper lid.
  color.multiplyScalar(1-.34*S(.026,0,hi-y));
  c.push(color.r,color.g,color.b);
  const k=j*(N+1)+i;if(i<N&&j<M)idx.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1);
 }
 addMesh(group,'recessed convex brown eye',p,idx,c,.22);
 // Compact specular glints, following the spherical eye rather than a
 // disconnected eye decal (the real WebGL material also has specularity).
 for(const [dx,dy,rad] of [[-.013,.024,.0092],[.018,-.018,.0034]]){
  const cx=ix+dx,cy=iy+dy,pp=[],cc=[],ii=[],K=20;
  pp.push(cx,cy,eyeZ(s,cx,cy)+.0018);cc.push(1,.97,.93);
  for(let k=0;k<K;k++){
   const a=k*2*Math.PI/K,x=cx+rad*Math.cos(a),y=cy+rad*Math.sin(a);
   pp.push(x,y,eyeZ(s,x,y)+.0017);cc.push(1,.97,.93);ii.push(0,k+1,(k+1)%K+1);
  }
  const glint=addMesh(group,'small corneal catchlight',pp,ii,cc,.25);glint.castShadow=false;
 }
}
// Dark upper lash line that thickens outwards and ends in a small wing, a
// fine lower line, and the fold of the upper lid.
function lashes(group,s){
 const ribbon=(name,N,M,at,color)=>{
  const p=[],c=[],idx=[],q=new T.Color(color);
  for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
   p.push(...at(i/N,j/M));c.push(q.r,q.g,q.b);
   const k=j*(N+1)+i;if(i<N&&j<M)idx.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1);
  }
  const m=addMesh(group,name,p,idx,c,.60);m.material.side=T.DoubleSide;m.castShadow=false;
 };
 const lift=(x,y)=>Math.max(frontDepth(x,y),eyeZ(s,x,y));
 ribbon('upper lash line',56,3,(t,v)=>{
  // t runs from the inner corner to the tip of the wing.
  const u=-1+2.13*t,edge=Math.min(u,1),wing=Math.max(0,u-1);
  const x=s*(E.cx+E.w*u),base=E.cy+eyeTilt(1,u)+Math.max(0,1-edge*edge)**LID*E.upper+wing*.13;
  const thick=(.0030+.0105*S(-.7,.65,u))*(1-S(1,1.13,u))*S(-1.02,-.80,u)+.0006;
  const y=base-.0035*(1-S(.9,1,u))+thick*v;
  return [x,y,lift(x,y)+.0022+.0018*Math.sin(Math.PI*v)];
 },lash);
 ribbon('lower lash line',40,1,(t,v)=>{
  const u=-.93+1.93*t,x=s*(E.cx+E.w*u);
  const y=E.cy+eyeTilt(1,u)-Math.max(0,1-u*u)**LID*E.lower-.0030*v*S(-.95,.3,u)+.0008;
  return [x,y,lift(x,y)+.0014];
 },0x6b3a2d);
 crease(group,'upper lid fold',40,.0075,q=>{const u=q*s*.96;return [s*(E.cx+E.w*1.04*u),E.cy+.012+eyeTilt(1,u)+Math.max(0,1-u*u)**.60*(E.upper+.012)];},0x9c5f49,.62);
}
function ear(group,s){
 const N=36,R=10,p=[],c=[],idx=[],co=new T.Color();
 const earColor=skin,fold=new T.Color(0xb4623f);
 function vertex(a,r,back){
  const u=Math.cos(a),v=Math.sin(a);
  const y=-.105+.094*r*v+.010*r*u,z=-.030+.052*r*u+.010*r*v;
  const edgeX=.312-.046*r*u+.016*r*v;
  // Rolled, thick outer helix and an inset concha. Both shells use the
  // same boundary, giving a real fleshy silhouette in side view.
  const end=1-r*r;
  const ridge=.031*Math.exp(-(((r-.74)/.19)**2))*end+.009*end;
  const bowl=-.018*Math.exp(-(((r-.30)/.26)**2))*end;
  const anti=.008*Math.exp(-(((r-.45)/.14)**2))*end*(.6+.4*v);
  const x=edgeX+(back?-.027*end:ridge+bowl+anti);
  p.push(s*x,y,z);
  co.copy(earColor).lerp(fold,back?.04:.34*Math.exp(-(((r-.33)/.27)**2)));
  c.push(co.r,co.g,co.b);
 }
 for(let back=0;back<2;back++)for(let j=0;j<=R;j++)for(let i=0;i<N;i++)vertex(2*Math.PI*i/N,j/R,!!back);
 for(let back=0;back<2;back++)for(let j=0;j<R;j++)for(let i=0;i<N;i++){
  const a=back*(R+1)*N+j*N+i,b=back*(R+1)*N+j*N+(i+1)%N;
  if((s===1)!==!!back)idx.push(a,a+N,b,b,a+N,b+N);else idx.push(a,b,a+N,b,b+N,a+N);
 }
 const mesh=addMesh(group,'soft sculpted pinna',p,idx,c,.68);mesh.material.side=T.DoubleSide;
}
export function face(head){
 const group=new T.Group();group.scale.setScalar(HEAD_SCALE);head.add(group);
 headSurface(group);
 crease(group,'soft narrow smile crease',64,.0085,u=>[mouthW*u,mouthLine(mouthW*u)],0x7d3f33,.85);
 for(const s of [-1,1])crease(group,'nostril inner shade',16,.006,u=>[s*(.020+.009*u),-.1800-.001*u],0x8a4a3a,.6);
 for(const s of [-1,1]){eyes(group,s);lashes(group,s);ear(group,s);}
}
