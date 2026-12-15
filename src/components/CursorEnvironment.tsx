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
  vx: number;
  vy: number;
  size: number;
  depth: number;
  alpha: number;
  phase: number;
  charge: number;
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

interface CursorEnvironmentProps {
  intensity?: 'public' | 'subtle';
}

const SECTION_TINTS: Record<string, number> = {
  home: 1.05,
  about: 0.88,
  services: 0.96,
  work: 0.9,
  process: 1.15,
  technologies: 1.12,
  value: 1.24,
  contact: 0.92,
  finale: 0.72,
};

export default function CursorEnvironment({ intensity = 'public' }: CursorEnvironmentProps) {
  const shaderMountRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ambientRef = useRef<HTMLDivElement | null>(null);

  const isPublic = intensity === 'public';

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
      uSectionIntensity: { value: isPublic ? 1.05 : 0.45 },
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

          vec2 warped = p + (mouse * -0.045);

          // Left-drag energy vortex swirl
          if (uEnergy > 0.005) {
            float pull = exp(-dist * 3.4) * uEnergy;
            float angle = pull * 1.65;
            mat2 rot = mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
            warped = mouse + rot * (warped - mouse) * (1.0 - pull * 0.25);
          }

          // Right-drag gravitational space-bending displacement
          if (uDistortion > 0.005) {
            float push = exp(-dist * 2.8) * uDistortion;
            vec2 dir = dist > 0.001 ? toMouse / dist : vec2(0.0);
            float twist = sin(dist * 18.0 - uTime * 5.0) * 0.042 * push;
            warped += dir * (push * 0.16) + vec2(-dir.y, dir.x) * twist;
          }

          vec2 gridUv = warped * 11.5 + vec2(0.0, uScroll * 3.2);
          vec2 gridCell = abs(fract(gridUv - 0.5) - 0.5) / fwidth(gridUv);
          float gridLine = 1.0 - min(min(gridCell.x, gridCell.y), 1.0);

          float n = noise(warped * 3.2 + vec2(uTime * 0.08, -uTime * 0.05));
          float cursorFalloff = exp(-dist * 2.4);
          float gridAlpha = gridLine * (0.036 + cursorFalloff * (0.11 + uEnergy * 0.18 + uDistortion * 0.18));

          float ringWave = 0.0;
          if (uEnergy > 0.01) {
            float r = sin(dist * 24.0 - uTime * 6.5) * 0.5 + 0.5;
            ringWave += r * exp(-dist * 3.8) * uEnergy * 0.28;
          }
          if (uDistortion > 0.01) {
            float r2 = smoothstep(0.03, 0.0, abs(dist - (0.2 + 0.06 * sin(uTime * 5.5))));
            ringWave += r2 * uDistortion * 0.34;
          }

          vec3 emerald = vec3(0.0, 0.784, 0.471);
          vec3 forest = vec3(0.024, 0.102, 0.075);
          vec3 distortionTint = vec3(0.45, 0.92, 0.76);

          vec3 col = forest * (n * 0.6);
          col += emerald * gridAlpha * uSectionIntensity;
          col += mix(emerald, distortionTint, uDistortion) * ringWave * uSectionIntensity;

          float glow = exp(-dist * (2.35 - min(uSpeed * 0.016, 0.75))) * (0.12 + uEnergy * 0.18);
          col += emerald * glow * uSectionIntensity;

          float alpha = clamp(gridAlpha * 1.45 + ringWave + glow + n * 0.045, 0.0, 0.68);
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
      uniforms.uSpeed.value = s.smoothSpeed;
      uniforms.uEnergy.value = s.energyLevel;
      uniforms.uDistortion.value = s.distortionLevel;
      uniforms.uScroll.value = s.scrollProgress;

      const targetIntensity = isPublic ? SECTION_TINTS[s.activeSection] ?? 1.0 : 0.45;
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
  }, [isPublic]);

  // Layer 2: Extreme Neural Particle Web, Spatial Grid Hashing, Cursor Tracking, Energy Waves & Space Distortion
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

    const isMobile = width < 768;
    const particleCount = isPublic ? (isMobile ? 105 : 275) : isMobile ? 45 : 95;
    const particles: Particle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      size: 1.0 + Math.random() * 2.1,
      depth: 0.42 + Math.random() * 1.0,
      alpha: isPublic ? 0.24 + Math.random() * 0.42 : 0.14 + Math.random() * 0.22,
      phase: Math.random() * Math.PI * 2,
      charge: 0,
    }));

    const trail: TrailNode[] = [];
    const sparks: Spark[] = [];
    const grid = new Map<number, number[]>();
    let rafId = 0;
    let lastTime = performance.now();
    let prevLeft = false;

    window.addEventListener('resize', resize);

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      pointerManager.step(dt);
      const s = pointerManager.state;
      const velFactor = Math.min(1, s.smoothSpeed / 32);

      // Ambient parallax layer
      if (ambientRef.current && !reduced) {
        const shiftX = s.normX * -26;
        const shiftY = s.normY * 26;
        ambientRef.current.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
      }

      // Temporary energy burst on releasing left mouse button
      if (prevLeft && !s.leftDown && !reduced && !s.isTouch && isPublic) {
        for (let k = 0; k < 22; k++) {
          const angle = (k / 22) * Math.PI * 2 + Math.random() * 0.25;
          const spd = 1.8 + Math.random() * 3.4;
          sparks.push({
            x: s.smoothX,
            y: s.smoothY,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.35,
            size: 1.4 + Math.random() * 1.8,
            isDistortion: false,
          });
        }
      }
      prevLeft = s.leftDown;

      // Record trail node and velocity sparks
      if (!reduced && !s.isTouch && s.speed > 0.9) {
        trail.push({
          x: s.x,
          y: s.y,
          age: 0,
          speed: s.speed,
          mode: s.activeMode,
        });
        if (trail.length > 40) trail.shift();

        if (
          isPublic &&
          (s.activeMode === 'energy' || s.speed > 10) &&
          sparks.length < 70 &&
          Math.random() > (s.activeMode === 'energy' ? 0.15 : 0.45)
        ) {
          const baseAngle = Math.atan2(s.dirY, s.dirX) + (Math.random() - 0.5) * 1.25;
          const mag = 0.8 + Math.random() * 2.5 + velFactor * 1.2;
          sparks.push({
            x: s.x + (Math.random() - 0.5) * 10,
            y: s.y + (Math.random() - 0.5) * 10,
            vx: -Math.cos(baseAngle) * mag,
            vy: -Math.sin(baseAngle) * mag,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.45,
            size: s.activeMode === 'energy' ? 1.6 + Math.random() * 2.0 : 1.1 + Math.random() * 1.5,
            isDistortion: s.activeMode === 'distortion',
          });
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Soft Cursor Energy Field (always subtly active on public, intensifies with velocity & hold)
      if (isPublic) {
        const baseGlowRadius = 150 + velFactor * 95 + s.energyLevel * 135;
        const baseGlowAlpha = 0.11 + velFactor * 0.11 + s.energyLevel * 0.22;
        const glowGrad = ctx.createRadialGradient(
          s.smoothX,
          s.smoothY,
          4,
          s.smoothX,
          s.smoothY,
          baseGlowRadius
        );
        glowGrad.addColorStop(0, `rgba(0, 224, 136, ${baseGlowAlpha.toFixed(3)})`);
        glowGrad.addColorStop(0.55, `rgba(0, 200, 120, ${(baseGlowAlpha * 0.42).toFixed(3)})`);
        glowGrad.addColorStop(1, 'rgba(0, 200, 120, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, baseGlowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Left-Hold Energy Wave Rings
      if (s.energyLevel > 0.02) {
        const wavePhase = (now * 0.0022) % 1;
        const rWave = 36 + wavePhase * (160 + s.energyLevel * 85);
        ctx.strokeStyle = `rgba(0, 232, 145, ${((1 - wavePhase) * 0.55 * s.energyLevel).toFixed(3)})`;
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, rWave, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(0, 200, 120, ${(0.45 * s.energyLevel).toFixed(3)})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, 32 + s.energyLevel * 48, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Right-Hold Spatial Distortion Wave
      if (s.distortionLevel > 0.02) {
        const dRadius = 120 + s.distortionLevel * 155;
        ctx.strokeStyle = `rgba(170, 245, 215, ${(0.42 * s.distortionLevel).toFixed(3)})`;
        ctx.lineWidth = 1.3;
        ctx.setLineDash([6, 7]);
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, dRadius * 0.65, now * 0.0025, now * 0.0025 + Math.PI * 1.65);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Dynamic Interaction Radii
      const interactRadius = isPublic
        ? s.activeMode === 'energy'
          ? 360
          : s.activeMode === 'distortion'
            ? 390
            : (isMobile ? 165 : 265) + velFactor * 70
        : 150;

      const ambientConnectDist = isPublic ? (isMobile ? 115 : 148) : 110;
      const cursorConnectDist = isPublic
        ? s.activeMode === 'energy'
          ? 205
          : (isMobile ? 135 : 178) + velFactor * 36
        : 120;

      const cellSize = Math.ceil(Math.max(ambientConnectDist, cursorConnectDist));
      grid.clear();

      const nearIndices: { idx: number; dist: number }[] = [];

      // Step 1: Physics integration + Spatial Grid insertion
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reduced) {
          p.phase += dt * 0.72 * p.depth;
          const organicVx = Math.sin(p.phase) * 0.2;
          const organicVy = Math.cos(p.phase * 0.85) * 0.2;

          p.vx = p.vx * 0.945 + organicVx * 0.055;
          p.vy = p.vy * 0.945 + organicVy * 0.055;

          const dx = s.smoothX - p.x;
          const dy = s.smoothY - p.y;
          const distSq = dx * dx + dy * dy;

          if (distSq < interactRadius * interactRadius && distSq > 1) {
            const dist = Math.sqrt(distSq);
            const normDx = dx / dist;
            const normDy = dy / dist;
            const factor = 1 - dist / interactRadius;
            p.charge = Math.min(1, p.charge + dt * 3.5);

            if (s.activeMode === 'energy') {
              // Flow along cursor path + pull into geometric energy vortex
              const pull = factor * 1.45 * p.depth;
              const swirl = factor * 1.95 * p.depth;
              p.vx += normDx * pull - normDy * swirl + s.vx * 0.04 * factor;
              p.vy += normDy * pull + normDx * swirl + s.vy * 0.04 * factor;
            } else if (s.activeMode === 'distortion') {
              // Strong spatial repulsion + anti-gravity wave bend
              const push = factor * 3.2 * p.depth;
              const twist = factor * 1.35;
              p.vx -= normDx * push + normDy * twist;
              p.vy -= normDy * push - normDx * twist;
            } else {
              // Intelligent neural tracking: nodes gently follow cursor direction & wake
              const followCursor = factor * (0.028 + velFactor * 0.035) * p.depth;
              const gentleOrbit = factor * 0.36 * p.depth;
              p.vx += s.vx * followCursor - normDy * gentleOrbit * 0.25;
              p.vy += s.vy * followCursor + normDx * gentleOrbit * 0.25;
            }
          } else {
            p.charge = Math.max(0, p.charge - dt * 1.4);
          }

          p.x += p.vx * (dt * 60) * p.depth;
          p.y += p.vy * (dt * 60) * p.depth;

          if (p.x < -30) p.x = width + 30;
          if (p.x > width + 30) p.x = -30;
          if (p.y < -30) p.y = height + 30;
          if (p.y > height + 30) p.y = -30;
        }

        const cx = Math.floor(p.x / cellSize);
        const cy = Math.floor(p.y / cellSize);
        const key = ((cx + 200) << 12) ^ (cy + 200);
        const bucket = grid.get(key);
        if (bucket) bucket.push(i);
        else grid.set(key, [i]);

        const dToCursor = Math.hypot(p.x - s.smoothX, p.y - s.smoothY);
        if (dToCursor < interactRadius) {
          nearIndices.push({ idx: i, dist: dToCursor });
        }
      }

      // Step 2: Render Full-Screen Ambient + Velocity-Reactive Interconnected Neural Lines
      ctx.save();
      if (isPublic) {
        ctx.globalCompositeOperation = 'lighter';
      }

      const maxCheckDistSq = cursorConnectDist * cursorConnectDist;
      const ambientDistSq = ambientConnectDist * ambientConnectDist;

      for (let i = 0; i < particles.length; i++) {
        const a = particles[i];
        const cx = Math.floor(a.x / cellSize);
        const cy = Math.floor(a.y / cellSize);
        const dCursorA = Math.hypot(a.x - s.smoothX, a.y - s.smoothY);
        const aNear = dCursorA < interactRadius;

        for (let ox = -1; ox <= 1; ox++) {
          for (let oy = -1; oy <= 1; oy++) {
            const key = ((cx + ox + 200) << 12) ^ (cy + oy + 200);
            const bucket = grid.get(key);
            if (!bucket) continue;

            for (let bIdx = 0; bIdx < bucket.length; bIdx++) {
              const j = bucket[bIdx];
              if (j <= i) continue;
              const b = particles[j];
              const dx = a.x - b.x;
              const dy = a.y - b.y;
              const dSq = dx * dx + dy * dy;

              const limitSq = aNear ? maxCheckDistSq : ambientDistSq;
              if (dSq >= limitSq) continue;

              const dist = Math.sqrt(dSq);
              const maxD = aNear ? cursorConnectDist : ambientConnectDist;
              const proximityFactor = 1 - dist / maxD;

              let lineAlpha = isPublic
                ? proximityFactor * (0.14 + (a.charge + b.charge) * 0.22 + velFactor * 0.16)
                : proximityFactor * 0.08;

              if (s.activeMode === 'energy' && aNear) {
                lineAlpha = Math.min(0.68, lineAlpha * 1.45);
              }

              ctx.strokeStyle =
                s.activeMode === 'distortion' && aNear
                  ? `rgba(175, 248, 220, ${lineAlpha.toFixed(3)})`
                  : `rgba(0, 212, 130, ${lineAlpha.toFixed(3)})`;

              ctx.lineWidth = aNear
                ? 0.8 + proximityFactor * (0.9 + velFactor * 1.15 + s.energyLevel * 0.9)
                : 0.65;

              ctx.beginPath();
              ctx.moveTo(a.x, a.y);

              // Right-click distortion bends network connections away from cursor
              if (s.distortionLevel > 0.04 && aNear) {
                const midX = (a.x + b.x) * 0.5;
                const midY = (a.y + b.y) * 0.5;
                const mdx = midX - s.smoothX;
                const mdy = midY - s.smoothY;
                const mDist = Math.max(1, Math.hypot(mdx, mdy));
                const bend = Math.max(0, 1 - mDist / interactRadius) * 48 * s.distortionLevel;
                ctx.quadraticCurveTo(
                  midX + (mdx / mDist) * bend,
                  midY + (mdy / mDist) * bend,
                  b.x,
                  b.y
                );
              } else {
                ctx.lineTo(b.x, b.y);
              }
              ctx.stroke();
            }
          }
        }
      }

      // Step 3: Direct Cursor-to-Node Neural Filaments (attaches cursor into the network & builds geometric web on left-drag)
      if (isPublic && nearIndices.length > 0 && !s.isTouch) {
        nearIndices.sort((a, b) => a.dist - b.dist);
        const maxCursorLinks = s.activeMode === 'energy' ? 18 : 11;
        const count = Math.min(maxCursorLinks, nearIndices.length);

        for (let k = 0; k < count; k++) {
          const item = nearIndices[k];
          const p = particles[item.idx];
          const f = 1 - item.dist / interactRadius;
          const alpha =
            s.activeMode === 'energy'
              ? 0.22 + f * 0.45
              : s.activeMode === 'distortion'
                ? 0.16 + f * 0.3
                : 0.1 + f * (0.24 + velFactor * 0.22);

          ctx.strokeStyle =
            s.activeMode === 'distortion'
              ? `rgba(185, 250, 224, ${alpha.toFixed(3)})`
              : `rgba(0, 228, 138, ${alpha.toFixed(3)})`;
          ctx.lineWidth = s.activeMode === 'energy' ? 1.2 + f * 1.4 : 0.75 + f * 0.85;
          ctx.beginPath();
          ctx.moveTo(s.smoothX, s.smoothY);

          if (s.distortionLevel > 0.04) {
            const midX = (s.smoothX + p.x) * 0.5;
            const midY = (s.smoothY + p.y) * 0.5;
            const nx = -(p.y - s.smoothY) * 0.18 * s.distortionLevel;
            const ny = (p.x - s.smoothX) * 0.18 * s.distortionLevel;
            ctx.quadraticCurveTo(midX + nx, midY + ny, p.x, p.y);
          } else {
            ctx.lineTo(p.x, p.y);
          }
          ctx.stroke();

          // Geometric triangulation lines during left-hold
          if (s.activeMode === 'energy' && k > 0 && k < 10) {
            const prevP = particles[nearIndices[k - 1].idx];
            ctx.strokeStyle = `rgba(0, 224, 136, ${(f * 0.34).toFixed(3)})`;
            ctx.lineWidth = 0.9;
            ctx.beginPath();
            ctx.moveTo(p.x, p.y);
            ctx.lineTo(prevP.x, prevP.y);
            ctx.stroke();
          }
        }
      }

      // Step 4: Draw Particle Nodes with Proximity Brightening & Multi-Layer Glow
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];
        const dToCursor = Math.hypot(p.x - s.smoothX, p.y - s.smoothY);
        const near = dToCursor < interactRadius;
        const prox = near ? 1 - dToCursor / interactRadius : 0;

        const alpha = near
          ? Math.min(0.95, p.alpha + prox * (0.55 + velFactor * 0.2))
          : p.alpha;

        if (isPublic && near && prox > 0.25) {
          ctx.fillStyle =
            s.activeMode === 'distortion'
              ? `rgba(185, 250, 224, ${(prox * 0.22).toFixed(3)})`
              : `rgba(0, 224, 136, ${(prox * 0.25).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (2.6 + velFactor * 1.4), 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.activeMode === 'distortion' && near) {
          ctx.fillStyle = `rgba(210, 255, 236, ${alpha.toFixed(3)})`;
        } else if (near || p.depth > 1.05) {
          ctx.fillStyle = `rgba(0, 224, 136, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(170, 226, 200, ${(alpha * 0.72).toFixed(3)})`;
        }

        const radius = p.size * (near ? 1.15 + prox * 0.55 + s.energyLevel * 0.35 : 1);
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Step 5: Velocity-Reactive Energy Trail
      if (!reduced && !s.isTouch && trail.length > 1) {
        const maxAge = s.activeMode === 'energy' ? 0.62 : 0.38;
        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].age += dt;
          if (trail[i].age > maxAge) trail.splice(i, 1);
        }

        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const t0 = trail[i - 1];
          const t1 = trail[i];
          const life = Math.max(0, 1 - t1.age / maxAge);
          const velBoost = Math.min(1, t1.speed / 30);
          const isEnergy = t1.mode === 'energy';
          const isDistort = t1.mode === 'distortion';

          ctx.strokeStyle = isDistort
            ? `rgba(185, 250, 224, ${(life * (0.34 + velBoost * 0.45)).toFixed(3)})`
            : isEnergy
              ? `rgba(0, 235, 145, ${(life * (0.55 + velBoost * 0.45)).toFixed(3)})`
              : `rgba(0, 212, 130, ${(life * (0.18 + velBoost * 0.34)).toFixed(3)})`;
          ctx.lineWidth = isEnergy
            ? 1.8 + life * (2.8 + velBoost * 3.4)
            : 1.0 + life * velBoost * 2.4;
          ctx.beginPath();
          ctx.moveTo(t0.x, t0.y);
          ctx.lineTo(t1.x, t1.y);
          ctx.stroke();
        }
      }

      // Step 6: Sparks & Energy Bursts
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
          const alpha = (1 - sp.life / sp.maxLife) * 0.88;
          ctx.fillStyle = sp.isDistortion
            ? `rgba(205, 252, 232, ${alpha.toFixed(3)})`
            : `rgba(40, 245, 160, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(sp.x, sp.y, sp.size, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      ctx.restore();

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
  }, [isPublic]);

  return (
    <div
      className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      aria-hidden="true"
    >
      <div
        ref={ambientRef}
        className="absolute -inset-16 transition-transform duration-300 ease-out will-change-transform"
        style={{
          background:
            'radial-gradient(60% 48% at 22% 18%, rgba(6, 26, 19, 0.78) 0%, rgba(5, 7, 6, 0) 70%), radial-gradient(52% 45% at 82% 72%, rgba(11, 45, 32, 0.48) 0%, rgba(5, 7, 6, 0) 72%)',
        }}
      />
      <div ref={shaderMountRef} className="absolute inset-0 w-full h-full" />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
