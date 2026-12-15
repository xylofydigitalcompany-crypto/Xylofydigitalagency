import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Maximize2, ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { SITE_CONFIG } from '../data/siteConfig';
import { pointerManager } from '../interaction/pointerManager';
import {
  attachStudioEnvironment,
  createStudioRenderer,
  disposeHierarchy,
  isWebGLAvailable,
  prefersReducedMotion,
  scheduleAfterDraw,
} from '../three/engine';
import ReactiveText from './ReactiveText';

gsap.registerPlugin(ScrollTrigger);

const STAGE_POSITIONS = [
  new THREE.Vector3(-5.0, 0.25, 0.45),
  new THREE.Vector3(-3.0, -0.2, -0.55),
  new THREE.Vector3(-1.0, 0.35, 0.4),
  new THREE.Vector3(1.0, -0.15, -0.45),
  new THREE.Vector3(3.0, 0.3, 0.45),
  new THREE.Vector3(5.0, 0.0, -0.2),
];

interface ChamberHandle {
  root: THREE.Group;
  primaryMat: THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  wireMat: THREE.LineBasicMaterial;
  animate: (dt: number, elapsed: number, intensity: number) => void;
}

function buildCreationChamber(stageIdx: number): ChamberHandle {
  const root = new THREE.Group();

  const primaryMat = new THREE.MeshPhysicalMaterial({
    color: 0x16523a,
    metalness: 0.78,
    roughness: 0.22,
    clearcoat: 0.9,
    emissive: 0x043d26,
    emissiveIntensity: 0.5,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x9fc2b1,
    metalness: 0.88,
    roughness: 0.2,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: 0x00e088,
    emissive: 0x00c878,
    emissiveIntensity: 0.75,
    metalness: 0.45,
    roughness: 0.16,
  });

  const wireMat = new THREE.LineBasicMaterial({
    color: 0x00e088,
    transparent: true,
    opacity: 0.65,
  });

  // Base mechanical plinth ring shared across all 6 chambers
  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.82, 0.98, 0.14, 24),
    trimMat
  );
  plinth.position.y = -1.05;
  root.add(plinth);

  const plinthRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.88, 0.02, 10, 40),
    accentMat
  );
  plinthRing.rotation.x = Math.PI / 2;
  plinthRing.position.y = -0.97;
  root.add(plinthRing);

  if (stageIdx === 0) {
    // 01 DISCOVER: Illuminated scanning chamber with oscillating laser ring
    const rawCrystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.56, 0), primaryMat);
    const scannerRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.028, 14, 48), accentMat);
    scannerRing.rotation.x = Math.PI / 2;
    const cage = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.CylinderGeometry(0.8, 0.8, 1.45, 8, 1, true)),
      wireMat
    );
    root.add(rawCrystal, scannerRing, cage);

    return {
      root,
      primaryMat,
      accentMat,
      wireMat,
      animate: (dt, elapsed, intensity) => {
        rawCrystal.rotation.y += dt * (0.45 + intensity * 0.8);
        scannerRing.position.y = Math.sin(elapsed * (1.8 + intensity)) * 0.56;
        cage.rotation.y -= dt * 0.22;
      },
    };
  }

  if (stageIdx === 1) {
    // 02 STRATEGIZE: Intelligent rotating gyroscope mechanism
    const r1 = new THREE.Mesh(new THREE.TorusGeometry(0.78, 0.036, 16, 64), trimMat);
    const r2 = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.028, 16, 48), accentMat);
    const axisCore = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), primaryMat);
    const gridWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.BoxGeometry(1.0, 1.0, 1.0)),
      wireMat
    );
    root.add(r1, r2, axisCore, gridWire);

    return {
      root,
      primaryMat,
      accentMat,
      wireMat,
      animate: (dt, _elapsed, intensity) => {
        const mult = 1 + intensity * 1.3;
        r1.rotation.y += dt * 0.65 * mult;
        r1.rotation.x += dt * 0.35 * mult;
        r2.rotation.x -= dt * 0.85 * mult;
        r2.rotation.z += dt * 0.4 * mult;
        axisCore.rotation.y -= dt * 0.5 * mult;
        gridWire.rotation.y += dt * 0.18;
      },
    };
  }

  if (stageIdx === 2) {
    // 03 DESIGN: Visual chamber where beveled planes & facets assemble
    const cluster = new THREE.Group();
    const planeGeo = new THREE.BoxGeometry(0.58, 0.42, 0.048);
    const facets: THREE.Mesh[] = [];
    for (let i = 0; i < 4; i++) {
      const m = new THREE.Mesh(planeGeo, i === 0 ? accentMat : primaryMat);
      const angle = (i / 4) * Math.PI * 2;
      m.position.set(Math.cos(angle) * 0.38, (i - 1.5) * 0.2, Math.sin(angle) * 0.38);
      m.rotation.y = -angle;
      cluster.add(m);
      facets.push(m);
    }
    const outerFrame = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.82, 0)),
      wireMat
    );
    root.add(cluster, outerFrame);

    return {
      root,
      primaryMat,
      accentMat,
      wireMat,
      animate: (dt, elapsed, intensity) => {
        cluster.rotation.y += dt * (0.45 + intensity * 0.7);
        outerFrame.rotation.y -= dt * 0.22;
        facets.forEach((f, idx) => {
          f.position.y =
            (idx - 1.5) * 0.2 + Math.sin(elapsed * 1.8 + idx) * (0.07 + intensity * 0.07);
        });
      },
    };
  }

  if (stageIdx === 3) {
    // 04 DEVELOP: Construction forge with interlocked torus-knot core & build rings
    const knot = new THREE.Mesh(
      new THREE.TorusKnotGeometry(0.4, 0.1, 72, 14, 2, 3),
      primaryMat
    );
    const buildRing = new THREE.Mesh(new THREE.TorusGeometry(0.76, 0.028, 12, 64), accentMat);
    buildRing.rotation.x = Math.PI * 0.42;
    const wire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.DodecahedronGeometry(0.84, 0)),
      wireMat
    );
    root.add(knot, buildRing, wire);

    return {
      root,
      primaryMat,
      accentMat,
      wireMat,
      animate: (dt, _elapsed, intensity) => {
        const mult = 1 + intensity * 1.25;
        knot.rotation.y += dt * 0.55 * mult;
        knot.rotation.x += dt * 0.3 * mult;
        buildRing.rotation.z -= dt * 0.85 * mult;
        wire.rotation.y -= dt * 0.2;
      },
    };
  }

  if (stageIdx === 4) {
    // 05 LAUNCH: Expanding concentric thrust rings & forward beacon
    const beacon = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.8, 6), trimMat);
    beacon.rotation.z = -Math.PI / 2;
    const rings: THREE.Mesh[] = [];
    for (let i = 0; i < 3; i++) {
      const tr = new THREE.Mesh(
        new THREE.TorusGeometry(0.46 + i * 0.17, 0.026, 12, 48),
        accentMat
      );
      tr.rotation.y = Math.PI / 2;
      tr.position.x = -0.3 + i * 0.3;
      root.add(tr);
      rings.push(tr);
    }
    root.add(beacon);

    return {
      root,
      primaryMat,
      accentMat,
      wireMat,
      animate: (dt, elapsed, intensity) => {
        beacon.rotation.x += dt * (0.8 + intensity * 1.3);
        rings.forEach((r, idx) => {
          const pulse = 1 + Math.sin(elapsed * 3.0 - idx * 0.8) * (0.07 + intensity * 0.08);
          r.scale.setScalar(pulse);
        });
      },
    };
  }

  // 06 EVOLVE: Completed glowing digital artifact with continuously transforming orbital constellation
  const artifact = new THREE.Mesh(new THREE.IcosahedronGeometry(0.48, 1), accentMat);
  const shell = new THREE.LineSegments(
    new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.74, 1)),
    wireMat
  );
  const satellites = new THREE.Group();
  const satGeo = new THREE.OctahedronGeometry(0.11, 0);
  for (let i = 0; i < 8; i++) {
    const s = new THREE.Mesh(satGeo, trimMat);
    const a = (i / 8) * Math.PI * 2;
    s.position.set(Math.cos(a) * 0.86, Math.sin(a * 2) * 0.22, Math.sin(a) * 0.86);
    satellites.add(s);
  }
  root.add(artifact, shell, satellites);

  return {
    root,
    primaryMat,
    accentMat,
    wireMat,
    animate: (dt, elapsed, intensity) => {
      artifact.rotation.y += dt * (0.5 + intensity);
      shell.rotation.y -= dt * 0.35;
      satellites.rotation.y += dt * (0.75 + intensity * 0.9);
      satellites.rotation.z = Math.sin(elapsed * 0.7) * 0.22;
    },
  };
}

export default function ProcessSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [scrollStage, setScrollStage] = useState(0);
  const [hoveredStage, setHoveredStage] = useState<number | null>(null);
  const [inspectedStage, setInspectedStage] = useState<number | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  const machineRef = useRef({
    scrollStage: 0,
    scrollProgress: 0,
    hoveredStage: null as number | null,
    inspectedStage: null as number | null,
    dragYaw: 0,
    dragPitch: 0.08,
    velYaw: 0,
    velPitch: 0,
    isDragging: false,
  });

  // Progressive scroll-based stage energizing across the section without sticky dead space
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (prefersReducedMotion()) {
      machineRef.current.scrollStage = 5;
      machineRef.current.scrollProgress = 1;
      setScrollStage(5);
      return;
    }

    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top 72%',
      end: 'bottom 32%',
      scrub: 0.35,
      onUpdate: (self) => {
        machineRef.current.scrollProgress = self.progress;
        const idx = Math.min(5, Math.floor(self.progress * 6));
        if (idx !== machineRef.current.scrollStage) {
          machineRef.current.scrollStage = idx;
          setScrollStage(idx);
        }
      },
    });

    return () => st.kill();
  }, []);

  const inspectStage = (idx: number | null) => {
    machineRef.current.inspectedStage = idx;
    setInspectedStage(idx);
    if (idx === null) {
      machineRef.current.dragYaw = 0;
      machineRef.current.dragPitch = 0.08;
      machineRef.current.velYaw = 0;
      machineRef.current.velPitch = 0;
    }
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount || !isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }

    const { renderer, isSoftwareGl } = createStudioRenderer(mount, { alpha: true });
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050706, 0.018);
    const envTexture = attachStudioEnvironment(renderer, scene);

    const getOverviewCamZ = (aspect: number) => {
      // Ensure full -6..+6 machine width fits cleanly at 1920, 1440, 1280, 1024, 768, and 390px
      const halfSpan = 6.35;
      const halfFovRad = THREE.MathUtils.degToRad(22);
      const horizFit = halfSpan / (Math.tan(halfFovRad) * Math.max(0.52, aspect));
      return THREE.MathUtils.clamp(horizFit, 10.8, 22.5);
    };

    const initW = mount.clientWidth || window.innerWidth;
    const initH = mount.clientHeight || 520;
    const camera = new THREE.PerspectiveCamera(44, initW / initH, 0.1, 120);
    camera.position.set(0, 1.8, getOverviewCamZ(initW / initH));

    // High-clarity 3-Point Studio Lighting + Active Stage Spot
    scene.add(new THREE.HemisphereLight(0xaef2d4, 0x071a12, 1.05));

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(6, 10, 8);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0x45e8a3, 1.35);
    fillLight.position.set(-7, 4, 6);
    scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight(0x00c878, 1.75);
    rimLight.position.set(0, 5, -9);
    scene.add(rimLight);

    const activeStageLight = new THREE.PointLight(0x00e088, 6.5, 16, 1.4);
    activeStageLight.position.set(0, 1.6, 2.6);
    scene.add(activeStageLight);

    const machineGroup = new THREE.Group();
    scene.add(machineGroup);

    // Architectural Machine Floor Track
    const gridHelper = new THREE.GridHelper(16, 20, 0x00c878, 0x0f3b2a);
    gridHelper.position.y = -1.18;
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.34;
    machineGroup.add(gridHelper);

    // Curved Energy Conduit Tube connecting all 6 stages
    const conduitCurve = new THREE.CatmullRomCurve3(STAGE_POSITIONS);
    const tubeGeo = new THREE.TubeGeometry(conduitCurve, 96, 0.042, 12, false);
    const tubeMat = new THREE.MeshStandardMaterial({
      color: 0x104430,
      emissive: 0x00c878,
      emissiveIntensity: 0.65,
      metalness: 0.75,
      roughness: 0.22,
    });
    const conduitTube = new THREE.Mesh(tubeGeo, tubeMat);
    machineGroup.add(conduitTube);

    // Instanced Energy Packets traveling continuously from Stage 01 -> 06
    const packetCount = 48;
    const packetGeo = new THREE.SphereGeometry(0.075, 10, 10);
    const packetMat = new THREE.MeshBasicMaterial({ color: 0x34f5a5 });
    const packetsInstanced = new THREE.InstancedMesh(packetGeo, packetMat, packetCount);
    const dummy = new THREE.Object3D();
    machineGroup.add(packetsInstanced);

    // Build all 6 chambers + Layer 1 raycast proxies
    const chambers: ChamberHandle[] = [];
    const hitMeshes: THREE.Mesh[] = [];

    STAGE_POSITIONS.forEach((pos, idx) => {
      const chamber = buildCreationChamber(idx);
      chamber.root.position.copy(pos);
      machineGroup.add(chamber.root);
      chambers.push(chamber);

      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(1.9, 2.3, 1.9),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.copy(pos);
      hitBox.layers.set(1);
      hitBox.userData = { index: idx };
      machineGroup.add(hitBox);
      hitMeshes.push(hitBox);
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const domEl = renderer.domElement;
    domEl.style.width = '100%';
    domEl.style.height = '100%';
    domEl.style.display = 'block';
    domEl.style.cursor = 'grab';

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let lastCast = 0;
    let lastDragX = 0;
    let lastDragY = 0;
    let dragDist = 0;

    const updateNdc = (cx: number, cy: number) => {
      const rect = domEl.getBoundingClientRect();
      pointerNdc.x = ((cx - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      pointerNdc.y = -((cy - rect.top) / Math.max(1, rect.height)) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      machineRef.current.isDragging = true;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      dragDist = 0;
      domEl.style.cursor = 'grabbing';
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const ms = machineRef.current;

      if (ms.isDragging) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        dragDist += Math.hypot(dx, dy);
        ms.velYaw = dx * 0.005;
        ms.velPitch = dy * 0.0035;
        ms.dragYaw = THREE.MathUtils.clamp(ms.dragYaw + ms.velYaw, -0.85, 0.85);
        ms.dragPitch = THREE.MathUtils.clamp(ms.dragPitch + ms.velPitch, -0.35, 0.55);
        return;
      }

      const now = performance.now();
      if (now - lastCast < 45) return;
      lastCast = now;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const hitIdx = hits[0].object.userData.index as number;
        if (ms.hoveredStage !== hitIdx) {
          ms.hoveredStage = hitIdx;
          setHoveredStage(hitIdx);
        }
        domEl.style.cursor = 'pointer';
      } else {
        if (ms.hoveredStage !== null) {
          ms.hoveredStage = null;
          setHoveredStage(null);
        }
        domEl.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const ms = machineRef.current;
      const wasClick = dragDist < 7;
      ms.isDragging = false;
      domEl.style.cursor = 'grab';
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (e.button === 0 && wasClick) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData.index as number;
          inspectStage(hitIdx);
        }
      }
    };

    const onPointerLeave = () => {
      machineRef.current.hoveredStage = null;
      machineRef.current.isDragging = false;
      setHoveredStage(null);
    };

    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointerleave', onPointerLeave);

    const syncSize = () => {
      if (!mount) return;
      const nw = mount.clientWidth;
      const nh = mount.clientHeight;
      if (nw <= 0 || nh <= 0) return;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };

    const resizeObserver = new ResizeObserver(syncSize);
    resizeObserver.observe(mount);
    window.addEventListener('resize', syncSize);

    const reduced = prefersReducedMotion();
    const clock = new THREE.Clock();
    const _lookTarget = new THREE.Vector3();
    const _currentLook = new THREE.Vector3(0, 0, 0);
    const _pt = new THREE.Vector3();
    const _tmpPos = new THREE.Vector3();
    const _worldPos = new THREE.Vector3();
    const _proj = new THREE.Vector3();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const ms = machineRef.current;
      const pState = pointerManager.state;

      const rectW = mount.clientWidth || initW;
      const rectH = mount.clientHeight || initH;
      const aspect = rectW / Math.max(1, rectH);

      const focusIdx = ms.inspectedStage ?? ms.hoveredStage ?? ms.scrollStage;
      const isZoomed = ms.inspectedStage !== null;

      // Inertia damping after manual left-drag rotation
      if (!ms.isDragging) {
        ms.dragYaw = THREE.MathUtils.clamp(ms.dragYaw + ms.velYaw, -0.85, 0.85);
        ms.dragPitch = THREE.MathUtils.clamp(ms.dragPitch + ms.velPitch, -0.35, 0.55);
        ms.velYaw *= Math.exp(-4.5 * dt);
        ms.velPitch *= Math.exp(-4.5 * dt);
      }

      machineGroup.rotation.y = THREE.MathUtils.damp(
        machineGroup.rotation.y,
        ms.dragYaw + pState.normX * 0.08,
        6,
        dt
      );
      machineGroup.rotation.x = THREE.MathUtils.damp(
        machineGroup.rotation.x,
        ms.dragPitch + pState.normY * 0.05,
        6,
        dt
      );

      // Camera positioning: complete overview vs hovered focus vs clicked close-up
      let targetCamX = pState.normX * 0.55;
      let targetCamY = 1.65 + pState.normY * 0.3;
      let targetCamZ = getOverviewCamZ(aspect);

      if (isZoomed && ms.inspectedStage !== null) {
        _tmpPos.copy(STAGE_POSITIONS[ms.inspectedStage]).applyEuler(machineGroup.rotation);
        targetCamX = _tmpPos.x + pState.normX * 0.35;
        targetCamY = _tmpPos.y + 0.72 + pState.normY * 0.25;
        targetCamZ = _tmpPos.z + (aspect < 1 ? 5.2 : 4.15);
        _lookTarget.copy(_tmpPos);
      } else if (ms.hoveredStage !== null) {
        _tmpPos.copy(STAGE_POSITIONS[ms.hoveredStage]).applyEuler(machineGroup.rotation);
        targetCamX = _tmpPos.x * 0.35 + pState.normX * 0.45;
        targetCamY = 1.5;
        targetCamZ = Math.max(9.6, targetCamZ * 0.84);
        _lookTarget.set(_tmpPos.x * 0.4, _tmpPos.y * 0.4, 0);
      } else {
        _lookTarget.set(0, -0.1, 0);
      }

      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 5.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 5.5, dt);
      camera.position.z = THREE.MathUtils.damp(camera.position.z, targetCamZ, 5.5, dt);

      _currentLook.x = THREE.MathUtils.damp(_currentLook.x, _lookTarget.x, 6, dt);
      _currentLook.y = THREE.MathUtils.damp(_currentLook.y, _lookTarget.y, 6, dt);
      _currentLook.z = THREE.MathUtils.damp(_currentLook.z, _lookTarget.z, 6, dt);
      camera.lookAt(_currentLook);

      // Move active stage light smoothly
      const spotPos = STAGE_POSITIONS[focusIdx] || STAGE_POSITIONS[0];
      activeStageLight.position.x = THREE.MathUtils.damp(
        activeStageLight.position.x,
        spotPos.x,
        6,
        dt
      );
      activeStageLight.position.y = THREE.MathUtils.damp(
        activeStageLight.position.y,
        spotPos.y + 1.5,
        6,
        dt
      );

      // Animate traveling energy packets along the 6-stage spline
      const maxReach = Math.max(0.2, (ms.scrollStage + 1) / 6);
      for (let i = 0; i < packetCount; i++) {
        const u = ((elapsed * 0.14 + i / packetCount) % 1) * (isZoomed ? 1 : maxReach);
        conduitCurve.getPointAt(Math.min(1, u), _pt);
        dummy.position.copy(_pt);
        const s = 0.8 + Math.sin(elapsed * 4 + i) * 0.35;
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        packetsInstanced.setMatrixAt(i, dummy.matrix);
      }
      packetsInstanced.instanceMatrix.needsUpdate = true;
      packetsInstanced.computeBoundingSphere();

      tubeMat.emissiveIntensity = THREE.MathUtils.damp(
        tubeMat.emissiveIntensity,
        ms.hoveredStage !== null || isZoomed ? 1.2 : 0.65,
        6,
        dt
      );

      // Animate chambers & project safe, clamped floating DOM markers
      for (let i = 0; i < chambers.length; i++) {
        const ch = chambers[i];
        const isFocused = i === focusIdx;
        const isActivated = i <= ms.scrollStage || isZoomed;
        const dimmed =
          (ms.hoveredStage !== null && ms.hoveredStage !== i) ||
          (isZoomed && ms.inspectedStage !== i);

        const targetScale = isFocused ? 1.16 : dimmed ? 0.86 : 1.0;
        ch.root.scale.setScalar(THREE.MathUtils.damp(ch.root.scale.x, targetScale, 7, dt));

        ch.primaryMat.emissiveIntensity = THREE.MathUtils.damp(
          ch.primaryMat.emissiveIntensity,
          isFocused ? 1.15 : dimmed ? 0.15 : isActivated ? 0.62 : 0.35,
          7,
          dt
        );
        ch.accentMat.emissiveIntensity = THREE.MathUtils.damp(
          ch.accentMat.emissiveIntensity,
          isFocused ? 1.65 : dimmed ? 0.25 : isActivated ? 0.95 : 0.48,
          7,
          dt
        );
        ch.wireMat.opacity = isFocused ? 0.95 : dimmed ? 0.22 : isActivated ? 0.72 : 0.42;

        if (!reduced) {
          ch.animate(dt, elapsed, isFocused ? 1.0 : isActivated ? 0.5 : 0.2);
        }

        const labelBtn = labelRefs.current[i];
        if (labelBtn) {
          ch.root.getWorldPosition(_worldPos);
          _proj.copy(_worldPos);
          _proj.y -= 1.32;
          _proj.project(camera);

          const rawSx = ((_proj.x + 1) / 2) * rectW;
          const rawSy = ((-_proj.y + 1) / 2) * rectH;
          const sx = THREE.MathUtils.clamp(rawSx, 58, Math.max(58, rectW - 58));
          const sy = THREE.MathUtils.clamp(rawSy, 24, Math.max(24, rectH - 36));
          const visible = _proj.z < 1 && rectW > 0;

          labelBtn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, 0)`;
          labelBtn.style.opacity = visible ? (dimmed ? '0.4' : '1') : '0';
          labelBtn.style.pointerEvents = visible ? 'auto' : 'none';
        }
      }

      renderer.render(scene, camera);

      if (reduced) return;
      if (isSoftwareGl) {
        scheduleAfterDraw(renderer, tick, (id) => {
          frameId = id;
        });
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      resizeObserver.disconnect();
      window.removeEventListener('resize', syncSize);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('pointerleave', onPointerLeave);
      envTexture.dispose();
      disposeHierarchy(scene);
      renderer.dispose();
      if (domEl.parentNode === mount) {
        mount.removeChild(domEl);
      }
    };
  }, []);

  const currentFocus = inspectedStage ?? hoveredStage ?? scrollStage;
  const activeStageData =
    SITE_CONFIG.process.stages[currentFocus] || SITE_CONFIG.process.stages[0];

  return (
    <section
      id="process"
      ref={sectionRef}
      aria-labelledby="process-heading"
      className="relative pt-24 sm:pt-28 pb-20 sm:pb-28 px-5 sm:px-8 border-t border-[#E8EEE9]/10"
    >
      <div className="max-w-[1400px] mx-auto space-y-6 sm:space-y-8">
        {/* 1. Section Heading + Short Introductory Description (Clear below fixed navbar) */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-5">
          <div>
            <p className="text-xs font-mono-tabular tracking-[0.22em] text-[#00C878] mb-3">
              HOW WE WORK · THE DIGITAL CREATION MACHINE
            </p>
            <h2
              id="process-heading"
              className="font-display text-[clamp(2rem,4vw,3.5rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-[#E8EEE9]"
            >
              <ReactiveText text={SITE_CONFIG.process.headline} mode="chars" repelStrength={8} />
            </h2>
            <p className="mt-3 max-w-2xl text-sm sm:text-base text-[#89958E] leading-relaxed">
              {SITE_CONFIG.process.supporting} Drag to rotate the 3D machine or select any chamber to inspect how ideas move from discovery to evolution.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {inspectedStage !== null && (
              <button
                type="button"
                onClick={() => inspectStage(null)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
              >
                <Maximize2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Return to Full Machine</span>
              </button>
            )}
          </div>
        </div>

        {/* 2. Dominant Unobstructed 3D Creation Machine Viewport */}
        <div className="relative w-full h-[360px] sm:h-[440px] md:h-[500px] lg:h-[540px] rounded-xl border border-[#E8EEE9]/14 bg-[#061A13]/30 overflow-hidden select-none">
          <div ref={canvasMountRef} className="w-full h-full" />

          {/* Projected 3D Chamber Markers (visible on lg+ where spacing is roomy; stage nav bar handles all devices) */}
          {webglReady && (
            <div className="pointer-events-none hidden lg:block absolute inset-0 overflow-hidden">
              {SITE_CONFIG.process.stages.map((st, idx) => {
                const active = idx === currentFocus;
                return (
                  <button
                    key={st.number}
                    ref={(el) => {
                      labelRefs.current[idx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => {
                      machineRef.current.hoveredStage = idx;
                      setHoveredStage(idx);
                    }}
                    onMouseLeave={() => {
                      machineRef.current.hoveredStage = null;
                      setHoveredStage(null);
                    }}
                    onClick={() => inspectStage(idx)}
                    className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878] ${
                      active
                        ? 'bg-[#050706]/95 border border-[#00C878] text-[#00C878]'
                        : 'bg-[#050706]/82 border border-[#E8EEE9]/16 text-[#E8EEE9]/85 hover:border-[#00C878]/60'
                    }`}
                  >
                    <span className="font-mono-tabular text-[10px] mr-1.5 text-[#00C878]">
                      {st.number}
                    </span>
                    <span>{st.title}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Fallback if WebGL unavailable */}
          {!webglReady && (
            <div className="absolute inset-0 p-6 flex items-center justify-center text-center">
              <p className="text-sm text-[#89958E]">
                Interactive 3D view requires WebGL. Use the six-stage controls below to inspect each creation phase.
              </p>
            </div>
          )}
        </div>

        {/* 3. Dedicated Six-Stage Navigation Bar (Separate from 3D Viewport, Zero Clipping on All Breakpoints) */}
        <nav
          aria-label="Creation Machine Stages"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5"
        >
          {SITE_CONFIG.process.stages.map((st, idx) => {
            const active = idx === currentFocus;
            return (
              <button
                key={st.number}
                type="button"
                onMouseEnter={() => {
                  machineRef.current.hoveredStage = idx;
                  setHoveredStage(idx);
                }}
                onMouseLeave={() => {
                  machineRef.current.hoveredStage = null;
                  setHoveredStage(null);
                }}
                onClick={() => inspectStage(idx)}
                className={`min-h-[46px] px-3.5 py-2.5 rounded-lg border text-left flex items-center gap-2.5 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878] ${
                  active
                    ? 'bg-[#00C878] border-[#00C878] text-[#050706]'
                    : 'bg-[#061A13]/45 border-[#E8EEE9]/12 text-[#E8EEE9] hover:border-[#00C878]/55'
                }`}
              >
                <span
                  className={`font-mono-tabular text-xs shrink-0 ${
                    active ? 'text-[#050706] font-bold' : 'text-[#00C878]'
                  }`}
                >
                  {st.number}
                </span>
                <span className="text-xs sm:text-sm font-semibold tracking-wide truncate">
                  {st.title}
                </span>
              </button>
            );
          })}
        </nav>

        {/* 4. Separate Active Stage Information & Machine Controls Panel */}
        <div className="rounded-xl border border-[#E8EEE9]/12 bg-[#061A13]/30 p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#89958E]">
              <span className="font-mono-tabular text-[#00C878]">
                STAGE {activeStageData.number}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {inspectedStage !== null ? 'Focused Chamber View' : 'Full Machine Overview'}
              </span>
              <span aria-hidden="true">·</span>
              <span>{activeStageData.deliverableFocus}</span>
            </div>

            <h3 className="font-display text-2xl sm:text-3xl font-semibold text-[#E8EEE9]">
              {activeStageData.title}
            </h3>

            <p className="text-sm sm:text-base text-[#89958E] leading-relaxed">
              {activeStageData.detail}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() =>
                inspectStage(
                  ((currentFocus - 1) + SITE_CONFIG.process.stages.length) %
                    SITE_CONFIG.process.stages.length
                )
              }
              aria-label="Inspect previous stage"
              className="h-10 px-3 rounded-md border border-[#E8EEE9]/15 bg-[#050706]/80 text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878] inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={() =>
                inspectStage((currentFocus + 1) % SITE_CONFIG.process.stages.length)
              }
              aria-label="Inspect next stage"
              className="h-10 px-3 rounded-md border border-[#E8EEE9]/15 bg-[#050706]/80 text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878] inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>

            <button
              type="button"
              onClick={() => inspectStage(null)}
              className={`h-10 px-4 rounded-md text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                inspectedStage !== null
                  ? 'bg-[#00C878] hover:bg-[#19DC8C] text-[#050706]'
                  : 'border border-[#E8EEE9]/15 bg-[#050706]/80 text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878]'
              }`}
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Return to Full Machine</span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
