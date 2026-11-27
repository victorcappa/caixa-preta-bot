// Animated stage illustrations, using the same green terminal rendering.
export function makeRecorder(THREE) {
  const group=new THREE.Group(),reels=[];
  const mat=(color)=>new THREE.MeshStandardMaterial({color,roughness:.55,metalness:.25});
  const casing=mat(0x41694d),light=mat(0xa4d1ac),dark=mat(0x081e12);
  const box=(w,h,d,m,x,y,z)=>{const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y,z);group.add(o);return o;};
  box(3,1.85,.65,casing,0,0,0);box(2.8,1.65,.07,dark,0,0,.36);
  for(const x of [-.75,.75]){
    const reel=new THREE.Group();reel.position.set(x,.28,.48);group.add(reel);reels.push(reel);
    const disc=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.07,32),light);disc.rotation.x=Math.PI/2;reel.add(disc);
    for(let i=0;i<3;i++){
      const a=i/3*Math.PI*2,cut=new THREE.Mesh(new THREE.CylinderGeometry(.15,.15,.09,16),dark);cut.rotation.x=Math.PI/2;cut.position.set(Math.cos(a)*.3,Math.sin(a)*.3,.04);reel.add(cut);
    }
    const hub=new THREE.Mesh(new THREE.SphereGeometry(.095,12,8),casing);hub.scale.z=.5;hub.position.z=.09;reel.add(hub);
  }
  const tape=new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.1,.05,.49),new THREE.Vector3(-.3,-.4,.5),new THREE.Vector3(.3,-.4,.5),new THREE.Vector3(1.1,.05,.49)]);
  group.add(new THREE.Line(tape,new THREE.LineBasicMaterial({color:0x98d5a5})));
  for(let i=0;i<7;i++)box(.17,.12,.06,i===0?light:casing,-.9+i*.3,-.65,.47);
  const led=box(.085,.085,.06,new THREE.MeshBasicMaterial({color:0x8dffac}),1.23,.67,.47);
  group.userData.animate=t=>{reels[0].rotation.z=t*1.5;reels[1].rotation.z=t*1.17;led.material.color.setRGB(.2,.65+Math.sin(t*2)*.3,.3);};
  return group;
}

export function makeLevelGraphic(THREE,level,{ghostHand=false}={}) {
  const group=new THREE.Group();
  const material=(color=0x51bd7c)=>new THREE.MeshStandardMaterial({color,roughness:.42,metalness:.2});
  const solid=material(),bright=material(0xa8e8b5),dark=material(0x144e2b);
  const ball=(radius,x,y,z,m=solid)=>{const n=new THREE.Mesh(new THREE.SphereGeometry(radius,14,10),m);n.position.set(x,y,z);group.add(n);return n;};
  const rod=(a,b,r=.045,m=solid)=>{
    const A=new THREE.Vector3(...a),B=new THREE.Vector3(...b),n=new THREE.Mesh(new THREE.CylinderGeometry(r,r,A.distanceTo(B),10),m);
    n.position.copy(A).add(B).multiplyScalar(.5);n.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),B.sub(A).normalize());group.add(n);return n;
  };
  if(level===1){
    const palm=new THREE.Mesh(new THREE.BoxGeometry(.72,.82,.23),solid);palm.position.y=-.1;group.add(palm);
    const fingers=[];
    for(let i=0;i<4;i++){
      const x=-.27+i*.18,h=[.66,.88,.82,.62][i];
      rod([x,.27,0],[x,.5+h*.35,0],.073);ball(.08,x,.5+h*.35,0,bright);
      const tip=rod([x,.5+h*.35,0],[x,.4+h,0],.065);fingers.push(tip);ball(.064,x,.4+h,0);
    }
    rod([-.32,-.1,0],[-.64,.15,.04],.09);rod([-.64,.15,.04],[-.7,.48,.08],.075);
    rod([0,-.5,0],[0,-.95,0],.16,dark);
    group.userData.animate=t=>{fingers[3].rotation.z=Math.sin(t*1.8)*.16;};
  }else if(level===2){
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.78,30,20),bright);eye.scale.set(1.4,.72,.45);group.add(eye);
    const iris=new THREE.Mesh(new THREE.CircleGeometry(.43,40),material(0x164c33));iris.position.z=.36;group.add(iris);
    const rings=[];
    for(let i=0;i<3;i++){
      const ring=new THREE.Mesh(new THREE.TorusGeometry(.31+i*.09,.028,8,48),new THREE.MeshBasicMaterial({color:[0x42e898,0x55bcd8,0xd8b558][i]}));
      ring.position.z=.39+i*.015;ring.userData.trueColor=true;group.add(ring);rings.push(ring);
    }
    ball(.15,0,0,.41,new THREE.MeshBasicMaterial({color:0x02150c}));
    group.userData.animate=t=>{rings.forEach((ring,i)=>{ring.position.x=Math.sin(t*1.3+i*2)*.075;ring.scale.setScalar(1+Math.sin(t+i)*.04);});};
  }else if(level===3){
    const nodes=[];
    for(let i=0;i<34;i++){
      const a=i*2.4,y=1-i/17,r=Math.sqrt(Math.max(0,1-y*y));
      const x=Math.cos(a)*r,z=Math.sin(a)*r*.65;
      const node=ball(.06,x,y*.82,z,material(i%3?0x3d8b58:0xa1e6b0));nodes.push(node);
      if(i>0){const p=nodes[i-1].position;rod([p.x,p.y,p.z],[x,y*.82,z],.012,dark);}
    }
    group.userData.animate=t=>nodes.forEach((node,i)=>node.scale.setScalar(.7+Math.max(0,Math.sin(t*3+i))*.7));
  }else{
    const points=[],home=[];
    for(let i=0;i<1100;i++){
      const t=i/1100,a=i*2.4;let x,y,z;
      if(i<240){const v=1-i/120,r=Math.sqrt(Math.max(0,1-v*v));x=Math.cos(a)*r*.29;y=1.05+v*.29;z=Math.sin(a)*r*.25;}
      else{y=-1+(t-.2)/.8*1.8;const radius=y>.1?.36:.16;x=(i%2?1:-1)*radius*Math.sin(a);z=Math.cos(a)*.19;if(y<0)x+=(i%2?.19:-.19);}
      points.push(x,y,z);home.push(x,y,z);
    }
    const geometry=new THREE.BufferGeometry();geometry.setAttribute("position",new THREE.Float32BufferAttribute(points,3));
    const cloud=new THREE.Points(geometry,new THREE.PointsMaterial({color:0x7ddf9b,size:.035,sizeAttenuation:true,transparent:true,opacity:.75}));cloud.frustumCulled=false;group.add(cloud);
    group.userData.animate=t=>{
      const data=geometry.attributes.position.array,drift=(Math.sin(t*.8)+1)/2;
      for(let i=0;i<home.length;i+=3){data[i]=home[i]+Math.sin(i*2.1)*drift*.48;data[i+1]=home[i+1]+Math.cos(i*.9)*drift*.18;data[i+2]=home[i+2]+Math.sin(i)*drift*.35;}
      geometry.attributes.position.needsUpdate=true;
    };
  }
  if(level===1&&ghostHand){
    const animate=group.userData.animate;
    group.traverse(node=>{if(node.isMesh){node.material=node.material.clone();node.material.transparent=true;node.material.depthWrite=false;node.material.opacity=.42;}});
    group.userData.animate=t=>{
      animate?.(t);
      group.traverse(node=>{if(node.isMesh)node.material.opacity=.26+(Math.sin(t*1.6)+1)*.16;});
    };
  }
  return group;
}
