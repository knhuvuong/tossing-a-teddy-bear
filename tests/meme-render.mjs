import * as THREE from '../vendor/three/three.module.min.js';
import fs from 'node:fs';
import {overheadView} from '../pose-camera.js';
import {BearPhysics,STEP,MEME_RIG} from '../physics.js';import {makeMeme as makeTeddy,syncMeme as syncTeddy} from '../meme.js';import {SoftwareRenderer} from '../software-renderer.js';
let target=process.argv[2]||'/tmp/pose-smoke';let rendered=0;
function context(){
 const gradient={addColorStop(){}};
 return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4),width:w,height:h}},putImageData(img){
  if(img.width!==620)return;const buf=Buffer.alloc(img.width*img.height*3);rendered=0;
  for(let i=0,j=0;i<img.data.length;i+=4,j+=3){const a=img.data[i+3];if(a)rendered++;buf[j]=a?img.data[i]:180;buf[j+1]=a?img.data[i+1]:222;buf[j+2]=a?img.data[i+2]:220;}
  fs.writeFileSync(target+'.ppm',Buffer.concat([Buffer.from('P6\n'+img.width+' '+img.height+'\n255\n'),buf]));
 },getImageData(x,y,w,h){return this.createImageData(w,h)},beginPath(){},moveTo(){},lineTo(){},closePath(){},quadraticCurveTo(){},stroke(){},fill(){},fillRect(){},save(){},restore(){},translate(){},scale(){},createLinearGradient(){return gradient},createRadialGradient(){return gradient}};
}
globalThis.document={createElement(){return {width:0,height:0,getContext:context}}};
const scene=new THREE.Scene(),physics=new BearPhysics(MEME_RIG),groups=makeTeddy(scene);syncTeddy(groups,physics.parts);
const renderer=new SoftwareRenderer();renderer.setSize(620,440);const camera=new THREE.PerspectiveCamera(39,620/440,.08,70);
camera.position.set(2.00,3.58,7.18);camera.lookAt(0,1.94,0);
const started=performance.now();renderer.render(scene,camera);
if(rendered<4000)throw new Error('no model rendered');console.log('ready',rendered,'pixels',Math.round(performance.now()-started),'ms');
let rng=12345;Math.random=()=>{rng=(Math.imul(rng,1664525)+1013904223)>>>0;return rng/4294967296;};
physics.toss();for(let i=0;i<144;i++)physics.tick(STEP);syncTeddy(groups,physics.parts);
const p=physics.parts.torso.position;camera.position.set(p.x+2.5,p.y+2,p.z+7.5);camera.lookAt(p.x,p.y,p.z);
target+='-air';renderer.render(scene,camera);if(rendered<2500)throw new Error('no airborne model');console.log('airborne',rendered,'pixels');
let result;for(let i=0;i<1900;i++){result=physics.tick(STEP);if(result.done)break;}syncTeddy(groups,physics.parts);const c=physics.parts.torso.position;camera.position.set(c.x+2.1,c.y+5.5,c.z+5.7);camera.lookAt(c.x,c.y,c.z);
const view=overheadView(physics.parts,groups.skin,620/440,39);const top=new THREE.OrthographicCamera(-view.height*620/440/2,view.height*620/440/2,view.height/2,-view.height/2,.08,70);top.position.copy(view.target).add(view.offset);top.lookAt(view.target);
target+='-land';renderer.render(scene,top);if(rendered<1800)throw new Error('no landed model');console.log('landed',rendered,'pixels');
