// Perspective projection of anisotropic Gaussian covariance. Input follows
// SHARP's OpenCV coordinates; a half-turn on X maps them to Three.js cameras.
export async function createSplatViewer(host, url, info, signal, options = {}) {
  const turntable = Boolean(options.turntable);
  const objectView = Boolean(options.objectView);
  const [THREE, response] = await Promise.all([import('three'), fetch(url, { signal })]);
  if (!response.ok) throw Error('SPLAT_DOWNLOAD_FAILED');
  const buffer = await response.arrayBuffer();
  if (signal.aborted) return null;
  if (!buffer.byteLength || buffer.byteLength % 32) throw Error('INVALID_SPLAT');
  const total = buffer.byteLength / 32, stride = Math.max(1, Math.ceil(total / 200000));
  const count = Math.ceil(total / stride), view = new DataView(buffer);
  const footprint = Math.sqrt(stride);
  const positions = new Float32Array(count * 3), bases = new Float32Array(count * 9), colors = new Float32Array(count * 4);
  for (let i = 0; i < count; i++) {
    // Jitter each stratum to avoid aliasing the predictor's raster-order rows.
    const sample = Math.min(total - 1, i * stride + (Math.imul(i + 1, 2654435761) >>> 0) % stride);
    const offset = sample * 32;
    for (let j = 0; j < 3; j++) positions[i * 3 + j] = view.getFloat32(offset + j * 4, true);
    let w = (view.getUint8(offset + 28) - 128) / 128, x = (view.getUint8(offset + 29) - 128) / 128;
    let y = (view.getUint8(offset + 30) - 128) / 128, z = (view.getUint8(offset + 31) - 128) / 128;
    const norm = Math.hypot(w, x, y, z) || 1; w /= norm; x /= norm; y /= norm; z /= norm;
    const sx = view.getFloat32(offset + 12, true) * footprint, sy = view.getFloat32(offset + 16, true) * footprint, sz = view.getFloat32(offset + 20, true) * footprint;
    bases.set([(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + w * z) * sx, 2 * (x * z - w * y) * sx,
      2 * (x * y - w * z) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + w * x) * sy,
      2 * (x * z + w * y) * sz, 2 * (y * z - w * x) * sz, (1 - 2 * (x * x + y * y)) * sz], i * 9);
    for (let j = 0; j < 4; j++) colors[i * 4 + j] = view.getUint8(offset + 24 + j) / 255;
  }
  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: turntable });
  renderer.setClearColor(0x000000, 1);
  // A full SHARP scene has ~1.18M Gaussians. Bound preview fill rate even on
  // high-DPI displays; downloads retain every Gaussian at full precision.
  renderer.setPixelRatio(1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  geometry.setIndex([0, 1, 2, 0, 2, 3]); geometry.instanceCount = count;
  const arrays = { center: new Float32Array(count * 3), basis0: new Float32Array(count * 3),
    basis1: new Float32Array(count * 3), basis2: new Float32Array(count * 3), rgba: new Float32Array(count * 4) };
  for (const [name, value] of Object.entries(arrays)) geometry.setAttribute(name, new THREE.InstancedBufferAttribute(value, name === 'rgba' ? 4 : 3).setUsage(THREE.DynamicDrawUsage));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
    uniforms: { viewport: { value: new THREE.Vector2(1, 1) } },
    vertexShader: `
      attribute vec3 center,basis0,basis1,basis2;
      attribute vec4 rgba;
      uniform vec2 viewport;
      varying vec2 gaussian;
      varying vec4 tint;
      vec2 projectBasis(vec3 b,vec3 p){
        if(projectionMatrix[3][3]>.5)return vec2(projectionMatrix[0][0],projectionMatrix[1][1])*b.xy;
        return vec2(projectionMatrix[0][0],projectionMatrix[1][1])*(b.xy+b.z*p.xy/(-p.z))/(-p.z);
      }
      void main(){
        vec4 p=modelViewMatrix*vec4(center,1.0);
        if(rgba.a<.0039||p.z>=-.001){gl_Position=vec4(2.,2.,2.,1.);gaussian=vec2(0.);tint=vec4(0.);return;}
        mat3 m=mat3(modelViewMatrix);
        vec2 a=projectBasis(m*basis0,p.xyz),b=projectBasis(m*basis1,p.xyz),c=projectBasis(m*basis2,p.xyz);
        vec2 floorVariance=.3*pow(2.0/viewport,vec2(2.0));
        float xx=a.x*a.x+b.x*b.x+c.x*c.x+floorVariance.x;
        float yy=a.y*a.y+b.y*b.y+c.y*c.y+floorVariance.y;
        float xy=a.x*a.y+b.x*b.y+c.x*c.y;
        float mid=(xx+yy)*.5,radius=length(vec2((xx-yy)*.5,xy));
        float major=max(mid+radius,1e-12),minor=max(mid-radius,1e-12);
        vec2 axis=abs(xy)>1e-12?normalize(vec2(xy,major-xx)):(xx>=yy?vec2(1,0):vec2(0,1));
        gaussian=position.xy*3.0;
        vec2 offset=axis*sqrt(major)*gaussian.x+vec2(-axis.y,axis.x)*sqrt(minor)*gaussian.y;
        gl_Position=projectionMatrix*p;
        gl_Position.xy+=offset*gl_Position.w;
        if(p.z>=-.001)gl_Position=vec4(2.,2.,2.,1.);
        tint=rgba;
      }`,
    fragmentShader: `
      varying vec2 gaussian;
      varying vec4 tint;
      void main(){
        float r=dot(gaussian,gaussian);
        float alpha=min(.99,tint.a*exp(-.5*r));
        if(r>9.0||alpha<.0039)discard;
        gl_FragColor=vec4(tint.rgb,alpha);
      }`,
  });
  const mesh = new THREE.Mesh(geometry, material); mesh.rotation.x = Math.PI; mesh.frustumCulled = false;
  const scene = new THREE.Scene(), pivot = new THREE.Group(); scene.add(pivot); pivot.add(mesh);
  const depth = Math.max(.01, info.depth);
  let camera, orthographicFit;
  if (turntable || objectView) {
    const bounds = new THREE.Box3();
    // Black image-background splats should not shrink the visible subject.
    // The video still renders all sampled splats and their original colours.
    for (let i = 0; i < count; i++) if (colors[i * 4 + 3] > .01 && (info.geometryMode === 'estimated-object' || Math.max(...colors.subarray(i * 4, i * 4 + 3)) > .04))
      bounds.expandByPoint(new THREE.Vector3(positions[i * 3], -positions[i * 3 + 1], -positions[i * 3 + 2]));
    if (bounds.isEmpty()) for (let i = 0; i < count; i++) bounds.expandByPoint(new THREE.Vector3(positions[i * 3], -positions[i * 3 + 1], -positions[i * 3 + 2]));
    const center = bounds.getCenter(new THREE.Vector3()), size = bounds.getSize(new THREE.Vector3());
    mesh.position.copy(center).negate();
    const radius = Math.max(.001, Math.hypot(size.x, size.z) / 2), height = Math.max(.001, size.y);
    const aspect = turntable ? options.width / options.height : Math.max(1, host.clientWidth) / Math.max(1, host.clientHeight);
    const fit = Math.max(height, radius * 2 / aspect) * 1.2;
    orthographicFit = fit;
    const distance = Math.max(radius * 5, height * 3, 1);
    camera = new THREE.OrthographicCamera(-fit * aspect / 2, fit * aspect / 2, fit / 2, -fit / 2, .001, distance * 10);
    camera.position.set(0, 0, distance); camera.lookAt(0, 0, 0);
  } else camera = new THREE.PerspectiveCamera(info.fovY, info.aspect, .001, Math.max(1000, depth * 100));
  const order = Uint32Array.from({ length: count }, (_, i) => i), distances = new Float32Array(count);
  let disposed = false, timer, drag = null, offsetX = 0, offsetY = 0;
  function render(angle = 0) {
    if (disposed) return;
    if (turntable || objectView) { pivot.rotation.y = turntable ? angle : offsetX; pivot.rotation.x = objectView ? offsetY : 0; }
    else { camera.position.set(offsetX * depth, offsetY * depth, 0); camera.lookAt(0, 0, -depth); }
    pivot.updateMatrixWorld(true); camera.updateMatrixWorld();
    const matrix = new THREE.Matrix4().multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld).elements;
    for (let i = 0; i < count; i++) distances[i] = matrix[2] * positions[i * 3] + matrix[6] * positions[i * 3 + 1] + matrix[10] * positions[i * 3 + 2];
    order.sort((a, b) => distances[a] - distances[b]);
    for (let i = 0; i < count; i++) {
      const k = order[i];
      for (let j = 0; j < 3; j++) {
        arrays.center[i * 3 + j] = positions[k * 3 + j];
        arrays.basis0[i * 3 + j] = bases[k * 9 + j];
        arrays.basis1[i * 3 + j] = bases[k * 9 + 3 + j];
        arrays.basis2[i * 3 + j] = bases[k * 9 + 6 + j];
      }
      for (let j = 0; j < 4; j++) arrays.rgba[i * 4 + j] = colors[k * 4 + j];
    }
    for (const attribute of Object.values(geometry.attributes)) if (attribute.isInstancedBufferAttribute) attribute.needsUpdate = true;
    renderer.render(scene, camera);
  }
  function resize() {
    const width = turntable ? options.width : Math.max(1, host.clientWidth), height = turntable ? options.height : Math.max(1, host.clientHeight);
    camera.aspect = width / height; camera.updateProjectionMatrix();
    if (objectView) { camera.left = -orthographicFit * camera.aspect / 2; camera.right = -camera.left; camera.updateProjectionMatrix(); }
    const scale = turntable ? 1 : Math.min(1, 640 / Math.max(width, height));
    renderer.setSize(Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale)), false);
    const size = renderer.getDrawingBufferSize(new THREE.Vector2()); material.uniforms.viewport.value.copy(size); render();
  }
  const canvas = renderer.domElement;
  canvas.setAttribute('role', 'img'); canvas.setAttribute('aria-label', 'Prévia 3D Gaussian Splat; arraste para mudar o ponto de vista');
  canvas.style.touchAction = 'none'; canvas.style.display = 'block'; canvas.style.width = '100%'; canvas.style.height = '100%';
  canvas.onpointerdown = event => { drag = { x: event.clientX, y: event.clientY, offsetX, offsetY }; canvas.setPointerCapture(event.pointerId); };
  canvas.onpointermove = event => {
    if (!drag) return;
    offsetX = objectView ? drag.offsetX + (event.clientX - drag.x) / host.clientWidth * Math.PI * 2 : Math.max(-.08, Math.min(.08, drag.offsetX - (event.clientX - drag.x) / host.clientWidth * .25));
    offsetY = objectView ? Math.max(-.8, Math.min(.8, drag.offsetY + (event.clientY - drag.y) / host.clientHeight * 2)) : Math.max(-.05, Math.min(.05, drag.offsetY + (event.clientY - drag.y) / host.clientHeight * .15));
    if (!timer) timer = setTimeout(() => { timer = null; render(); }, 120);
  };
  canvas.onpointerup = canvas.onpointercancel = () => { drag = null; };
  if (objectView) canvas.onwheel = event => { event.preventDefault(); camera.zoom = Math.max(.5, Math.min(3, camera.zoom * Math.exp(-event.deltaY * .001))); camera.updateProjectionMatrix(); render(); };
  host.appendChild(canvas); const observer = turntable ? null : new ResizeObserver(resize); observer?.observe(host); resize();
  host.dataset.gaussians = String(count); host.dataset.totalGaussians = String(total);
  return { canvas, renderAt: render, previewGaussians: count, sourceGaussians: total,
    graphics: renderer.getContext().getParameter(renderer.getContext().RENDERER),
    reset() { offsetX = offsetY = 0; if (objectView) { camera.zoom = 1; camera.updateProjectionMatrix(); } render(); }, dispose() {
    disposed = true; clearTimeout(timer); observer?.disconnect(); geometry.dispose(); material.dispose(); renderer.dispose();
    renderer.forceContextLoss(); canvas.remove();
  } };
}
