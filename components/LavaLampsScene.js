"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { MarchingCubes } from "three/examples/jsm/objects/MarchingCubes.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { sampleLavaFrame, LAMP_COUNT } from "@/lib/lava-lamps/model";
import styles from "./LavaLamps.module.css";

export default function LavaLampsScene({ engineRef, onReady, onError }) {
  const hostRef = useRef(null);
  const overlayRef = useRef(null);

  useEffect(() => {
    const host = hostRef.current;
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      onError("Não foi possível iniciar o 3D. Ative a aceleração gráfica do navegador e recarregue.");
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    renderer.setClearColor(0x07090b, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.setAttribute("aria-label", "Matriz 3D de 18 lava lamps em movimento");
    renderer.domElement.setAttribute("role", "img");
    host.prepend(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(38, 1, .1, 100);
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.enablePan = false;
    controls.minDistance = 12;
    controls.maxDistance = 32;
    controls.minAzimuthAngle = -.45;
    controls.maxAzimuthAngle = .45;
    controls.minPolarAngle = Math.PI * .38;
    controls.maxPolarAngle = Math.PI * .62;
    scene.add(new THREE.HemisphereLight(0xcbe5ff, 0x242037, 1.4));
    const key = new THREE.DirectionalLight(0xffffff, 2.4);
    key.position.set(-8, 10, 12);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0x638dff, 3);
    rim.position.set(9, 2, -4);
    scene.add(rim);

    const glassGeometry = new THREE.LatheGeometry([
      new THREE.Vector2(.30, -.94), new THREE.Vector2(.43, -.82),
      new THREE.Vector2(.47, -.64), new THREE.Vector2(.43, -.1),
      new THREE.Vector2(.32, .56), new THREE.Vector2(.23, .94)
    ], 36);
    const baseGeometry = new THREE.CylinderGeometry(.31, .44, .43, 32);
    const capGeometry = new THREE.CylinderGeometry(.13, .24, .34, 32);
    const ringGeometry = new THREE.TorusGeometry(.32, .018, 8, 32);
    const metal = new THREE.MeshStandardMaterial({ color: 0x8a95a5, metalness: .88, roughness: .27 });
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xb4daf2, metalness: .15, roughness: .08, transparent: true, opacity: .12, side: THREE.DoubleSide, depthWrite: false });
    const glowCanvas = document.createElement("canvas");
    glowCanvas.width = glowCanvas.height = 64;
    const context = glowCanvas.getContext("2d");
    const gradient = context.createRadialGradient(32, 32, 0, 32, 32, 32);
    gradient.addColorStop(0, "rgba(255,255,255,.4)");
    gradient.addColorStop(.3, "rgba(255,255,255,.12)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 64, 64);
    const glowTexture = new THREE.CanvasTexture(glowCanvas);
    const resources = [glassGeometry, baseGeometry, capGeometry, ringGeometry, metal, glass, glowTexture];
    const initial = sampleLavaFrame(0);
    const lamps = initial.map(lamp => {
      const group = new THREE.Group();
      const body = new THREE.Mesh(glassGeometry, glass);
      group.add(body);
      const base = new THREE.Mesh(baseGeometry, metal);
      base.position.y = -1.1;
      group.add(base);
      const cap = new THREE.Mesh(capGeometry, metal);
      cap.position.y = 1.09;
      group.add(cap);
      const ringMaterial = new THREE.MeshBasicMaterial({ color: lamp.color });
      const ring = new THREE.Mesh(ringGeometry, ringMaterial);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = -.91;
      group.add(ring);
      const waxMaterial = new THREE.MeshStandardMaterial({ color: lamp.color, emissive: lamp.color, emissiveIntensity: .45, metalness: .08, roughness: .26 });
      const wax = new MarchingCubes(24, waxMaterial, false, false, 1600);
      wax.isolation = 55;
      wax.scale.set(.95, 1.35, .95);
      group.add(wax);
      const glowMaterial = new THREE.SpriteMaterial({ map: glowTexture, color: lamp.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: .48 });
      const glow = new THREE.Sprite(glowMaterial);
      glow.scale.set(1.8, 3.1, 1);
      glow.position.z = -.2;
      group.add(glow);
      scene.add(group);
      resources.push(wax.geometry, waxMaterial, ringMaterial, glowMaterial);
      return { group, wax };
    });

    const engine = engineRef.current;
    let width = 1, height = 1, animation, previous = performance.now(), previousDraw = 0, clock = 0;
    const point = new THREE.Vector3();
    const top = new THREE.Vector3();
    const bottom = new THREE.Vector3();
    const huds = Array.from(overlayRef.current.children);
    function resize() {
      width = host.clientWidth;
      height = host.clientHeight;
      renderer.setSize(width, height);
      camera.aspect = width / Math.max(height, 1);
      camera.position.set(0, .25, Math.max(16.8, 17 / camera.aspect));
      controls.target.set(0, 0, 0);
      camera.updateProjectionMatrix();
      controls.update();
    }
    const observer = new ResizeObserver(resize);
    observer.observe(host);
    const lost = event => {
      event.preventDefault();
      onError("O contexto 3D foi interrompido. Recarregue a aba para retomá-lo.");
    };
    renderer.domElement.addEventListener("webglcontextlost", lost);
    const draw = now => {
      animation = requestAnimationFrame(draw);
      const delta = Math.min((now - previous) / 1000, .1);
      previous = now;
      if (document.hidden || now - previousDraw < 1000 / 30) return;
      if (!engine.frozen && !engine.paused) clock += (now - previousDraw < 200 ? (now - previousDraw) / 1000 : delta);
      previousDraw = now;
      const frame = engine.frozen || sampleLavaFrame(clock);
      engine.frame = frame;
      frame.forEach((lamp, index) => {
        const { group, wax } = lamps[index];
        group.position.fromArray(lamp.position);
        if ((!engine.frozen && !engine.paused) || !engine.frozenRendered) {
          wax.reset();
          lamp.blobs.forEach(blob => wax.addBall(blob.x, blob.y, blob.z, blob.strength, 12));
          wax.update();
        }
      });
      engine.frozenRendered = Boolean(engine.frozen || engine.paused);
      controls.update();
      scene.updateMatrixWorld();
      frame.forEach((lamp, index) => {
        const group = lamps[index].group;
        top.set(-.56, 1.38, 0).applyMatrix4(group.matrixWorld).project(camera);
        bottom.set(.56, -1.4, 0).applyMatrix4(group.matrixWorld).project(camera);
        const x = (top.x * .5 + .5) * width, y = (-top.y * .5 + .5) * height;
        const boxWidth = Math.max(15, (bottom.x - top.x) * width / 2);
        const boxHeight = Math.max(30, (top.y - bottom.y) * height / 2);
        const hud = huds[index];
        hud.style.transform = `translate(${x}px, ${y}px)`;
        hud.style.width = `${boxWidth}px`;
        hud.style.height = `${boxHeight}px`;
        hud.dataset.recorded = String(index < engine.recorded);
        const markers = hud.querySelectorAll("i");
        lamp.blobs.forEach((blob, blobIndex) => {
          point.set((blob.x - .5) * 1.9, (blob.y - .5) * 2.7, (blob.z - .5) * 1.9).applyMatrix4(group.matrixWorld).project(camera);
          markers[blobIndex].style.transform = `translate(${(point.x * .5 + .5) * width - x}px, ${(-point.y * .5 + .5) * height - y}px)`;
        });
      });
      renderer.render(scene, camera);
    };
    resize();
    animation = requestAnimationFrame(draw);
    onReady();
    return () => {
      cancelAnimationFrame(animation);
      observer.disconnect();
      controls.dispose();
      renderer.domElement.removeEventListener("webglcontextlost", lost);
      resources.forEach(resource => resource.dispose());
      renderer.dispose();
      renderer.domElement.remove();
      engine.frame = null;
    };
  }, [engineRef, onReady, onError]);

  return <div className={styles.scene} ref={hostRef}>
    <div className={styles.tracking} ref={overlayRef} aria-hidden="true">
      {Array.from({ length: LAMP_COUNT }, (_, index) => <div className={styles.lampBox} key={index}>
        <span>L{String(index + 1).padStart(2, "0")}<b> ✓</b></span>
        {Array.from({ length: 5 }, (_, blob) => <i key={blob} />)}
      </div>)}
    </div>
  </div>;
}
