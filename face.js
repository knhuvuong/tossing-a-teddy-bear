import * as T from './vendor/three/three.module.min.js';

// An original, adult-proportioned stylized sculpt. The head is one indexed,
// closed mesh with a nonuniform grid: high resolution in the facial zone,
// lower resolution at the scalp/back. It moves rigidly with the head body.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const S=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);};
const G=(x,y,w,h)=>Math.exp(-((((x/w)**2+(y/h)**2))));
const skinA=new T.Color(0xdab292),skinB=new T.Color(0xf4cfac);
const blush=new T.Color(0xc99582),lipTint=new T.Color(0xb97668),creaseTint=new T.Color(0x824f43);
const eyeWhite=new T.Color(0xeee4d9),eyeCorner=new T.Color(0xcca093);
const irisA=new T.Color(0x493024),irisB=new T.Color(0x80583b),irisRim=new T.Color(0x30241d),pupil=new T.Color(0x100d0b);

// Anatomical transverse sections: Y, lateral radius, anterior extent,
// posterior extent. The jaw tapers independently of the cranium.
const profile=[
 [-.385,0,.012,.012],[-.362,.087,.102,-.076],[-.340,.110,.112,-.106],
 [-.312,.128,.148,-.133],[-.278,.163,.199,-.160],[-.230,.196,.211,-.190],
 [-.175,.224,.219,-.220],[-.120,.246,.226,-.239],[-.055,.262,.238,-.253],
 [.012,.272,.241,-.266],[.085,.277,.245,-.272],[.152,.272,.240,-.268],
 [.220,.252,.220,-.245],[.285,.219,.184,-.210],[.337,.161,.134,-.151],
 [.370,.092,.077,-.082],[.385,.033,.030,-.031],[.388,0,0,0]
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
const E={cx:.116,cy:.059,w:.066,upper:.035,lower:.026};
const eyeTilt=(s,u)=>.010*s*u;
function eyeShape(s,x,y){
 const u=(x-s*E.cx)/E.w,v=y-E.cy-eyeTilt(s,u),h=v>=0?E.upper:E.lower;
 return Math.sqrt(u*u+Math.abs(v/h)**(1/.66));
}
// Sphere's front cap tilted to follow the cheekbone plane. The sclera
// remains mostly inside the facial volume, not sitting on top of it.
function eyeZ(s,x,y){
 const dx=x-s*E.cx,dy=y-E.cy;
 return .232-.23*s*dx+Math.sqrt(Math.max(.0001,.091**2-dx*dx-dy*dy))-.091;
}
const mouthW=.109;
function mouthLine(x){
 const u=clamp(x/mouthW,-1,1);
 return -.193+.014*u*u+.0039*u-.0020*Math.exp(-(((u/.18)**2)));
}
function mouthEnvelope(x){return Math.max(0,1-(x/mouthW)**2)**1.13;}

// Smooth facial volumes: each term has its own anatomical scale and
// position. Lips and nostrils are sculpted as relief in the same surface.
function sculpt(x,y,z0){
 const a=Math.abs(x),side=x<0?-1:1;
 const u=a-E.cx,v=y-E.cy;
 let z=z0;
 // Gentle temple hollow, supraorbital ridge, cheek and buccal plane.
 z+=-.012*G(a-.224,y-.072,.052,.109)
    +.009*G(u,v-.058,.092,.035)
    -.015*G(u,v,.074,.049)
    +.024*G(a-.157,y+.048,.089,.080)
    -.010*G(a-.175,y+.184,.052,.063);
 // Broad root, smooth round nasal bridge, tip, wings, and lower downturn.
 z+=.038*G(x,y-.014,.042,.094)
    +.030*G(x,y+.049,.042,.070)
    +.063*G(x,y+.092,.056,.043)
    +.025*G(a-.043,y+.107,.028,.025)
    -.009*G(x,y+.132,.045,.025)
    -.009*G(a-.041,y+.125,.017,.010);
 // Soft midface and philtral columns; anatomically small, not ridges.
 z+=.015*G(x,y+.169,.104,.064)
    +.0035*G(a-.013,y+.154,.011,.027)
    -.002*G(x,y+.155,.011,.023);
 // Lip contour: upper lip has a shallow cupid bow; lower lip is a single
 // softly curved volume. The mouth corner fades into the cheek.
 const d=y-mouthLine(x),w=mouthEnvelope(x),p=Math.exp(-((((a-.027)/.023)**2)));
 z+=(.012+.0035*p)*Math.exp(-((((d-.010)/.013)**2)))*w
    +.024*Math.exp(-((((d+.014)/.018)**2)))*w
    -.0035*Math.exp(-(((d/.0043)**2)))*w;
 z+=.018*G(x,y+.275,.093,.044)-.006*G(x,y+.240,.083,.023)
    -.004*G(a-.104,d,.018,.014);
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
  const globe=r<=1?eyeZ(side,x,y):eyeZ(side,bx,by);
  const rim=globe+.0018-.013*(1-S(.72,1.025,r))
            +.0020*G(r-1.10,0,.20,1);
  const blend=1-S(1.015,1.78,r);
  z+=(rim-z)*blend;
 }
 return z;
}
function skinColor(x,y,z,out,front){
 const c=out.copy(skinA).lerp(skinB,.24+.23*S(-.13,.24,z));
 const a=Math.abs(x);
 if(front){
  c.lerp(blush,.13*G(a-.155,y+.06,.076,.064));
  c.lerp(blush,.09*G(x,y+.105,.068,.036));
  const w=mouthEnvelope(x),d=y-mouthLine(x);
  const mask=S(0,.12,w)*Math.exp(-((((d+.003)/(.022*w+.004))**4)));
  c.lerp(lipTint,.63*mask);
  c.lerp(creaseTint,.54*G(x,d,.107,.0032)*w);
  c.lerp(creaseTint,.45*G(a-.041,y+.125,.015,.0057));
  const r=eyeShape(x<0?-1:1,x,y);
  c.lerp(blush,.13*Math.exp(-((((r-1.02)/.18)**2))));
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
 for(let i=0;i<108;i++)ang.push(-1.32+2.64*i/108);
 for(let i=0;i<20;i++)ang.push(1.32+(Math.PI-1.32)*i/20);
 // Poles included only once to avoid degenerate triangles.
 for(let i=1;i<=10;i++)ys.push(-.385+(.105*i/10));
 for(let i=1;i<=90;i++)ys.push(-.280+.490*i/90);
 for(let i=1;i<17;i++)ys.push(.210+(.388-.210)*(1-Math.cos(i/17*Math.PI*.5)));
 const p=[],colors=[],idx=[],N=ang.length,c=new T.Color();
 function push(x,y,z,front){p.push(x,y,z);skinColor(x,y,z,c,front);colors.push(c.r,c.g,c.b);}
 push(0,-.385,.012,false);
 for(const y of ys){
  const [rx,f,b]=section(y),middle=(f+b)*.5,rz=(f-b)*.5;
  for(const t of ang){
   const ct=Math.cos(t),x=rx*Math.sin(t),z=middle+rz*ct;
   const w=S(.04,.45,ct);
   push(x,y,z+w*(sculpt(x,y,z)-z),ct>0);
  }
 }
 const top=p.length/3;push(0,.388,0,false);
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
function crease(group,label,N,width,curve,colorCenter){
 const p=[],c=[],idx=[],base=new T.Color(),center=new T.Color(colorCenter);
 for(let j=0;j<=6;j++)for(let i=0;i<=N;i++){
  const u=2*i/N-1,t=j/6,[x,y]=curve(u);
  const envelope=Math.max(0,1-u*u)**.66,yy=y+(t-.5)*width*envelope;
  const z=frontDepth(x,yy)+.0008;
  p.push(x,yy,z);skinColor(x,yy,z,base,true);
  base.lerp(center,.75*Math.sin(Math.PI*t)*S(0,.16,envelope));c.push(base.r,base.g,base.b);
  const k=j*(N+1)+i;if(j<6&&i<N)idx.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1);
 }
 const m=addMesh(group,label,p,idx,c,.74);m.material.side=T.DoubleSide;m.castShadow=false;m.userData.softSkin=true;
}
function almond(s,u,up){
 const f=Math.max(0,1-u*u)**.66;
 return E.cy+eyeTilt(s,u)+f*(up?E.upper:-E.lower);
}
function eyes(group,s){
 const p=[],c=[],idx=[],N=80,M=26;
 // One continuous convex patch with sclera, iris and pupil as vertex
 // colors. No overlapping flat eye discs and no thick separate eyelid.
 for(let j=0;j<=M;j++)for(let i=0;i<=N;i++){
  const u=2*i/N-1,x=s*E.cx+E.w*u,y=T.MathUtils.lerp(almond(s,u,false),almond(s,u,true),j/M);
  p.push(x,y,eyeZ(s,x,y)+.0004);
  const dx=x-s*E.cx+.002*s,dy=y-E.cy-.0015,r=Math.hypot(dx,dy*1.025),ar=Math.atan2(dy,dx);
  const grain=.53+.19*Math.sin(ar*24+r*280)+.15*Math.sin(ar*41-r*210);
  let color=irisA.clone().lerp(irisB,clamp(grain,0,1)*.46);
  color.lerp(irisRim,S(.033,.041,r)*.95);
  color.lerp(pupil,1-S(.022,.026,r));
  const white=eyeWhite.clone().lerp(eyeCorner,S(.69,1,Math.abs(u))*.5);
  color.lerp(white,S(.040,.043,r));c.push(color.r,color.g,color.b);
  const k=j*(N+1)+i;if(i<N&&j<M)idx.push(k,k+1,k+N+1,k+1,k+N+2,k+N+1);
 }
 addMesh(group,'recessed convex brown eye',p,idx,c,.24);
 // Compact specular glints, following the spherical eye rather than a
 // disconnected eye decal (the real WebGL material also has specularity).
 for(const [dx,dy,rad] of [[-.012,.014,.0048],[.012,-.010,.0019]]){
  const cx=s*E.cx+dx,cy=E.cy+dy,pp=[],cc=[],ii=[],K=24;
  pp.push(cx,cy,eyeZ(s,cx,cy)+.0018);cc.push(1,.96,.89);
  for(let k=0;k<K;k++){
   const a=k*2*Math.PI/K,x=cx+rad*Math.cos(a),y=cy+rad*Math.sin(a);
   pp.push(x,y,eyeZ(s,x,y)+.0017);cc.push(1,.96,.89);ii.push(0,k+1,(k+1)%K+1);
  }
  const glint=addMesh(group,'small corneal catchlight',pp,ii,cc,.25);glint.castShadow=false;
 }
}
function ear(group,s){
 const N=44,R=14,p=[],c=[],idx=[],co=new T.Color();
 const earColor=new T.Color(0xe2b79c),fold=new T.Color(0xb7806b);
 function vertex(a,r,back){
  const u=Math.cos(a),v=Math.sin(a);
  const y=-.032+.075*r*v,z=-.034+.045*r*u+.008*r*v;
  const edgeX=.282-.020*r*u+.003*r*v;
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
export function face(group){
 headSurface(group);
 crease(group,'soft narrow smile crease',64,.006,u=>[mouthW*u,mouthLine(mouthW*u)],0x8f594b);
 for(const s of [-1,1])crease(group,'nostril inner shade',24,.005,u=>[s*(.041+.015*u),-.125-.002*u],0x805444);
 for(const s of [-1,1]){eyes(group,s);ear(group,s);}
}
