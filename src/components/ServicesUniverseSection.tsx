import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowUpRight, ChevronLeft, ChevronRight, X, Check } from 'lucide-react';
import { SERVICES, ServiceGeometryType, ServiceItem } from '../data/services';
import { PORTFOLIO_PROJECTS } from '../data/projects';
import {
  attachStudioEnvironment,
  createStudioRenderer,
  disposeHierarchy,
  isWebGLAvailable,
  prefersReducedMotion,
  scheduleAfterDraw,
} from '../three/engine';
import Magnetic from './Magnetic';
import ReactiveText from './ReactiveText';

interface ServicesUniverseSectionProps {
  onInquireService: (serviceTitle: string) => void;
  onSelectProject: (projectId: string) => void;
}

function buildServiceEmblem(
  type: ServiceGeometryType,
  coreMat: THREE.MeshPhysicalMaterial,
  accentMat: THREE.MeshStandardMaterial,
  wireMat: THREE.LineBasicMaterial
): THREE.Group {
  const group = new THREE.Group();

  // Outer precision gimbal ring (shared motif)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.022, 16, 64), accentMat);
  ring.rotation.x = Math.PI * 0.35;
  group.add(ring);

  // Inner bespoke geometry per service discipline
  let primaryGeo: THREE.BufferGeometry;
  switch (type) {
    case 'browserPrism': {
      const shape = new THREE.Shape();
      shape.moveTo(-0.34, -0.24);
      shape.lineTo(0.34, -0.24);
      shape.lineTo(0.34, 0.24);
      shape.lineTo(-0.34, 0.24);
      shape.closePath();
      primaryGeo = new THREE.ExtrudeGeometry(shape, {
        depth: 0.1,
        bevelEnabled: true,
        bevelThickness: 0.025,
        bevelSize: 0.025,
        bevelSegments: 2,
      });
      primaryGeo.center();
      break;
    }
    case 'layeredGrid':
      primaryGeo = new THREE.BoxGeometry(0.46, 0.46, 0.46);
      break;
    case 'facetedVault':
      primaryGeo = new THREE.OctahedronGeometry(0.38, 0);
      break;
    case 'interlockedCore':
      primaryGeo = new THREE.TorusKnotGeometry(0.24, 0.07, 64, 12, 2, 3);
      break;
    case 'modularStack':
      primaryGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.48, 6);
      break;
    case 'signalBeacon':
      primaryGeo = new THREE.ConeGeometry(0.34, 0.56, 6);
      break;
    case 'lensAperture':
      primaryGeo = new THREE.TorusGeometry(0.28, 0.085, 16, 36);
      break;
    case 'orbitalNodes':
      primaryGeo = new THREE.DodecahedronGeometry(0.34, 0);
      break;
    case 'editorialFrame': {
      const frameShape = new THREE.Shape();
      frameShape.moveTo(-0.26, -0.36);
      frameShape.lineTo(0.26, -0.36);
      frameShape.lineTo(0.26, 0.36);
      frameShape.lineTo(-0.26, 0.36);
      frameShape.closePath();
      primaryGeo = new THREE.ExtrudeGeometry(frameShape, {
        depth: 0.08,
        bevelEnabled: true,
        bevelThickness: 0.02,
        bevelSize: 0.02,
        bevelSegments: 2,
      });
      primaryGeo.center();
      break;
    }
    case 'kineticRibbon':
      primaryGeo = new THREE.TorusKnotGeometry(0.23, 0.055, 64, 10, 3, 2);
      break;
    case 'monolithCrest':
      primaryGeo = new THREE.TetrahedronGeometry(0.42, 0);
      break;
    case 'neuralLattice':
    default:
      primaryGeo = new THREE.IcosahedronGeometry(0.35, 1);
      break;
  }

  const coreMesh = new THREE.Mesh(primaryGeo, coreMat);
  group.add(coreMesh);

  const edges = new THREE.LineSegments(new THREE.EdgesGeometry(primaryGeo, 20), wireMat);
  edges.scale.setScalar(1.06);
  group.add(edges);

  return group;
}

export default function ServicesUniverseSection({
  onInquireService,
  onSelectProject,
}: ServicesUniverseSectionProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const labelRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [modalService, setModalService] = useState<ServiceItem | null>(null);
  const [webglReady, setWebglReady] = useState(true);

  const stateRef = useRef({
    targetYaw: 0,
    currentYaw: 0,
    targetPitch: 0.24,
    currentPitch: 0.24,
    isDragging: false,
    isHoveringNode: false,
    activeIdx: 0,
    hoveredIdx: null as number | null,
    dragDistance: 0,
  });

  const rotateToIndex = (index: number) => {
    const normalized = ((index % SERVICES.length) + SERVICES.length) % SERVICES.length;
    setActiveIndex(normalized);
    stateRef.current.activeIdx = normalized;

    // Shortest angular path so front node faces camera (+Z)
    const step = (Math.PI * 2) / SERVICES.length;
    const desired = -normalized * step;
    const current = stateRef.current.targetYaw;
    const diff = Math.atan2(Math.sin(desired - current), Math.cos(desired - current));
    stateRef.current.targetYaw = current + diff;
  };

  useEffect(() => {
    const mount = canvasMountRef.current;
    const viewport = viewportRef.current;
    if (!mount || !viewport || !isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }

    const { renderer, isSoftwareGl } = createStudioRenderer(mount, { alpha: true });
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const envTexture = attachStudioEnvironment(renderer, scene);

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || 620;
    const camera = new THREE.PerspectiveCamera(44, w / h, 0.1, 100);
    camera.position.set(0, 1.35, w < 768 ? 13.5 : 10.6);
    camera.lookAt(0, 0, 0);

    // 3-Point Studio Lighting
    scene.add(new THREE.HemisphereLight(0x90e0be, 0x050706, 0.6));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.0);
    keyLight.position.set(4, 8, 8);
    scene.add(keyLight);

    const frontSpot = new THREE.PointLight(0x00c878, 4.5, 16, 1.5);
    frontSpot.position.set(0, 1.2, 6.2);
    scene.add(frontSpot);

    const universe = new THREE.Group();
    scene.add(universe);

    // Structural Orbital Rings & Radial Spokes (Composite architecture)
    const orbitRadius = w < 768 ? 3.85 : 4.55;
    const ringGeo = new THREE.TorusGeometry(orbitRadius, 0.014, 12, 128);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x00c878,
      emissive: 0x004e2f,
      emissiveIntensity: 0.7,
      metalness: 0.9,
      roughness: 0.2,
    });
    const mainOrbit = new THREE.Mesh(ringGeo, ringMat);
    mainOrbit.rotation.x = Math.PI / 2;
    universe.add(mainOrbit);

    const innerOrbit = new THREE.Mesh(
      new THREE.TorusGeometry(orbitRadius * 0.56, 0.01, 10, 96),
      new THREE.MeshBasicMaterial({ color: 0xe8eee9, transparent: true, opacity: 0.16 })
    );
    innerOrbit.rotation.x = Math.PI / 2;
    universe.add(innerOrbit);

    // Central Xylofy Nucleus inside Service Universe
    const nucleus = new THREE.Group();
    const nucCore = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.75, 1),
      new THREE.MeshPhysicalMaterial({
        color: 0x061a13,
        metalness: 0.85,
        roughness: 0.2,
        clearcoat: 1,
      })
    );
    const nucWire = new THREE.LineSegments(
      new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(0.92, 0)),
      new THREE.LineBasicMaterial({ color: 0x00c878, transparent: true, opacity: 0.55 })
    );
    nucleus.add(nucCore, nucWire);
    universe.add(nucleus);

    // Build all 12 service 3D nodes
    const hitTargets: THREE.Mesh[] = [];
    const nodeGroups: {
      root: THREE.Group;
      emblem: THREE.Group;
      coreMat: THREE.MeshPhysicalMaterial;
      accentMat: THREE.MeshStandardMaterial;
      wireMat: THREE.LineBasicMaterial;
      baseAngle: number;
    }[] = [];

    SERVICES.forEach((service, idx) => {
      const baseAngle = (idx / SERVICES.length) * Math.PI * 2;
      const root = new THREE.Group();
      root.position.set(
        Math.sin(baseAngle) * orbitRadius,
        Math.sin(idx * 0.9) * 0.26,
        Math.cos(baseAngle) * orbitRadius
      );

      // Spoke line from center
      const spokeGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(root.position.x, root.position.y, root.position.z),
      ]);
      universe.add(
        new THREE.Line(
          spokeGeo,
          new THREE.LineBasicMaterial({ color: 0x00c878, transparent: true, opacity: 0.15 })
        )
      );

      const coreMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b2d20,
        metalness: 0.82,
        roughness: 0.22,
        clearcoat: 0.85,
        emissive: 0x00331e,
        emissiveIntensity: 0.35,
      });
      const accentMat = new THREE.MeshStandardMaterial({
        color: 0x89958e,
        metalness: 0.9,
        roughness: 0.18,
        emissive: 0x00c878,
        emissiveIntensity: 0.15,
      });
      const wireMat = new THREE.LineBasicMaterial({
        color: 0x00c878,
        transparent: true,
        opacity: 0.45,
      });

      const emblem = buildServiceEmblem(service.geometryType, coreMat, accentMat, wireMat);
      root.add(emblem);

      // Simplified invisible proxy hit sphere on layer 1 for fast raycasting
      const proxy = new THREE.Mesh(
        new THREE.SphereGeometry(0.95, 10, 10),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      proxy.layers.set(1);
      proxy.userData = { index: idx };
      root.add(proxy);
      hitTargets.push(proxy);

      universe.add(root);
      nodeGroups.push({ root, emblem, coreMat, accentMat, wireMat, baseAngle });
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let lastDragX = 0;
    let lastDragY = 0;
    let lastRaycast = 0;

    const updatePointerNdc = (clientX: number, clientY: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      stateRef.current.isDragging = true;
      stateRef.current.dragDistance = 0;
      lastDragX = e.clientX;
      lastDragY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (stateRef.current.isDragging) {
        const dx = e.clientX - lastDragX;
        const dy = e.clientY - lastDragY;
        lastDragX = e.clientX;
        lastDragY = e.clientY;
        stateRef.current.dragDistance += Math.hypot(dx, dy);
        stateRef.current.targetYaw += dx * 0.0065;
        stateRef.current.targetPitch = THREE.MathUtils.clamp(
          stateRef.current.targetPitch + dy * 0.0045,
          -0.25,
          0.75
        );
        return;
      }

      const now = performance.now();
      if (now - lastRaycast < 40) return;
      lastRaycast = now;

      updatePointerNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitTargets, false);
      if (hits.length > 0) {
        const hitIdx = hits[0].object.userData.index as number;
        stateRef.current.isHoveringNode = true;
        if (stateRef.current.hoveredIdx !== hitIdx) {
          stateRef.current.hoveredIdx = hitIdx;
          setHoveredIndex(hitIdx);
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        stateRef.current.isHoveringNode = false;
        if (stateRef.current.hoveredIdx !== null) {
          stateRef.current.hoveredIdx = null;
          setHoveredIndex(null);
        }
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const wasClick = stateRef.current.dragDistance < 8;
      stateRef.current.isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore if not captured
      }
      if (wasClick) {
        updatePointerNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitTargets, false);
        if (hits.length > 0) {
          const idx = hits[0].object.userData.index as number;
          rotateToIndex(idx);
          setModalService(SERVICES[idx]);
        }
      }
    };

    const onPointerLeave = () => {
      stateRef.current.isHoveringNode = false;
      stateRef.current.hoveredIdx = null;
      setHoveredIndex(null);
    };

    const domEl = renderer.domElement;
    domEl.style.cursor = 'grab';
    domEl.addEventListener('pointerdown', onPointerDown);
    domEl.addEventListener('pointermove', onPointerMove);
    domEl.addEventListener('pointerup', onPointerUp);
    domEl.addEventListener('pointerleave', onPointerLeave);

    const onResize = () => {
      if (!mount) return;
      const nw = mount.clientWidth || window.innerWidth;
      const nh = mount.clientHeight || 620;
      camera.aspect = nw / nh;
      camera.position.z = nw < 768 ? 13.5 : 10.6;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    window.addEventListener('resize', onResize);

    let contextLost = false;
    domEl.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      contextLost = true;
    });
    domEl.addEventListener('webglcontextrestored', () => {
      contextLost = false;
    });

    const reduced = prefersReducedMotion();
    const clock = new THREE.Clock();
    const _worldPos = new THREE.Vector3();
    const _projPos = new THREE.Vector3();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      if (!contextLost) {
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        const st = stateRef.current;

        // Slow continuous auto-rotation unless user is interacting
        if (!reduced && !st.isDragging && !st.isHoveringNode) {
          st.targetYaw += dt * 0.11;
        }

        st.currentYaw = THREE.MathUtils.damp(st.currentYaw, st.targetYaw, 6, dt);
        st.currentPitch = THREE.MathUtils.damp(st.currentPitch, st.targetPitch, 6, dt);

        universe.rotation.y = st.currentYaw;
        universe.rotation.x = st.currentPitch;

        if (!reduced) {
          nucleus.rotation.y -= dt * 0.25;
          nucleus.rotation.x = Math.sin(elapsed * 0.5) * 0.2;
        }

        // Determine nearest front-facing node and project labels smoothly
        let closestIdx = st.activeIdx;
        let maxZ = -Infinity;

        const rectWidth = mount.clientWidth || w;
        const rectHeight = mount.clientHeight || h;

        for (let i = 0; i < nodeGroups.length; i++) {
          const n = nodeGroups[i];
          n.root.getWorldPosition(_worldPos);

          if (_worldPos.z > maxZ) {
            maxZ = _worldPos.z;
            closestIdx = i;
          }

          const isHovered = st.hoveredIdx === i;
          const isFront = st.activeIdx === i || isHovered;
          const depthFactor = THREE.MathUtils.clamp((_worldPos.z + orbitRadius) / (orbitRadius * 2), 0.15, 1);

          // Hover repulsion space & enlargement
          const targetScale = isHovered ? 1.42 : isFront ? 1.2 : 0.78 + depthFactor * 0.25;
          const curScale = n.emblem.scale.x;
          const nextScale = THREE.MathUtils.damp(curScale, targetScale, 8, dt);
          n.emblem.scale.setScalar(nextScale);

          if (!reduced) {
            n.emblem.rotation.y += dt * (isHovered ? 1.1 : 0.35);
            n.emblem.rotation.z = Math.sin(elapsed * 0.8 + i) * 0.12;
          }

          // Subtle push away of other nodes when one is hovered
          const radialOffset =
            st.hoveredIdx !== null && !isHovered ? orbitRadius + 0.35 : orbitRadius;
          const targetX = Math.sin(n.baseAngle) * radialOffset;
          const targetZ = Math.cos(n.baseAngle) * radialOffset;
          n.root.position.x = THREE.MathUtils.damp(n.root.position.x, targetX, 7, dt);
          n.root.position.z = THREE.MathUtils.damp(n.root.position.z, targetZ, 7, dt);

          n.coreMat.emissiveIntensity = THREE.MathUtils.damp(
            n.coreMat.emissiveIntensity,
            isHovered ? 1.4 : isFront ? 0.85 : 0.2,
            8,
            dt
          );
          n.accentMat.emissiveIntensity = THREE.MathUtils.damp(
            n.accentMat.emissiveIntensity,
            isHovered ? 1.3 : isFront ? 0.6 : 0.1,
            8,
            dt
          );
          n.wireMat.opacity = isHovered ? 0.95 : isFront ? 0.7 : 0.25 + depthFactor * 0.25;

          // Update floating DOM label via direct compositor transform (zero React re-renders)
          const labelBtn = labelRefs.current[i];
          if (labelBtn) {
            _projPos.copy(_worldPos);
            _projPos.y -= 0.82;
            _projPos.project(camera);
            const sx = ((_projPos.x + 1) / 2) * rectWidth;
            const sy = ((-_projPos.y + 1) / 2) * rectHeight;
            const visibleOpacity = isHovered ? 1 : 0.32 + depthFactor * 0.68;
            labelBtn.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, 0)`;
            labelBtn.style.opacity = visibleOpacity.toFixed(2);
            labelBtn.style.zIndex = String(Math.round(depthFactor * 20) + (isHovered ? 10 : 0));
          }
        }

        if (!st.isHoveringNode && !st.isDragging && closestIdx !== st.activeIdx) {
          st.activeIdx = closestIdx;
          setActiveIndex(closestIdx);
        }

        renderer.render(scene, camera);
      }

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
      domEl.removeEventListener('pointerleave', onPointerLeave);
      envTexture.dispose();
      disposeHierarchy(scene);
      renderer.dispose();
      if (domEl.parentNode === mount) {
        mount.removeChild(domEl);
      }
    };
  }, []);

  const displayedService = SERVICES[hoveredIndex ?? activeIndex] || SERVICES[0];
  const relatedProject = modalService
    ? PORTFOLIO_PROJECTS.find((p) => p.id === modalService.relatedProjectId)
    : null;

  return (
    <section
      id="services"
      aria-labelledby="services-heading"
      className="relative py-24 sm:py-32 px-5 sm:px-8 border-t border-[#E8EEE9]/10 overflow-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        {/* Section Editorial Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-mono-tabular tracking-[0.22em] text-[#00C878] mb-4">
              CAPABILITIES UNIVERSE
            </p>
            <h2
              id="services-heading"
              className="font-display text-[clamp(2rem,4vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-[#E8EEE9]"
            >
              <ReactiveText text="Twelve disciplines in one connected orbit." mode="chars" repelStrength={7} />
            </h2>
          </div>

          <p className="max-w-md text-sm sm:text-base text-[#89958E]">
            Drag the 3D sphere in any direction to rotate the universe, hover an emblem to inspect, or click to open its full scope.
          </p>
        </div>

        {/* 3D Orbital Universe Viewport */}
        <div
          ref={viewportRef}
          className="relative w-full h-[540px] sm:h-[640px] lg:h-[680px] rounded-xl border border-[#E8EEE9]/12 bg-[#061A13]/35 overflow-hidden select-none"
        >
          {/* Isolated WebGL Canvas Mount */}
          <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

          {/* Projected Floating Service Labels for 100% Legibility & Keyboard Access */}
          {webglReady && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden">
              {SERVICES.map((service, idx) => {
                const isSelected = idx === activeIndex || idx === hoveredIndex;
                return (
                  <button
                    key={service.id}
                    ref={(el) => {
                      labelRefs.current[idx] = el;
                    }}
                    type="button"
                    onMouseEnter={() => {
                      stateRef.current.isHoveringNode = true;
                      stateRef.current.hoveredIdx = idx;
                      setHoveredIndex(idx);
                    }}
                    onMouseLeave={() => {
                      stateRef.current.isHoveringNode = false;
                      stateRef.current.hoveredIdx = null;
                      setHoveredIndex(null);
                    }}
                    onClick={() => {
                      rotateToIndex(idx);
                      setModalService(service);
                    }}
                    className={`pointer-events-auto absolute top-0 left-0 px-2.5 py-1 rounded text-left transition-colors duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878] ${
                      isSelected
                        ? 'bg-[#050706]/92 border border-[#00C878]/65 text-[#E8EEE9]'
                        : 'bg-[#050706]/75 border border-[#E8EEE9]/12 text-[#89958E] hover:text-[#E8EEE9]'
                    }`}
                  >
                    <span className="font-mono-tabular text-[10px] text-[#00C878] mr-1.5">
                      {service.index}
                    </span>
                    <span className="text-xs font-medium whitespace-nowrap">
                      {service.shortLabel}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Fallback Radial List if WebGL Unavailable */}
          {!webglReady && (
            <div className="p-6 sm:p-10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 overflow-y-auto h-full">
              {SERVICES.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => setModalService(service)}
                  className="text-left p-5 border border-[#E8EEE9]/15 rounded-lg bg-[#050706]/85 hover:border-[#00C878] transition-colors cursor-pointer"
                >
                  <span className="font-mono-tabular text-xs text-[#00C878]">{service.index}</span>
                  <h3 className="font-display text-lg font-semibold text-[#E8EEE9] mt-1">
                    {service.title}
                  </h3>
                  <p className="text-sm text-[#89958E] mt-2">{service.summary}</p>
                </button>
              ))}
            </div>
          )}

          {/* Top-Left Focused Service Readout (non-occluding) */}
          <div className="pointer-events-none absolute top-4 left-4 sm:top-6 sm:left-6 max-w-sm z-20">
            <div className="bg-[#050706]/88 border border-[#E8EEE9]/12 rounded-lg p-4">
              <div className="flex items-center gap-2 text-xs text-[#89958E]">
                <span className="font-mono-tabular text-[#00C878]">{displayedService.index}</span>
                <span aria-hidden="true">·</span>
                <span>{displayedService.category}</span>
              </div>
              <h3 className="font-display text-lg sm:text-xl font-semibold text-[#E8EEE9] mt-1">
                {displayedService.title}
              </h3>
              <p className="text-xs sm:text-sm text-[#89958E] mt-1.5 leading-relaxed">
                {displayedService.summary}
              </p>
              <button
                type="button"
                onClick={() => setModalService(displayedService)}
                className="pointer-events-auto mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-[#00C878] hover:text-[#E8EEE9] transition-colors cursor-pointer"
              >
                <span>Open Service Scope</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Unified Bottom Orbit Control Dock */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-[820px]">
            <div className="bg-[#050706]/92 border border-[#E8EEE9]/14 rounded-lg px-3 py-2 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => rotateToIndex(activeIndex - 1)}
                aria-label="Previous service"
                className="w-9 h-9 rounded flex items-center justify-center text-[#E8EEE9] hover:text-[#00C878] hover:bg-[#0B2D20]/60 transition-colors shrink-0 cursor-pointer"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar py-0.5">
                {SERVICES.map((svc, idx) => {
                  const active = idx === activeIndex;
                  return (
                    <button
                      key={svc.id}
                      type="button"
                      onClick={() => rotateToIndex(idx)}
                      aria-label={`Focus ${svc.title}`}
                      className={`px-2.5 py-1.5 rounded text-xs font-mono-tabular whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00C878] text-[#050706] font-semibold'
                          : 'text-[#89958E] hover:text-[#E8EEE9] hover:bg-[#0B2D20]/40'
                      }`}
                    >
                      {svc.index}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => rotateToIndex(activeIndex + 1)}
                aria-label="Next service"
                className="w-9 h-9 rounded flex items-center justify-center text-[#E8EEE9] hover:text-[#00C878] hover:bg-[#0B2D20]/60 transition-colors shrink-0 cursor-pointer"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Detailed Service Presentation Modal */}
      {modalService && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="service-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#050706]/88"
          onClick={() => setModalService(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-xl border border-[#00C878]/35 bg-[#06120D] p-6 sm:p-10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-6 border-b border-[#E8EEE9]/12">
              <div>
                <div className="flex items-center gap-2 text-xs text-[#89958E]">
                  <span className="font-mono-tabular text-[#00C878]">{modalService.index}</span>
                  <span aria-hidden="true">·</span>
                  <span>{modalService.category}</span>
                </div>
                <h3
                  id="service-modal-title"
                  className="font-display text-2xl sm:text-3xl font-semibold text-[#E8EEE9] mt-2"
                >
                  {modalService.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setModalService(null)}
                aria-label="Close service presentation"
                className="w-10 h-10 rounded-md border border-[#E8EEE9]/15 flex items-center justify-center text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-6 space-y-8">
              <p className="text-base sm:text-lg text-[#E8EEE9]/90 leading-relaxed">
                {modalService.description}
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <h4 className="text-xs font-mono-tabular tracking-[0.18em] text-[#00C878] mb-4">
                    WHAT THIS INCLUDES
                  </h4>
                  <ul className="space-y-3">
                    {modalService.included.map((item) => (
                      <li key={item} className="flex items-start gap-2.5 text-sm text-[#89958E]">
                        <Check className="w-4 h-4 text-[#00C878] shrink-0 mt-0.5" aria-hidden="true" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h4 className="text-xs font-mono-tabular tracking-[0.18em] text-[#00C878] mb-4">
                    RELEVANT CAPABILITIES
                  </h4>
                  <div className="divide-y divide-[#E8EEE9]/10 border-y border-[#E8EEE9]/10">
                    {modalService.capabilities.map((cap) => (
                      <div key={cap} className="py-2.5 text-sm text-[#E8EEE9]">
                        {cap}
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Related Showcase Preview */}
              {relatedProject && (
                <div className="pt-4 border-t border-[#E8EEE9]/12">
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4">
                      <img
                        src={relatedProject.coverImage}
                        alt={relatedProject.name}
                        referrerPolicy="no-referrer"
                        className="w-24 h-14 object-cover rounded border border-[#E8EEE9]/15 shrink-0"
                      />
                      <div>
                        <p className="text-xs text-[#89958E]">Related Showcase</p>
                        <p className="font-display text-base font-medium text-[#E8EEE9]">
                          {relatedProject.name}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setModalService(null);
                        onSelectProject(relatedProject.id);
                      }}
                      className="text-xs font-semibold text-[#00C878] hover:text-[#E8EEE9] inline-flex items-center gap-1 cursor-pointer whitespace-nowrap"
                    >
                      <span>View Project Showcase</span>
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="pt-6 border-t border-[#E8EEE9]/12 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <span className="text-xs text-[#89958E]">
                Tailored timelines &amp; scopes crafted per engagement.
              </span>
              <Magnetic strength={0.2} radius={60}>
                <button
                  type="button"
                  onClick={() => {
                    const title = modalService.title;
                    setModalService(null);
                    onInquireService(title);
                  }}
                  className="px-6 py-3 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Inquire About This Service</span>
                  <ArrowUpRight className="w-4 h-4" />
                </button>
              </Magnetic>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
