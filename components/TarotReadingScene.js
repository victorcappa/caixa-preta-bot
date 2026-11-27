"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./TarotReadingArchive.module.css";

export default function TarotReadingScene({ cards }) {
  const mount = useRef(null), controls = useRef(null), paused = useRef(false);
  const [status, setStatus] = useState("loading"), [motionPaused, setMotionPaused] = useState(false);
  useEffect(() => {
    let cancelled = false, teardown;
    setStatus("loading");
    import("three").then(async THREE => {
      if (cancelled || !mount.current) return;
      const host = mount.current;
      let renderer;
      try { renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" }); }
      catch { if (!cancelled) setStatus("unavailable"); return; }
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); renderer.outputColorSpace = THREE.SRGBColorSpace;
      const canvas = renderer.domElement;
      canvas.setAttribute("aria-label", `Cartas da leitura em 3D: ${cards.map(card => card.name).join(", ")}`);
      canvas.setAttribute("role", "img"); canvas.tabIndex = 0; host.appendChild(canvas);
      const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(36, 1, .1, 100);
      const world = new THREE.Group(); scene.add(world);
      scene.add(new THREE.AmbientLight(0xffffff, 2));
      const light = new THREE.DirectionalLight(0xc6fff0, 3); light.position.set(3, 4, 5); scene.add(light);
      const columns = Math.min(cards.length, 3), rows = Math.ceil(cards.length / columns);
      const width = columns * 1.85, height = rows * 2.9;
      const edge = new THREE.MeshStandardMaterial({ color: 0xa9c9b5, metalness: .7, roughness: .4 });
      const paper = new THREE.MeshStandardMaterial({ color: 0xf7efda, roughness: .9 });
      const back = new THREE.MeshStandardMaterial({ color: 0x13383b, metalness: .3, roughness: .7 });
      const resources = new Set([edge, paper, back]), loader = new THREE.TextureLoader();
      let yaw = .1, pitch = -.025, pointer = null, animation = 0, contextLost = false;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
      function render() {
        if (contextLost) return;
        world.rotation.set(pitch, yaw, 0);
        canvas.dataset.tarotRotationY = yaw.toFixed(4); canvas.dataset.tarotRotationX = pitch.toFixed(4);
        renderer.render(scene, camera);
      }
      function resize() {
        const bounds = host.getBoundingClientRect();
        renderer.setSize(Math.max(bounds.width, 1), Math.max(bounds.height, 1), false);
        camera.aspect = bounds.width / Math.max(bounds.height, 1);
        const fov = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
        camera.position.set(0, 0, Math.max(height / 2 / fov, width / 2 / fov / camera.aspect) * 1.22);
        camera.updateProjectionMatrix(); render();
      }
      const observer = new ResizeObserver(resize); observer.observe(host);
      const down = event => { if (event.button !== 0) return; pointer = { id: event.pointerId, x: event.clientX, y: event.clientY }; canvas.setPointerCapture(event.pointerId); };
      const move = event => { if (!pointer || pointer.id !== event.pointerId) return; yaw += (event.clientX - pointer.x) * .009; pitch = Math.max(-.65, Math.min(.65, pitch + (event.clientY - pointer.y) * .006)); pointer.x = event.clientX; pointer.y = event.clientY; render(); };
      const up = () => { pointer = null; };
      const reset = () => { yaw = .1; pitch = -.025; camera.zoom = 1; camera.updateProjectionMatrix(); render(); };
      const rotate = amount => { yaw += amount; render(); };
      const key = event => { if (["ArrowLeft", "ArrowRight", "Home"].includes(event.key)) { event.preventDefault(); if (event.key === "Home") reset(); else rotate(event.key === "ArrowLeft" ? -.15 : .15); } };
      const wheel = event => { event.preventDefault(); camera.zoom = Math.max(.65, Math.min(2.3, camera.zoom * Math.exp(-event.deltaY * .001))); camera.updateProjectionMatrix(); render(); };
      const lost = event => { event.preventDefault(); contextLost = true; cancelAnimationFrame(animation); if (!cancelled) setStatus("unavailable"); };
      canvas.addEventListener("pointerdown", down); canvas.addEventListener("pointermove", move); canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up); canvas.addEventListener("keydown", key); canvas.addEventListener("wheel", wheel, { passive: false }); canvas.addEventListener("webglcontextlost", lost);
      controls.current = { reset, rotate };
      teardown = () => {
        cancelAnimationFrame(animation); observer.disconnect(); controls.current = null;
        canvas.removeEventListener("pointerdown", down); canvas.removeEventListener("pointermove", move); canvas.removeEventListener("pointerup", up); canvas.removeEventListener("pointercancel", up); canvas.removeEventListener("keydown", key); canvas.removeEventListener("wheel", wheel); canvas.removeEventListener("webglcontextlost", lost);
        scene.traverse(object => object.geometry?.dispose()); resources.forEach(resource => resource.dispose()); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
      };
      await Promise.all(cards.map(async (card, index) => {
        const frame = new THREE.Group();
        const col = index % columns, row = Math.floor(index / columns), rowCount = Math.min(columns, cards.length - row * columns);
        frame.position.set((col - (rowCount - 1) / 2) * 1.85, ((rows - 1) / 2 - row) * 2.9, 0);
        frame.rotation.z = columns > 1 ? (col - (rowCount - 1) / 2) * -.035 : 0;
        const body = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.55, .045), [edge, edge, edge, edge, paper, back]); frame.add(body); world.add(frame);
        try {
          if (!card.imageUrl) throw new Error("CARD_IMAGE_MISSING");
          const texture = await loader.loadAsync(card.imageUrl);
          if (cancelled) { texture.dispose(); return; }
          texture.colorSpace = THREE.SRGBColorSpace; texture.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); resources.add(texture);
          const ratio = texture.image.width / texture.image.height, faceHeight = Math.min(2.49, 1.54 / ratio), faceWidth = faceHeight * ratio;
          const material = new THREE.MeshBasicMaterial({ map: texture }); resources.add(material);
          const face = new THREE.Mesh(new THREE.PlaneGeometry(faceWidth, faceHeight), material); face.position.z = .024; frame.add(face);
        } catch { if (!cancelled) setStatus("unavailable"); }
      }));
      if (cancelled) return;
      resize(); setStatus(current => current === "unavailable" ? current : "ready");
      const animate = time => {
        if (contextLost) return;
        animation = requestAnimationFrame(animate);
        if (document.hidden) return;
        world.position.y = !reduced.matches && !paused.current && !pointer ? Math.sin(time * .00065) * .035 : 0; render();
      };
      animation = requestAnimationFrame(animate);
    }).catch(() => { if (!cancelled) { teardown?.(); setStatus("unavailable"); } });
    return () => { cancelled = true; teardown?.(); };
  }, [cards]);

  return <div className={styles.sceneWrap}>
    <div className={styles.scene} data-tarot-reading-scene={status} data-tarot-scene-cards={cards.map(card => card.id).join(",")}>
      <div ref={mount} className={styles.canvasMount} hidden={status === "unavailable"} />
      {status === "loading" && <p className={styles.sceneMessage} role="status">Abrindo as cartas em 3D…</p>}
      {status === "unavailable" && <div className={styles.cardFallback}><p>Visualização das cartas · 3D indisponível neste navegador</p><div>{cards.map((card, index) => <figure key={`${card.id}-${index}`}>{card.imageUrl ? <img src={card.imageUrl} alt={card.name} /> : <div className={styles.missingCard}><span aria-hidden="true">◇</span>Imagem não registrada</div>}<figcaption>{card.name}</figcaption></figure>)}</div></div>}
      <span className={styles.sceneMark} aria-hidden="true">TARÔ / CARTAS PRESERVADAS<br />MEMÓRIA EM CENA</span>
    </div>
    <div className={styles.sceneControls}><span>{status === "unavailable" ? "As imagens e a interpretação continuam acessíveis." : "Arraste para girar · roda para aproximar · ← → no teclado"}</span>{status === "ready" && <div><button aria-label="Girar cartas para a esquerda" onClick={() => controls.current?.rotate(-.2)}>↶</button><button aria-label="Girar cartas para a direita" onClick={() => controls.current?.rotate(.2)}>↷</button><button onClick={() => controls.current?.reset()}>Recentrar</button><button aria-pressed={motionPaused} onClick={() => { paused.current = !paused.current; setMotionPaused(paused.current); }}>{motionPaused ? "Retomar movimento" : "Pausar movimento"}</button></div>}</div>
    <div className={styles.cardLabels}>{cards.map((card, index) => <span key={`${card.id}-${index}`}><b>{String(card.number ?? card.id).padStart(2, "0")}</b>{card.name}</span>)}</div>
  </div>;
}
