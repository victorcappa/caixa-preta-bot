// Native anisotropic 3D Gaussian renderer. Each instance carries its trained
// centre, covariance, colour and opacity; it is not a sprite or a point cloud.
const cache=new Map();
const FILES={geographer:"geografa","elisa-white":"elisa-branco","elisa-red":"elisa-vermelho"};

async function load(type){
  if(!cache.has(type))cache.set(type,fetch(`/intro-game-2/splats/${FILES[type]}.splat`).then(async response=>{
    if(!response.ok)throw new Error(`Gaussian asset: ${response.status}`);
    const buffer=await response.arrayBuffer();
    if(buffer.byteLength%32||!buffer.byteLength)throw new Error("Invalid .splat data");
    const n=buffer.byteLength/32,view=new DataView(buffer),points=new Float32Array(n*3),basis=new Float32Array(n*9),colors=new Float32Array(n*4);
    for(let i=0;i<n;i++){
      const offset=i*32;
      for(let j=0;j<3;j++)points[i*3+j]=view.getFloat32(offset+j*4,true);
      let w=(view.getUint8(offset+28)-128)/128,x=(view.getUint8(offset+29)-128)/128,y=(view.getUint8(offset+30)-128)/128,z=(view.getUint8(offset+31)-128)/128;
      const norm=Math.hypot(w,x,y,z)||1;w/=norm;x/=norm;y/=norm;z/=norm;
      const sx=view.getFloat32(offset+12,true),sy=view.getFloat32(offset+16,true),sz=view.getFloat32(offset+20,true);
      basis.set([(1-2*(y*y+z*z))*sx,2*(x*y+w*z)*sx,2*(x*z-w*y)*sx,2*(x*y-w*z)*sy,(1-2*(x*x+z*z))*sy,2*(y*z+w*x)*sy,2*(x*z+w*y)*sz,2*(y*z-w*x)*sz,(1-2*(x*x+y*y))*sz],i*9);
      for(let j=0;j<4;j++)colors[i*4+j]=view.getUint8(offset+24+j)/255;
    }
    return {n,points,basis,colors};
  }).catch(error=>{cache.delete(type);throw error;}));
  return cache.get(type);
}

export async function createDosSplat(host,type){
  const [THREE,data]=await Promise.all([import("three"),load(type)]);
  const renderer=new THREE.WebGLRenderer({alpha:true,antialias:false});
  renderer.setPixelRatio(1);renderer.setClearColor(0x000000,0);
  renderer.domElement.setAttribute("role","img");
  renderer.domElement.setAttribute("aria-label",`Gaussian Splat em rotação: ${type==="geographer"?"Geógrafa":"Elisa"}`);
  host.appendChild(renderer.domElement);
  const geometry=new THREE.InstancedBufferGeometry();
  geometry.setAttribute("position",new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);geometry.instanceCount=data.n;
  const arrays={center:new Float32Array(data.n*3),basis0:new Float32Array(data.n*3),basis1:new Float32Array(data.n*3),basis2:new Float32Array(data.n*3),rgba:new Float32Array(data.n*4)};
  for(const [name,value]of Object.entries(arrays))geometry.setAttribute(name,new THREE.InstancedBufferAttribute(value,name==="rgba"?4:3).setUsage(THREE.DynamicDrawUsage));
  const material=new THREE.ShaderMaterial({
    transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
    uniforms:{viewport:{value:new THREE.Vector2(1,1)},terminalTint:{value:.48}},
    vertexShader:`
      attribute vec3 center,basis0,basis1,basis2;
      attribute vec4 rgba;
      uniform vec2 viewport;
      varying vec2 gaussian;
      varying vec4 tint;
      void main(){
        vec4 p=modelViewMatrix*vec4(center,1.0);
        mat3 m=mat3(modelViewMatrix);
        vec3 b0=m*basis0,b1=m*basis1,b2=m*basis2;
        vec2 a=vec2(projectionMatrix[0][0]*b0.x,projectionMatrix[1][1]*b0.y);
        vec2 b=vec2(projectionMatrix[0][0]*b1.x,projectionMatrix[1][1]*b1.y);
        vec2 c=vec2(projectionMatrix[0][0]*b2.x,projectionMatrix[1][1]*b2.y);
        vec2 floorVariance=.3*pow(2.0/viewport,vec2(2.0));
        float xx=a.x*a.x+b.x*b.x+c.x*c.x+floorVariance.x;
        float yy=a.y*a.y+b.y*b.y+c.y*c.y+floorVariance.y;
        float xy=a.x*a.y+b.x*b.y+c.x*c.y;
        float mid=(xx+yy)*.5;
        float radius=length(vec2((xx-yy)*.5,xy));
        float major=max(mid+radius,1e-12),minor=max(mid-radius,1e-12);
        vec2 axis=abs(xy)>1e-12?normalize(vec2(xy,major-xx)):(xx>=yy?vec2(1,0):vec2(0,1));
        gaussian=position.xy*3.0;
        vec2 offset=axis*sqrt(major)*gaussian.x+vec2(-axis.y,axis.x)*sqrt(minor)*gaussian.y;
        gl_Position=projectionMatrix*p;
        gl_Position.xy+=offset*gl_Position.w;
        tint=rgba;
      }`,
    fragmentShader:`
      uniform float terminalTint;
      varying vec2 gaussian;
      varying vec4 tint;
      void main(){
        float r=dot(gaussian,gaussian);
        if(r>9.0)discard;
        float alpha=min(.99,tint.a*exp(-.5*r));
        if(alpha<.0039)discard;
        float luma=dot(tint.rgb,vec3(.2126,.7152,.0722));
        vec3 green=pow(luma,.72)*vec3(.12,1.0,.34);
        vec3 rgb=mix(tint.rgb,green,terminalTint);
        rgb*=mix(.9,1.0,mod(floor(gl_FragCoord.x)+floor(gl_FragCoord.y),2.0));
        gl_FragColor=vec4(rgb,alpha);
      }`
  });
  const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;
  const scale=type==="elisa-red"?1.055:type==="elisa-white"?.94:.98;
  mesh.scale.setScalar(scale);
  const scene=new THREE.Scene();scene.add(mesh);
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.01,100);camera.position.set(0,0,5);camera.lookAt(0,0,0);
  const order=Uint32Array.from({length:data.n},(_,i)=>i),depth=new Float32Array(data.n);
  let angle=0,lastSort=Infinity,disposed=false;
  const sort=()=>{
    mesh.updateMatrixWorld();camera.updateMatrixWorld();
    const matrix=new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse,mesh.matrixWorld).elements;
    for(let i=0;i<data.n;i++)depth[i]=matrix[2]*data.points[i*3]+matrix[6]*data.points[i*3+1]+matrix[10]*data.points[i*3+2];
    order.sort((a,b)=>depth[a]-depth[b]);
    for(let i=0;i<data.n;i++){
      const k=order[i];arrays.center.set(data.points.subarray(k*3,k*3+3),i*3);arrays.rgba.set(data.colors.subarray(k*4,k*4+4),i*4);
      for(let j=0;j<3;j++)arrays[`basis${j}`].set(data.basis.subarray(k*9+j*3,k*9+j*3+3),i*3);
    }
    for(const attribute of Object.values(geometry.attributes))if(attribute.isInstancedBufferAttribute)attribute.needsUpdate=true;
    lastSort=angle;
  };
  const resize=()=>{
    const w=Math.max(1,host.clientWidth),h=Math.max(1,host.clientHeight),aspect=w/h,fit=Math.max(2.45,1.55/aspect);
    camera.left=-fit*aspect/2;camera.right=fit*aspect/2;camera.top=fit/2;camera.bottom=-fit/2;camera.updateProjectionMatrix();
    renderer.setSize(w,h,false);material.uniforms.viewport.value.set(w,h);
  };
  const render=seconds=>{
    if(disposed)return;
    angle=seconds*.21;mesh.rotation.y=angle;
    if(Math.abs(angle-lastSort)>.008)sort();
    renderer.render(scene,camera);
  };
  resize();render(0);host.dataset.gaussians=String(data.n);host.dataset.representation="gaussian-splat";
  return {render,resize,setOptions(){},get angle(){return angle;},dispose(){disposed=true;geometry.dispose();material.dispose();renderer.dispose();renderer.forceContextLoss();renderer.domElement.remove();}};
}
