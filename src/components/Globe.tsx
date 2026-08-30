import { useEffect, useRef } from "react";
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { BIOME_GLOW } from "../domain/palette";
import type { LaborKind, PlanetState } from "../domain/types";

interface GlobeProps {
  planet: PlanetState;
  onViewChange: (yaw: number, pitch: number) => void;
}

const OUTWARD = new THREE.Vector3(0, 0, 1);
const BIOMES = ["barren", "forest", "city", "wasteland", "ocean"] as const;
type Biome = (typeof BIOMES)[number];

function dominantBiome(
  cell: Pick<PlanetState["cells"][number], "forest" | "city" | "wasteland" | "ocean">,
): Biome {
  const energy = cell.forest + cell.city + cell.wasteland + cell.ocean;
  if (energy < 24) return "barren";
  let best: LaborKind = "forest";
  for (const kind of ["city", "wasteland", "ocean"] as LaborKind[]) {
    if (cell[kind] > cell[best]) best = kind;
  }
  return best;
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

function seededRandom(seed = 71423): () => number {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const context = canvas.getContext("2d");
  if (context) {
    const gradient = context.createRadialGradient(128, 128, 8, 128, 128, 128);
    gradient.addColorStop(0, "rgba(255,255,255,0.95)");
    gradient.addColorStop(0.34, "rgba(255,248,198,0.5)");
    gradient.addColorStop(1, "rgba(255,255,255,0)");
    context.fillStyle = gradient;
    context.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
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
    const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 60);
    camera.position.set(0, 0, 7.4);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.02;
    renderer.domElement.style.display = "block";
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    renderer.domElement.setAttribute("aria-hidden", "true");
    host.appendChild(renderer.domElement);

    const glowTexture = makeGlowTexture();
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTexture,
        color: 0xffffff,
        transparent: true,
        opacity: 0.76,
        depthWrite: false,
        depthTest: false,
      }),
    );
    glow.position.set(0, 0.1, -3);
    glow.scale.set(8.5, 8.5, 1);
    scene.add(glow);

    const world = new THREE.Group();
    world.rotation.order = "YXZ";
    scene.add(world);

    scene.add(new THREE.HemisphereLight(0xfff8dc, 0xf15b91, 1.42));
    const sun = new THREE.DirectionalLight(0xffffff, 1.72);
    sun.position.set(4.6, 5.8, 7);
    scene.add(sun);
    const candyFill = new THREE.DirectionalLight(0xff6dad, 0.72);
    candyFill.position.set(-5, -2, 3.5);
    scene.add(candyFill);
    const aquaRim = new THREE.DirectionalLight(0x67e8ff, 0.88);
    aquaRim.position.set(-4, 3, -5);
    scene.add(aquaRim);

    const core = new THREE.Mesh(
      new THREE.SphereGeometry(1.73, 42, 28),
      new THREE.MeshPhysicalMaterial({
        color: 0x16a9ef,
        roughness: 0.34,
        metalness: 0,
        clearcoat: 0.72,
        clearcoatRoughness: 0.28,
        flatShading: true,
      }),
    );
    world.add(core);

    const atmosphere = new THREE.Mesh(
      new THREE.SphereGeometry(2.04, 42, 28),
      new THREE.MeshBasicMaterial({
        color: 0xfff4c4,
        transparent: true,
        opacity: 0.1,
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    world.add(atmosphere);

    const tileGeometry = new RoundedBoxGeometry(0.315, 0.315, 0.2, 2, 0.045);
    const tileLayers = BIOMES.map((kind) => {
      const material = new THREE.MeshToonMaterial({
        color: BIOME_GLOW[kind],
      });
      const mesh = new THREE.InstancedMesh(tileGeometry, material, planet.cells.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      world.add(mesh);
      return { kind, material, mesh };
    });

    const sproutGeometry = new RoundedBoxGeometry(0.17, 0.17, 0.2, 2, 0.04);
    const sproutLayers = BIOMES.filter((kind) => kind !== "barren").map((kind) => {
      const material = new THREE.MeshToonMaterial({
        color: new THREE.Color(BIOME_GLOW[kind]).offsetHSL(0, 0.04, 0.08),
      });
      const mesh = new THREE.InstancedMesh(sproutGeometry, material, planet.cells.length);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      world.add(mesh);
      return { kind, material, mesh };
    });

    const pulse = new THREE.Mesh(
      new THREE.TorusGeometry(0.32, 0.035, 10, 48),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    pulse.visible = false;
    world.add(pulse);

    const beacon = new THREE.Mesh(
      new RoundedBoxGeometry(0.12, 0.12, 0.62, 2, 0.035),
      new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    beacon.visible = false;
    world.add(beacon);

    const orbitMaterials: THREE.LineBasicMaterial[] = [];
    const orbitGeometries: THREE.BufferGeometry[] = [];
    const orbitGroup = new THREE.Group();
    const orbitColors = [0xffffff, 0xfff0f6, 0xff8bc2];
    for (let i = 0; i < 3; i++) {
      const curve = new THREE.EllipseCurve(0, 0, 2.62 + i * 0.31, 2.62 + i * 0.31, 0, Math.PI * 2);
      const geometry = new THREE.BufferGeometry().setFromPoints(
        curve.getPoints(180).map((point) => new THREE.Vector3(point.x, point.y, 0)),
      );
      const material = new THREE.LineBasicMaterial({
        color: orbitColors[i],
        transparent: true,
        opacity: 0.2 - i * 0.035,
        depthWrite: false,
      });
      const line = new THREE.LineLoop(geometry, material);
      line.rotation.x = 1.08 + i * 0.09;
      line.rotation.z = -0.2 + i * 0.18;
      orbitGroup.add(line);
      orbitGeometries.push(geometry);
      orbitMaterials.push(material);
    }
    scene.add(orbitGroup);

    const random = seededRandom();
    const confettiGeometry = new RoundedBoxGeometry(0.16, 0.16, 0.045, 2, 0.035);
    const confettiMaterial = new THREE.MeshBasicMaterial({
      color: 0xfff9e8,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
      toneMapped: false,
    });
    const confettiCount = 38;
    const confetti = new THREE.InstancedMesh(confettiGeometry, confettiMaterial, confettiCount);
    const confettiDummy = new THREE.Object3D();
    for (let i = 0; i < confettiCount; i++) {
      let x = (random() - 0.5) * 12;
      let y = (random() - 0.5) * 6.4;
      if (Math.abs(x) < 2.8 && Math.abs(y) < 2.5) x += x < 0 ? -3 : 3;
      confettiDummy.position.set(x, y, -1.4 - random() * 2.2);
      confettiDummy.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
      const size = 0.5 + random() * 1.45;
      confettiDummy.scale.setScalar(size);
      confettiDummy.updateMatrix();
      confetti.setMatrixAt(i, confettiDummy.matrix);
    }
    scene.add(confetti);

    const dummy = new THREE.Object3D();
    const normal = new THREE.Vector3();
    let pulseUntil = 0;
    let focusUntil = 0;
    let lastEventId: string | null = planetRef.current.recent[0]?.id ?? null;
    let focusYaw = THREE.MathUtils.degToRad(planetRef.current.view.yaw);
    let focusPitch = THREE.MathUtils.degToRad(planetRef.current.view.pitch);

    const paint = (state: PlanetState, nowMs: number) => {
      const latest = state.recent[0];
      const highlightActive = Boolean(latest && nowMs - latest.at < 5200);

      for (let i = 0; i < state.cells.length; i++) {
        const cell = state.cells[i];
        const energy = cell.forest + cell.city + cell.wasteland + cell.ocean;
        const biome = dominantBiome(cell);
        const growth = Math.min(1.9, Math.log10(energy + 1) * 0.62);
        normal.copy(latLngToVec(cell.lat, cell.lng, 1)).normalize();

        dummy.position.copy(normal).multiplyScalar(1.81 + growth * 0.04);
        dummy.quaternion.setFromUnitVectors(OUTWARD, normal);
        const tileScale = energy > 0 ? 1.04 : 0.94;
        let pulseBoost = 1;
        if (highlightActive && latest) {
          const dLat = Math.abs(cell.lat - latest.lat);
          let dLng = Math.abs(cell.lng - latest.lng);
          if (dLng > 180) dLng = 360 - dLng;
          const distance = dLat * dLat + dLng * dLng;
          if (distance < 17 * 17) {
            const falloff = 1 - distance / (17 * 17);
            const age = Math.max(0, 1 - (nowMs - latest.at) / 5200);
            pulseBoost += falloff * age * 0.18;
          }
        }
        dummy.scale.set(tileScale * pulseBoost, tileScale * pulseBoost, 1 + growth * 0.72);
        dummy.updateMatrix();
        const activeTile = tileLayers.find((layer) => layer.kind === biome);
        activeTile?.mesh.setMatrixAt(i, dummy.matrix);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        for (const layer of tileLayers) {
          if (layer !== activeTile) layer.mesh.setMatrixAt(i, dummy.matrix);
        }

        if (energy > 80 && cell.i % 4 === 0) {
          const sproutHeight = 0.48 + Math.min(0.72, Math.log10(energy + 1) * 0.24);
          dummy.position.copy(normal).multiplyScalar(1.99 + sproutHeight * 0.035);
          dummy.quaternion.setFromUnitVectors(OUTWARD, normal);
          dummy.scale.set(0.68, 0.68, sproutHeight);
        } else {
          dummy.position.copy(normal).multiplyScalar(1.9);
          dummy.quaternion.setFromUnitVectors(OUTWARD, normal);
          dummy.scale.setScalar(0.001);
        }
        dummy.updateMatrix();
        const activeSprout = sproutLayers.find((layer) => layer.kind === biome);
        activeSprout?.mesh.setMatrixAt(i, dummy.matrix);
        dummy.scale.setScalar(0.001);
        dummy.updateMatrix();
        for (const layer of sproutLayers) {
          if (layer !== activeSprout) layer.mesh.setMatrixAt(i, dummy.matrix);
        }
      }

      tileLayers.forEach((layer) => {
        layer.mesh.instanceMatrix.needsUpdate = true;
      });
      sproutLayers.forEach((layer) => {
        layer.mesh.instanceMatrix.needsUpdate = true;
      });

      if (latest && latest.id !== lastEventId) {
        lastEventId = latest.id;
        pulseUntil = nowMs + 4600;
        focusUntil = nowMs + 5400;
        focusYaw = THREE.MathUtils.degToRad(latest.lng);
        focusPitch = THREE.MathUtils.degToRad(THREE.MathUtils.clamp(latest.lat, -62, 62));
        normal.copy(latLngToVec(latest.lat, latest.lng, 1)).normalize();
        const markerPosition = normal.clone().multiplyScalar(2.32);
        const markerRotation = new THREE.Quaternion().setFromUnitVectors(OUTWARD, normal);
        pulse.position.copy(markerPosition);
        pulse.quaternion.copy(markerRotation);
        beacon.position.copy(normal).multiplyScalar(2.53);
        beacon.quaternion.copy(markerRotation);
        const markerColor = new THREE.Color(BIOME_GLOW[latest.kind]);
        (pulse.material as THREE.MeshBasicMaterial).color.copy(markerColor);
        (beacon.material as THREE.MeshBasicMaterial).color.copy(markerColor);
        pulse.visible = true;
        beacon.visible = true;
      }
    };
    paint(planetRef.current, Date.now());

    let yaw = THREE.MathUtils.degToRad(planetRef.current.view.yaw);
    let pitch = THREE.MathUtils.degToRad(planetRef.current.view.pitch);
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let auto = !reducedMotion;
    let lastPainted = planetRef.current.updatedAt;
    let lastEventPainted = planetRef.current.recent[0]?.id ?? null;
    let viewDirty = false;
    let resizeQueued = false;
    let resizeRaf = 0;
    let lastW = 0;
    let lastH = 0;

    const applyView = () => {
      world.rotation.y = yaw;
      world.rotation.x = pitch;
    };
    applyView();

    const resize = () => {
      resizeQueued = false;
      resizeRaf = 0;
      const width = Math.max(1, Math.floor(host.clientWidth));
      const height = Math.max(1, Math.floor(host.clientHeight));
      if (width === lastW && height === lastH) return;
      lastW = width;
      lastH = height;
      camera.aspect = width / height;
      camera.position.z = camera.aspect < 0.85 ? 9.2 : camera.aspect < 1.25 ? 8.15 : 7.4;
      camera.updateProjectionMatrix();
      renderer.setSize(width, height, false);
    };
    resize();
    const resizeObserver = new ResizeObserver(() => {
      if (resizeQueued) return;
      resizeQueued = true;
      resizeRaf = requestAnimationFrame(resize);
    });
    resizeObserver.observe(host);

    const commitView = () => {
      onViewChangeRef.current(THREE.MathUtils.radToDeg(yaw), THREE.MathUtils.radToDeg(pitch));
      viewDirty = false;
    };

    const onDown = (event: PointerEvent) => {
      if (event.button !== undefined && event.button !== 0) return;
      dragging = true;
      auto = false;
      focusUntil = 0;
      lastX = event.clientX;
      lastY = event.clientY;
      host.setPointerCapture(event.pointerId);
    };
    const onMove = (event: PointerEvent) => {
      if (!dragging) return;
      yaw += (event.clientX - lastX) * 0.007;
      pitch = THREE.MathUtils.clamp(pitch + (event.clientY - lastY) * 0.006, -1.1, 1.1);
      lastX = event.clientX;
      lastY = event.clientY;
      applyView();
      viewDirty = true;
    };
    const onUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      try {
        host.releasePointerCapture(event.pointerId);
      } catch {
        // Pointer capture may already be released by the browser.
      }
      if (viewDirty) commitView();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const step = event.shiftKey ? 0.18 : 0.08;
      let handled = true;
      switch (event.key) {
        case "ArrowLeft":
          yaw -= step;
          break;
        case "ArrowRight":
          yaw += step;
          break;
        case "ArrowUp":
          pitch = Math.max(-1.1, pitch - step * 0.75);
          break;
        case "ArrowDown":
          pitch = Math.min(1.1, pitch + step * 0.75);
          break;
        case "Home":
          yaw = 0;
          pitch = 0;
          break;
        case " ":
        case "Spacebar":
          auto = !auto;
          break;
        default:
          handled = false;
      }
      if (!handled) return;
      event.preventDefault();
      focusUntil = 0;
      if (event.key !== " " && event.key !== "Spacebar") auto = false;
      applyView();
      commitView();
    };

    host.addEventListener("pointerdown", onDown);
    host.addEventListener("pointermove", onMove);
    host.addEventListener("pointerup", onUp);
    host.addEventListener("pointercancel", onUp);
    host.addEventListener("keydown", onKeyDown);

    let animationFrame = 0;
    const tick = (time: number) => {
      const state = planetRef.current;
      const now = Date.now();
      const latestId = state.recent[0]?.id ?? null;
      if (state.updatedAt !== lastPainted || latestId !== lastEventPainted || now < pulseUntil) {
        paint(state, now);
        lastPainted = state.updatedAt;
        lastEventPainted = latestId;
      }

      if (!dragging) {
        if (focusUntil > now) {
          yaw += (focusYaw - yaw) * 0.055;
          pitch += (focusPitch - pitch) * 0.055;
        } else if (auto) {
          yaw += 0.00125;
        } else {
          const targetYaw = THREE.MathUtils.degToRad(state.view.yaw);
          const targetPitch = THREE.MathUtils.degToRad(state.view.pitch);
          yaw += (targetYaw - yaw) * 0.035;
          pitch += (targetPitch - pitch) * 0.035;
        }
        applyView();
      }

      if (pulse.visible) {
        const remaining = pulseUntil - now;
        if (remaining <= 0) {
          pulse.visible = false;
          beacon.visible = false;
        } else {
          const life = remaining / 4600;
          const wave = reducedMotion ? 1 : 0.84 + Math.sin(time * 0.009) * 0.16;
          (pulse.material as THREE.MeshBasicMaterial).opacity = 0.82 * life;
          pulse.scale.setScalar((1 + (1 - life) * 4.2) * wave);
          (beacon.material as THREE.MeshBasicMaterial).opacity = 0.58 * life;
          beacon.scale.set(1, 1, reducedMotion ? 1 : 0.8 + wave * 0.3);
        }
      }

      if (!reducedMotion) {
        world.position.y = Math.sin(time * 0.00085) * 0.055;
        orbitGroup.rotation.z = time * 0.000035;
        confetti.rotation.z = Math.sin(time * 0.00018) * 0.035;
      }
      renderer.render(scene, camera);
      animationFrame = requestAnimationFrame(tick);
    };
    animationFrame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(animationFrame);
      cancelAnimationFrame(resizeRaf);
      resizeObserver.disconnect();
      host.removeEventListener("pointerdown", onDown);
      host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp);
      host.removeEventListener("pointercancel", onUp);
      host.removeEventListener("keydown", onKeyDown);
      tileGeometry.dispose();
      tileLayers.forEach((layer) => layer.material.dispose());
      sproutGeometry.dispose();
      sproutLayers.forEach((layer) => layer.material.dispose());
      core.geometry.dispose();
      (core.material as THREE.Material).dispose();
      atmosphere.geometry.dispose();
      (atmosphere.material as THREE.Material).dispose();
      pulse.geometry.dispose();
      (pulse.material as THREE.Material).dispose();
      beacon.geometry.dispose();
      (beacon.material as THREE.Material).dispose();
      confettiGeometry.dispose();
      confettiMaterial.dispose();
      orbitGeometries.forEach((geometry) => geometry.dispose());
      orbitMaterials.forEach((material) => material.dispose());
      glowTexture.dispose();
      (glow.material as THREE.Material).dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (renderer.domElement.parentElement === host) host.removeChild(renderer.domElement);
    };
  }, []);

  return (
    <div
      className="globe"
      ref={hostRef}
      role="region"
      tabIndex={0}
      aria-label="Laboria. Drag or use arrow keys to rotate the planet. Space toggles rotation. Home resets the view."
    />
  );
}
