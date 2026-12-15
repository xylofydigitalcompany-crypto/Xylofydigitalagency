import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { ArrowDown } from 'lucide-react';
import { SITE_CONFIG } from '../data/siteConfig';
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

interface HeroSectionProps {
  onExplore: () => void;
}

export default function HeroSection({ onExplore }: HeroSectionProps) {
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const [stage, setStage] = useState(0);
  const [webglReady, setWebglReady] = useState(true);

  // Cinematic opening sequence
  useEffect(() => {
    if (prefersReducedMotion()) {
      setStage(4);
      return;
    }
    const t1 = window.setTimeout(() => setStage(1), 120);
    const t2 = window.setTimeout(() => setStage(2), 360);
    const t3 = window.setTimeout(() => setStage(3), 680);
    const t4 = window.setTimeout(() => setStage(4), 1080);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      clearTimeout(t3);
      clearTimeout(t4);
    };
  }, []);

  // Isolated Three.js Hero Sculpture
  useEffect(() => {
    const mount = canvasMountRef.current;
    if (!mount || !isWebGLAvailable()) {
      setWebglReady(false);
      return;
    }

    const { renderer, isSoftwareGl } = createStudioRenderer(mount, { alpha: true });
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x050706, 0.045);

    const envTexture = attachStudioEnvironment(renderer, scene);

    const width = mount.clientWidth || window.innerWidth;
    const height = mount.clientHeight || window.innerHeight;
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 100);
    camera.position.set(0, 0.25, width < 768 ? 10.5 : 8.2);

    // Three-point studio lighting + emerald rim
    const hemiLight = new THREE.HemisphereLight(0x88d4b4, 0x050706, 0.55);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf6fff9, 2.2);
    keyLight.position.set(5, 6, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x00c878, 2.8);
    rimLight.position.set(-6, -2, -4);
    scene.add(rimLight);

    const fillPoint = new THREE.PointLight(0x00c878, 3.2, 18, 1.8);
    fillPoint.position.set(2.5, 1.5, 4);
    scene.add(fillPoint);

    // Composite 8-part procedural 3D architectural sculpture (no single primitive)
    const sculpture = new THREE.Group();
    // Offset slightly right on wide viewports to balance editorial typography
    sculpture.position.set(width >= 1024 ? 1.75 : 0, width < 768 ? 0.3 : 0, 0);
    scene.add(sculpture);

    // Part 1: Obsidian faceted central core
    const coreMat = new THREE.MeshPhysicalMaterial({
      color: 0x09120e,
      metalness: 0.85,
      roughness: 0.22,
      clearcoat: 0.9,
      clearcoatRoughness: 0.12,
    });
    const coreGeo = new THREE.IcosahedronGeometry(1.18, 1);
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    sculpture.add(coreMesh);

    // Part 2: Precision wireframe cage around core
    const wireGeo = new THREE.EdgesGeometry(new THREE.IcosahedronGeometry(1.32, 1));
    const wireMat = new THREE.LineBasicMaterial({
      color: 0x00c878,
      transparent: true,
      opacity: 0.48,
    });
    const wireCage = new THREE.LineSegments(wireGeo, wireMat);
    sculpture.add(wireCage);

    // Part 3: Brushed emerald outer gyroscope ring
    const ringMat = new THREE.MeshPhysicalMaterial({
      color: 0x0e3b29,
      metalness: 0.95,
      roughness: 0.16,
      anisotropy: 0.85,
      emissive: 0x004d2c,
      emissiveIntensity: 0.45,
    });
    const outerRingGeo = new THREE.TorusGeometry(2.35, 0.045, 24, 120);
    const outerRing = new THREE.Mesh(outerRingGeo, ringMat);
    outerRing.rotation.x = Math.PI * 0.34;
    outerRing.rotation.y = Math.PI * 0.14;
    sculpture.add(outerRing);

    // Part 4: Counter-rotating inner brushed silver-emerald ring
    const innerRingMat = new THREE.MeshPhysicalMaterial({
      color: 0x9fb8ab,
      metalness: 0.92,
      roughness: 0.18,
      anisotropy: 0.8,
    });
    const innerRingGeo = new THREE.TorusGeometry(1.82, 0.028, 20, 100);
    const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRing.rotation.x = -Math.PI * 0.28;
    innerRing.rotation.z = Math.PI * 0.22;
    sculpture.add(innerRing);

    // Part 5: Beveled extruded emerald crystal fins (4 architectural blades)
    const finShape = new THREE.Shape();
    finShape.moveTo(0, -0.55);
    finShape.lineTo(0.28, 0);
    finShape.lineTo(0, 0.72);
    finShape.lineTo(-0.14, 0.1);
    finShape.closePath();

    const finGeo = new THREE.ExtrudeGeometry(finShape, {
      depth: 0.08,
      bevelEnabled: true,
      bevelThickness: 0.03,
      bevelSize: 0.025,
      bevelSegments: 2,
    });
    finGeo.center();

    const glassFinMat = new THREE.MeshPhysicalMaterial({
      color: 0x00c878,
      metalness: 0.15,
      roughness: 0.08,
      transmission: isSoftwareGl ? 0 : 0.82,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 1,
      ior: 1.65,
      thickness: 0.6,
      clearcoat: 1.0,
    });

    const finsGroup = new THREE.Group();
    for (let i = 0; i < 4; i++) {
      const fin = new THREE.Mesh(finGeo, glassFinMat);
      const angle = (i * Math.PI) / 2;
      fin.position.set(Math.cos(angle) * 1.65, Math.sin(angle) * 0.35, Math.sin(angle) * 1.65);
      fin.rotation.y = -angle + Math.PI / 4;
      fin.rotation.z = 0.22;
      finsGroup.add(fin);
    }
    sculpture.add(finsGroup);

    // Part 6 & 7: Instanced precision orbital shards & calibration ticks
    const shardGeo = new THREE.OctahedronGeometry(0.085, 0);
    const shardMat = new THREE.MeshStandardMaterial({
      color: 0x00c878,
      emissive: 0x00c878,
      emissiveIntensity: 0.85,
      metalness: 0.6,
      roughness: 0.2,
    });
    const shardCount = 36;
    const shardsMesh = new THREE.InstancedMesh(shardGeo, shardMat, shardCount);
    const dummy = new THREE.Object3D();
    const shardParams: { radius: number; angle: number; speed: number; yOffset: number; scale: number }[] = [];

    for (let i = 0; i < shardCount; i++) {
      const radius = 2.6 + (i % 5) * 0.35;
      const angle = (i / shardCount) * Math.PI * 2;
      const speed = 0.12 + (i % 4) * 0.04;
      const yOffset = Math.sin(i * 1.7) * 1.15;
      const scale = 0.6 + (i % 3) * 0.35;
      shardParams.push({ radius, angle, speed, yOffset, scale });

      dummy.position.set(Math.cos(angle) * radius, yOffset, Math.sin(angle) * radius);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      shardsMesh.setMatrixAt(i, dummy.matrix);
    }
    shardsMesh.instanceMatrix.needsUpdate = true;
    shardsMesh.computeBoundingSphere();
    sculpture.add(shardsMesh);

    // Part 8: Subtle atmospheric field points inside 3D space
    const starCount = 220;
    const starPositions = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPositions[i * 3] = (Math.random() - 0.5) * 18;
      starPositions[i * 3 + 1] = (Math.random() - 0.5) * 12;
      starPositions[i * 3 + 2] = (Math.random() - 0.5) * 10 - 2;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
    const starMat = new THREE.PointsMaterial({
      color: 0x7bdcb5,
      size: 0.055,
      transparent: true,
      opacity: 0.68,
      sizeAttenuation: true,
    });
    const starPoints = new THREE.Points(starGeo, starMat);
    scene.add(starPoints);

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }

    const pointer = { x: 0, y: 0, targetX: 0, targetY: 0 };
    const onPointerMove = (e: PointerEvent) => {
      pointer.targetX = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.targetY = -(e.clientY / window.innerHeight) * 2 + 1;
    };
    window.addEventListener('pointermove', onPointerMove, { passive: true });

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || window.innerWidth;
      const h = mount.clientHeight || window.innerHeight;
      camera.aspect = w / h;
      camera.position.z = w < 768 ? 10.5 : 8.2;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      sculpture.position.x = w >= 1024 ? 1.75 : 0;
    };
    window.addEventListener('resize', onResize);

    let contextLost = false;
    const handleContextLost = (e: Event) => {
      e.preventDefault();
      contextLost = true;
    };
    const handleContextRestored = () => {
      contextLost = false;
    };
    renderer.domElement.addEventListener('webglcontextlost', handleContextLost);
    renderer.domElement.addEventListener('webglcontextrestored', handleContextRestored);

    const reduced = prefersReducedMotion();
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      if (!contextLost) {
        const dt = Math.min(clock.getDelta(), 0.05);
        const elapsed = clock.getElapsedTime();

        pointer.x = THREE.MathUtils.damp(pointer.x, pointer.targetX, 5, dt);
        pointer.y = THREE.MathUtils.damp(pointer.y, pointer.targetY, 5, dt);

        if (!reduced) {
          sculpture.rotation.y = THREE.MathUtils.damp(
            sculpture.rotation.y,
            pointer.x * 0.55 + elapsed * 0.14,
            4,
            dt
          );
          sculpture.rotation.x = THREE.MathUtils.damp(
            sculpture.rotation.x,
            -pointer.y * 0.35 + Math.sin(elapsed * 0.4) * 0.08,
            4,
            dt
          );

          coreMesh.rotation.y += dt * 0.22;
          coreMesh.rotation.x += dt * 0.12;
          wireCage.rotation.y -= dt * 0.16;
          outerRing.rotation.z += dt * 0.28;
          innerRing.rotation.y -= dt * 0.35;
          finsGroup.rotation.y += dt * 0.19;

          for (let i = 0; i < shardCount; i++) {
            const p = shardParams[i];
            const a = p.angle + elapsed * p.speed;
            dummy.position.set(
              Math.cos(a) * p.radius,
              p.yOffset + Math.sin(elapsed * 1.1 + i) * 0.14,
              Math.sin(a) * p.radius
            );
            dummy.rotation.set(elapsed + i, elapsed * 0.7, 0);
            dummy.scale.setScalar(p.scale);
            dummy.updateMatrix();
            shardsMesh.setMatrixAt(i, dummy.matrix);
          }
          shardsMesh.instanceMatrix.needsUpdate = true;
          starPoints.rotation.y = pointer.x * 0.08 + elapsed * 0.02;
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
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('resize', onResize);
      renderer.domElement.removeEventListener('webglcontextlost', handleContextLost);
      renderer.domElement.removeEventListener('webglcontextrestored', handleContextRestored);
      envTexture.dispose();
      disposeHierarchy(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <section
      id="home"
      aria-label="XYLOFY Hero"
      className="relative min-h-screen w-full flex flex-col justify-between overflow-hidden pt-24 pb-10 px-5 sm:px-8"
    >
      {/* Subtle dark-screen to emerald bloom opening veil */}
      <div
        className={`pointer-events-none absolute inset-0 z-20 bg-[#050706] transition-opacity duration-700 ${
          stage >= 1 ? 'opacity-0' : 'opacity-100'
        }`}
        aria-hidden="true"
      />

      {/* Emerald radial awakening light behind 3D geometry */}
      <div
        className={`pointer-events-none absolute inset-0 transition-opacity duration-1000 ${
          stage >= 1 ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(52% 52% at 62% 48%, rgba(0, 200, 120, 0.2) 0%, rgba(6, 26, 19, 0.45) 45%, rgba(5, 7, 6, 0) 78%)',
        }}
      />

      {/* Dedicated Three.js Canvas Mount */}
      <div
        ref={canvasMountRef}
        className={`absolute inset-0 z-0 transition-opacity duration-1000 ${
          stage >= 2 ? 'opacity-100' : 'opacity-0'
        }`}
        aria-hidden="true"
      />

      {/* Graceful Fallback if WebGL unavailable */}
      {!webglReady && (
        <div
          className="absolute inset-0 z-0 flex items-center justify-end pr-12 opacity-40 pointer-events-none"
          aria-hidden="true"
        >
          <svg viewBox="0 0 400 400" className="w-[420px] h-[420px]">
            <circle cx="200" cy="200" r="150" fill="none" stroke="#00C878" strokeWidth="1" strokeDasharray="6 6" />
            <circle cx="200" cy="200" r="105" fill="none" stroke="#E8EEE9" strokeOpacity="0.25" strokeWidth="1" />
            <polygon points="200,65 315,200 200,335 85,200" fill="none" stroke="#00C878" strokeWidth="1.2" />
          </svg>
        </div>
      )}

      {/* Semantic Foreground Layer */}
      <div className="relative z-10 max-w-[1400px] w-full mx-auto flex-1 flex flex-col justify-center">
        <div className="max-w-4xl">
          {/* Brand Identity Reveal */}
          <div
            className={`mb-7 sm:mb-9 transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              stage >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
            }`}
          >
            <Magnetic strength={0.18} radius={70}>
              <p className="font-mono-tabular text-xs sm:text-sm tracking-[0.28em] text-[#00C878] font-medium">
                {SITE_CONFIG.fullBrandName}
              </p>
            </Magnetic>
          </div>

          {/* Editorial Display Headline with Cursor-Reactive Words */}
          <h1 className="font-display text-[clamp(2.4rem,5.4vw,5.15rem)] leading-[1.02] tracking-[-0.025em] text-[#E8EEE9]">
            <span className="block font-semibold">
              <ReactiveText
                text={SITE_CONFIG.hero.headlineLine1}
                revealed={stage >= 3}
                baseDelayMs={40}
                wordStaggerMs={65}
                repelStrength={11}
              />
            </span>
            <span className="block font-light text-[#00C878] mt-1 sm:mt-2">
              <ReactiveText
                text={SITE_CONFIG.hero.headlineLine2}
                revealed={stage >= 3}
                baseDelayMs={290}
                wordStaggerMs={75}
                repelStrength={13}
              />
            </span>
          </h1>

          {/* Supporting Statement */}
          <p
            className={`mt-7 sm:mt-9 max-w-xl text-base sm:text-lg text-[#89958E] leading-relaxed transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              stage >= 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-5'
            }`}
          >
            {SITE_CONFIG.hero.supporting}
          </p>
        </div>
      </div>

      {/* Bottom Scroll Invitation */}
      <div
        className={`relative z-10 max-w-[1400px] w-full mx-auto flex items-end justify-between border-t border-[#E8EEE9]/10 pt-6 transition-all duration-700 ${
          stage >= 4 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4'
        }`}
      >
        <Magnetic strength={0.25} radius={80}>
          <button
            type="button"
            onClick={onExplore}
            className="group inline-flex items-center gap-3 text-xs sm:text-sm font-medium tracking-[0.18em] text-[#E8EEE9] hover:text-[#00C878] transition-colors cursor-pointer py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878] rounded-sm"
          >
            <span>{SITE_CONFIG.hero.scrollPrompt}</span>
            <ArrowDown
              className="w-4 h-4 text-[#00C878] transition-transform duration-300 group-hover:translate-y-1"
              aria-hidden="true"
            />
          </button>
        </Magnetic>

        <span className="hidden sm:inline-block text-xs text-[#89958E] tracking-wide">
          Move cursor to interact with the field
        </span>
      </div>
    </section>
  );
}
