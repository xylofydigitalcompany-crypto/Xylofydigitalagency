import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Monitor,
  Layers,
  Film,
  X,
  Info,
} from 'lucide-react';
import { PORTFOLIO_PROJECTS, PortfolioProject } from '../data/projects';
import {
  isValidSafeUrl,
  sanitizeHref,
  subscribePublishedProjects,
} from '../firebase/services';
import { ProjectRecord } from '../firebase/types';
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

interface PortfolioGallerySectionProps {
  externalSelectedProjectId: string | null;
  onClearExternalProject: () => void;
  onStartProjectFromWork: (projectName: string) => void;
}

function mapRecordToPortfolioProject(rec: ProjectRecord): PortfolioProject {
  return {
    id: rec.id,
    name: rec.name,
    category: rec.category,
    description: rec.description,
    coverImage: rec.coverImage || '/src/assets/images/portfolio_fintech_platform_1797281212563.jpg',
    screenshots:
      rec.screenshots && rec.screenshots.length > 0
        ? rec.screenshots
        : rec.coverImage
          ? [rec.coverImage]
          : ['/src/assets/images/portfolio_fintech_platform_1797281212563.jpg'],
    websiteUrl: rec.websiteUrl || '',
    videoPreviewUrl: rec.videoPreviewUrl || '',
    technologies: rec.technologies || [],
    featured: Boolean(rec.featured),
    isStudioConcept: Boolean(rec.isStudioConcept),
    architectureNotes:
      rec.architectureNotes || 'Custom digital architecture engineered by XYLOFY Digital Agency.',
  };
}

export default function PortfolioGallerySection({
  externalSelectedProjectId,
  onClearExternalProject,
  onStartProjectFromWork,
}: PortfolioGallerySectionProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);

  const [projects, setProjects] = useState<PortfolioProject[]>(PORTFOLIO_PROJECTS);
  const [focusedIndex, setFocusedIndex] = useState(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [activeProject, setActiveProject] = useState<PortfolioProject | null>(null);
  const [modalView, setModalView] = useState<'screenshots' | 'live' | 'video'>('screenshots');
  const [activeScreenshotIdx, setActiveScreenshotIdx] = useState(0);
  const [webglReady, setWebglReady] = useState(true);

  const galleryState = useRef({
    targetRotation: 0,
    currentRotation: 0,
    targetTiltX: 0.04,
    currentTiltX: 0.04,
    isDragging: false,
    dragDistance: 0,
    hoveredIdx: null as number | null,
    focusedIdx: 0,
  });

function createFallbackPanelTexture(project: PortfolioProject): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 576;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createLinearGradient(0, 0, canvas.width, canvas.height);
    grad.addColorStop(0, '#050706');
    grad.addColorStop(0.55, '#061A13');
    grad.addColorStop(1, '#0B2D20');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    ctx.strokeStyle = 'rgba(0, 200, 120, 0.28)';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, canvas.width - 48, canvas.height - 48);

    ctx.fillStyle = '#00C878';
    ctx.font = '600 22px monospace';
    ctx.fillText(project.category.toUpperCase().slice(0, 46), 60, 230);

    ctx.fillStyle = '#E8EEE9';
    ctx.font = 'bold 46px sans-serif';
    ctx.fillText(project.name.slice(0, 34), 60, 295);

    if (project.websiteUrl) {
      ctx.fillStyle = '#89958E';
      ctx.font = '500 22px monospace';
      ctx.fillText(project.websiteUrl.slice(0, 56), 60, 355);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

  // Live Firestore published projects subscription
  useEffect(() => {
    const unsub = subscribePublishedProjects(
      (records) => {
        if (records.length > 0) {
          const sorted = [...records].sort((a, b) => {
            const orderDiff = (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
            if (orderDiff !== 0) return orderDiff;
            return (b.updatedAt || '').localeCompare(a.updatedAt || '');
          });
          const mapped = sorted.map(mapRecordToPortfolioProject);

          // Keep the 5-panel 3D spatial showcase full when fewer than 5 live projects exist
          let combined = mapped;
          if (mapped.length < 5) {
            const usedKeys = new Set(
              mapped.flatMap((p) => [p.id.toLowerCase(), p.name.trim().toLowerCase()])
            );
            const fillers = PORTFOLIO_PROJECTS.filter(
              (tpl) =>
                !usedKeys.has(tpl.id.toLowerCase()) &&
                !usedKeys.has(tpl.name.trim().toLowerCase())
            ).slice(0, 5 - mapped.length);
            combined = [...mapped, ...fillers];
          }

          setProjects(combined);
          setFocusedIndex(0);
          galleryState.current.focusedIdx = 0;
          galleryState.current.targetRotation = 0;
        } else {
          // Keep curated starter showcase concepts until admin publishes live entries
          setProjects(PORTFOLIO_PROJECTS);
        }
      },
      () => {
        setProjects(PORTFOLIO_PROJECTS);
      }
    );
    return () => unsub();
  }, []);

  const projectsRef = useRef<PortfolioProject[]>(projects);
  projectsRef.current = projects;

  const projectsSignature = useMemo(
    () =>
      projects
        .map((p) => `${p.id}:${p.name}:${p.coverImage}:${p.websiteUrl}:${p.featured}`)
        .join('|'),
    [projects]
  );

  // Sync open modal if live project updates arrive
  useEffect(() => {
    if (!activeProject) return;
    const updated = projects.find((p) => p.id === activeProject.id);
    if (updated) setActiveProject(updated);
  }, [projects, activeProject]);

  const focusProjectIndex = (idx: number) => {
    const count = Math.max(1, projectsRef.current.length);
    const normalized = ((idx % count) + count) % count;
    setFocusedIndex(normalized);
    galleryState.current.focusedIdx = normalized;

    const step = (Math.PI * 2) / count;
    const desired = -normalized * step;
    const cur = galleryState.current.targetRotation;
    const diff = Math.atan2(Math.sin(desired - cur), Math.cos(desired - cur));
    galleryState.current.targetRotation = cur + diff;
  };

  const openProjectInspection = (proj: PortfolioProject) => {
    setActiveProject(proj);
    setActiveScreenshotIdx(0);
    setModalView(isValidSafeUrl(proj.websiteUrl) ? 'live' : 'screenshots');
  };

  // Allow jumping straight to a project from Services modal
  useEffect(() => {
    if (!externalSelectedProjectId) return;
    const idx = projects.findIndex((p) => p.id === externalSelectedProjectId);
    if (idx !== -1) {
      focusProjectIndex(idx);
      openProjectInspection(projects[idx]);
      const el = document.getElementById('work');
      el?.scrollIntoView({ behavior: 'smooth' });
    }
    onClearExternalProject();
  }, [externalSelectedProjectId, onClearExternalProject, projects]);

  useEffect(() => {
    const mount = canvasMountRef.current;
    const activeList = projectsRef.current;
    if (!mount || !isWebGLAvailable() || activeList.length === 0) {
      if (!isWebGLAvailable()) setWebglReady(false);
      return;
    }

    const { renderer, isSoftwareGl } = createStudioRenderer(mount, { alpha: true });
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050706, 0.036);
    const envTexture = attachStudioEnvironment(renderer, scene);

    const w = mount.clientWidth || window.innerWidth;
    const h = mount.clientHeight || 620;
    const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 100);
    camera.position.set(0, 0.55, w < 768 ? 11.4 : 8.6);
    camera.lookAt(0, 0, 0);

    // 3-Point Studio Lighting
    scene.add(new THREE.HemisphereLight(0x9be2c4, 0x050706, 0.65));
    const keyLight = new THREE.DirectionalLight(0xffffff, 1.9);
    keyLight.position.set(3, 7, 7);
    scene.add(keyLight);

    const emeraldRim = new THREE.PointLight(0x00c878, 3.8, 16, 1.5);
    emeraldRim.position.set(0, 1.6, 5.5);
    scene.add(emeraldRim);

    const carousel = new THREE.Group();
    scene.add(carousel);

    const textureLoader = new THREE.TextureLoader();
    textureLoader.setCrossOrigin('anonymous');
    const maxAnisotropy = renderer.capabilities.getMaxAnisotropy();

    const count = activeList.length;
    const radius = count > 6 ? (w < 768 ? 4.8 : 5.6) : w < 768 ? 4.1 : 4.75;
    const hitMeshes: THREE.Mesh[] = [];
    const panels: {
      group: THREE.Group;
      bezelMat: THREE.MeshPhysicalMaterial;
      edgeMat: THREE.MeshStandardMaterial;
      baseAngle: number;
    }[] = [];

    // Subtle reflective floor ring below gallery
    const floorRing = new THREE.Mesh(
      new THREE.RingGeometry(radius - 0.6, radius + 0.6, 96),
      new THREE.MeshBasicMaterial({
        color: 0x00c878,
        transparent: true,
        opacity: 0.14,
        side: THREE.DoubleSide,
      })
    );
    floorRing.rotation.x = -Math.PI / 2;
    floorRing.position.y = -1.65;
    carousel.add(floorRing);

    activeList.forEach((project, idx) => {
      const angle = (idx / count) * Math.PI * 2;
      const panelGroup = new THREE.Group();
      panelGroup.position.set(Math.sin(angle) * radius, 0, Math.cos(angle) * radius);
      panelGroup.rotation.y = angle;

      // Part 1: Anodized aluminum / obsidian monolith frame
      const bezelGeo = new THREE.BoxGeometry(3.46, 2.08, 0.08);
      const bezelMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1611,
        metalness: 0.88,
        roughness: 0.22,
        clearcoat: 0.9,
      });
      const bezel = new THREE.Mesh(bezelGeo, bezelMat);
      panelGroup.add(bezel);

      // Part 2: Emerald accent top trim bar
      const trimGeo = new THREE.BoxGeometry(3.46, 0.03, 0.095);
      const edgeMat = new THREE.MeshStandardMaterial({
        color: 0x00c878,
        emissive: 0x00c878,
        emissiveIntensity: 0.35,
        metalness: 0.5,
        roughness: 0.2,
      });
      const trim = new THREE.Mesh(trimGeo, edgeMat);
      trim.position.y = 1.04;
      panelGroup.add(trim);

      // Part 3: Screen plane with loaded project texture (SRGBColorSpace + CORS proxy fallback)
      const screenMat = new THREE.MeshBasicMaterial({
        color: 0xffffff,
      });
      const applyFallbackTexture = () => {
        const fbTex = createFallbackPanelTexture(project);
        fbTex.anisotropy = maxAnisotropy;
        screenMat.map = fbTex;
        screenMat.needsUpdate = true;
      };

      if (project.coverImage) {
        const coverUrl = project.coverImage;
        textureLoader.load(
          coverUrl,
          (tex) => {
            tex.colorSpace = THREE.SRGBColorSpace;
            tex.anisotropy = maxAnisotropy;
            screenMat.map = tex;
            screenMat.needsUpdate = true;
          },
          undefined,
          () => {
            if (/^https?:\/\//i.test(coverUrl)) {
              const proxied = `/api/media-proxy?url=${encodeURIComponent(coverUrl)}`;
              textureLoader.load(
                proxied,
                (tex) => {
                  tex.colorSpace = THREE.SRGBColorSpace;
                  tex.anisotropy = maxAnisotropy;
                  screenMat.map = tex;
                  screenMat.needsUpdate = true;
                },
                undefined,
                applyFallbackTexture
              );
            } else {
              applyFallbackTexture();
            }
          }
        );
      } else {
        applyFallbackTexture();
      }
      const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.26, 1.84), screenMat);
      screenMesh.position.z = 0.046;
      panelGroup.add(screenMesh);

      // Part 4: Subtle floating rear glow plate
      const rearPlate = new THREE.Mesh(
        new THREE.PlaneGeometry(3.3, 1.9),
        new THREE.MeshBasicMaterial({
          color: 0x061a13,
          side: THREE.BackSide,
        })
      );
      rearPlate.position.z = -0.045;
      panelGroup.add(rearPlate);

      // Layer 1 Proxy Hit Mesh for fast raycasting
      const hitMesh = new THREE.Mesh(
        new THREE.BoxGeometry(3.5, 2.15, 0.3),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.layers.set(1);
      hitMesh.userData = { index: idx };
      panelGroup.add(hitMesh);
      hitMeshes.push(hitMesh);

      carousel.add(panelGroup);
      panels.push({ group: panelGroup, bezelMat, edgeMat, baseAngle: angle });
    });

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);
    const pointerNdc = new THREE.Vector2();
    let lastX = 0;
    let lastY = 0;
    let lastCast = 0;

    const updateNdc = (cx: number, cy: number) => {
      const rect = renderer.domElement.getBoundingClientRect();
      pointerNdc.x = ((cx - rect.left) / rect.width) * 2 - 1;
      pointerNdc.y = -((cy - rect.top) / rect.height) * 2 + 1;
    };

    const onPointerDown = (e: PointerEvent) => {
      galleryState.current.isDragging = true;
      galleryState.current.dragDistance = 0;
      lastX = e.clientX;
      lastY = e.clientY;
      renderer.domElement.setPointerCapture(e.pointerId);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (galleryState.current.isDragging) {
        const dx = e.clientX - lastX;
        const dy = e.clientY - lastY;
        lastX = e.clientX;
        lastY = e.clientY;
        galleryState.current.dragDistance += Math.hypot(dx, dy);
        galleryState.current.targetRotation += dx * 0.0065;
        galleryState.current.targetTiltX = THREE.MathUtils.clamp(
          galleryState.current.targetTiltX + dy * 0.003,
          -0.18,
          0.32
        );
        return;
      }

      const now = performance.now();
      if (now - lastCast < 45) return;
      lastCast = now;

      updateNdc(e.clientX, e.clientY);
      raycaster.setFromCamera(pointerNdc, camera);
      const hits = raycaster.intersectObjects(hitMeshes, false);
      if (hits.length > 0) {
        const idx = hits[0].object.userData.index as number;
        if (galleryState.current.hoveredIdx !== idx) {
          galleryState.current.hoveredIdx = idx;
          setHoveredIndex(idx);
        }
        renderer.domElement.style.cursor = 'pointer';
      } else {
        if (galleryState.current.hoveredIdx !== null) {
          galleryState.current.hoveredIdx = null;
          setHoveredIndex(null);
        }
        renderer.domElement.style.cursor = 'grab';
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      const isClick = galleryState.current.dragDistance < 8;
      galleryState.current.isDragging = false;
      try {
        renderer.domElement.releasePointerCapture(e.pointerId);
      } catch {
        // ignore
      }
      if (isClick) {
        updateNdc(e.clientX, e.clientY);
        raycaster.setFromCamera(pointerNdc, camera);
        const hits = raycaster.intersectObjects(hitMeshes, false);
        if (hits.length > 0) {
          const idx = hits[0].object.userData.index as number;
          focusProjectIndex(idx);
          const chosen = projectsRef.current[idx];
          if (chosen) {
            openProjectInspection(chosen);
          }
        }
      }
    };

    const onPointerLeave = () => {
      galleryState.current.hoveredIdx = null;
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
      camera.position.z = nw < 768 ? 11.4 : 8.6;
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
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      if (!contextLost) {
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();
        const gs = galleryState.current;

        gs.currentRotation = THREE.MathUtils.damp(gs.currentRotation, gs.targetRotation, 6, dt);
        gs.currentTiltX = THREE.MathUtils.damp(gs.currentTiltX, gs.targetTiltX, 6, dt);

        carousel.rotation.y = gs.currentRotation;
        carousel.rotation.x = gs.currentTiltX;

        let frontIdx = gs.focusedIdx;
        let maxZ = -Infinity;

        for (let i = 0; i < panels.length; i++) {
          const p = panels[i];
          p.group.getWorldPosition(_worldPos);
          if (_worldPos.z > maxZ) {
            maxZ = _worldPos.z;
            frontIdx = i;
          }

          const isHovered = gs.hoveredIdx === i;
          const isFront = gs.focusedIdx === i || isHovered;
          const depth = THREE.MathUtils.clamp((_worldPos.z + radius) / (radius * 2), 0.1, 1);

          const targetScale = isHovered ? 1.14 : isFront ? 1.07 : 0.78 + depth * 0.18;
          const nextScale = THREE.MathUtils.damp(p.group.scale.x, targetScale, 7, dt);
          p.group.scale.setScalar(nextScale);

          const targetY = reduced ? 0 : Math.sin(elapsed * 0.9 + i * 1.3) * 0.08 + (isFront ? 0.18 : -0.1);
          p.group.position.y = THREE.MathUtils.damp(p.group.position.y, targetY, 6, dt);

          p.edgeMat.emissiveIntensity = THREE.MathUtils.damp(
            p.edgeMat.emissiveIntensity,
            isHovered ? 1.45 : isFront ? 0.9 : 0.15,
            8,
            dt
          );
        }

        if (!gs.isDragging && frontIdx !== gs.focusedIdx) {
          gs.focusedIdx = frontIdx;
          setFocusedIndex(frontIdx);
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
  }, [projectsSignature]);

  const safeIdx = Math.min(hoveredIndex ?? focusedIndex, Math.max(0, projects.length - 1));
  const displayedProject = projects[safeIdx] || projects[0];
  const hasSafeLiveUrl = activeProject ? isValidSafeUrl(activeProject.websiteUrl) : false;
  const hasSafeVideoUrl = activeProject?.videoPreviewUrl
    ? isValidSafeUrl(activeProject.videoPreviewUrl)
    : false;

  return (
    <section
      id="work"
      aria-labelledby="work-heading"
      className="relative py-24 sm:py-32 px-5 sm:px-8 border-t border-[#E8EEE9]/10 overflow-hidden"
    >
      <div className="max-w-[1400px] mx-auto">
        {/* Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-mono-tabular tracking-[0.22em] text-[#00C878] mb-4">
              SELECTED WORK &amp; 3D SHOWCASE
            </p>
            <h2
              id="work-heading"
              className="font-display text-[clamp(2rem,4vw,3.6rem)] font-semibold leading-[1.06] tracking-[-0.02em] text-[#E8EEE9]"
            >
              <ReactiveText text="Spatial portfolio architecture." mode="chars" repelStrength={7} />
            </h2>
          </div>

          <p className="max-w-md text-sm sm:text-base text-[#89958E]">
            Drag across the gallery to bring each floating interface monolith forward, or click to inspect screens and live links.
          </p>
        </div>

        {/* 3D Gallery Stage */}
        <div className="relative w-full h-[500px] sm:h-[580px] lg:h-[620px] rounded-xl border border-[#E8EEE9]/12 bg-[#061A13]/25 overflow-hidden select-none">
          <div ref={canvasMountRef} className="absolute inset-0 w-full h-full" />

          {/* WebGL Fallback Gallery */}
          {!webglReady && (
            <div className="p-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 overflow-y-auto h-full">
              {projects.map((proj) => (
                <button
                  key={proj.id}
                  type="button"
                  onClick={() => openProjectInspection(proj)}
                  className="text-left border border-[#E8EEE9]/15 rounded-lg overflow-hidden bg-[#061A13]/40 hover:border-[#00C878] transition-colors cursor-pointer"
                >
                  <img
                    src={proj.coverImage}
                    alt={proj.name}
                    referrerPolicy="no-referrer"
                    className="w-full aspect-video object-cover"
                  />
                  <div className="p-4">
                    <p className="text-xs text-[#89958E]">{proj.category}</p>
                    <h3 className="font-display text-lg font-semibold text-[#E8EEE9] mt-1">
                      {proj.name}
                    </h3>
                  </div>
                </button>
              ))}
            </div>
          )}

          {/* Centered / Hovered Project Caption Bar */}
          {displayedProject && (
            <div className="pointer-events-none absolute top-4 left-4 right-4 sm:top-6 sm:left-6 sm:right-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 z-20">
              <div className="bg-[#050706]/90 border border-[#E8EEE9]/14 rounded-lg px-4 py-3 max-w-lg">
                <div className="flex items-center gap-2 text-xs text-[#89958E]">
                  <span className="font-mono-tabular text-[#00C878]">
                    {String(safeIdx + 1).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{displayedProject.category}</span>
                </div>
                <h3 className="font-display text-lg sm:text-xl font-semibold text-[#E8EEE9] mt-0.5">
                  {displayedProject.name}
                </h3>
              </div>

              <div className="pointer-events-auto self-start sm:self-auto flex flex-wrap items-center gap-2">
                {isValidSafeUrl(displayedProject.websiteUrl) && (
                  <a
                    href={sanitizeHref(displayedProject.websiteUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2.5 rounded-md border border-[#00C878]/60 bg-[#050706]/92 hover:bg-[#0B2D20] text-[#00C878] hover:text-[#E8EEE9] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <span>Visit Live Link</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}

                <button
                  type="button"
                  onClick={() => openProjectInspection(displayedProject)}
                  className="px-4 py-2.5 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Inspect Project</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* Bottom Spatial Gallery Navigation Dock */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 z-20 w-[94%] max-w-[680px]">
            <div className="bg-[#050706]/92 border border-[#E8EEE9]/14 rounded-lg px-3 py-2 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => focusProjectIndex(focusedIndex - 1)}
                aria-label="Previous project"
                className="w-9 h-9 rounded flex items-center justify-center text-[#E8EEE9] hover:text-[#00C878] hover:bg-[#0B2D20]/60 transition-colors cursor-pointer shrink-0"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="flex items-center gap-2 overflow-x-auto py-0.5">
                {projects.map((proj, idx) => {
                  const active = idx === safeIdx;
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => focusProjectIndex(idx)}
                      className={`px-3 py-1.5 rounded text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#00C878] text-[#050706] font-semibold'
                          : 'text-[#89958E] hover:text-[#E8EEE9] hover:bg-[#0B2D20]/40'
                      }`}
                    >
                      {proj.name}
                    </button>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => focusProjectIndex(focusedIndex + 1)}
                aria-label="Next project"
                className="w-9 h-9 rounded flex items-center justify-center text-[#E8EEE9] hover:text-[#00C878] hover:bg-[#0B2D20]/60 transition-colors cursor-pointer shrink-0"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Expanded Project Presentation Modal */}
      {activeProject && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="project-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#050706]/90"
          onClick={() => setActiveProject(null)}
        >
          <div
            className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl border border-[#00C878]/35 bg-[#06120D] p-6 sm:p-10 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="flex items-start justify-between gap-4 pb-6 border-b border-[#E8EEE9]/12">
              <div>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#89958E]">
                  <span>{activeProject.category}</span>
                  {activeProject.featured && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#00C878]">Featured Architecture</span>
                    </>
                  )}
                  {activeProject.isStudioConcept && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>Studio Showcase Concept</span>
                    </>
                  )}
                </div>
                <h3
                  id="project-modal-title"
                  className="font-display text-2xl sm:text-3xl font-semibold text-[#E8EEE9] mt-2"
                >
                  {activeProject.name}
                </h3>
              </div>

              <button
                type="button"
                onClick={() => setActiveProject(null)}
                aria-label="Close project presentation"
                className="w-10 h-10 rounded-md border border-[#E8EEE9]/15 flex items-center justify-center text-[#E8EEE9] hover:border-[#00C878] hover:text-[#00C878] transition-colors shrink-0 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Interactive Preview Switcher */}
            <div className="py-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#050706] border border-[#E8EEE9]/12">
                  <button
                    type="button"
                    onClick={() => setModalView('screenshots')}
                    className={`px-3 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      modalView === 'screenshots'
                        ? 'bg-[#00C878] text-[#050706]'
                        : 'text-[#89958E] hover:text-[#E8EEE9]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    <span>Visual Frames</span>
                  </button>

                  {hasSafeVideoUrl && (
                    <button
                      type="button"
                      onClick={() => setModalView('video')}
                      className={`px-3 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        modalView === 'video'
                          ? 'bg-[#00C878] text-[#050706]'
                          : 'text-[#89958E] hover:text-[#E8EEE9]'
                      }`}
                    >
                      <Film className="w-3.5 h-3.5" />
                      <span>Motion Preview</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setModalView('live')}
                    className={`px-3 py-1.5 rounded text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                      modalView === 'live'
                        ? 'bg-[#00C878] text-[#050706]'
                        : 'text-[#89958E] hover:text-[#E8EEE9]'
                    }`}
                  >
                    <Monitor className="w-3.5 h-3.5" />
                    <span>Live Website Preview</span>
                  </button>
                </div>

                {hasSafeLiveUrl ? (
                  <a
                    href={sanitizeHref(activeProject.websiteUrl)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
                  >
                    <span>VISIT LIVE WEBSITE</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                ) : (
                  <span className="text-xs text-[#89958E]">
                    Manage URL &amp; media via XYLOFY Admin CMS
                  </span>
                )}
              </div>

              {modalView === 'screenshots' ? (
                <div className="space-y-3">
                  <div className="relative aspect-video w-full rounded-lg overflow-hidden border border-[#E8EEE9]/15 bg-[#050706]">
                    <img
                      src={
                        activeProject.screenshots[activeScreenshotIdx] || activeProject.coverImage
                      }
                      alt={`${activeProject.name} preview frame ${activeScreenshotIdx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  {activeProject.screenshots.length > 1 && (
                    <div className="flex items-center gap-3 overflow-x-auto pb-1">
                      {activeProject.screenshots.map((shot, sIdx) => (
                        <button
                          key={`${shot}-${sIdx}`}
                          type="button"
                          onClick={() => setActiveScreenshotIdx(sIdx)}
                          className={`w-28 aspect-video rounded overflow-hidden border transition-colors shrink-0 cursor-pointer ${
                            sIdx === activeScreenshotIdx
                              ? 'border-[#00C878]'
                              : 'border-[#E8EEE9]/15 opacity-60 hover:opacity-100'
                          }`}
                        >
                          <img
                            src={shot}
                            alt={`Thumbnail ${sIdx + 1}`}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              ) : modalView === 'video' && hasSafeVideoUrl ? (
                <div className="aspect-video w-full rounded-lg overflow-hidden border border-[#E8EEE9]/15 bg-[#050706]">
                  <video
                    src={sanitizeHref(activeProject.videoPreviewUrl || '')}
                    controls
                    playsInline
                    className="w-full h-full object-cover"
                  />
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="aspect-video w-full rounded-lg overflow-hidden border border-[#E8EEE9]/15 bg-[#050706] flex flex-col items-center justify-center">
                    {hasSafeLiveUrl ? (
                      <iframe
                        title={`${activeProject.name} live preview`}
                        src={sanitizeHref(activeProject.websiteUrl)}
                        sandbox="allow-scripts allow-same-origin allow-forms allow-popups"
                        className="w-full h-full border-0 bg-white"
                        loading="lazy"
                      />
                    ) : (
                      <div className="max-w-md space-y-3 p-6 text-center">
                        <Monitor className="w-8 h-8 text-[#00C878] mx-auto" />
                        <h4 className="font-display text-lg font-semibold text-[#E8EEE9]">
                          Ready for Live Website URL
                        </h4>
                        <p className="text-sm text-[#89958E] leading-relaxed">
                          {activeProject.architectureNotes}
                        </p>
                      </div>
                    )}
                  </div>

                  {hasSafeLiveUrl && (
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-lg border border-[#E8EEE9]/12 bg-[#050706]/80 text-xs text-[#89958E]">
                      <div className="flex items-center gap-2">
                        <Info className="w-3.5 h-3.5 text-[#00C878] shrink-0" />
                        <span>
                          If the target website restricts embedding inside frames, open it directly or switch to Visual Frames.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setModalView('screenshots')}
                        className="text-[#00C878] hover:text-[#E8EEE9] font-medium cursor-pointer whitespace-nowrap"
                      >
                        Switch to Screenshots
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* Project Description & Stack */}
              <div className="grid grid-cols-1 md:grid-cols-12 gap-8 pt-4">
                <div className="md:col-span-7">
                  <h4 className="text-xs font-mono-tabular tracking-[0.18em] text-[#00C878] mb-2">
                    PROJECT OVERVIEW
                  </h4>
                  <p className="text-base text-[#E8EEE9]/90 leading-relaxed">
                    {activeProject.description}
                  </p>
                </div>

                <div className="md:col-span-5">
                  <h4 className="text-xs font-mono-tabular tracking-[0.18em] text-[#00C878] mb-2">
                    TECHNOLOGIES
                  </h4>
                  <p className="text-sm text-[#89958E] leading-relaxed">
                    {activeProject.technologies.join(' · ')}
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-[#E8EEE9]/12 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-4">
              <span className="text-xs text-[#89958E]">
                Interested in a comparable digital architecture?
              </span>
              <Magnetic strength={0.2} radius={60}>
                <button
                  type="button"
                  onClick={() => {
                    const name = activeProject.name;
                    setActiveProject(null);
                    onStartProjectFromWork(name);
                  }}
                  className="px-6 py-3 rounded-md bg-[#00C878] hover:bg-[#19DC8C] text-[#050706] text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <span>Build Something Similar</span>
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
