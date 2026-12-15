import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { RotateCcw } from 'lucide-react';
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

interface OrbitalTechItem {
  name: string;
  category: string;
  role: string;
  ringIndex: number;
  ringLabel: string;
}

const RING_CONFIGS = [
  { radius: 2.55, tiltX: 0.42, tiltZ: -0.24, speed: 0.24, label: 'Core Web & Motion Ring' },
  { radius: 3.95, tiltX: -0.32, tiltZ: 0.28, speed: -0.17, label: 'Frameworks & 3D Spatial Ring' },
  { radius: 5.35, tiltX: 0.22, tiltZ: -0.35, speed: 0.11, label: 'Backend, Commerce & CMS Ring' },
];

const ORBITAL_TECHS: OrbitalTechItem[] = SITE_CONFIG.technologies.map((t, idx) => {
  const ringIndex = idx < 5 ? 0 : idx < 10 ? 1 : 2;
  return {
    name: t.name,
    category: t.category,
    role: t.role,
    ringIndex,
    ringLabel: RING_CONFIGS[ringIndex].label,
  };
});

export default function TechnologyOrbitSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);
  const [selectedIdx, setSelectedIdx] = useState<number>(5); // Default spotlight: React
  const [dragFeedback, setDragFeedback] = useState<'idle' | 'orbit' | 'depth'>('idle');
  const [webglReady, setWebglReady] = useState(true);

  const orbitRef = useRef({
    yaw: 0.2,
    pitch: 0.18,
    velYaw: 0,
    velPitch: 0,
    camDistance: 12.2,
    targetCamDistance: 12.2,
    camElev: 1.5,
    targetCamElev: 1.5,
    scrollProgress: 0,
    isLeftDragging: false,
    isRightDragging: false,
    hoveredIdx: null as number | null,
    selectedIdx: 5,
    suppressContext: false,
  });

  const resetView = () => {
    const o = orbitRef.current;
    o.velYaw = 0;
    o.velPitch = 0;
    o.yaw = 0.2;
    o.pitch = 0.18;
    o.targetCamDistance = window.innerWidth < 768 ? 15.2 : 12.2;
    o.targetCamElev = 1.5;
  };

  // Scroll-controlled camera & progressive orbital spread
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;

    if (prefersReducedMotion()) {
      orbitRef.current.scrollProgress = 0.7;
      return;
    }

    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top bottom',
      end: 'bottom top',
      scrub: true,
      onUpdate: (self) => {
        orbitRef.current.scrollProgress = self.progress;
      },
    });

    return () => st.kill();
  }, []);

  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount || !isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }

    const { renderer, isSoftwareGl } = createStudioRenderer(mount, { alpha: true });
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050706, 0.028);
    const envTexture = attachStudioEnvironment(renderer, scene);

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || 660;
    const initialDist = w < 768 ? 15.2 : 12.2;
    orbitRef.current.camDistance = initialDist;
    orbitRef.current.targetCamDistance = initialDist;

    const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 120);
    camera.position.set(0, 1.5, initialDist);
    camera.lookAt(0, 0, 0);

    // 3-Point Studio Lighting + Core Emerald Radiance
    scene.add(new THREE.HemisphereLight(0x9be2c4, 0x050706, 0.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.1);
    keyLight.position.set(6, 9, 8);
    scene.add(keyLight);

    const coreLight = new THREE.PointLight(0x00c878, 5.5, 22, 1.5);
    coreLight.position.set(0, 0, 0);
    scene.add(coreLight);

    const rig = new THREE.Group();
    scene.add(rig);

    // CENTRAL GLOWING DIGITAL CORE (4-part composite assembly)
    const coreGroup = new THREE.Group();
    const coreCrystal = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.92, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0x061a13,
        metalness: 0.78,
        roughness: 0.14,
        clearcoat: 1.0,
        emissive: 0x00a864,
        emissiveIntensity: 0.85,
      })
    );
    const coreLattice = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.14, 1)),
      new THREE.LineBasicMaterial({ color: 0x00c878, transparent: true, opacity: 0.75 })
    );
    const coreGyro = new THREE.Mesh(
      new THREE.TorusGeometry(1.36, 0.032, 16, 80),
      new THREE.MeshStandardMaterial({
        color: 0xe8eee9,
        metalness: 0.92,
        roughness: 0.16,
        emissive: 0x00c878,
        emissiveIntensity: 0.35,
      })
    );
    coreGyro.rotation.x = Math.PI * 0.35;
    const coreShell = new THREE.Mesh(
      new THREE.SphereGeometry(1.48, 24, 24),
      new THREE.MeshPhysicalMaterial({
        color: 0x00c878,
        transparent: true,
        opacity: 0.08,
        roughness: 0.05,
        depthWrite: false,
      })
    );
    coreGroup.add(coreCrystal, coreLattice, coreGyro, coreShell);
    rig.add(coreGroup);

    // 3 CONCENTRIC ORBITAL RINGS + 15 SCULPTURAL TECH NODES
    const ringGroups: {
      group: THREE.Group;
      ringMat: THREE.MeshStandardMaterial;
      spinAngle: number;
      speed: number;
      baseTiltX: number;
      baseTiltZ: number;
    }[] = [];

    const hitTargets: THREE.Mesh[] = [];
    const techNodes: {
      pivot: THREE.Group;
      meshGroup: THREE.Group;
      nodeMat: THREE.MeshPhysicalMaterial;
      haloMat: THREE.MeshStandardMaterial;
      baseAngle: number;
      ringIdx: number;
      baseRadius: number;
    }[] = [];

    RING_CONFIGS.forEach((rc, rIdx) => {
      const rg = new THREE.Group();
      rg.rotation.x = rc.tiltX;
      rg.rotation.z = rc.tiltZ;

      const ringMat = new THREE.MeshStandardMaterial({
        color: 0x0f3b2a,
        metalness: 0.9,
        roughness: 0.2,
        emissive: 0x00c878,
        emissiveIntensity: 0.22,
      });
      const ringTorus = new THREE.Mesh(
        new THREE.TorusGeometry(rc.radius, 0.022, 16, 128),
        ringMat
      );
      ringTorus.rotation.x = Math.PI / 2;
      rg.add(ringTorus);

      // Subtle dashed outer guide ring
      const guideLine = new THREE.LineLoop(
        new THREE.BufferGeometry().setFromPoints(
          Array.from({ length: 72 }, (_, k) => {
            const a = (k / 72) * Math.PI * 2;
            return new THREE.Vector3(Math.cos(a) * (rc.radius + 0.16), 0, Math.sin(a) * (rc.radius + 0.16));
          })
        ),
        new THREE.LineBasicMaterial({ color: 0xe8eee9, transparent: true, opacity: 0.14 })
      );
      rg.add(guideLine);

      rig.add(rg);
      ringGroups.push({
        group: rg,
        ringMat,
        spinAngle: rIdx * 1.1,
        speed: rc.speed,
        baseTiltX: rc.tiltX,
        baseTiltZ: rc.tiltZ,
      });
    });

    // Place technologies evenly along their assigned rings
    const perRingCounts = [0, 0, 0];
    const ringTotals = [
      ORBITAL_TECHS.filter((t) => t.ringIndex === 0).length,
      ORBITAL_TECHS.filter((t) => t.ringIndex === 1).length,
      ORBITAL_TECHS.filter((t) => t.ringIndex === 2).length,
    ];

    ORBITAL_TECHS.forEach((tech, idx) => {
      const rIdx = tech.ringIndex;
      const slot = perRingCounts[rIdx]++;
      const total = ringTotals[rIdx];
      const angle = (slot / total) * Math.PI * 2;
      const radius = RING_CONFIGS[rIdx].radius;

      const pivot = new THREE.Group();
      pivot.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius);

      const meshGroup = new THREE.Group();
      const nodeMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b2d20,
        metalness: 0.86,
        roughness: 0.18,
        clearcoat: 0.9,
        emissive: 0x004d2c,
        emissiveIntensity: 0.35,
      });
      const haloMat = new THREE.MeshStandardMaterial({
        color: 0x00c878,
        emissive: 0x00c878,
        emissiveIntensity: 0.35,
        metalness: 0.7,
        roughness: 0.2,
      });

      const prismGeo =
        idx % 3 === 0
          ? new THREE.OctahedronGeometry(0.28, 0)
          : idx % 3 === 1
            ? new THREE.BoxGeometry(0.36, 0.36, 0.36)
            : new THREE.DodecahedronGeometry(0.26, 0);

      const prism = new THREE.Mesh(prismGeo, nodeMat);
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.018, 12, 42), haloMat);
      halo.rotation.x = Math.PI / 2.5;
      meshGroup.add(prism, halo);
      pivot.add(meshGroup);

      // Layer 1 proxy collider
      const proxy = new THREE.Mesh(
        new THREE.SphereGeometry(0.65, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.layers.set(1);
      proxy.userData = { index: idx };
      pivot.add(proxy);
      hitTargets.push(proxy);

      ringGroups[rIdx].group.add(pivot);
      techNodes.push({
        pivot,
        meshGroup,
        nodeMat,
        haloMat,
        baseAngle: angle,
        ringIdx: rIdx,
        baseRadius: radius,
      });
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const domEl = renderer.domElement;
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let lastX = 0;
    let lastY = 0;
    let dragDist = 0;
    let lastCast = 0;

    const updateNdc = (cx: number, cy: number) => {
      const rect = domEl.getBoundingClientRect();
      pointerNdc.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((cy - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      lastX = e.clientX;
      lastY = e.clientY;
      dragDist = 0;
      const o = orbitRef.current;

      if (e.button === 2) {
        o.isRightDragging = true;
        o.suppressContext = false;
        setDragFeedback('depth');
      } else {
        o.isLeftDragging = true;
        setDragFeedback('orbit');
      }
      domEl.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      const o = orbitRef.current;

      if (o.isLeftDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragDist += Math.hypot(dx, dy);
        o.velYaw = dx * 0.0055;
        o.velPitch = dy * 0.004;
        o.yaw += o.velYaw;
        o.pitch = THREE.MathUtils.clamp(o.pitch + o.velPitch, -0.75, 0.85);
        return;
      }

      if (o.isRightDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        dragDist += Math.hypot(dx, dy);
        if (dragDist > 4) o.suppressContext = true;
        o.targetCamDistance = THREE.MathUtils.clamp(o.targetCamDistance + dy * 0.025, 7.2, 18.0);
        o.targetCamElev = THREE.MathUtils.clamp(o.targetCamElev - dy * 0.018 + dx * 0.005, -2.5, 5.2);
        return;
      }

      const now = performance.now();
      if (now - lastCast < 45) return;
      lastCast = now;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const hitIdx = hits[0].object.userData.index as number;
        if (o.hoveredIdx !== hitIdx) {
          o.hoveredIdx = hitIdx;
          setHoveredIdx(hitIdx);
        }
        domEl.style.cursor = 'pointer';
      } else {
        if (o.hoveredIdx !== null) {
          o.hoveredIdx = null;
          setHoveredIdx(null);
        }
        domEl.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const o = orbitRef.current;
      const wasClick = dragDist < 7;
      o.isLeftDragging = false;
      o.isRightDragging = false;
      setDragFeedback('idle');
      try {
        domEl.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (e.button === 0 && wasClick) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitTargets, false);
        if (hits.length > 0) {
          const hitIdx = hits[0].object.userData.index as number;
          o.selectedIdx = hitIdx;
          setSelectedIdx(hitIdx);
        }
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      if (orbitRef.current.suppressContext) {
        e.preventDefault();
        orbitRef.current.suppressContext = false;
      }
    };

    domEl.style.cursor = 'grab';
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('contextmenu', onContextMenu);
    domEl.addEventListener('pointerleave', () => {
      orbitRef.current.hoveredIdx = null;
      setHoveredIdx(null);
    });

    const onResize = () => {
      if (!mount) return;
      const nw = mount.clientWidth || window.innerWidth;
      const nh = mount.clientHeight || 660;
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    const reduced = prefersReducedMotion();
    const clock = new THREE.Clock();
    const _worldPos = new THREE.Vector3();
    const _projPos = new THREE.Vector3();
    const _camPos = new THREE.Vector3();
    const _toCam = new THREE.Vector3();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const o = orbitRef.current;
      const pState = pointerManager.state;

      // Apply inertia when released after left-drag
      if (!o.isLeftDragging) {
        o.yaw += o.velYaw;
        o.pitch = THREE.MathUtils.clamp(o.pitch + o.velPitch, -0.75, 0.85);
        o.velYaw *= Math.exp(-3.2 * dt);
        o.velPitch *= Math.exp(-3.2 * dt);
      }

      // Pointer parallax tilt + scroll perspective shift
      const scrollTilt = (o.scrollProgress - 0.5) * 0.42;
      const targetRigYaw = o.yaw + pState.normX * 0.24;
      const targetRigPitch = o.pitch + pState.normY * 0.16 + scrollTilt;

      rig.rotation.y = THREE.MathUtils.damp(rig.rotation.y, targetRigYaw, 6, dt);
      rig.rotation.x = THREE.MathUtils.damp(rig.rotation.x, targetRigPitch, 6, dt);

      // Camera depth / elevation interpolation (right-drag + scroll prominence)
      const scrollZoomBoost = Math.sin(o.scrollProgress * Math.PI) * -1.1;
      o.camDistance = THREE.MathUtils.damp(
        o.camDistance,
        o.targetCamDistance + scrollZoomBoost,
        5,
        dt
      );
      o.camElev = THREE.MathUtils.damp(o.camElev, o.targetCamElev, 5, dt);
      camera.position.set(pState.normX * 0.65, o.camElev, o.camDistance);
      camera.lookAt(0, 0, 0);

      // Core grows more prominent as visitor scrolls through section
      const coreScale = 0.92 + Math.sin(o.scrollProgress * Math.PI) * 0.34;
      coreGroup.scale.setScalar(THREE.MathUtils.damp(coreGroup.scale.x, coreScale, 5, dt));
      if (!reduced) {
        coreCrystal.rotation.y += dt * 0.35;
        coreLattice.rotation.y -= dt * 0.25;
        coreGyro.rotation.z += dt * 0.5;
      }

      const activeRingIdx =
        o.hoveredIdx !== null
          ? ORBITAL_TECHS[o.hoveredIdx].ringIndex
          : ORBITAL_TECHS[o.selectedIdx].ringIndex;

      // Rotate each orbital ring independently (opposite directions & speeds)
      for (let r = 0; r < ringGroups.length; r++) {
        const rg = ringGroups[r];
        const ringFocused = r === activeRingIdx;
        if (!reduced && o.hoveredIdx === null && !o.isLeftDragging) {
          rg.spinAngle += dt * rg.speed;
        }
        rg.group.rotation.y = rg.spinAngle;
        rg.group.rotation.x =
          rg.baseTiltX + (o.scrollProgress - 0.5) * (r % 2 === 0 ? 0.24 : -0.24);
        rg.ringMat.emissiveIntensity = THREE.MathUtils.damp(
          rg.ringMat.emissiveIntensity,
          ringFocused ? 1.15 : 0.2,
          7,
          dt
        );
      }

      // Update each tech node & project label
      const rectW = mount.clientWidth || w;
      const rectH = mount.clientHeight || h;
      const labelReveal = THREE.MathUtils.clamp((o.scrollProgress + 0.25) * 1.4, 0.35, 1);

      camera.getWorldPosition(_camPos);

      for (let i = 0; i < techNodes.length; i++) {
        const tn = techNodes[i];
        const isHovered = o.hoveredIdx === i;
        const isSelected = o.selectedIdx === i;
        const anyHovered = o.hoveredIdx !== null;

        tn.pivot.getWorldPosition(_worldPos);

        // Hover pushes selected node slightly toward camera, others step back
        const targetScale = isHovered ? 1.52 : anyHovered ? 0.72 : isSelected ? 1.24 : 0.96;
        tn.meshGroup.scale.setScalar(
          THREE.MathUtils.damp(tn.meshGroup.scale.x, targetScale, 8, dt)
        );

        const radiusShift = isHovered ? 0.45 : anyHovered ? -0.25 : 0;
        const desiredR = tn.baseRadius + radiusShift;
        tn.pivot.position.x = THREE.MathUtils.damp(
          tn.pivot.position.x,
          Math.cos(tn.baseAngle) * desiredR,
          7,
          dt
        );
        tn.pivot.position.z = THREE.MathUtils.damp(
          tn.pivot.position.z,
          Math.sin(tn.baseAngle) * desiredR,
          7,
          dt
        );

        if (!reduced) {
          tn.meshGroup.rotation.y += dt * (isHovered ? 1.3 : 0.45);
          tn.meshGroup.rotation.x = Math.sin(elapsed + i) * 0.2;
        }

        tn.nodeMat.emissiveIntensity = THREE.MathUtils.damp(
          tn.nodeMat.emissiveIntensity,
          isHovered ? 1.45 : isSelected ? 0.9 : 0.22,
          8,
          dt
        );
        tn.haloMat.emissiveIntensity = THREE.MathUtils.damp(
          tn.haloMat.emissiveIntensity,
          isHovered ? 1.6 : isSelected ? 0.85 : 0.2,
          8,
          dt
        );

        // Project 3D position -> DOM label with depth-aware opacity
        const label = labelRefs.current[i];
        if (label) {
          _toCam.copy(_worldPos).sub(_camPos);
          const depthScore = THREE.MathUtils.clamp(
            1 - (_toCam.length() - 6) / 14,
            0.22,
            1
          );
          _projPos.copy(_worldPos);
          _projPos.y -= 0.46;
          _projPos.project(camera);

          const sx = ((_projPos.x + 1) / 2) * rectW;
          const sy = ((-_projPos.y + 1) / 2) * rectH;
          const opacity = isHovered
            ? 1
            : (anyHovered ? 0.35 : 0.42 + depthScore * 0.58) * labelReveal;

          label.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, 0)`;
          label.style.opacity = opacity.toFixed(2);
          label.style.zIndex = String(Math.round(depthScore * 20) + (isHovered ? 15 : 0));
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
      window.removeEventListener('resize', onResize);
      domEl.removeEventListener('pointerdown', onPointerDown);
      domEl.removeEventListener('pointermove', onPointerMove);
      domEl.removeEventListener('pointerup', onPointerUp);
      domEl.removeEventListener('contextmenu', onContextMenu);
      envTexture.dispose();
      disposeHierarchy(scene);
      renderer.dispose();
      if (domEl.parentNode === mount) {
        mount.removeChild(domEl);
      }
    };
  }, []);

  const activeTech = ORBITAL_TECHS[hoveredIdx ?? selectedIdx] || ORBITAL_TECHS[0];

  return (
    <section
      id="technologies"
      ref={sectionRef}
      aria-labelledby="tech-heading"
      className="relative py-24 sm:py-32 px-5 sm:px-8 border-t border-[#E8EEE9]/10 overflow-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-mono-tabular tracking-[0.22em] text-[#00C878] mb-4">
              TECHNOLOGY &amp; CAPABILITIES · THE TECHNOLOGY CORE
            </p>
            <h2
              id="tech-heading"
              className="font-display text-[clamp(2rem,4vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-[#E8EEE9]"
            >
              <ReactiveText text="Engineered with modern platforms." mode="chars" repelStrength={7} />
            </h2>
          </div>

          <p className="max-w-md text-sm sm:text-base text-[#89958E]">
            Left-drag to spin the concentric orbital rings with inertia, right-drag to adjust camera depth, or hover any node to inspect.
          </p>
        </div>

        {/* Interactive 3D Technology Core Viewport */}
        <div className="relative w-full h-[560px] sm:h-[640px] lg:h-[680px] rounded-xl border border-[#E8EEE9]/12 bg-[#061A13]/25 overflow-hidden select-none">
          <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

          {/* Projected Floating Tech Labels */}
          {webglReady && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {ORBITAL_TECHS.map((tech, idx) => {
                const active = idx === (hoveredIdx ?? selectedIdx);
                return (
                  <button
                    key={tech.name}
                    ref={(el) => {
                      labelRefs.current[idx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => {
                      orbitRef.current.hoveredIdx = idx;
                      setHoveredIdx(idx);
                    }}
                    onMouseLeave={() => {
                      orbitRef.current.hoveredIdx = null;
                      setHoveredIdx(null);
                    }}
                    onClick={() => {
                      orbitRef.current.selectedIdx = idx;
                      setSelectedIdx(idx);
                    }}
                    className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded text-xs font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878] ${
                      active
                        ? 'bg-[#050706]/95 border border-[#00C878] text-[#00C878]'
                        : 'bg-[#050706]/78 border border-[#E8EEE9]/15 text-[#E8EEE9]/85 hover:border-[#00C878]/60'
                    }`}
                  >
                    {tech.name}
                  </button>
                );
              })}
            </div>
          )}

          {/* Fallback if WebGL unavailable */}
          {!webglReady && (
            <div className="p-6 sm:p-10 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4 overflow-y-auto h-full">
              {ORBITAL_TECHS.map((tech, idx) => (
                <button
                  key={tech.name}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className="p-4 rounded-lg border border-[#E8EEE9]/14 bg-[#061A13]/45 text-left hover:border-[#00C878] cursor-pointer"
                >
                  <p className="font-display text-base font-semibold text-[#E8EEE9]">{tech.name}</p>
                  <p className="text-xs text-[#89958E] mt-1">{tech.role}</p>
                </button>
              ))}
            </div>
          )}

          {/* Top-Left Technology Inspection Readout */}
          <div className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6 max-w-sm z-20">
            <div className="bg-[#050706]/90 border border-[#E8EEE9]/14 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs text-[#89958E]">
                <span className="text-[#00C878]">{activeTech.ringLabel}</span>
                <span aria-hidden="true">·</span>
                <span>{activeTech.category}</span>
              </div>
              <h3 className="font-display text-xl sm:text-2xl font-semibold text-[#E8EEE9] mt-1">
                {activeTech.name}
              </h3>
              <p className="text-xs sm:text-sm text-[#89958E] mt-1.5 leading-relaxed">
                {activeTech.role}
              </p>
            </div>
          </div>

          {/* Bottom Unified Dock: Mode Feedback & Reset */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-[780px]">
            <div className="bg-[#050706]/92 border border-[#E8EEE9]/14 rounded-lg px-4 py-2.5 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3 text-xs">
                <span className="font-mono-tabular text-[#00C878]">
                  {dragFeedback === 'orbit'
                    ? 'Manual Orbital Rotation'
                    : dragFeedback === 'depth'
                      ? 'Perspective Depth Mode'
                      : 'Left-Drag: Rotate · Right-Drag: Depth'}
                </span>
              </div>

              <button
                type="button"
                onClick={resetView}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-medium text-[#E8EEE9] hover:text-[#00C878] border border-[#E8EEE9]/15 hover:border-[#00C878]/50 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Reset Orbit</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
