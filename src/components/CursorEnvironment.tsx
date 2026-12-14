import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import {
  createStudioRenderer,
  disposeHierarchy,
  isWebGLAvailable,
  prefersReducedMotion,
  scheduleAfterDraw,
} from '../three/engine';
import { pointerManager } from '../interaction/pointerManager';

interface Particle {
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  vx: number;
  vy: number;
  size: number;
  depth: number;
  alpha: number;
  phase: number;
}

interface TrailNode {
  x: number;
  y: number;
  age: number;
  speed: number;
  mode: 'idle' | 'energy' | 'distortion';
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  isDistortion: boolean;
}

const SECTION_TINTS: Record<string, number> = {
  home: 1.0,
  about: 0.75,
  services: 0.9,
  work: 0.8,
  process: 1.15,
  technologies: 1.1,
  value: 1.25,
  contact: 0.85,
  finale: 0.65,
};

export default function CursorEnvironment() {
  const shaderMountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ambientRef = useRef<HTMLDivElement | null>(null);

  // Layer 1: Custom WebGL Shader Field (perspective digital grid + procedural noise + distortion / energy wave)
  useEffect(() => {
    const mount = shaderMountRef.current;
    if (!mount || !isWebGLAvailable()) return;

    const { renderer, isSoftwareGl } = createStudioRenderer(mount, { alpha: true });
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 1.5));
    mount.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    const uniforms = {
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(window.innerWidth, window.innerHeight) },
      uPointer: { value: new THREE.Vector2(0.5, 0.5) },
      uVelocity: { value: new THREE.Vector2(0, 0) },
      uSpeed: { value: 0 },
      uEnergy: { value: 0 },
      uDistortion: { value: 0 },
      uScroll: { value: 0 },
      uSectionIntensity: { value: 1.0 },
    };

    const shaderMat = new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = vec4(position.xy, 0.0, 1.0);
        }
      `,
      fragmentShader: `
        precision highp float;
        varying vec2 vUv;

        uniform float uTime;
        uniform vec2 uResolution;
        uniform vec2 uPointer;
        uniform vec2 uVelocity;
        uniform float uSpeed;
        uniform float uEnergy;
        uniform float uDistortion;
        uniform float uScroll;
        uniform float uSectionIntensity;

        float hash(vec2 p) {
          return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        void main() {
          float aspect = uResolution.x / max(uResolution.y, 1.0);
          vec2 uv = vUv;
          vec2 p = (uv - 0.5) * vec2(aspect, 1.0);
          vec2 mouse = (uPointer - 0.5) * vec2(aspect, 1.0);

          vec2 toMouse = p - mouse;
          float dist = length(toMouse);

          // Perspective shift + cursor-driven space distortion
          vec2 warped = p;
          warped += (mouse * -0.04);

          // Left-drag energy vortex swirl
          if (uEnergy > 0.005) {
            float pull = exp(-dist * 3.8) * uEnergy;
            float angle = pull * 1.45;
            mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
            warped = mouse + rot * (warped - mouse) * (1.0 - pull * 0.22);
          }

          // Right-drag gravitational space-bending displacement
          if (uDistortion > 0.005) {
            float push = exp(-dist * 3.2) * uDistortion;
            vec2 dir = dist > 0.001 ? toMouse / dist : vec2(0.0);
            float twist = sin(dist * 18.0 - uTime * 4.5) * 0.035 * push;
            warped += dir * (push * 0.14) + vec2(-dir.y, dir.x) * twist;
          }

          // Subtle perspective digital grid
          vec2 gridUv = warped * 11.5 + vec2(0.0, uScroll * 3.2);
          vec2 gridCell = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
          float gridLine = 1.0 - min(min(gridCell.x, gridCell.y), 1.0);

          float n = noise(warped * 3.2 + vec2(uTime * 0.08, -uTime * 0.05));
          float cursorFalloff = exp(-dist * 2.8);
          float gridAlpha = gridLine * (0.032 + cursorFalloff * (0.08 + uEnergy * 0.14 + uDistortion * 0.16));

          // Energy wave rings during left-drag or distortion wave during right-drag
          float ringWave = 0.0;
          if (uEnergy > 0.01) {
            float r = sin(dist * 24.0 - uTime * 6.0) * 0.5 + 0.5;
            ringWave += r * exp(-dist * 4.2) * uEnergy * 0.22;
          }
          if (uDistortion > 0.01) {
            float r2 = smoothstep(0.025, 0.0, abs(dist - (0.18 + 0.05 * sin(uTime * 5.0))));
            ringWave += r2 * uDistortion * 0.28;
          }

          vec3 emerald = vec3(0.0, 0.784, 0.471);
          vec3 forest = vec3(0.024, 0.102, 0.075);
          vec3 distortionTint = vec3(0.42, 0.88, 0.72);

          vec3 col = forest * (n * 0.55);
          col += emerald * gridAlpha * uSectionIntensity;
          col += mix(emerald, distortionTint, uDistortion) * ringWave;

          // Volumetric cursor emerald illumination
          float glow = exp(-dist * (2.6 - min(uSpeed * 0.015, 0.7))) * (0.08 + uEnergy * 0.14);
          col += emerald * glow * uSectionIntensity;

          float alpha = clamp(gridAlpha * 1.4 + ringWave + glow + n * 0.04, 0.0, 0.65);
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });

    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), shaderMat);
    scene.add(quad);

    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      renderer.setSize(w, h);
      uniforms.uResolution.value.set(w, h);
    };
    window.addEventListener('resize', onResize);

    const reduced = prefersReducedMotion();
    const clock = new THREE.Clock();
    let frameId = 0;
    let disposed = false;

    const tick = () => {
      if (disposed) return;
      const dt = Math.min(clock.getDelta(), 0.05);
      const elapsed = clock.getElapsedTime();
      const s = pointerManager.state;

      uniforms.uTime.value = elapsed;
      uniforms.uPointer.value.set(
        s.smoothX / Math.max(1, window.innerWidth),
        1 - s.smoothY / Math.max(1, window.innerHeight)
      );
      uniforms.uVelocity.value.set(s.vx, -s.vy);
      uniforms.uSpeed.value = s.speed;
      uniforms.uEnergy.value = s.energyLevel;
      uniforms.uDistortion.value = s.distortionLevel;
      uniforms.uScroll.value = s.scrollProgress;

      const targetIntensity = SECTION_TINTS[s.activeSection] ?? 1.0;
      uniforms.uSectionIntensity.value = THREE.MathUtils.damp(
        uniforms.uSectionIntensity.value,
        targetIntensity,
        4,
        dt
      );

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
      disposeHierarchy(scene);
      renderer.dispose();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
    };
  }, []);

  // Layer 2: Physics-Driven Particles, Vortex / Distortion Field & Velocity-Reactive Trail
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const detachPointer = pointerManager.attach();
    const reduced = prefersReducedMotion();

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const particleCount = width < 768 ? 70 : 185;
    const particles: Particle[] = Array.from({ length: particleCount }, () => {
      const x = Math.random() * width;
      const y = Math.random() * height;
      return {
        x,
        y,
        homeX: x,
        homeY: y,
        vx: (Math.random() - 0.5) * 0.3,
        vy: (Math.random() - 0.5) * 0.3,
        size: 0.75 + Math.random() * 1.9,
        depth: 0.35 + Math.random() * 0.95,
        alpha: 0.14 + Math.random() * 0.34,
        phase: Math.random() * Math.PI * 2,
      };
    });

    const trail: TrailNode[] = [];
    const sparks: Spark[] = [];
    let rafId = 0;
    let lastTime = performance.now();
    let prevLeft = false;

    window.addEventListener('resize', resize);

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      pointerManager.step(dt);
      const s = pointerManager.state;

      // Ambient parallax layer
      if (ambientRef.current && !reduced) {
        const shiftX = s.normX * -24;
        const shiftY = s.normY * 24;
        ambientRef.current.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
      }

      // Disperse accumulated sparks outward when releasing left mouse button
      if (prevLeft && !s.leftDown && !reduced && !s.isTouch) {
        for (let k = 0; k < 14; k++) {
          const angle = (k / 14) * Math.PI * 2 + Math.random() * 0.3;
          const spd = 1.4 + Math.random() * 2.5;
          sparks.push({
            x: s.smoothX,
            y: s.smoothY,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            life: 0,
            maxLife: 0.55 + Math.random() * 0.35,
            size: 1.2 + Math.random() * 1.6,
            isDistortion: false,
          });
        }
      }
      prevLeft = s.leftDown;

      // Record trail node when moving
      if (!reduced && !s.isTouch && s.speed > 1.2) {
        trail.push({
          x: s.x,
          y: s.y,
          age: 0,
          speed: s.speed,
          mode: s.activeMode,
        });
        if (trail.length > 34) trail.shift();

        if (
          (s.activeMode === 'energy' || s.speed > 16) &&
          sparks.length < 48 &&
          Math.random() > (s.activeMode === 'energy' ? 0.25 : 0.6)
        ) {
          const baseAngle = Math.atan2(s.dirY, s.dirX) + (Math.random() - 0.5) * 1.3;
          const mag = 0.7 + Math.random() * 2.0;
          sparks.push({
            x: s.x + (Math.random() - 0.5) * 8,
            y: s.y + (Math.random() - 0.5) * 8,
            vx: -Math.cos(baseAngle) * mag,
            vy: -Math.sin(baseAngle) * mag,
            life: 0,
            maxLife: 0.4 + Math.random() * 0.45,
            size: s.activeMode === 'energy' ? 1.5 + Math.random() * 1.8 : 1 + Math.random() * 1.4,
            isDistortion: s.activeMode === 'distortion',
          });
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Interactive Circular Energy / Distortion Field Halo around Pointer
      if (s.energyLevel > 0.02) {
        const radius = 85 + s.energyLevel * 120;
        const grad = ctx.createRadialGradient(
          s.smoothX,
          s.smoothY,
          8,
          s.smoothX,
          s.smoothY,
          radius
        );
        grad.addColorStop(0, `rgba(0, 200, 120, ${(0.22 * s.energyLevel).toFixed(3)})`);
        grad.addColorStop(0.6, `rgba(0, 200, 120, ${(0.08 * s.energyLevel).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(0, 200, 120, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.strokeStyle = `rgba(0, 200, 120, ${(0.38 * s.energyLevel).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, 34 + s.energyLevel * 44, 0, Math.PI * 2);
        ctx.stroke();
      }

      if (s.distortionLevel > 0.02) {
        const dRadius = 110 + s.distortionLevel * 140;
        ctx.strokeStyle = `rgba(170, 240, 210, ${(0.3 * s.distortionLevel).toFixed(3)})`;
        ctx.lineWidth = 1;
        ctx.setLineDash([5, 6]);
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, dRadius * 0.65, now * 0.002, now * 0.002 + Math.PI * 1.6);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Update & Draw Particles with Left-Drag Vortex Attraction & Right-Drag Repulsion
      const interactRadius =
        s.activeMode === 'energy'
          ? 280
          : s.activeMode === 'distortion'
            ? 310
            : width < 768
              ? 125
              : 175;
      const connectRadius = s.activeMode === 'energy' ? 128 : 105;
      const nearParticles: Particle[] = [];

      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reduced) {
          p.phase += dt * 0.7 * p.depth;
          const organicVx = Math.sin(p.phase) * 0.16;
          const organicVy = Math.cos(p.phase * 0.85) * 0.16;

          p.vx = p.vx * 0.94 + organicVx * 0.06;
          p.vy = p.vy * 0.94 + organicVy * 0.06;

          const dx = s.smoothX - p.x;
          const dy = s.smoothY - p.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < interactRadius * interactRadius && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const normDx = dx / dist;
            const normDy = dy / dist;
            const factor = 1 - dist / interactRadius;

            if (s.activeMode === 'energy') {
              // Pull toward cursor + tangential vortex swirl
              const pull = factor * 1.35 * p.depth;
              const swirl = factor * 1.85 * p.depth;
              p.vx += normDx * pull - normDy * swirl;
              p.vy += normDy * pull + normDx * swirl;
            } else if (s.activeMode === 'distortion') {
              // Strong anti-gravitational repulsion + reversed twist
              const push = factor * 2.6 * p.depth;
              const twist = factor * 1.1;
              p.vx -= normDx * push + normDy * twist;
              p.vy -= normDy * push - normDx * twist;
            } else {
              // Subtle ambient proximity wake + velocity follow
              const wake = factor * 0.55 * p.depth;
              p.vx -= normDx * wake - s.vx * 0.015 * factor;
              p.vy -= normDy * wake - s.vy * 0.015 * factor;
            }
            nearParticles.push(p);
          }

          p.x += p.vx * (dt * 60) * p.depth;
          p.y += p.vy * (dt * 60) * p.depth;

          if (p.x < -25) p.x = width + 25;
          if (p.x > width + 25) p.x = -25;
          if (p.y < -25) p.y = height + 25;
          if (p.y > height + 25) p.y = -25;
        }

        const dToCursor = Math.hypot(p.x - s.smoothX, p.y - s.smoothY);
        const near = dToCursor < interactRadius;
        const alpha = near
          ? Math.min(0.92, p.alpha + 0.48 * (1 - dToCursor / interactRadius))
          : p.alpha;

        if (s.activeMode === 'distortion' && near) {
          ctx.fillStyle = `rgba(195, 248, 224, ${alpha.toFixed(3)})`;
        } else if (near) {
          ctx.fillStyle = `rgba(0, 200, 120, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(232, 238, 233, ${(alpha * 0.6).toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * (near && s.activeMode === 'energy' ? 1.25 : 1), 0, Math.PI * 2);
        ctx.fill();
      }

      // Constellation Connections Near Pointer
      if (nearParticles.length > 1) {
        ctx.lineWidth = s.activeMode === 'energy' ? 0.95 : 0.65;
        for (let i = 0; i < nearParticles.length; i++) {
          const a = nearParticles[i];
          for (let j = i + 1; j < nearParticles.length; j++) {
            const b = nearParticles[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            const dSq = dx * dx + dy * dy;
            if (dSq < connectRadius * connectRadius) {
              const alpha =
                (1 - Math.sqrt(dSq) / connectRadius) *
                (s.activeMode === 'energy' ? 0.42 : 0.22);
              ctx.strokeStyle =
                s.activeMode === 'distortion'
                  ? `rgba(175, 240, 212, ${alpha.toFixed(3)})`
                  : `rgba(0, 200, 120, ${alpha.toFixed(3)})`;
              ctx.beginPath();
              ctx.moveTo(a.x, a.y);
              ctx.lineTo(b.x, b.y);
              ctx.stroke();
            }
          }
        }
      }

      // Energy Stream / Distortion Trail
      if (!reduced && !s.isTouch && trail.length > 1) {
        const maxAge = s.activeMode === 'energy' ? 0.55 : 0.34;
        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].age += dt;
          if (trail[i].age > maxAge) trail.splice(i, 1);
        }

        for (let i = 1; i < trail.length; i++) {
          const t0 = trail[i - 1];
          const t1 = trail[i];
          const life = Math.max(0, 1 - t1.age / maxAge);
          const velBoost = Math.min(1, t1.speed / 35);
          const isEnergy = t1.mode === 'energy';
          const isDistort = t1.mode === 'distortion';

          ctx.strokeStyle = isDistort
            ? `rgba(180, 245, 220, ${(life * (0.28 + velBoost * 0.4)).toFixed(3)})`
            : isEnergy
              ? `rgba(0, 220, 132, ${(life * (0.45 + velBoost * 0.45)).toFixed(3)})`
              : `rgba(0, 200, 120, ${(life * (0.14 + velBoost * 0.3)).toFixed(3)})`;
          ctx.lineWidth = isEnergy
            ? 1.6 + life * (2.5 + velBoost * 3.0)
            : 0.8 + life * velBoost * 2.0;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(t0.x, t0.y);
          ctx.lineTo(t1.x, t1.y);
          ctx.stroke();
        }
      }

      // Sparks
      if (!reduced && sparks.length > 0) {
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          sp.x += sp.vx * (dt * 60);
          sp.y += sp.vy * (dt * 60);
          const alpha = (1 - sp.life / sp.maxLife) * 0.75;
          ctx.fillStyle = sp.isDistortion
            ? `rgba(195, 248, 224, ${alpha.toFixed(3)})`
            : `rgba(0, 200, 120, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (!reduced) {
        rafId = requestAnimationFrame(renderFrame);
      }
    };

    if (reduced) {
      renderFrame(performance.now());
    } else {
      rafId = requestAnimationFrame(renderFrame);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      detachPointer();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      {/* Slow-moving deep forest atmospheric depth layer */}
      <div
        ref={ambientRef}
        className="absolute -inset-16 transition-transform duration-300 ease-out will-change-transform"
        style={{
          background:
            'radial-gradient(60% 48% at 22% 18%, rgba(6, 26, 19, 0.72) 0%, rgba(5, 7, 6, 0) 70%), radial-gradient(52% 45% at 82% 72%, rgba(11, 45, 32, 0.42) 0%, rgba(5, 7, 6, 0) 72%)',
        }}
      />
      {/* Custom WebGL Shader Grid, Noise & Distortion/Energy Field */}
      <div ref={shaderMountRef} className="absolute inset-0 w-full h-full" />
      {/* Physics-Driven Particle Vortex/Repulsion & Trail Layer */}
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
