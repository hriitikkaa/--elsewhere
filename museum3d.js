import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
import {mergeGeometries} from 'https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/utils/BufferGeometryUtils.js';
const scene=new T.Scene();scene.background=new T.Color(0x30263f);scene.fog=new T.FogExp2(0x393238,.012);
const renderer=new T.WebGLRenderer({antialias:false,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,1));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;document.body.prepend(renderer.domElement);
const camera=new T.PerspectiveCamera(65,innerWidth/innerHeight,.1,150);
let composer=null,bloom=null,effectsLoading=false,effectsFailed=false;
async function initEffects(){if(composer||effectsLoading||effectsFailed)return;effectsLoading=true;
 try{const root='https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/postprocessing/';
 const [{EffectComposer},{RenderPass},{UnrealBloomPass},{OutputPass}]=await Promise.all([import(root+'EffectComposer.js'),import(root+'RenderPass.js'),import(root+'UnrealBloomPass.js'),import(root+'OutputPass.js')]);
 composer=new EffectComposer(renderer);composer.addPass(new RenderPass(scene,camera));bloom=new UnrealBloomPass(new T.Vector2(innerWidth,innerHeight),.85,.55,.95);composer.addPass(bloom);composer.addPass(new OutputPass());composer.setPixelRatio(renderer.getPixelRatio());
 }catch(e){effectsFailed=true;console.warn('Optional effects unavailable',e)}finally{effectsLoading=false}}
let seed=123;const rnd=()=>{seed=(1664525*seed+1013904223)>>>0;return seed/4294967296};
// Seamless procedural surface maps, with independent linear relief and roughness.
function surface(kind){
 const N=128,canvas=()=>{const c=document.createElement('canvas');c.width=c.height=N;return c},al=canvas();
 const a=al.getContext('2d'),A=a.createImageData(N,N);
 const tau=Math.PI*2,cl=v=>Math.max(0,Math.min(255,v));
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
 const u=x/N,v=y/N,noise=(rnd()-.5)*10,cloud=Math.sin(tau*(u*3+v*2))*.5+Math.sin(tau*(u*7-v*5))*.25+Math.sin(tau*(u*13+v*9))*.12;
 let rgb,bump,rv;
 if(kind==='wood'){
 const row=Math.floor(v*16),flip=row%2,along=flip?u:v,across=flip?v:u;
 const grain=Math.sin(tau*(across*94+Math.sin(along*tau*3)*.7+cloud*.4))+Math.sin(tau*(across*173+cloud*.6))*.35;
 const seam=Math.min((v*16)%1,1-(v*16)%1)<.027||Math.min((u*4+row*.5)%1,1-(u*4+row*.5)%1)<.009;
 const shade=grain*6+Math.sin(row*9.1+Math.floor(u*4+row*.5)*5.4)*12+noise;
 rgb=seam?[65,43,29]:[157+shade,111+shade,73+shade];bump=seam?65:145+grain*13;rv=seam?175:100+grain*12;
 }else if(kind==='marble'){
 const phase=tau*(u*2+v*3)+cloud*3.2+Math.sin(tau*v*2)*1.7;
 const vein=Math.pow(1-Math.abs(Math.sin(phase)),17),fine=Math.pow(1-Math.abs(Math.sin(phase*2+cloud)),24);
 const shade=cloud*15-vein*65-fine*15+noise*.4;
 rgb=[220+shade,211+shade,195+shade];bump=145+cloud*7+noise*.5;rv=85+vein*25+noise;
 }else if(kind==='gold'){
 const patina=Math.max(0,cloud+.12)*40;rgb=[192-patina+noise,145-patina+noise,75-patina*.7+noise];bump=130+cloud*18+noise;rv=105+patina;
 }else{
 const motif=Math.pow(Math.abs(Math.sin(tau*u*8)*Math.sin(tau*v*8)),5),shade=cloud*9+noise+motif*8;
 rgb=[218+shade,210+shade,193+shade];bump=130+motif*30+noise*1.4;rv=200+noise;
 }
 const i=(y*N+x)*4;for(let k=0;k<3;k++){A.data[i+k]=cl(rgb[k])}A.data[i+3]=255;
 }a.putImageData(A,0,0);
 function tex(c,srgb){const t=new T.CanvasTexture(c);if(srgb)t.colorSpace=T.SRGBColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());return t}
 return {map:tex(al,true)};
}
const wood=surface('wood'),marble=surface('marble'),plaster=surface('plaster'),gilding=surface('gold');
for(const t of Object.values(wood))t.repeat.set(5,18);
const toonRamp=new T.DataTexture(new Uint8Array([75,145,210,255]),4,1,T.RedFormat);toonRamp.minFilter=toonRamp.magFilter=T.NearestFilter;toonRamp.needsUpdate=true;
const mat=(color,opts={})=>new T.MeshToonMaterial({color,gradientMap:toonRamp,...(opts.map?{map:opts.map}:{}),...(opts.side!==undefined?{side:opts.side}:{})});
const wall=mat(0xd4b99a,{...plaster,bumpScale:.035}),stone=mat(0xffffff,{...marble,bumpScale:.018,roughness:.85}),gold=mat(0xffffff,{...gilding,metalness:.7,roughness:.85,bumpScale:.025}),dark=mat(0x49392f,{...plaster,bumpScale:.02}),floor=mat(0xffffff,{...wood,roughness:.9,bumpScale:.035});
// A small procedural studio environment supplies subtle reflections to polished stone and gilding.
const envScene=new T.Scene();envScene.background=new T.Color(0x26232a);
for(const [x,y,z,w,h,col] of [[0,8,0,12,5,0x889ab7],[-7,3,0,4,10,0xc49a68],[7,3,0,4,10,0x80684b]]){
 const p=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({color:col,side:T.DoubleSide}));p.position.set(x,y,z);p.lookAt(0,0,0);envScene.add(p);
}
// Toon materials do not need a costly generated reflection environment.
function mesh(g,m,x,y,z,parent=scene){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;parent.add(o);return o}
const box=(w,h,d,m,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
box(18,.25,16,floor,0,-.13,-30);for(const s of [-1,1]){box(.5,8,16,wall,s*9,4,-30);box(.7,.65,16,stone,s*8.7,.33,-30);box(.8,.3,16,gold,s*8.6,6.4,-30);box(.8,.6,16,stone,s*8.6,6.9,-30)}for(const z of [-38,-22])box(18,8,.5,wall,0,4,z);
const hemi=new T.HemisphereLight(0xc9c5ff,0xa36c52,1.05);scene.add(hemi);
const sun=new T.DirectionalLight(0xffdfae,1.15);sun.position.set(-3,13,8);sun.castShadow=true;sun.shadow.bias=-.0003;sun.shadow.normalBias=.035;sun.shadow.radius=3;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-15,right:15,top:22,bottom:-22,far:60});scene.add(sun,sun.target);
const glass=new T.MeshStandardMaterial({color:0x8b9cb5,emissive:0x687b9e,emissiveIntensity:.18,roughness:.28,side:T.DoubleSide});
for(let z=-38;z<=-26;z+=4){const roof=mesh(new T.CylinderGeometry(9,9,4,48,1,true,0,Math.PI),glass,0,6.8,z);roof.rotation.z=Math.PI/2;roof.rotation.y=Math.PI/2;/* separate curved ribs below provide the visible vault */scene.remove(roof);roof.geometry.dispose();for(let i=0;i<24;i++){const a=i*Math.PI/24,b=(i+1)*Math.PI/24;const p=new T.Vector3(8.8*Math.cos(a),6.8+3.8*Math.sin(a),z),q=new T.Vector3(8.8*Math.cos(b),6.8+3.8*Math.sin(b),z);const rib=mesh(new T.CylinderGeometry(.07,.07,p.distanceTo(q),6),stone,0,0,0);rib.position.copy(p).add(q).multiplyScalar(.5);rib.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());const panel=box(p.distanceTo(q)+.1,.06,3.95,glass,8.8*Math.cos((a+b)/2),6.8+3.8*Math.sin((a+b)/2),z+2);panel.rotation.z=Math.atan2(3.8*(Math.sin(b)-Math.sin(a)),8.8*(Math.cos(b)-Math.cos(a)))}}
for(let z=-30;z<=-30;z+=12){for(const s of [-1,1]){const x=s*7.65;box(1.45,.32,1.45,stone,x,.16,z);box(1.2,.28,1.2,gold,x,.46,z);mesh(new T.CylinderGeometry(.43,.58,5.8,24),stone,x,3.5,z);box(1.35,.45,1.35,stone,x,6.55,z);for(let i=0;i<12;i++){const a=i*Math.PI/6;mesh(new T.CylinderGeometry(.035,.035,5.5,5),dark,x+.46*Math.cos(a),3.45,z+.46*Math.sin(a))}}const arch=mesh(new T.TorusGeometry(7.65,.35,10,64,Math.PI),stone,0,6.5,z);arch.scale.y=.46}
const paintings=[
['Mona Lisa.jpg',.69],['Van Gogh - Starry Night - Google Art Project.jpg',1.25],['Sandro Botticelli - La nascita di Venere - Google Art Project - edited.jpg',1.6],['Johannes Vermeer - Girl with a Pearl Earring - Mauritshuis 670.jpg',.84],['Caspar David Friedrich - Wanderer above the Sea of Fog.jpeg',.75],['Claude Monet, Impression, soleil levant.jpg',1.3],['The Great Wave off Kanagawa.jpg',1.48],['Rembrandt van Rijn - The Night Watch - Google Art Project.jpg',1.2],['Las Meninas, by Diego Velázquez, from Prado in Google Earth.jpg',.89],['Gustav Klimt - The Kiss - Google Cultural Institute.jpg',1],['Eugène Delacroix - Le 28 Juillet. La Liberté guidant le peuple.jpg',1.25],['Grant Wood - American Gothic - Google Art Project.jpg',.82]];
const loader=new T.TextureLoader();loader.setCrossOrigin('anonymous');
function artTexture(){const c=document.createElement('canvas');c.width=384;c.height=512;const x=c.getContext('2d');const g=x.createLinearGradient(0,0,0,512);g.addColorStop(0,'#657b83');g.addColorStop(.55,'#c6a67c');g.addColorStop(1,'#292d26');x.fillStyle=g;x.fillRect(0,0,384,512);for(let i=0;i<300;i++){x.fillStyle=['#38443b','#65735a','#b39a65','#846b55','#263c43'][Math.floor(rnd()*5)];const y=230+rnd()*282;x.fillRect(rnd()*384,y,5+rnd()*65,2+rnd()*18)}const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;return t}

const frameDark=mat(0x39251a,{roughness:.48}),frameBronze=mat(0x8e6238,{metalness:.55,roughness:.4});
const artQueue=[];let artActive=0;const artCache=new Map();
let artIndex=0;
for(const s of [-1,1])for(const z of [-33,-25]){
 const i=artIndex++, [file,ratio]=paintings[i%paintings.length],group=new T.Group();scene.add(group);
 group.position.set(s*8.61,2.95,z);group.rotation.y=-s*Math.PI/2;
 const scale=[2.65,1.85,2.95,2.1,1.65,2.75][i%6],w=ratio>=1?scale:scale*ratio,h=ratio>=1?scale/ratio:scale,edge=[.12,.2,.085,.25][i%4],fm=[gold,frameDark,frameBronze,gold][i%4];
 box(w+edge*2,h+edge*2,.18,fm,0,0,0,group);
 box(w+edge*.85,h+edge*.85,.2,frameDark,0,0,.035,group);
 box(w+edge*.35,h+edge*.35,.22,gold,0,0,.065,group);
 const m=mat(0xffffff,{map:artTexture(),roughness:.85});
 const picture=box(w,h,.045,m,0,0,.19,group);
 artQueue.push({file,ratio,m,picture,z});
 if(i%4===0)for(const sx of [-1,1])for(const sy of [-1,1]){const ornament=mesh(new T.SphereGeometry(edge*.48,10,8),gold,sx*(w/2+edge*.45),sy*(h/2+edge*.45),.13,group);ornament.scale.set(1,1,.4)}
}
function streamArt(){
 if(artActive>=2)return;
 const next=artQueue.filter(a=>!a.started&&Math.abs(a.z-player.position.z)<17).sort((a,b)=>Math.abs(a.z-player.position.z)-Math.abs(b.z-player.position.z))[0];if(!next)return;
 next.started=true;artActive++;
 let promise=artCache.get(next.file);
 if(!promise){promise=new Promise((resolve,reject)=>loader.load('https://commons.wikimedia.org/wiki/Special:FilePath/'+encodeURIComponent(next.file)+'?width=480',resolve,undefined,reject));artCache.set(next.file,promise);}
 promise.then(t=>{t.colorSpace=T.SRGBColorSpace;const actual=t.image.width/t.image.height;if(actual>next.ratio)next.picture.scale.y=next.ratio/actual;else next.picture.scale.x=actual/next.ratio;next.m.map.dispose();next.m.map=t;next.m.needsUpdate=true;}).catch(()=>{}).finally(()=>artActive--);
}
const benchPositions=[[-6,-27]];
const upholstery=mat(0x84495f,{roughness:.92});
for(const [x,z] of benchPositions){const g=new T.Group();scene.add(g);g.position.set(x,0,z);g.rotation.y=Math.PI/2;
 box(2.7,.14,.8,frameDark,0,.55,0,g);box(2.55,.17,.74,upholstery,0,.68,0,g);
 for(const a of [-1.05,1.05])for(const b of [-.28,.28])box(.13,.55,.13,frameDark,a,.275,b,g);
}
/* Architectural zoning: entrance rotunda, sculpture court, painting salon. */
const ivory=mat(0xe4d4b9,{...marble,bumpScale:.018}),olive=mat(0x547d78,{...plaster,bumpScale:.045}),bronze=mat(0x60472c,{metalness:.6}),red=mat(0x985b69,{...plaster,bumpScale:.035}),warm=new T.MeshBasicMaterial({color:0xffd8a0});
function trim(w,h,d,x,y,z){box(w,h,d,gold,x,y,z)}
const spotSpecs=[];function spot(x,y,z,tx,ty,tz,power=85){spotSpecs.push({x,y,z,tx,ty,tz,power});box(.22,.15,.22,warm,x,y,z)}
// Separate galleries with open central arches and layered pilasters.
for(const z of []){
 for(const s of [-1,1]){box(5.5,6.5,.65,ivory,s*6.25,3.25,z);box(.75,6.5,1.05,stone,s*3.65,3.25,z);box(1.15,.35,1.35,gold,s*3.65,6.25,z);box(1.1,.35,1.25,stone,s*3.65,.18,z)}
 const a=mesh(new T.TorusGeometry(3.5,.42,12,64,Math.PI),ivory,0,4.5,z);a.scale.y=.67;
 const b=mesh(new T.TorusGeometry(3.5,.09,8,64,Math.PI),gold,0,4.5,z+.45);b.scale.y=.67;
 box(18,.45,.9,stone,0,7.1,z);trim(18,.1,1,0,7.35,z);
}
// Recessed wall panels, cornices, and decorative gilded mouldings.
for(const s of [-1,1])for(let z=-35;z<-22;z+=4){
 const x=s*8.67;const color=z<-10?olive:z>10?red:ivory;
 box(.10,4.8,3.8,color,x+s*.09,3.1,z);
 for(const dz of [-1.86,1.86])box(.13,4.9,.075,gold,x-s*.08,3.1,z+dz);
 for(const y of [.68,5.52])box(.13,.075,3.8,gold,x-s*.08,y,z);
 box(.18,.12,3.8,ivory,x-s*.12,5.8,z);
 if(Math.round((z+33)/4)%2===0)spot(s*6.9,6.1,z,s*8.5,3,z,42);
}
// Rotunda dome: concentric gilded ribs and a luminous oculus.
const dome=new T.Group();dome.position.set(0,6.8,23);/* entrance dome omitted */
const domeMat=mat(0xc2a98a,{...plaster,bumpScale:.035,side:T.DoubleSide});
mesh(new T.SphereGeometry(8.1,64,24,0,Math.PI*2,.19,Math.PI/2-.19),domeMat,0,0,0,dome);
for(let i=0;i<5;i++){const a=.23+i*.24;const r=8.05*Math.sin(a),y=8.05*Math.cos(a);const ring=mesh(new T.TorusGeometry(r,.10,8,64),gold,0,y,0,dome);ring.rotation.x=Math.PI/2}
for(let i=0;i<16;i++){const a=i*Math.PI/8;const pts=[];for(let j=0;j<=20;j++){const b=.2+j*1.37/20;pts.push(new T.Vector3(8.0*Math.sin(b)*Math.cos(a),8.0*Math.cos(b),8.0*Math.sin(b)*Math.sin(a)))}mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.075,6,false),gold,0,0,0,dome)}
const oculus=mesh(new T.CircleGeometry(1.6,48),new T.MeshBasicMaterial({color:0x9aaec9,side:T.DoubleSide}),0,7.9,0,dome);oculus.rotation.x=Math.PI/2;
// Sculptures on stone plinths; stylized classical figures with draped silhouettes.
function statue(x,z,variant){const g=new T.Group();g.position.set(x,0,z);scene.add(g);g.rotation.y=variant*.65;const m=variant%3===0?bronze:ivory;box(1.55,.18,1.55,stone,0,.09,0,g);box(1.25,.95,1.25,stone,0,.65,0,g);box(1.48,.14,1.48,ivory,0,1.19,0,g);
 const body=mesh(new T.LatheGeometry([new T.Vector2(.37,0),new T.Vector2(.32,.22),new T.Vector2(.23,.72),new T.Vector2(.31,1.03),new T.Vector2(.19,1.24),new T.Vector2(.10,1.3)],32),m,0,1.26,0,g);
 mesh(new T.SphereGeometry(.19,24,16),m,0,2.75,0,g);mesh(new T.CapsuleGeometry(.08,.12,6,12),m,0,2.52,0,g);
 for(const s of [-1,1]){const arm=mesh(new T.CapsuleGeometry(.085,.63,6,12),m,s*.29,2.12,.03,g);arm.rotation.z=s*(variant%2?.5:.17)}
 for(let i=0;i<9;i++){const a=i*Math.PI*2/9;const pts=[new T.Vector3(.22*Math.cos(a),2.05,.22*Math.sin(a)),new T.Vector3(.29*Math.cos(a+.2),1.62,.29*Math.sin(a+.2)),new T.Vector3(.36*Math.cos(a),1.29,.36*Math.sin(a))];mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.025,5,false),m,0,0,0,g)}
 spot(x,5.8,z+1.5,x,2,z,65);
}
for(const [x,z,v] of [])statue(x,z,v);
// Gallery benches, brass stanchions and velvet ropes.
for(const s of [-1,1])for(let z=-32;z<-24;z+=4){const x=s*7.2;mesh(new T.CylinderGeometry(.13,.17,.08,12),bronze,x,.04,z);mesh(new T.CylinderGeometry(.035,.035,.85,10),bronze,x,.47,z);mesh(new T.SphereGeometry(.075,12,8),gold,x,.94,z);if(z<-28){const pts=[new T.Vector3(x,.85,z),new T.Vector3(x,.61,z+2),new T.Vector3(x,.85,z+4)];mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts),12,.035,6,false),red,0,0,0)}}

// The far wall is a diegetic choice gallery: three lives, three portals.
function lifePlaque(title,subtitle,x){
 const cv=document.createElement('canvas');cv.width=768;cv.height=256;const ctx=cv.getContext('2d');
 ctx.fillStyle='#30233d';ctx.fillRect(0,0,768,256);ctx.strokeStyle='#e3bd78';ctx.lineWidth=12;ctx.strokeRect(12,12,744,232);
 ctx.fillStyle='#ffe6b6';ctx.textAlign='center';ctx.font='bold 46px Georgia';ctx.fillText(title,384,105);ctx.font='26px Georgia';ctx.fillText(subtitle,384,170);
 const tex=new T.CanvasTexture(cv);tex.colorSpace=T.SRGBColorSpace;
 mesh(new T.PlaneGeometry(6.2,1.4),new T.MeshBasicMaterial({map:tex}),x,7.15,-37.65);
}
const lifeChoices=[{x:0,title:'THE LIFE OF HER',sub:'Every choice changes who you become',color:0x8676ff,dest:[0,0,29]}];
for(const life of lifeChoices){
 const x=life.x;box(7.8,.22,1.8,stone,x,.11,-36.6);
 for(const s of [-1,1]){box(.8,5.2,.85,stone,x+s*3.25,2.6,-37.25);box(1.05,.3,1.1,gold,x+s*3.25,5.1,-37.25);
 box(3.4,4.4,.13,olive,s*6.3,3.05,-37.65);
 for(const dx of [-1.7,1.7])box(.09,4.5,.18,gold,s*6.3+dx,3.05,-37.55);
 for(const y of [.85,5.25])box(3.5,.09,.18,gold,s*6.3,y,-37.55);
 const emblem=mesh(new T.TorusGeometry(.75,.045,8,40),gold,s*6.3,3.05,-37.48);emblem.scale.y=1.35;
 for(let k=0;k<8;k++){const angle=k*Math.PI/4;const ray=box(.055,.32,.06,gold,s*6.3+Math.sin(angle)*1.05,3.05+Math.cos(angle)*1.35,-37.45);ray.rotation.z=-angle;}
 }
 const arch=mesh(new T.TorusGeometry(3.25,.23,12,64,Math.PI),gold,x,4.1,-37.1);arch.scale.y=.63;
 lifePlaque(life.title,life.sub,x);
}
// Batch static architecture by material and spatial sector, keeping artwork meshes
// separate because their aspect ratios can change after texture loading.
scene.updateMatrixWorld(true);
const batches=new Map();
scene.traverse(o=>{if(!o.isMesh||Array.isArray(o.material)||o.material.map&&o.material.map.image?.width===384||o.material.isMeshBasicMaterial||!o.geometry.index)return;
 const pos=new T.Vector3().setFromMatrixPosition(o.matrixWorld);
 const key=o.material.uuid+':'+Math.floor(pos.z/12)+':'+o.castShadow+':'+o.receiveShadow;
 if(!batches.has(key))batches.set(key,[]);batches.get(key).push(o);
});
for(const list of batches.values()){if(list.length<3)continue;const gs=list.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld));const merged=mergeGeometries(gs);gs.forEach(g=>g.dispose());if(!merged)continue;const m=new T.Mesh(merged,list[0].material);m.castShadow=list[0].castShadow;m.receiveShadow=list[0].receiveShadow;scene.add(m);for(const o of list){o.removeFromParent();o.geometry.dispose()}}
const spotPool=Array.from({length:6},()=>{const l=new T.SpotLight(0xffd9a1,0,18,.42,.65,1.5);scene.add(l,l.target);return l});
const portals=[];const shader=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{time:{value:0}},vertexShader:'varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`varying vec2 v;uniform float time;void main(){float r=length(v);float a=atan(v.y,v.x);float edge=.70+.035*sin(a*9.+time*3.)+.025*sin(a*17.-time*4.);float ring=exp(-pow((r-edge)*27.,2.));float halo=exp(-abs(r-edge)*9.);float spiral=.5+.5*sin(a*5.+r*27.-time*3.+sin(a*3.-time));float fil=pow(.5+.5*sin(a*35.+r*44.+time*5.),8.);vec3 col=mix(vec3(.035,.015,.13),vec3(.06,.27,.85),spiral*(1.-r));col+=ring*vec3(1.7,1.1,3.8)+halo*vec3(.18,.08,.8)+fil*halo*vec3(.5,1.1,2.);float alpha=(1.-smoothstep(edge-.02,edge+.03,r))*.98+halo*.65;gl_FragColor=vec4(col,clamp(alpha,0.,1.));}`});
for(const [x,z,life] of [...lifeChoices.map(l=>[l.x,-35.7,l])]){const g=new T.Group();g.position.set(x,3.05,z);scene.add(g);const m=shader.clone();const p=mesh(new T.PlaneGeometry(7.8,8.2),m,0,0,0,g);p.castShadow=false;const l=new T.PointLight(life?life.color:0x7455ff,36,12);g.add(l);const pos=new Float32Array(100*3);const info=[];for(let i=0;i<100;i++)info.push([rnd()*Math.PI*2,2.55+rnd()*.65,rnd()*2]);const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));const pts=new T.Points(geo,new T.PointsMaterial({color:0xa9c9ff,size:.055,transparent:true,opacity:.9,blending:T.AdditiveBlending,depthWrite:false}));g.add(pts);portals.push({g,m,l,geo,info,life})}
const player=new T.Group();scene.add(player);player.position.set(0,0,-25);
const skin=mat(0x98613f),hair=mat(0x181820),hairLight=mat(0x33313c),shirt=mat(0xe9e7df),denim=mat(0x303442),shoe=mat(0x292831),white=mat(0xfff4e8),eye=mat(0x382421),liner=mat(0x21191d);
function capsule(r,l,m,x,y,z,p){return mesh(new T.CapsuleGeometry(r,l,8,20),m,x,y,z,p)}
function oval(m,x,y,z,sx,sy,sz,p=player){const o=mesh(new T.SphereGeometry(1,32,24),m,x,y,z,p);o.scale.set(sx,sy,sz);return o}
function curve(points,r,m,p){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v))),24,r,8,false),m,0,0,0,p)}
const torso=mesh(new T.LatheGeometry([[.19,0],[.22,.10],[.16,.22],[.19,.38],[.25,.49],[.19,.57],[.09,.60]].map(v=>new T.Vector2(...v)),32),shirt,0,.86,0,player);torso.scale.z=.68;
oval(denim,0,.86,0,.235,.17,.16);capsule(.083,.10,skin,0,1.49,0,player);
const head=new T.Group();head.position.set(0,1.76,0);player.add(head);
const face=oval(skin,0,0,-.015,.247,.302,.229,head);
const pa=face.geometry.attributes.position;for(let i=0;i<pa.count;i++){const y=pa.getY(i);if(y<-.12)pa.setX(i,pa.getX(i)*(1+.24*y));}pa.needsUpdate=true;face.geometry.computeVertexNormals();
// Sculpted anime hair cap and tapered volumetric locks.
const hairBack=new T.Group();head.add(hairBack);
const hairBase=mat(0x17151e),hairMid=mat(0x24212d),hairShine=mat(0x393442);
function hairLock(points,width,depth,material,parent=head){
 const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)));
 const verts=[],indices=[],steps=24,sides=10;
 for(let j=0;j<=steps;j++){const t=j/steps,p=path.getPoint(t),dir=path.getTangent(t);const side=new T.Vector3(dir.y,-dir.x,0).normalize();if(side.lengthSq()<.01)side.set(1,0,0);
 const taper=Math.max(.018,Math.pow(Math.sin(Math.PI*(.18+.82*t)),.65));
 for(let k=0;k<sides;k++){const q=k/sides*Math.PI*2;verts.push(p.x+side.x*Math.cos(q)*width*taper,p.y+side.y*Math.cos(q)*width*taper,p.z+Math.sin(q)*depth*taper);}
 if(j<steps)for(let k=0;k<sides;k++){const u=j*sides+k,v=j*sides+(k+1)%sides;indices.push(u,v,u+sides,v,v+sides,u+sides);}
 }
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(verts,3));g.setIndex(indices);g.computeVertexNormals();return mesh(g,material,0,0,0,parent);
}
oval(hairBase,0,.095,.075,.282,.275,.245,head);
oval(hairBase,0,.205,-.025,.253,.14,.225,head);
oval(hairBase,0,-.34,.155,.265,.48,.15,hairBack);
for(let i=0;i<7;i++){const x=(i-3)*.071;hairLock([[x,.12,.19],[x*1.2,-.22,.24],[x*1.22,-.53,.20],[x*1.1+.035,-.91+(i%3)*.055,.12]],.075,.065,i%3===0?hairMid:hairBase,hairBack);}
for(const s of [-1,1]){hairLock([[s*.19,.20,-.02],[s*.275,-.05,-.025],[s*.265,-.38,-.045],[s*.21,-.66,-.085]],.095,.075,hairBase,hairBack);hairLock([[s*.22,.14,-.07],[s*.29,-.12,-.075],[s*.27,-.43,-.09],[s*.23,-.75,-.04]],.047,.036,hairMid,hairBack);}
for(const s of [-1,1]){
 oval(skin,s*.236,-.018,.015,.042,.065,.035,head);

 const e=oval(white,s*.098,.025,-.211,.075,.037,.025,head);e.rotation.z=s*.12;
 oval(eye,s*.096,.025,-.233,.036,.035,.014,head);oval(liner,s*.096,.025,-.245,.019,.027,.008,head);
 oval(white,s*.096-.011,.037,-.253,.009,.009,.004,head);
 curve([[s*.035,.035,-.224],[s*.095,.063,-.233],[s*.165,.045,-.205]],.009,liner,head);
 curve([[s*.038,.105,-.213],[s*.103,.123,-.217],[s*.169,.105,-.185]],.012,hair,head);
}
oval(skin,0,-.045,-.232,.031,.052,.042,head);
oval(mat(0x9b5750),0,-.139,-.213,.055,.014,.013,head);
curve([[-.047,-.139,-.219],[0,-.143,-.229],[.047,-.139,-.219]],.004,mat(0x704039),head);
// Broad overlapping bangs follow the forehead surface, not a flat ribbon.
for(let i=0;i<5;i++){const off=i*.034;hairLock([[.105+off*.35,.302,-.085],[.015+off,.254,-.196],[-.12+off*.55,.173,-.252],[-.25+off*.28,.015+off*.32,-.208]],.067,.035,i===2?hairMid:hairBase);}
hairLock([[.14,.29,-.09],[.21,.21,-.17],[.265,.08,-.17],[.277,-.12,-.10]],.074,.045,hairBase);
hairLock([[.105,.31,-.105],[.025,.273,-.227],[-.10,.20,-.277],[-.205,.10,-.239]],.012,.009,hairShine);
hairLock([[.16,.30,-.10],[.23,.20,-.19],[.267,.04,-.203]],.009,.008,hairShine);
for(const s of [-1,1]){const strap=box(.055,.42,.025,denim,s*.145,1.23,-.127,player);strap.rotation.z=s*.12;box(.065,.055,.032,gold,s*.145,1.18,-.145,player)}
const limbs=[];for(const s of [-1,1]){const leg=new T.Group();leg.position.set(s*.125,.85,0);player.add(leg);capsule(.105,.25,denim,0,-.18,0,leg);capsule(.075,.29,skin,0,-.53,0,leg);capsule(.085,.13,shoe,0,-.66,0,leg);oval(shoe,0,-.76,-.065,.11,.09,.19,leg);const arm=new T.Group();arm.position.set(s*.25,1.36,0);player.add(arm);capsule(.077,.21,skin,0,-.14,0,arm);capsule(.06,.20,skin,0,-.36,0,arm);oval(skin,0,-.50,0,.065,.09,.045,arm);arm.rotation.z=s*.12;limbs.push({leg,arm,s})}
let yaw=0,pitch=.22;const keys=new Set();
const canvas=renderer.domElement;let mouseLook=true,previousMouse=null;
canvas.addEventListener('pointerdown',e=>{if(e.button!==0||e.pointerType!=='mouse')return;mouseLook=true;previousMouse=null;try{canvas.requestPointerLock?.()?.catch?.(()=>{});}catch{}});
document.addEventListener('pointerlockchange',()=>{previousMouse=null;mouseLook=document.pointerLockElement===canvas;});
document.addEventListener('mousemove',e=>{
 const locked=document.pointerLockElement===canvas;
 const dx=locked?e.movementX:previousMouse?e.clientX-previousMouse.x:0;
 const dy=locked?e.movementY:previousMouse?e.clientY-previousMouse.y:0;
 previousMouse={x:e.clientX,y:e.clientY};
 if(!locked&&!mouseLook)return;
 yaw-=dx*.0025;pitch=T.MathUtils.clamp(pitch+dy*.002,-.65,1.25);
});
document.addEventListener('keydown',e=>{if(e.code==='Escape'){mouseLook=false;previousMouse=null;keys.clear();return;}if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','KeyV','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();keys.add(e.code)});
document.addEventListener('keyup',e=>keys.delete(e.code));window.addEventListener('blur',()=>{keys.clear();previousMouse=null;});
const obstacles=[];for(const z of [])for(const x of [-6.25,6.25])obstacles.push([x,z,3.05,.7]);for(const [x,z] of [[-5,-5],[5,-5],[-5,5],[5,5],[-5,24],[5,24]])obstacles.push([x,z,1,1]);for(const [x,z] of benchPositions)obstacles.push([x,z,.75,1.65]);for(let z=-30;z<=-30;z+=12)for(const x of [-7.65,7.65])obstacles.push([x,z,.95,.95]);function valid(x,z){if(parkMode)return Math.abs(x)<10&&z>190&&z<210;if(chapter)return Math.abs(x)<1.95&&z>97&&z<103.1&&!(x>.55&&z<100.1)&&!(x<-.7&&z<99.2);return Math.abs(x)<8.2&&z>-36.8&&z<-22.6&&!obstacles.some(([a,b,w,d])=>Math.abs(x-a)<w&&Math.abs(z-b)<d)}

// Chapter one: a playable memory in a small bedroom.
let chapter=false,accepted=false,phoneOpen=false;
const room=new T.Group();scene.add(room);room.visible=false;room.position.set(0,0,100);
const rm=(hex)=>new T.MeshStandardMaterial({color:hex,roughness:.85});
const blueWall=rm(0xb9cbd5),woodRoom=rm(0x967d65),linen=rm(0xaebdca),pillow=rm(0xd7e0e6),whiteRoom=rm(0xe4e8e8),darkRoom=rm(0x383d42);
const rb=(w,h,d,m,x,y,z)=>box(w,h,d,m,x,y,z,room);
rb(4.5,.18,6.8,woodRoom,0,-.09,0);
for(let i=0;i<12;i++)rb(.012,.008,6.8,darkRoom,-2.2+i*.4,.004,0);
rb(.15,4.5,6.8,blueWall,-2.25,2.25,0);rb(.15,4.5,6.8,blueWall,2.25,2.25,0);rb(4.5,.15,6.8,whiteRoom,0,4.5,0);rb(4.5,4.5,.15,blueWall,0,2.25,3.4);
rb(4.5,1.05,.15,blueWall,0,.525,-3.4);rb(4.5,1.95,.15,blueWall,0,3.525,-3.4);
rb(1.55,1.5,.15,blueWall,-1.48,1.8,-3.4);rb(1.05,1.5,.15,blueWall,1.73,1.8,-3.4);
const windowMat=new T.MeshBasicMaterial({color:0xc9edff});
rb(1.9,1.5,.08,windowMat,.2,1.8,-3.43);
for(const x of [-.77,1.17])rb(.09,1.65,.16,whiteRoom,x,1.8,-3.32);
for(const y of [1.02,1.95,2.58])rb(2.05,.09,.16,whiteRoom,.2,y,-3.32);
rb(2.15,.09,.32,whiteRoom,.2,1.0,-3.24);
rb(1.45,.38,3.05,woodRoom,1.35,.28,-1.52);rb(1.45,.18,3.05,pillow,1.35,.55,-1.52);
rb(1.45,.13,2.45,linen,1.35,.7,-1.24);rb(1.45,.85,.12,woodRoom,1.35,.52,-3.08);
const cushion=mesh(new T.SphereGeometry(1,20,12),pillow,1.35,.73,-2.64,room);cushion.scale.set(.58,.13,.32);
for(let j=0;j<9;j++){const fold=mesh(new T.SphereGeometry(1,12,8),linen,1.35,.765,-2.15+j*.24,room);fold.scale.set(.65,.025,.12);fold.rotation.y=Math.sin(j)*.16;}
rb(1.35,.09,2.05,woodRoom,-1.47,.94,-1.98);
for(const x of [-2.04,-.91])for(const z of [-2.88,-1.08])rb(.08,.9,.08,woodRoom,x,.45,z);
rb(.75,.68,.68,woodRoom,-1.7,.34,-.6);rb(.65,.08,.62,woodRoom,-1.7,.37,-.6);
rb(.5,.65,.5,darkRoom,-1.45,.33,-1.65);
rb(.22,.035,.22,whiteRoom,-1.9,1.01,-2.75);rb(.035,.32,.035,darkRoom,-1.9,1.17,-2.75);
mesh(new T.CylinderGeometry(.12,.21,.22,20),whiteRoom,-1.9,1.4,-2.75,room);
const roomLight=new T.PointLight(0xc2e5ff,13,12);roomLight.position.set(.2,2.5,-2.9);room.add(roomLight);
const pink=rm(0xe7b6bc),blackPhone=rm(0x181820);
const handset=new T.Group();room.add(handset);handset.position.set(-1.38,1.01,-1.45);
box(.18,.025,.33,pink,0,0,0,handset);box(.165,.006,.31,blackPhone,0,.016,0,handset);
const screenGlow=new T.MeshBasicMaterial({color:0x17171c});box(.145,.003,.26,screenGlow,0,.02,0,handset);
let notificationPending=false,ringAt=0,audioContext=null;
const pickup=document.createElement('button');pickup.textContent='E · Pick up phone';pickup.style.cssText='position:fixed;bottom:12%;left:50%;transform:translateX(-50%);display:none;z-index:8;padding:12px 22px;border:1px solid #ffffff88;border-radius:24px;background:#202331df;color:white;font:15px system-ui;cursor:pointer';document.body.append(pickup);
function unlockAudio(){try{const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return;if(!audioContext)audioContext=new AC();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});}catch{}}
window.addEventListener('pointerdown',unlockAudio);window.addEventListener('keydown',unlockAudio);
function notificationRing(){if(audioMuted||masterVolume*effectsVolume===0)return;if(!audioContext||audioContext.state!=='running')return;const start=audioContext.currentTime;[880,1174,1568].forEach((hz,i)=>{const o=audioContext.createOscillator(),g=audioContext.createGain(),t=start+i*.13;o.type='sine';o.frequency.value=hz;g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(Math.max(.001,.12*masterVolume*effectsVolume),t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.24);o.connect(g);g.connect(audioContext.destination);o.start(t);o.stop(t+.25);});}
function nearPhone(){return chapter&&Math.hypot(player.position.x+1.38,player.position.z-98.55)<1.65;}
function pickUpPhone(){if(!notificationPending||!nearPhone()||phoneOpen||accepted)return;notificationPending=false;pickup.style.display='none';handset.visible=false;openMemoryPhone();}
pickup.addEventListener('click',pickUpPhone);
document.addEventListener('keydown',e=>{if(e.code==='KeyE'&&!e.repeat)pickUpPhone();});
const phoneUI=document.createElement('div');phoneUI.style.cssText='position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(12,18,30,.36);z-index:10;font-family:system-ui,sans-serif;';
phoneUI.innerHTML='<div style="width:min(320px,84vw);height:min(600px,85vh);border:9px solid #e7b6bc;border-radius:38px;background:#f7f4f6;box-shadow:0 18px 80px #0008;display:flex;flex-direction:column;overflow:hidden;color:#23232a"><div style="padding:12px 18px;background:#fff;text-align:center;border-bottom:1px solid #ddd"><div style="width:80px;height:19px;background:#17171c;border-radius:20px;margin:0 auto 12px"></div><b>Piyush</b><div style="font-size:11px;color:#777">Messages</div></div><div id="memoryChat" style="flex:1;overflow:auto;padding:16px;display:flex;flex-direction:column;gap:10px"></div><div id="memoryActions" style="padding:14px;background:white"></div></div>';
document.body.append(phoneUI);
const chat=phoneUI.querySelector('#memoryChat'),actions=phoneUI.querySelector('#memoryActions');
function bubble(message,mine=false){const el=document.createElement('div');el.textContent=message;el.style.cssText='max-width:82%;padding:10px 13px;border-radius:17px;font-size:15px;line-height:1.4;align-self:'+(mine?'flex-end;background:#3478f6;color:white':'flex-start;background:#e5e5ea;color:#222');chat.append(el);chat.scrollTop=chat.scrollHeight;}
function openMemoryPhone(){if(phoneOpen)return;phoneOpen=true;keys.clear();document.exitPointerLock?.();phoneUI.style.display='flex';mouseLook=false;
 const messages=[['Hey, are you awake?',false],['Yeah, what happened?',true],['There is something I have wanted to tell you.',false],['I really like you. I want to be with you, through the little things and the big ones.',false],['Will you be my girlfriend?',false]];
 messages.forEach(([m,mine],i)=>setTimeout(()=>{bubble(m,mine);speakStory((mine?'Girl: ':'Piyush: ')+m);if(i===messages.length-1){
 const choice=(label,bg,color)=>{const button=document.createElement('button');button.textContent=label;button.style.cssText='flex:1;padding:13px;border:0;border-radius:18px;background:'+bg+';color:'+color+';font-size:16px;cursor:pointer';return button;};
 const row=document.createElement('div');row.style.cssText='display:flex;gap:10px';const yes=choice('Yes ❤️','#3478f6','white'),no=choice('No','#e5e5ea','#333');row.append(yes,no);actions.append(row);
 yes.onclick=()=>{if(accepted)return;accepted=true;bubble('Yes ❤️',true);row.remove();try{localStorage.setItem('elsewhereProposal','yes')}catch{};setTimeout(()=>bubble('You just made me so happy ❤️'),500);setTimeout(startHappyMemory,1500);};
 no.onclick=()=>{if(accepted)return;accepted=true;bubble('No',true);row.remove();try{localStorage.setItem('elsewhereProposal','no')}catch{};startSadMemory();};
 }},650+i*1550));
}
let sadMemory=false,cryStart=0;
const tears=[];const tearMaterial=new T.MeshBasicMaterial({color:0xb6dcff,transparent:true,opacity:.8});
for(const side of [-1,1]){const track=mesh(new T.CapsuleGeometry(.009,.085,4,8),tearMaterial,side*.105,-.095,-.216,head);track.visible=false;tears.push({track,side});}
const sadMouth=curve([[-.047,-.172,-.209],[0,-.148,-.218],[.047,-.172,-.209]],.008,liner,head);sadMouth.visible=false;
const sadBrows=[];for(const s of [-1,1]){const brow=curve([[s*.045,.108,-.211],[s*.105,.075,-.225],[s*.16,.065,-.19]],.009,liner,head);brow.visible=false;sadBrows.push(brow);}
let parkMode=false,celebrating=false,sadPhase=0,parentsArguing=false,momSpeaking=false,argumentBeat=0,argumentAt=0;
const park=new T.Group();park.position.set(0,0,200);park.visible=false;scene.add(park);
const grass=rm(0x61783b),pathMat=rm(0x94877a),bark=rm(0x594735),leaf=rm(0x465b2e);
const pb=(w,h,d,m,x,y,z)=>box(w,h,d,m,x,y,z,park);
let seedPark=42;const randPark=()=>{seedPark=(seedPark*1664525+1013904223)>>>0;return seedPark/4294967296;};
pb(42,.2,40,grass,0,-.13,0);
const lake=new T.Mesh(new T.CircleGeometry(1,96),new T.MeshStandardMaterial({color:0x667c69,roughness:.24,metalness:.45}));lake.rotation.x=-Math.PI/2;lake.scale.set(13,7,1);lake.position.set(0,.006,-9);park.add(lake);
const pathPoints=[];for(let i=0;i<=50;i++){const x=-19+i*.76;pathPoints.push(new T.Vector3(x,.035,2.5+Math.sin(x*.19)*1.7));}
const pathCurve=new T.CatmullRomCurve3(pathPoints);const verts=[],idx=[];for(let i=0;i<=100;i++){const p=pathCurve.getPoint(i/100),v=pathCurve.getTangent(i/100);for(const s of [-1,1])verts.push(p.x-v.z*s*1.15,p.y,p.z+v.x*s*1.15);if(i<100){const k=i*2;idx.push(k,k+2,k+1,k+1,k+2,k+3);}}const pathGeo=new T.BufferGeometry();pathGeo.setAttribute('position',new T.Float32BufferAttribute(verts,3));pathGeo.setIndex(idx);pathGeo.computeVertexNormals();pathMat.side=T.DoubleSide;park.add(new T.Mesh(pathGeo,pathMat));
const leaves=[0x354b26,0x536c32,0x68783a,0x7b8240,0x9a8846].map(rm);
function tree(x,z,size){const trunk=mesh(new T.CylinderGeometry(.22*size,.48*size,4.1*size,12),bark,x,2.05*size,z,park);trunk.rotation.z=.08;for(let j=0;j<5;j++){const ang=j*2.4,dx=Math.cos(ang)*1.5*size,dz=Math.sin(ang)*1.5*size;const p=new T.Vector3(x,2.4*size,z),q=new T.Vector3(x+dx,4.5*size,z+dz);const branch=mesh(new T.CylinderGeometry(.07*size,.16*size,p.distanceTo(q),8),bark,0,0,0,park);branch.position.copy(p).add(q).multiplyScalar(.5);branch.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize());for(let k=0;k<4;k++){const crown=mesh(new T.IcosahedronGeometry(1,2),leaves[(j+k)%5],x+dx+(randPark()-.5)*2*size,(4.4+randPark()*1.4)*size,z+dz+(randPark()-.5)*2*size,park);crown.scale.set(1.55*size,1.05*size,1.4*size);}}}
tree(-4,1,1.45);tree(5,3,1.2);for(let i=0;i<23;i++){const x=-19+randPark()*38,z=i%2?-17-randPark()*2:6+randPark()*11;tree(x,z,.65+randPark()*.55);}
const greenBench=rm(0x3c5d4b),iron=rm(0x343b35);
function bench(x,z){for(let j=0;j<4;j++)pb(2.25,.065,.13,greenBench,x,.56,z-.24+j*.14);for(let j=0;j<3;j++)pb(2.25,.12,.065,greenBench,x,.83+j*.13,z+.31);for(const dx of [-.88,.88]){pb(.09,.55,.09,iron,x+dx,.27,z-.21);pb(.09,1.05,.09,iron,x+dx,.52,z+.31);pb(.09,.08,.62,iron,x+dx,.79,z);}}
bench(0,0);bench(-8,3);bench(8,3);
for(const x of [-7,6,13]){const z=3.9;mesh(new T.CylinderGeometry(.045,.09,2.8,10),iron,x,1.4,z,park);mesh(new T.CylinderGeometry(.16,.22,.35,4),rm(0xf0d9a0),x,2.85,z,park);mesh(new T.ConeGeometry(.28,.22,4),iron,x,3.13,z,park);}
const fallen=rm(0xa48a46);const leafGeo=new T.CircleGeometry(.045,5);const scatter=new T.InstancedMesh(leafGeo,fallen,450);const dummy=new T.Object3D();for(let i=0;i<450;i++){dummy.position.set((randPark()-.5)*36,.045,randPark()*12);dummy.rotation.set(-Math.PI/2,0,randPark()*6.28);dummy.updateMatrix();scatter.setMatrixAt(i,dummy.matrix);}park.add(scatter);
const ripMat=new T.MeshBasicMaterial({color:0xc7bb8d,transparent:true,opacity:.25});for(let i=0;i<45;i++){const x=(randPark()-.5)*20,z=-9+(randPark()-.5)*9;pb(.3+randPark()*1.1,.004,.025,ripMat,x,.019,z);}
function npc(parent,x,y,z,tone,top,female=false){const g=new T.Group();parent.add(g);g.position.set(x,y,z);const sk=rm(tone),cl=rm(top),tr=rm(0x343943),hr=rm(0x201c20);
 const ell=(m,x,y,z,a,b,d)=>{const o=mesh(new T.SphereGeometry(1,16,12),m,x,y,z,g);o.scale.set(a,b,d);return o;};
 ell(cl,0,1.14,0,.24,.37,.16);ell(sk,0,1.73,0,.22,.27,.21);ell(hr,0,1.88,.045,.235,.15,.22);if(female)ell(hr,0,1.55,.14,.23,.34,.12);
 for(const s of [-1,1]){ell(tr,s*.12,.45,0,.105,.43,.11);ell(darkRoom,s*.12,.08,-.07,.12,.09,.19);ell(darkRoom,s*.08,1.75,-.196,.025,.035,.014);}
 const arms=[];for(const s of [-1,1]){const arm=new T.Group();g.add(arm);arm.position.set(s*.25,1.37,0);capsule(.075,.35,sk,0,-.22,0,arm);arms.push(arm);}
 g.userData.arms=arms;return g;}
const piyush=new T.Group();park.add(piyush);piyush.position.set(.55,-.29,0);
const boySkin=rm(0xc49b83),boyHair=rm(0x211f24),boyHairHi=rm(0x343139),boyShirt=rm(0xc4d0d5),boyJacket=rm(0x71838e),boyTie=rm(0x28364e),boyPants=rm(0x333a42);
function be(m,x,y,z,a,b,d){const o=mesh(new T.SphereGeometry(1,24,16),m,x,y,z,piyush);o.scale.set(a,b,d);return o;}
be(boyJacket,0,1.17,0,.26,.36,.16);be(boyShirt,0,1.24,-.12,.13,.28,.055);be(boySkin,0,1.49,0,.09,.13,.09);
be(boySkin,0,1.76,0,.205,.25,.18);be(boySkin,0,1.64,-.035,.165,.135,.15);be(boySkin,0,1.735,-.184,.039,.066,.047);const boyMouth=be(rm(0x94665e),0,1.645,-.169,.058,.012,.012);boyMouth.visible=false;const smilePts=[new T.Vector3(-.061,1.658,-.178),new T.Vector3(-.032,1.638,-.19),new T.Vector3(0,1.634,-.194),new T.Vector3(.032,1.638,-.19),new T.Vector3(.061,1.658,-.178)];mesh(new T.TubeGeometry(new T.CatmullRomCurve3(smilePts),16,.008,8,false),rm(0x794b46),0,0,0,piyush);
const boyArms=[],boyLegs=[];for(const s of [-1,1]){be(boySkin,s*.205,1.76,0,.044,.077,.04);be(rm(0xe8e4dc),s*.081,1.79,-.163,.058,.025,.025);be(rm(0x594e3a),s*.081,1.79,-.185,.023,.024,.012);be(boyHair,s*.081,1.79,-.195,.011,.015,.007);const brow=be(boyHair,s*.082,1.842,-.17,.064,.014,.016);brow.rotation.z=s*.12;
const thigh=be(boyPants,s*.12,.85,-.19,.105,.11,.25),shin=be(boyPants,s*.12,.57,-.39,.09,.28,.095),foot=be(darkRoom,s*.12,.34,-.46,.115,.08,.18);boyLegs.push({thigh,shin,foot,s});const armGroup=new T.Group();piyush.add(armGroup);armGroup.position.set(s*.25,1.37,0);const upper=be(boyJacket,s*.25,1.1,-.02,.085,.22,.09),hand=be(boySkin,s*.18,.93,-.22,.075,.07,.12);for(const o of [upper,hand]){piyush.remove(o);o.position.sub(armGroup.position);armGroup.add(o);}boyArms.push({arm:armGroup,s});}
be(boyHair,0,1.94,.025,.23,.15,.2);for(let i=0;i<19;i++){const x=(i%7-3)*.06,y=1.94+Math.floor(i/7)*.035,z=-.12+Math.sin(i*1.8)*.05;const curl=be(i%3?boyHair:boyHairHi,x,y,z,.085,.08,.09);curl.rotation.z=Math.sin(i)*.65;}
const tie=be(boyTie,0,1.21,-.18,.042,.22,.018);for(let i=0;i<4;i++){const stripe=be(boyShirt,0,1.08+i*.075,-.199,.035,.009,.005);stripe.rotation.z=.35;}
const hp=rm(0x292b32),hpAccent=rm(0x69414e);const band=mesh(new T.TorusGeometry(.235,.023,8,40,Math.PI),hp,0,1.81,.025,piyush);for(const s of [-1,1]){be(hp,s*.222,1.77,.015,.065,.11,.09);be(hpAccent,s*.26,1.77,.015,.025,.082,.067);}
const dad=npc(room,-.65,0,.8,0xf1d4bf,0xeee9df),mom=npc(room,-.95,0,1.65,0x67402d,0x864f76,true);dad.visible=mom.visible=false;dad.rotation.y=-Math.PI/2;mom.rotation.y=-Math.PI/2;
const meal=new T.Group();room.add(meal);meal.position.set(-1.4,1.015,-2.15);meal.visible=false;mesh(new T.CylinderGeometry(.22,.22,.025,24),whiteRoom,0,0,0,meal);mesh(new T.SphereGeometry(.13,12,8),rm(0xe3c48a),0,.045,0,meal).scale.y=.25;mesh(new T.SphereGeometry(.065,10,8),rm(0x77904a),.11,.035,.07,meal);
const returnBtn=document.createElement('button');returnBtn.textContent='Return to museum';returnBtn.style.cssText='display:none;position:fixed;bottom:7%;left:50%;transform:translateX(-50%);z-index:15;background:#252431;color:white;border:1px solid #aaa;border-radius:22px;padding:13px 22px;cursor:pointer';document.body.append(returnBtn);returnBtn.onclick=()=>location.reload();
const dialogue=document.createElement('div');dialogue.style.cssText='display:none;position:fixed;bottom:18%;left:50%;transform:translateX(-50%);max-width:85vw;color:white;background:#15151bc9;padding:12px 18px;border-radius:12px;font:16px system-ui;text-align:center;z-index:8';document.body.append(dialogue);
function captionLine(s){dialogue.textContent=s;dialogue.style.display=s?'block':'none';}
let callMode=false,callStart=0,callLine=-1;
let storyAudioEnabled=false,storyVoice=null,storyQueue=[],storyBusy=false;
let masterVolume=1,musicVolume=.35,voiceVolume=1,effectsVolume=1,audioMuted=false;
const settings=document.createElement('div');settings.style.cssText='position:fixed;top:12px;right:12px;z-index:60;font:14px system-ui;color:#eee;text-align:left';
settings.innerHTML='<button id="settingsToggle" aria-label="Settings" aria-expanded="false" style="float:right;background:#252431e8;color:white;border:1px solid #aaa;border-radius:20px;padding:10px 16px;cursor:pointer">⚙ Settings</button><section id="settingsPanel" hidden style="clear:both;margin-top:8px;width:min(280px,85vw);max-height:80vh;overflow:auto;background:#191923f5;border:1px solid #666;border-radius:14px;padding:16px;box-shadow:0 12px 40px #0008"><strong>Audio</strong><div id="audioSliders"></div><label style="display:block;margin:12px 0"><input id="muteGame" type="checkbox"> Mute all sound</label><button id="soundTest" style="background:#444353;color:white;border:0;border-radius:8px;padding:8px 12px;cursor:pointer">Enable / test voices</button><div id="musicStatus" style="font-size:12px;color:#aaa;margin-top:8px">Soundtrack starts with your choice</div><hr style="border:0;border-top:1px solid #555;margin:16px 0"><strong>Keyboard controls</strong><div id="keyGuide" style="display:grid;grid-template-columns:auto 1fr;gap:9px 12px;margin-top:12px"></div></section>';document.body.append(settings);
const soundButton=settings.querySelector('#soundTest'),settingsPanel=settings.querySelector('#settingsPanel'),settingsToggle=settings.querySelector('#settingsToggle');
const controls=[['W A S D','Move'],['Mouse','Look around'],['Shift','Sprint'],['Space','Jump'],['E','Pick up phone'],['H','Hug'],['K','Kiss'],['Enter','Next scene'],['V','Front camera'],['Esc','Release mouse / close settings']];
for(const [key,desc] of controls){const k=document.createElement('kbd'),v=document.createElement('span');k.textContent=key;k.style.cssText='color:#fff;background:#393844;border-radius:4px;padding:3px 5px';v.textContent=desc;settings.querySelector('#keyGuide').append(k,v);}
function applyAudio(){syncYT();soundtrack.volume=audioMuted?0:masterVolume*musicVolume;if(storyVoice)storyVoice.volume=audioMuted?0:masterVolume*voiceVolume;if(audioMuted){storyQueue=[];window.speechSynthesis?.cancel();storyBusy=false;}}
for(const [label,initial,set] of [['Master',100,v=>masterVolume=v],['Music',35,v=>musicVolume=v],['Dialogue',100,v=>voiceVolume=v],['Effects',100,v=>effectsVolume=v]]){const row=document.createElement('label');row.style.cssText='display:block;margin-top:10px';const title=document.createElement('div'),slider=document.createElement('input');title.textContent=label+' · '+initial+'%';slider.type='range';slider.min=0;slider.max=100;slider.value=initial;slider.style.width='100%';slider.oninput=()=>{set(Number(slider.value)/100);title.textContent=label+' · '+slider.value+'%';applyAudio();};row.append(title,slider);settings.querySelector('#audioSliders').append(row);}
settings.querySelector('#muteGame').onchange=e=>{audioMuted=e.target.checked;applyAudio();};
settings.addEventListener('pointerdown',e=>e.stopPropagation());settings.addEventListener('click',e=>e.stopPropagation());settings.addEventListener('keydown',e=>{if(e.code!=='Escape')e.stopPropagation();});
function closeSettings(){settingsPanel.hidden=true;settingsToggle.setAttribute('aria-expanded','false');}
settingsToggle.onclick=()=>{if(!settingsPanel.hidden){closeSettings();return;}document.exitPointerLock?.();keys.clear();settingsPanel.hidden=false;settingsToggle.setAttribute('aria-expanded','true');};
document.addEventListener('keydown',e=>{if(e.code==='Escape')closeSettings();});
function pumpStory(){if(audioMuted||!storyAudioEnabled||storyBusy||!storyQueue.length||!window.speechSynthesis)return;const {line,angry}=storyQueue.shift(),who=line.split(':')[0],female=who==='Girl'||who==='Mom';const u=new SpeechSynthesisUtterance(line.replace(/^[^:]+:\s*/,''));const voices=speechSynthesis.getVoices(),english=voices.filter(v=>/^en/i.test(v.lang));const voice=english.find(v=>female?/female|zira|samantha|heera/i.test(v.name):/male|david|daniel|ravi/i.test(v.name)&&!/female/i.test(v.name))||english[0]||voices[0];if(voice){u.voice=voice;u.lang=voice.lang;}else u.lang='en-US';u.pitch=female?(angry?1.5:1.18):(angry?.8:.9);u.rate=angry?1.24:1;u.volume=masterVolume*voiceVolume;storyBusy=true;storyVoice=u;let done=false;const finish=()=>{if(done)return;done=true;storyBusy=false;storyVoice=null;setTimeout(pumpStory,80);};u.onend=finish;u.onerror=e=>{console.warn('Story voice:',e.error);soundButton.textContent='Retry sound';soundButton.style.display='block';finish();};speechSynthesis.resume();speechSynthesis.speak(u);}
function speakStory(line,angry=false){if(audioMuted)return;storyQueue.push({line,angry});if(storyQueue.length>8)storyQueue.shift();pumpStory();}
soundButton.addEventListener('click',e=>{e.stopPropagation();unlockAudio();if(!window.speechSynthesis){soundButton.textContent='Speech unavailable';return;}speechSynthesis.cancel();speechSynthesis.resume();storyBusy=false;storyQueue=[];storyAudioEnabled=true;soundButton.textContent='Test sound';speakStory('Narrator: Sound is enabled.');});
if(window.speechSynthesis){speechSynthesis.getVoices();speechSynthesis.addEventListener('voiceschanged',()=>{speechSynthesis.getVoices();pumpStory();});}
const callLines=[[0,'Piyush: Hey! I missed you today.'],[4,'Girl: I missed you too. How was your day?'],[9,'Piyush: Better now that I get to see you.'],[14,'Girl: You always make me smile.'],[19,'Piyush: Stay on the call a little longer?'],[24,'Girl: Of course.']];
const callUI=document.createElement('div');callUI.style.cssText='display:none;position:fixed;inset:0;z-index:11;background:#101319;align-items:center;justify-content:center';callUI.innerHTML='<div style="width:min(850px,94vw);padding:12px 12px 22px;background:#25272c;border:2px solid #42454a;border-radius:15px;box-shadow:0 24px 80px #000"><div style="position:relative;aspect-ratio:16/10;background:#283c4c;overflow:hidden;border-radius:6px"><canvas id="callMain" width="720" height="450" style="width:100%;height:100%;object-fit:cover"></canvas><canvas id="callSmall" width="240" height="160" style="position:absolute;top:12px;left:12px;width:29%;border-radius:8px;border:1px solid #ffffff55"></canvas><div style="position:absolute;bottom:12px;left:16px;color:white;font:14px system-ui;text-shadow:0 1px 4px black">Piyush · Video call</div><div style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);background:#b94048;color:white;border-radius:24px;padding:8px 20px;font:13px system-ui">●</div></div><div style="height:5px;width:30%;background:#555;margin:12px auto 0;border-radius:5px"></div></div>';document.body.append(callUI);
const mainCanvas=callUI.querySelector('#callMain'),smallCanvas=callUI.querySelector('#callSmall');
const callCam=new T.PerspectiveCamera(36,1.6,.05,30);
function startVideoCall(){if(callMode)return;callMode=true;captionLine('');const flash=document.createElement('div');flash.style.cssText='position:fixed;inset:0;background:white;z-index:35;opacity:0;transition:opacity .45s';document.body.append(flash);requestAnimationFrame(()=>flash.style.opacity=1);setTimeout(()=>{callUI.style.display='flex';dialogue.style.zIndex='14';dialogue.style.bottom='8%';returnBtn.style.display='none';callStart=performance.now();callLine=-1;flash.style.opacity=0;setTimeout(()=>flash.remove(),500);},550);}
function renderVideoCall(now){if(!callStart)return;const d=(now-callStart)/1000;let line=-1;for(let i=0;i<callLines.length;i++)if(d>=callLines[i][0]&&d<29)line=i;if(line!==callLine){callLine=line;captionLine(line<0?'':callLines[line][1]);if(line>=0)speakStory(callLines[line][1]);}if(d>29)captionLine('');
const bg=scene.background,fg=scene.fog;scene.fog=null;scene.background=new T.Color(0x344b60);const oldPark=park.visible;park.visible=true;const oldP=player.position.clone(),oldB=piyush.position.clone(),oldR=player.rotation.clone(),oldBR=piyush.rotation.clone();player.position.set(0,0,300);player.rotation.set(0,0,0);piyush.position.set(0,0,110);piyush.rotation.set(0,0,0);head.rotation.set(.025*Math.sin(d*2),.045*Math.sin(d),0);boyMouth.visible=line>=0&&line%2===0&&Math.sin(d*15)>0;
for(const [canvas,z,y] of [[mainCanvas,300,1.55],[smallCanvas,310,1.58]]){callCam.aspect=canvas.width/canvas.height;callCam.updateProjectionMatrix();callCam.position.set(0,y,z-1.65);callCam.lookAt(0,y,z);if(z===310){const gesture=actionAt<0?0:Math.max(0,Math.min(1,(now-actionAt)/400,(3000-now+actionAt)/400));piyush.rotation.y=.08*Math.sin(d*1.7);piyush.rotation.z=.025*Math.sin(d*2);for(const {arm,s} of boyArms)arm.rotation.x=.12*Math.sin(d*2+s)-(actionKind==='hug'?1.1:.55)*gesture;}renderer.render(scene,callCam);canvas.getContext('2d').drawImage(renderer.domElement,0,0,canvas.width,canvas.height);}player.position.copy(oldP);piyush.position.copy(oldB);player.rotation.copy(oldR);piyush.rotation.copy(oldBR);park.visible=oldPark;scene.background=bg;scene.fog=fg;}
let bedDate=false,actionAt=-1,actionKind='',bedStart=0,bedLine=-1;
const dateControls=document.createElement('div');dateControls.style.cssText='display:none;position:fixed;bottom:5%;left:50%;transform:translateX(-50%);gap:8px;z-index:18';document.body.append(dateControls);
for(const [label,kind] of [['Hug','hug'],['Kiss','kiss'],['Enter · Next','next']]){const b=document.createElement('button');b.textContent=label;b.style.cssText='background:#252431;color:white;border:1px solid #aaa;border-radius:20px;padding:10px 16px;cursor:pointer';b.onclick=()=>dateAction(kind);dateControls.append(b);}
function dateAction(kind){if(kind==='next'){if(bedDate)return;if(callMode){startBedDate();}else if(parkMode)startVideoCall();return;}if(!parkMode&&!bedDate&&!callMode)return;actionKind=kind;actionAt=performance.now();if(callMode){captionLine(kind==='kiss'?'Girl: Sending you a kiss.':'Girl: Wish I could hug you right now.');speakStory(kind==='kiss'?'Girl: Sending you a kiss.':'Girl: Wish I could hug you right now.');}}
document.addEventListener('keydown',e=>{if(!e.repeat&&(parkMode||callMode||bedDate)){const action={Enter:'next',KeyH:'hug',KeyK:'kiss'}[e.code];if(action){e.preventDefault();dateAction(action);}}});
const dateRoom=new T.Group();scene.add(dateRoom);dateRoom.position.set(0,0,400);dateRoom.visible=false;
const db=(w,h,d,m,x,y,z)=>box(w,h,d,m,x,y,z,dateRoom);
db(7,.2,7,woodRoom,0,-.1,0);db(7,3.5,.15,rm(0xb7a79a),0,1.75,-3.4);db(.15,3.5,7,rm(0xb7a79a),-3.4,1.75,0);db(2.8,.4,3.1,woodRoom,0,.2,0);db(2.8,.22,3.1,pillow,0,.51,0);db(2.8,.7,.14,woodRoom,0,.7,-1.55);
for(const x of [-.65,.65]){const o=mesh(new T.SphereGeometry(1,24,16),whiteRoom,x,.68,-1.03,dateRoom);o.scale.set(.55,.13,.37);}
const cover=db(2.8,.18,1.35,rm(0xe4d9c7),0,.72,.85);for(let j=0;j<8;j++){const o=mesh(new T.SphereGeometry(1,16,10),cover.material,0,.82,.25+j*.16,dateRoom);o.scale.set(1.35,.035,.12);}
const lamp=new T.PointLight(0xffc58b,15,10);lamp.position.set(-2,2,-1);dateRoom.add(lamp);
const bedLines=[[0,'Girl: I like being here with you.'],[5,'Piyush: Me too. Just us and a quiet night.'],[10,'Girl: Good night.'],[15,'Piyush: Good night.']];
function startBedDate(){if(bedDate)return;callMode=false;callStart=0;callUI.style.display='none';parkMode=false;bedDate=true;bedStart=performance.now();park.visible=false;dateRoom.visible=true;scene.fog=null;scene.background.setHex(0x4c4140);player.position.set(-.57,.82,400.72);player.rotation.set(-Math.PI/2,0,0);head.rotation.set(0,0,0);for(const {leg,arm} of limbs){leg.rotation.x=0;for(const child of leg.children)if(child.isGroup)child.rotation.x=0;arm.rotation.set(0,0,0);}scene.add(piyush);piyush.position.set(.57,.82,400.72);piyush.rotation.set(-Math.PI/2,0,0);for(const {thigh,shin,foot,s} of boyLegs){thigh.position.set(s*.12,.68,0);thigh.scale.set(.105,.23,.105);shin.position.set(s*.13,.29,0);shin.scale.set(.09,.22,.095);foot.position.set(s*.13,.08,-.035);foot.scale.set(.105,.09,.13);};dateControls.style.display='none';dateControls.lastElementChild.style.display='none';dialogue.style.bottom='15%';returnBtn.style.display='none';actionAt=-1;}
function animateBedDate(now,dt){const d=(now-bedStart)/1000;let line=-1;for(let i=0;i<bedLines.length;i++)if(d>=bedLines[i][0]&&d<20)line=i;if(line!==bedLine){bedLine=line;captionLine(line<0?'':bedLines[line][1]);if(line>=0)speakStory(bedLines[line][1]);}const t=(now-actionAt)/1000,smooth=v=>{v=T.MathUtils.clamp(v,0,1);return v*v*(3-2*v);},k=actionAt<0?0:smooth(t/.85)*(1-smooth((t-3.2)/1.1)),hug=actionKind==='hug'?k:0,kiss=actionKind==='kiss'?k:0;
player.position.set(-.57+.23*hug+.28*kiss,.82,400.72);piyush.position.set(.57-.23*hug-.28*kiss,.82,400.72);
player.rotation.set(-Math.PI/2,-.65*hug-.95*kiss,0,'XYZ');piyush.rotation.set(-Math.PI/2,.65*hug+.95*kiss,0,'XYZ');
head.rotation.set(.04*kiss,-.18*kiss,.08*kiss);for(const {leg,arm,s} of limbs){leg.rotation.set(.035,0,s*.055);arm.rotation.set(s===1?-.15-.35*hug:0,0,s===1?.45+1.1*hug+.25*kiss:-.35);}
for(const {arm,s} of boyArms){arm.rotation.set(s===-1?-.15-.55*hug:0,0,s===-1?-.38-1.05*hug-.2*kiss:.32);}
player.position.y+=.008*Math.sin(d*2);piyush.position.y+=.008*Math.sin(d*2+.6);
}
let dateStart=0,dateLine=-1;const dateLines=[[0,'Piyush: I’m really happy we’re here together.'],[4,'Girl: Me too. I wish we could stay here a little longer.'],[8,'Piyush: I love spending time with you.'],[12,'Piyush: Can I kiss you?'],[15,'Girl: Yes.']];
const soundtrack=new Audio();let ytPlayer=null,ytBranch=null,ytReady=false;
const musicDock=document.createElement('div');musicDock.style.cssText='display:none;position:fixed;right:12px;bottom:12px;z-index:45;background:#191923;color:white;border-radius:8px;padding:5px;font:12px system-ui';musicDock.innerHTML='<div id="herlifeYT"></div><button id="musicPlay" style="width:100%;padding:5px;background:#393844;color:white;border:0;cursor:pointer">Play / resume soundtrack</button>';document.body.append(musicDock);
const ytIds={yes:'pyGU-UudvrM',no:'HAuIzRBKPE0'};
function syncYT(){if(ytReady&&ytPlayer){ytPlayer.setVolume(Math.round(masterVolume*musicVolume*100));if(audioMuted)ytPlayer.mute();else ytPlayer.unMute();}}
function loadBranchVideo(){if(!ytBranch||!ytReady)return;syncYT();ytPlayer.loadVideoById(ytIds[ytBranch]);}
window.onYouTubeIframeAPIReady=()=>{ytPlayer=new YT.Player('herlifeYT',{width:240,height:200,playerVars:{playsinline:1,controls:1,rel:0},events:{onReady:()=>{ytReady=true;loadBranchVideo();},onStateChange:e=>{if(e.data===1)settings.querySelector('#musicStatus').textContent='Soundtrack playing';if(e.data===0&&ytBranch){ytPlayer.seekTo(0);ytPlayer.playVideo();}},onError:()=>{settings.querySelector('#musicStatus').textContent='YouTube playback unavailable';},onAutoplayBlocked:()=>{settings.querySelector('#musicStatus').textContent='Click Play on the video';}}});};
const ytScript=document.createElement('script');ytScript.src='https://www.youtube.com/iframe_api';document.head.append(ytScript);
musicDock.querySelector('#musicPlay').onclick=()=>{if(ytReady){syncYT();ytPlayer.playVideo();}};
musicDock.addEventListener('click',e=>e.stopPropagation());musicDock.addEventListener('pointerdown',e=>e.stopPropagation());
function playBranchMusic(branch){ytBranch=branch;musicDock.style.display='block';settings.querySelector('#musicStatus').textContent='Loading YouTube soundtrack…';loadBranchVideo();}
function stopBranchMusic(){ytBranch=null;if(ytReady)ytPlayer.stopVideo();musicDock.style.display='none';}

function startHappyMemory(){playBranchMusic('yes');phoneUI.style.display='none';phoneOpen=false;handset.visible=true;celebrating=true;vy=3.8;keys.clear();setTimeout(()=>{vy=3.8;},800);setTimeout(()=>{const flash=document.createElement('div');flash.style.cssText='position:fixed;inset:0;background:white;color:#534b50;display:grid;place-items:center;font:italic 24px Georgia;z-index:30;opacity:0;transition:opacity .7s';document.body.append(flash);requestAnimationFrame(()=>flash.style.opacity=1);setTimeout(()=>{flash.textContent='Some months later…';celebrating=false;parkMode=true;dateStart=performance.now()+2200;dateLine=-1;room.visible=false;park.visible=true;player.position.set(-.55,-.29,200);player.rotation.set(0,0,0);for(const {leg,arm,s} of limbs){const knee=new T.Group();knee.position.y=-.36;leg.add(knee);for(const child of [...leg.children]){if(child!==knee&&child.position.y<-.35){leg.remove(child);child.position.y+=.36;knee.add(child);}}leg.rotation.x=Math.PI/2;knee.rotation.x=-Math.PI/2;arm.rotation.x=-.65;arm.rotation.z=s*.08;}camera.position.set(0,2.8,204);yaw=0;pitch=.2;scene.background.setHex(0xe9cfa0);scene.fog=new T.FogExp2(0xe9cfa0,.018);hemi.color.setHex(0xffe8c5);hemi.intensity=1.25;sun.color.setHex(0xffc27c);sun.position.set(-9,7,188);sun.target.position.set(0,0,200);sun.intensity=2.1;renderer.toneMappingExposure=1.05;},800);setTimeout(()=>{flash.style.opacity=0;setTimeout(()=>flash.remove(),750);returnBtn.style.display='none';dateControls.style.display='none';},3000);},1650);}
function startSadMemory(){playBranchMusic('no');
 const transition=document.createElement('div');transition.style.cssText='position:fixed;inset:0;background:#101116;color:#c6c5ca;display:grid;place-items:center;font:italic 22px Georgia;z-index:30;opacity:0;transition:opacity 1.2s';transition.textContent='Several months later…';document.body.append(transition);requestAnimationFrame(()=>transition.style.opacity=1);

 setTimeout(()=>{phoneUI.style.display='none';phoneOpen=false;handset.visible=true;screenGlow.color.setHex(0x17171c);sadMemory=true;cryStart=performance.now();keys.clear();mouseLook=false;
 player.position.set(.88,-.04,99.55);player.rotation.y=Math.PI/2;head.rotation.x=.26;for(const {leg,arm,s} of limbs){const knee=new T.Group();knee.position.y=-.36;leg.add(knee);for(const child of [...leg.children]){if(child!==knee&&child.position.y<-.35){leg.remove(child);child.position.y+=.36;knee.add(child);}}leg.rotation.x=Math.PI/2;knee.rotation.x=-Math.PI/2;arm.rotation.x=.68;arm.rotation.z=-s*.17;}
 for(const {track} of tears)track.visible=true;sadMouth.visible=true;for(const brow of sadBrows)brow.visible=true;
 scene.background.setHex(0x343944);blueWall.color.setHex(0x777c83);woodRoom.color.setHex(0x655f5b);linen.color.setHex(0x777c87);windowMat.color.setHex(0x626e80);roomLight.intensity=2;hemi.intensity=.6;sun.intensity=.35;renderer.toneMappingExposure=.76;meal.visible=true;dad.visible=mom.visible=true;player.visible=true;player.position.set(.12,0,99.25);player.rotation.set(0,Math.PI-.25,0);head.rotation.x=.22;for(const {leg,arm,s} of limbs){leg.rotation.x=0;for(const child of leg.children)if(child.isGroup)child.rotation.x=0;arm.rotation.x=-.48;arm.rotation.z=-s*.12;}sadPhase=4;parentsArguing=true;dad.position.set(-.85,0,.35);mom.position.set(.85,0,.35);dad.rotation.y=-Math.PI/2;mom.rotation.y=Math.PI/2;roomLight.intensity=5;const lines=[[2200,'Dad: Why are you still in bed?',false],[5200,'Mom: Your food is still untouched!',true],[8500,'Dad: Stop shouting at her!',false],[11800,'Mom: You never listen to me either!',true],[15000,'Dad: Enough! You never let me finish!',false],[18300,'Mom: Then stop blaming everyone!',true]];
 function argue(line,isMom){momSpeaking=isMom;argumentBeat++;argumentAt=performance.now();captionLine(line);if(parentsArguing&&!isMom&&audioContext?.state==='running'){const t=audioContext.currentTime,o=audioContext.createOscillator(),g=audioContext.createGain();o.type='triangle';o.frequency.setValueAtTime(120,t);o.frequency.exponentialRampToValueAtTime(42,t+.15);g.gain.setValueAtTime(Math.max(.001,audioMuted?0:.24*masterVolume*effectsVolume),t);g.gain.exponentialRampToValueAtTime(.001,t+.19);o.connect(g);g.connect(audioContext.destination);o.start(t);o.stop(t+.2);}speakStory(line,true);}
 for(const [delay,line,isMom] of lines)setTimeout(()=>argue(line,isMom),delay);
 setTimeout(()=>{captionLine('');parentsArguing=false;dad.visible=mom.visible=false;storyQueue=[];window.speechSynthesis?.cancel();storyBusy=false;const cut=document.createElement('div');cut.style.cssText='position:fixed;inset:0;background:#08090c;z-index:25;opacity:1;transition:opacity .9s';document.body.append(cut);sadPhase=1;player.visible=true;player.position.set(.88,-.04,99.55);player.rotation.set(0,Math.PI/2,0);head.rotation.set(.32,0,0);for(const {leg,arm,s} of limbs){leg.rotation.x=Math.PI/2;for(const child of leg.children)if(child.isGroup)child.rotation.x=-Math.PI/2;arm.rotation.x=-.65;arm.rotation.z=-s*.12;}roomLight.intensity=2;requestAnimationFrame(()=>cut.style.opacity=0);setTimeout(()=>cut.remove(),1000);},22000);
  setTimeout(()=>{sadPhase=2;player.position.set(1.35,.91,97.68);player.rotation.set(Math.PI/2,0,0);head.rotation.set(0,0,0);for(const {leg,arm} of limbs){leg.rotation.x=0;for(const child of leg.children)if(child.isGroup)child.rotation.x=0;arm.rotation.x=0;}},30000);
 setTimeout(()=>{sadPhase=3;player.position.set(.2,0,97.45);player.rotation.set(0,0,0);head.rotation.x=.18;for(const {leg,arm} of limbs){leg.rotation.x=0;arm.rotation.x=0;}const sash=new T.Group();room.add(sash);sash.position.set(-.75,1.8,-3.25);const pane=box(1.9,1.5,.045,new T.MeshBasicMaterial({color:0x8297a9,transparent:true,opacity:.45}),.95,0,0,sash);box(.06,1.5,.08,whiteRoom,1.9,0,0,sash);windowMat.color.setHex(0x343944);sash.rotation.y=.85;},35000);
 setTimeout(()=>{const end=document.createElement('div');end.style.cssText='position:fixed;inset:0;background:#000;z-index:30;opacity:0;transition:opacity 2s';document.body.append(end);requestAnimationFrame(()=>end.style.opacity=1);setTimeout(()=>location.reload(),3200);},38000);

 },1700);
 setTimeout(()=>{transition.style.opacity=0;setTimeout(()=>transition.remove(),1300);},3700);
}
function enterMemory(){chapter=true;room.visible=true;scene.background.setHex(0xb9cbd5);scene.fog=null;player.position.set(0,0,102.35);player.rotation.y=0;yaw=0;pitch=.15;camera.position.set(0,2.6,103.2);hemi.color.setHex(0xd7edff);hemi.intensity=1.5;keys.clear();setTimeout(()=>{notificationPending=true;ringAt=performance.now();notificationRing();},1800);}
let last=performance.now(),walk=0,vy=0,cool=0;
let quality=0,frames=0,elapsed=0,frameIndex=0,stable=0;
const baseRatio=Math.min(devicePixelRatio,1);
function adjustQuality(){const ratio=baseRatio*[.6,.8,1][quality];renderer.setPixelRatio(ratio);if(quality>0)initEffects();if(composer){composer.setPixelRatio(ratio);bloom.enabled=quality>0;}renderer.shadowMap.enabled=quality>0;renderer.shadowMap.needsUpdate=true;}
adjustQuality();renderer.shadowMap.autoUpdate=false;
function updateSpots(){const near=spotSpecs.slice().sort((a,b)=>Math.hypot(a.x-player.position.x,a.z-player.position.z)-Math.hypot(b.x-player.position.x,b.z-player.position.z));spotPool.forEach((l,i)=>{const s=near[i];if(!s){l.intensity=0;return}l.position.set(s.x,s.y,s.z);l.target.position.set(s.tx,s.ty,s.tz);l.intensity=s.power;});}
updateSpots();
const target=new T.Vector3(),desired=new T.Vector3();camera.position.set(0,3,-22.5);const fade=document.getElementById('fade');
function tick(now){requestAnimationFrame(tick);const raw=(now-last)/1000;const dt=Math.min(.05,raw);last=now;frameIndex++;if(raw<.25){frames++;elapsed+=raw;}if(elapsed>=3){const fps=frames/elapsed;if(fps<38&&quality>0){quality--;stable=0;adjustQuality()}else if(fps>57&&quality<2&&!effectsFailed){if(++stable>=3){quality++;stable=0;adjustQuality()}}else stable=0;frames=0;elapsed=0;}if(frameIndex%15===1)updateSpots();if(!chapter&&frameIndex>90&&frameIndex%30===0)streamArt();if(quality>0&&frameIndex%4===1)renderer.shadowMap.needsUpdate=true;const t=now/1000;if(chapter){pickup.style.display=notificationPending&&nearPhone()&&!phoneOpen?'block':'none';if(notificationPending){screenGlow.color.setHex(Math.sin(t*5)>-.4?0xf3cdd8:0x34303c);if(now-ringAt>6500){ringAt=now;notificationRing();}}}const f=Number(keys.has('KeyW')||keys.has('ArrowUp'))-Number(keys.has('KeyS')||keys.has('ArrowDown')),s=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));if(keys.has('ArrowLeft'))yaw+=dt*1.8;if(keys.has('ArrowRight'))yaw-=dt*1.8;const moving=!bedDate&&!parkMode&&!sadMemory&&!phoneOpen&&!celebrating&&(f||s);const running=keys.has('ShiftLeft')||keys.has('ShiftRight');if(moving){const v=new T.Vector3(-Math.sin(yaw)*f+Math.cos(yaw)*s,0,-Math.cos(yaw)*f-Math.sin(yaw)*s).normalize().multiplyScalar(dt*(running?6.5:3.4));if(valid(player.position.x+v.x,player.position.z))player.position.x+=v.x;if(valid(player.position.x,player.position.z+v.z))player.position.z+=v.z;player.rotation.y=Math.atan2(-v.x,-v.z);walk+=dt*(running?13:8)}if(!bedDate&&!parkMode&&!sadMemory)for(const {leg,arm,s} of limbs){leg.rotation.x=moving?Math.sin(walk)*(running?.72:.48)*s:0;arm.rotation.x=-leg.rotation.x*.7}if(!bedDate&&!parkMode&&!sadMemory&&!phoneOpen&&keys.has('Space')&&player.position.y===0)vy=4;if(bedDate){animateBedDate(now,dt);}else if(parkMode){const d=Math.max(0,(now-dateStart)/1000);let line=-1;for(let i=0;i<dateLines.length;i++)if(d>=dateLines[i][0]&&d<17)line=i;if(line!==dateLine){dateLine=line;captionLine(line<0?'':dateLines[line][1]);if(line>=0)speakStory(dateLines[line][1]);}const smooth=x=>{x=T.MathUtils.clamp(x,0,1);return x*x*(3-2*x);};const at=(now-actionAt)/1000,pose=actionAt<0||callMode?0:smooth(at/.9)*(1-smooth((at-3)/1.2)),kiss=pose,turn=.16+(actionKind==='hug'?.64:.84)*kiss,blend=1-Math.exp(-dt*7);
player.position.x=T.MathUtils.lerp(player.position.x,-.55+.23*kiss,blend);piyush.position.x=T.MathUtils.lerp(piyush.position.x,.55-.23*kiss,blend);
player.rotation.y=T.MathUtils.lerp(player.rotation.y,-Math.PI*.5*turn,blend);piyush.rotation.y=T.MathUtils.lerp(piyush.rotation.y,Math.PI*.5*turn,blend);
player.rotation.z=T.MathUtils.lerp(player.rotation.z,-(actionKind==='hug'?.06:.15)*kiss,blend);piyush.rotation.z=T.MathUtils.lerp(piyush.rotation.z,(actionKind==='hug'?.06:.15)*kiss,blend);
head.rotation.y=T.MathUtils.lerp(head.rotation.y,0,blend);head.rotation.x=T.MathUtils.lerp(head.rotation.x,-.06*kiss,blend);head.rotation.z=T.MathUtils.lerp(head.rotation.z,(actionKind==='kiss'?.15:0)*kiss,blend);
for(const {arm,s} of limbs){arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-.65-(actionKind==='hug'?.95:.14)*kiss,blend);arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,s*(.08+(actionKind==='hug'?.48:0)*kiss),blend);}for(const {arm,s} of boyArms){arm.rotation.x=T.MathUtils.lerp(arm.rotation.x,-(actionKind==='hug'?1.2:.18)*kiss,blend);arm.rotation.z=T.MathUtils.lerp(arm.rotation.z,s*(.05+(actionKind==='hug'?.45:0)*kiss),blend);}boyMouth.visible=line>=0&&line%2===0&&Math.sin(d*14)>0;}else if(!sadMemory){vy-=dt*10;player.position.y=Math.max(0,player.position.y+vy*dt);if(player.position.y===0)vy=0;}else{const q=(now-cryStart)/1000;head.rotation.x=(sadPhase===2?0:sadPhase===1?.32:.22)+Math.sin(q*2.8)*.035;if(sadPhase===4){head.rotation.y=.22*Math.sin(q*.8);for(const {arm,s} of limbs){arm.rotation.x=-.62+(s===1?.09*Math.sin(q*2):0);}}if(sadPhase===1){head.rotation.y=.04*Math.sin(q);for(const {arm,s} of limbs){arm.rotation.x=s===1?-1.12:-.55;}}if(sadPhase===4){head.rotation.y=.32*Math.sin(q*.85);for(const {arm,s} of limbs){arm.rotation.x=-.48+(s===1?-.35:0)+Math.sin(q*2.1)*.035;}}if(parentsArguing){const age=Math.max(0,(now-argumentAt)/1000),attack=Math.min(1,age*5),release=Math.max(0,1-Math.max(0,age-1.25)*1.3),strength=argumentBeat?attack*release:0;for(const [g,active] of [[dad,!momSpeaking],[mom,momSpeaking]]){const [left,right]=g.userData.arms;const k=active?strength:0;const point=argumentBeat%3!==0;const blend=1-Math.exp(-dt*12);left.rotation.x=T.MathUtils.lerp(left.rotation.x,active&&!point?-1.15*k:-.08,blend);right.rotation.x=T.MathUtils.lerp(right.rotation.x,active?(point?-1.35:-.8)*k:-.1,blend);left.rotation.z=T.MathUtils.lerp(left.rotation.z,active&&!point?-.45*k:-.07,blend);right.rotation.z=T.MathUtils.lerp(right.rotation.z,active?.12*k:.07,blend);g.rotation.x=T.MathUtils.lerp(g.rotation.x,-.055*k,blend);g.scale.y=1;g.rotation.z=0;}}for(const {track,side} of tears){track.position.y=-.08-((q*.09+(side>0?.08:0))%.13);track.position.z=-.22;}}
cool=Math.max(0,cool-dt);for(const p of portals){p.m.uniforms.time.value=t;p.l.intensity=30+7*Math.sin(t*5);const a=p.geo.attributes.position;for(let i=0;i<p.info.length;i++){const [b,r,k]=p.info[i],ang=b+t*(.5+k*.25);a.setXYZ(i,Math.cos(ang)*r,Math.sin(ang)*r*1.15,Math.sin(t*2+b)*.35)}a.needsUpdate=true;if(!chapter&&!cool&&Math.abs(player.position.x-p.g.position.x)<2.3&&Math.abs(player.position.z-p.g.position.z)<.85){cool=3;fade.style.opacity=1;const dest=portals[(portals.indexOf(p)+1)%portals.length];setTimeout(()=>{if(p.life){enterMemory();try{localStorage.setItem('elsewhereChosenLife',p.life.title)}catch{}}else{player.position.set(dest.g.position.x,0,dest.g.position.z+2.5)}fade.style.opacity=0},260)}}
hairBack.rotation.x=Math.sin(walk)*.035*(moving?1:0);target.copy(player.position).add(new T.Vector3(0,1.4,0));desired.copy(target).add(new T.Vector3(Math.sin(yaw)*(keys.has('KeyV')?-2.3:4.4*Math.cos(pitch)),keys.has('KeyV')?.55:Math.max(.25,1.05+Math.sin(pitch)*4.4),Math.cos(yaw)*(keys.has('KeyV')?-2.3:4.4*Math.cos(pitch))));desired.x=T.MathUtils.clamp(desired.x,chapter?-2.05:-8.3,chapter?2.05:8.3);desired.z=T.MathUtils.clamp(desired.z,chapter?96.85:-37,chapter?103.25:-22.4);if(chapter&&!parkMode)desired.y=Math.min(desired.y,4.1);if(bedDate){target.set(0,.85,400);desired.set(0,5.3,400.35);}else if(parkMode){const d=(now-dateStart)/1000,k=T.MathUtils.clamp(Math.min((d-16)/2,(24-d)/2),0,1);target.set(0,1.05+.28*k,200);desired.set(Math.sin(t*.12)*2.1*(1-k)+.25*k,2.0-.35*k,196.3+1.1*k);}if(sadMemory){if(sadPhase===4){desired.set(0,2.45,103.05);target.set(0,1.25,99.85);}else if(sadPhase===3){desired.set(-.7,2.5,99.7);target.set(.2,1.8,97.1);}else if(sadPhase===2){desired.set(-.65,3.1,100.7);target.set(1.35,.95,98.6);}else{desired.set(-.9,1.85,98.55);target.set(.88,1.35,99.55);}}camera.position.lerp(desired,1-Math.exp(-dt*12));if(keys.has('KeyV'))target.y=player.position.y+1.76;camera.lookAt(target);if(callMode&&callStart){renderVideoCall(now);}else if(quality===0||!composer)renderer.render(scene,camera);else composer.render()}requestAnimationFrame(tick);
window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);composer?.setSize(innerWidth,innerHeight)});
