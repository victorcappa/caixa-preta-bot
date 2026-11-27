import { createReferenceThing } from "../createReferenceThing.js";
import { makeRecorder,makeLevelGraphic } from "./dos-stage-graphics.js";
import { createDosSplat } from "./dos-splat.js";

const ACTORS={pilot:"/references/island/models/piloto.glb"};
const modelPromises=new Map();
function loadActor(type) {
  if(!modelPromises.has(type))modelPromises.set(type,(async()=>{
    const [{GLTFLoader},{DRACOLoader}]=await Promise.all([import("three/addons/loaders/GLTFLoader.js"),import("three/addons/loaders/DRACOLoader.js")]);
    const draco=new DRACOLoader();draco.setDecoderPath("/references/island/draco/");draco.setWorkerLimit(1);
    const loader=new GLTFLoader();loader.setDRACOLoader(draco);
    try{return (await loader.loadAsync(ACTORS[type])).scene;}
    finally{draco.dispose();}
  })().catch(error=>{modelPromises.delete(type);throw error;}));
  return modelPromises.get(type);
}

function greenMaterial(material) {
  const next=material.clone();
  for(const [key,value]of Object.entries(next))if(value?.isTexture)next[key]=value.clone();
  next.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace("#include <map_fragment>",`#include <map_fragment>
      float terminalLuma = dot(diffuseColor.rgb, vec3(0.2126, 0.7152, 0.0722));
      vec3 terminalGreen = pow(max(terminalLuma, 0.0), 0.72) * vec3(0.10, 1.0, 0.31);
      diffuseColor.rgb = mix(diffuseColor.rgb, terminalGreen, 0.84);
    `).replace("#include <opaque_fragment>",`
      float terminalDot = mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0);
      outgoingLight *= mix(0.82, 1.0, terminalDot);
      #include <opaque_fragment>
    `);
  };
  next.customProgramCacheKey=()=>"intro-dos-green-dots-v1";
  return next;
}

function makeIsland(THREE) {
  const group=new THREE.Group(),rings=14,segments=48,vertices=[],indices=[],colors=[];
  const height=(x,z)=>.35+Math.exp(-((x+1.2)**2/6+(z+1.5)**2/3))*2.4+Math.exp(-((x-2)**2/3+(z-.8)**2/3))*1.2;
  for(let r=0;r<=rings;r++)for(let s=0;s<=segments;s++){
    const a=s/segments*Math.PI*2,f=r/rings,coast=1+Math.sin(a*5)*.06;
    const x=Math.cos(a)*5.1*f*coast,z=Math.sin(a)*3.7*f*coast,y=height(x,z);
    vertices.push(x,y,z);
    const shade=.4+f*.3+Math.sin(x*2+z)*.1;
    colors.push(.09*shade,.6*shade,.2*shade);
    if(r<rings&&s<segments){const i=r*(segments+1)+s,j=i+segments+1;indices.push(i,j,i+1,j,j+1,i+1);}
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute(vertices,3));
  geometry.setAttribute("color",new THREE.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();
  const top=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({vertexColors:true,flatShading:true,side:THREE.DoubleSide,roughness:1}));group.add(top);
  const wire=new THREE.LineSegments(new THREE.WireframeGeometry(geometry),new THREE.LineBasicMaterial({color:0x32aa58,transparent:true,opacity:.17}));wire.position.y=.008;group.add(wire);
  const rock=new THREE.Mesh(new THREE.ConeGeometry(4.8,2.2,18,1),new THREE.MeshStandardMaterial({color:0x06331b,flatShading:true,roughness:1}));
  rock.rotation.x=Math.PI;rock.scale.z=.73;rock.position.y=-.7;group.add(rock);
  const water=new THREE.Mesh(new THREE.CircleGeometry(6.5,48),new THREE.MeshBasicMaterial({color:0x02160d,side:THREE.DoubleSide}));water.rotation.x=-Math.PI/2;water.position.y=-.18;group.add(water);
  const grid=new THREE.GridHelper(13,16,0x14552c,0x082c17);grid.position.y=-.16;group.add(grid);
  const box=(w,h,d,color,x,y,z)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshStandardMaterial({color,roughness:.85}));mesh.position.set(x,y,z);group.add(mesh);return mesh;
  };
  // Morel's house, with a clear front, windows and roof.
  const houseY=height(1.5,-.4);
  box(1.85,1.15,1.3,0x7ca488,1.5,houseY+.58,-.4);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(1.48,.65,4),new THREE.MeshStandardMaterial({color:0x153f27,flatShading:true}));roof.rotation.y=Math.PI/4;roof.position.set(1.5,houseY+1.48,-.4);group.add(roof);
  for(let i=0;i<3;i++)box(.26,.4,.025,0xc0ffc5,.94+i*.52,houseY+.72,.26);
  box(.28,.67,.03,0x092415,1.5,houseY+.34,.27);
  for(let i=0;i<4;i++)box(.5+i*.19,.07,.2,0x75a183,1.5,houseY-i*.07,.48+i*.16);
  // Low-poly forest and palms make the rotating land easy to identify.
  for(let i=0;i<22;i++){
    const a=i*2.4,r=1.9+(i%5)*.36,x=Math.cos(a)*r,z=Math.sin(a)*r*.66;
    if(x>.4&&x<2.7&&z>-.9&&z<.9)continue;
    const y=height(x,z);
    const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.06,.09,.7,5),new THREE.MeshStandardMaterial({color:0x315b37}));trunk.position.set(x,y+.3,z);group.add(trunk);
    const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.5+(i%3)*.08,0),new THREE.MeshStandardMaterial({color:i%2?0x135c2b:0x23853c,flatShading:true}));crown.position.set(x,y+.82,z);group.add(crown);
  }
  for(const [x,z] of [[-3.6,1.6],[3.5,1.2]]){
    const y=height(x,z),trunk=new THREE.Mesh(new THREE.CylinderGeometry(.055,.11,1.7,5),new THREE.MeshStandardMaterial({color:0x6b8b4b}));trunk.position.set(x,y+.85,z);group.add(trunk);
    for(let i=0;i<6;i++){
      const leaf=new THREE.Mesh(new THREE.ConeGeometry(.22,1.3,3),new THREE.MeshStandardMaterial({color:0x31994b,flatShading:true}));
      const a=i/6*Math.PI*2;leaf.position.set(x+Math.cos(a)*.45,y+1.65,z+Math.sin(a)*.45);leaf.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(Math.cos(a),.12,Math.sin(a)).normalize());group.add(leaf);
    }
  }
  return group;
}

export async function createDos3D(host,type,options={}) {
  if(["geographer","elisa-white","elisa-red"].includes(type))return createDosSplat(host,type);
  const THREE=await import("three");
  const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
  renderer.setPixelRatio(1);renderer.setClearColor(0x000000,0);
  renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.1;
  renderer.domElement.setAttribute("role","img");
  renderer.domElement.setAttribute("aria-label",type==="pilot"?"Modelo GLB original do Piloto em rotação":type==="island"?"Ilha 3D em rotação com casa e palmeiras":type==="phonograph"?"Fonógrafo tridimensional":type==="recorder"?"Recorder com bobinas em movimento":ACTORS[type]?"Personagem em 3D":"Ilustração 3D do nível "+type.split("-")[1]);
  host.appendChild(renderer.domElement);
  const scene=new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xe8ffec,0x153922,2.6));
  const key=new THREE.DirectionalLight(0xe4ffe8,4);key.position.set(-3,5,6);scene.add(key);
  const rim=new THREE.DirectionalLight(0x63ff99,3);rim.position.set(4,2,-4);scene.add(rim);
  const pivot=new THREE.Group();scene.add(pivot);
  let model;
  try {
    if(ACTORS[type]){
      model=(await loadActor(type)).clone(true);
      model.traverse(node=>{if(node.geometry)node.geometry=node.geometry.clone();});
    }else if(type==="island"){
      model=makeIsland(THREE);
      // Decode the original pilot before his chapter appears.
      void loadActor("pilot").catch(()=>{});
    }
    else if(type==="recorder")model=makeRecorder(THREE);
    else if(type.startsWith("level-"))model=makeLevelGraphic(THREE,Number(type.split("-")[1]),{ghostHand:type==="level-1-ghost"});
    else model=createReferenceThing(THREE,"gramophone",{accent:"#91c78e"});
    model.updateMatrixWorld(true);
    const center=new THREE.Box3().setFromObject(model).getCenter(new THREE.Vector3());
    model.position.sub(center);pivot.add(model);
    model.traverse(node=>{
      if(!node.isMesh||!node.material||node.userData.trueColor)return;
      node.material=Array.isArray(node.material)?node.material.map(greenMaterial):greenMaterial(node.material);
    });
  }catch(error){renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();throw error;}
  const bounds=new THREE.Box3().setFromObject(model),size=bounds.getSize(new THREE.Vector3());
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.001,100);
  scene.add(camera);
  const astros=[];
  if(type==="island"){
    for(let i=0;i<4;i++){
      const moon=i>1,radius=moon ? .22 : i===0 ? .53 : .42;
      const astro=new THREE.Mesh(new THREE.SphereGeometry(radius,20,14),new THREE.MeshBasicMaterial({color:moon?0x6eab8b:0xb9f3c7,wireframe:moon}));
      astro.position.set(i%2?3.4:-3.7,moon?2.4:3.8,-7);camera.add(astro);astros.push(astro);
    }
  }
  let angle=0,disposed=false;
  const resize=()=>{
    const width=Math.max(1,host.clientWidth),height=Math.max(1,host.clientHeight),aspect=width/height;
    const radius=Math.hypot(size.x,size.z)/2;
    const fit=type==="island"?Math.max(10.8,13.6/aspect):ACTORS[type]&&type!=="pilot"?Math.max(2.5,radius*2/aspect):Math.max(size.y,radius*2/aspect)*1.1;
    camera.left=-fit*aspect/2;camera.right=fit*aspect/2;camera.top=fit/2;camera.bottom=-fit/2;camera.updateProjectionMatrix();
    if(type==="island")camera.position.set(9,7.5,11);
    else camera.position.set(type==="phonograph"?2.6:0,type==="phonograph"?1.1:0,Math.max(size.y*4,3));
    camera.lookAt(0,0,0);renderer.setSize(width,height,false);
  };
  const render=seconds=>{
    if(disposed)return;
    angle=type==="pilot"?Math.PI+seconds*.32:type==="island"?seconds*.23:ACTORS[type]?Math.sin(seconds*.28)*.55:type.startsWith("level-")?Math.sin(seconds*.3)*.3-.15:Math.sin(seconds*.15)*.3-.35;
    pivot.rotation.y=angle;model.userData.animate?.(seconds);
    astros.forEach((astro,i)=>{astro.visible=i===0||Boolean(options.twoSuns);astro.position.y=(i>1?2.4:3.8)+Math.sin(seconds*.35+i)*.12;astro.rotation.y=seconds*.05;});
    renderer.render(scene,camera);
  };
  resize();render(0);
  return {render,resize,setOptions(value){Object.assign(options,value);},get angle(){return angle;},dispose(){
    disposed=true;
    const geometries=new Set(),materials=new Set(),textures=new Set();
    model.traverse(node=>{if(node.geometry)geometries.add(node.geometry);for(const mat of Array.isArray(node.material)?node.material:node.material?[node.material]:[]){materials.add(mat);for(const value of Object.values(mat))if(value?.isTexture)textures.add(value);}});
    geometries.forEach(g=>g.dispose());materials.forEach(m=>m.dispose());textures.forEach(t=>t.dispose());
    astros.forEach(astro=>{astro.geometry.dispose();astro.material.dispose();});
    renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();
  }};
}
