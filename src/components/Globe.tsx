import { useEffect, useRef } from "react";
import * as THREE from "three";
import { cellColor } from "../domain/palette";
import type { PlanetState } from "../domain/types";

interface GlobeProps {
  planet: PlanetState;
  onViewChange: (yaw: number, pitch: number) => void;
}

function latLngToVec(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = THREE.MathUtils.degToRad(90 - lat);
  const theta = THREE.MathUtils.degToRad(lng + 90);
  return new THREE.Vector3(
    radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

export function Globe({ planet, onViewChange }: GlobeProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const planetRef = useRef(planet);
  const onViewChangeRef = useRef(onViewChange);
  planetRef.current = planet;
  onViewChangeRef.current = onViewChange;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07040c, 0.045);

    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 80);
    camera.position.set(0, 0, 6.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setClearColor(0x000000, 0);
    host.appendChild(renderer.domElement);

    const root = new THREE.Group();
    scene.add(root);

    const ambient = new THREE.AmbientLight(0x6b5a88, 0.55);
    scene.add(ambient);
    const sun = new THREE.DirectionalLight(0xffe6c4, 1.35);
    sun.position.set(4.2, 2.4, 3.2);
    scene.add(sun);
    const rim = new THREE.DirectionalLight(0x4aa3ff, 0.45);
    rim.position.set(-3, -1, -2);
    scene.add(rim);

    const starsGeo = new THREE.BufferGeometry();
    const starCount = 900;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      const r = 18 + Math.random() * 22;
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(2 * Math.random() - 1);
      starPos[i * 3] = r * Math.sin(b) * Math.cos(a);
      starPos[i * 3 + 1] = r * Math.cos(b);
      starPos[i * 3 + 2] = r * Math.sin(b) * Math.sin(a);
    }
    starsGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const stars = new THREE.Points(
      starsGeo,
      new THREE.PointsMaterial({ color: 0xe8dcff, size: 0.035, transparent: true, opacity: 0.7 }),
    );
    scene.add(stars);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.92, 64, 48),
      new THREE.MeshStandardMaterial({
        color: 0x3a2a22,
        roughness: 0.92,
        metalness: 0.08,
        emissive: 0x1a0c08,
        emissiveIntensity: 0.18,
      }),
    );
    root.add(core);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.08, 48, 32),
      new THREE.MeshBasicMaterial({
        color: 0x7a4cff,
        transparent: true,
        opacity: 0.07,
        side: THREE.BackSide,
      }),
    );
    root.add(atmosphere);

    const instanced = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.055, 10, 8),
      new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0.12 }),
      planet.cells.length,
    );
    instanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    root.add(instanced);

    const dummy = new THREE.Object3D();
    const color = new THREE.Color();

    const paint = (state: PlanetState) => {
      for (let i = 0; i < state.cells.length; i++) {
        const cell = state.cells[i];
        const energy = cell.forest + cell.city + cell.wasteland + cell.ocean;
        const radius = 1.98 + Math.min(0.18, Math.log10(energy + 10) * 0.04);
        const pos = latLngToVec(cell.lat, cell.lng, radius);
        dummy.position.copy(pos);
        const scale = 0.72 + Math.min(1.8, energy / 1800);
        dummy.scale.setScalar(scale);
        dummy.lookAt(0, 0, 0);
        dummy.updateMatrix();
        instanced.setMatrixAt(i, dummy.matrix);
        const [r, g, b] = cellColor(cell);
        color.setRGB(r, g, b);
        instanced.setColorAt(i, color);
      }
      instanced.instanceMatrix.needsUpdate = true;
      if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
    };
    paint(planetRef.current);

    let yaw = THREE.MathUtils.degToRad(planetRef.current.view.yaw);
    let pitch = THREE.MathUtils.degToRad(planetRef.current.view.pitch);
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let auto = true;
    let lastPainted = planetRef.current.updatedAt;

    const applyView = () => {
      root.rotation.y = yaw;
      root.rotation.x = pitch;
    };
    applyView();

    const resize = () => {
      const w = host.clientWidth;
      const h = host.clientHeight;
      camera.aspect = w / Math.max(1, h);
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(host);

    const onDown = (e: PointerEvent) => {
      dragging = true;
      auto = false;
      lastX = e.clientX;
      lastY = e.clientY;
      host.setPointerCapture(e.pointerId);
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      lastX = e.clientX;
      lastY = e.clientY;
      yaw += dx * 0.008;
      pitch = Math.max(-1.2, Math.min(1.2, pitch + dy * 0.006));
      applyView();
    };
    const onUp = (e: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      host.releasePointerCapture(e.pointerId);
      onViewChangeRef.current(THREE.MathUtils.radToDeg(yaw), THREE.MathUtils.radToDeg(pitch));
    };

    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);

    let raf = 0;
    const tick = () => {
      const state = planetRef.current;
      if (state.updatedAt !== lastPainted) {
        paint(state);
        lastPainted = state.updatedAt;
      }
      if (!dragging) {
        const targetYaw = THREE.MathUtils.degToRad(state.view.yaw);
        const targetPitch = THREE.MathUtils.degToRad(state.view.pitch);
        if (auto) yaw += 0.0016;
        else {
          yaw += (targetYaw - yaw) * 0.04;
          pitch += (targetPitch - pitch) * 0.04;
        }
        applyView();
      }
      stars.rotation.y += 0.00025;
      renderer.render(scene, camera);
      raf = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      renderer.dispose();
      instanced.geometry.dispose();
      (instanced.material as THREE.Material).dispose();
      core.geometry.dispose();
      (core.material as THREE.Material).dispose();
      atmosphere.geometry.dispose();
      (atmosphere.material as THREE.Material).dispose();
      starsGeo.dispose();
      (stars.material as THREE.Material).dispose();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return <div className="globe" ref={hostRef} aria-label="Laboria globe" />;
}

