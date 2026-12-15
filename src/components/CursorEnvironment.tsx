import { useEffect, useRef } from 'react';
import { pointerManager } from '../interaction/pointerManager';
import { prefersReducedMotion } from '../three/engine';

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
  home: 1.08,
  about: 0.94,
  services: 1.0,
  work: 0.95,
  process: 1.15,
  technologies: 1.12,
  value: 1.22,
  contact: 0.96,
  finale: 0.85,
};

export default function CursorEnvironment({ intensity = 'public' }: CursorEnvironmentProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const ambientRef = useRef<HTMLDivElement | null>(null);

  const isPublic = intensity === 'public';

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
    const particleCount = isPublic ? (isMobile ? 115 : 275) : isMobile ? 48 : 100;
    const particles: Particle[] = Array.from({ length: particleCount }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.5,
      vy: (Math.random() - 0.5) * 0.5,
      size: 1.2 + Math.random() * 2.2,
      depth: 0.45 + Math.random() * 1.0,
      alpha: isPublic ? 0.32 + Math.random() * 0.46 : 0.16 + Math.random() * 0.24,
      phase: Math.random() * Math.PI * 2,
      charge: 0,
    }));

    const trail: TrailNode[] = [];
    const sparks: Spark[] = [];
    const grid = new Map<number, number[]>();
    let rafId = 0;
    let lastTime = performance.now();
    let prevLeft = false;
    let sectionMultiplier = isPublic ? 1.05 : 0.45;

    window.addEventListener('resize', resize);

    const renderFrame = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      pointerManager.step(dt);
      const s = pointerManager.state;
      const velFactor = Math.min(1, s.smoothSpeed / 28);
      const targetMult = isPublic ? SECTION_TINTS[s.activeSection] ?? 1.0 : 0.45;
      sectionMultiplier += (targetMult - sectionMultiplier) * Math.min(1, dt * 4);

      // Ambient parallax layer
      if (ambientRef.current && !reduced) {
        const shiftX = s.normX * -28;
        const shiftY = s.normY * 28;
        ambientRef.current.style.transform = `translate3d(${shiftX.toFixed(1)}px, ${shiftY.toFixed(1)}px, 0)`;
      }

      // Temporary energy burst on releasing left mouse button
      if (prevLeft && !s.leftDown && !reduced && !s.isTouch && isPublic) {
        for (let k = 0; k < 24; k++) {
          const angle = (k / 24) * Math.PI * 2 + Math.random() * 0.25;
          const spd = 2.0 + Math.random() * 3.8;
          sparks.push({
            x: s.smoothX,
            y: s.smoothY,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd,
            life: 0,
            maxLife: 0.65 + Math.random() * 0.4,
            size: 1.5 + Math.random() * 2.0,
            isDistortion: false,
          });
        }
      }
      prevLeft = s.leftDown;

      // Record trail node and velocity sparks
      if (!reduced && !s.isTouch && s.speed > 0.7) {
        trail.push({
          x: s.x,
          y: s.y,
          age: 0,
          speed: s.speed,
          mode: s.activeMode,
        });
        if (trail.length > 44) trail.shift();

        if (
          isPublic &&
          (s.activeMode === 'energy' || s.speed > 8) &&
          sparks.length < 75 &&
          Math.random() > (s.activeMode === 'energy' ? 0.14 : 0.4)
        ) {
          const baseAngle = Math.atan2(s.dirY, s.dirX) + (Math.random() - 0.5) * 1.25;
          const mag = 0.9 + Math.random() * 2.6 + velFactor * 1.3;
          sparks.push({
            x: s.x + (Math.random() - 0.5) * 10,
            y: s.y + (Math.random() - 0.5) * 10,
            vx: -Math.cos(baseAngle) * mag,
            vy: -Math.sin(baseAngle) * mag,
            life: 0,
            maxLife: 0.45 + Math.random() * 0.45,
            size: s.activeMode === 'energy' ? 1.7 + Math.random() * 2.1 : 1.2 + Math.random() * 1.6,
            isDistortion: s.activeMode === 'distortion',
          });
        }
      }

      ctx.clearRect(0, 0, width, height);

      // Layer A: Interactive Perspective Warped Digital Grid (replaces fragile WebGL shader quad)
      if (isPublic) {
        const gridStep = isMobile ? 72 : 84;
        const scrollShiftY = (s.scrollProgress * 260) % gridStep;
        const cols = Math.ceil(width / gridStep) + 2;
        const rows = Math.ceil(height / gridStep) + 2;
        const warpRadius = 290 + s.energyLevel * 90 + s.distortionLevel * 110;
        const parallaxX = s.normX * -14;
        const parallaxY = s.normY * 14;

        ctx.lineWidth = 0.75;
        const warpPoint = (gx: number, gy: number): [number, number] => {
          let px = gx + parallaxX;
          let py = gy + parallaxY;
          const dx = px - s.smoothX;
          const dy = py - s.smoothY;
          const d = Math.hypot(dx, dy);
          if (d < warpRadius && d > 1) {
            const f = 1 - d / warpRadius;
            const eased = f * f;
            if (s.distortionLevel > 0.03) {
              const push = eased * 38 * s.distortionLevel;
              px += (dx / d) * push;
              py += (dy / d) * push;
            } else if (s.energyLevel > 0.03) {
              const swirl = eased * 24 * s.energyLevel;
              px += (-dy / d) * swirl - (dx / d) * eased * 12;
              py += (dx / d) * swirl - (dy / d) * eased * 12;
            } else {
              const pull = eased * 14;
              px -= (dx / d) * pull;
              py -= (dy / d) * pull;
            }
          }
          return [px, py];
        };

        ctx.strokeStyle =
          s.distortionLevel > 0.08
            ? `rgba(170, 248, 220, ${(0.07 + s.distortionLevel * 0.08).toFixed(3)})`
            : `rgba(0, 200, 120, ${(0.055 * sectionMultiplier).toFixed(3)})`;

        for (let c = -1; c <= cols; c++) {
          const gx = c * gridStep;
          ctx.beginPath();
          for (let r = -1; r <= rows; r++) {
            const [px, py] = warpPoint(gx, r * gridStep - scrollShiftY);
            if (r === -1) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }

        for (let r = -1; r <= rows; r++) {
          const gy = r * gridStep - scrollShiftY;
          ctx.beginPath();
          for (let c = -1; c <= cols; c++) {
            const [px, py] = warpPoint(c * gridStep, gy);
            if (c === -1) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.stroke();
        }
      }

      // Layer B: Soft Cursor Energy Field (always active on public, intensifies with velocity & hold)
      if (isPublic) {
        const baseGlowRadius = 185 + velFactor * 110 + s.energyLevel * 155;
        const baseGlowAlpha = (0.14 + velFactor * 0.13 + s.energyLevel * 0.24) * sectionMultiplier;
        const glowGrad = ctx.createRadialGradient(
          s.smoothX,
          s.smoothY,
          4,
          s.smoothX,
          s.smoothY,
          baseGlowRadius
        );
        glowGrad.addColorStop(0, `rgba(0, 230, 140, ${Math.min(0.45, baseGlowAlpha).toFixed(3)})`);
        glowGrad.addColorStop(0.5, `rgba(0, 200, 120, ${(baseGlowAlpha * 0.45).toFixed(3)})`);
        glowGrad.addColorStop(1, 'rgba(0, 200, 120, 0)');
        ctx.fillStyle = glowGrad;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, baseGlowRadius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Left-Hold Energy Wave Rings
      if (s.energyLevel > 0.02) {
        const wavePhase = (now * 0.0022) % 1;
        const rWave = 36 + wavePhase * (175 + s.energyLevel * 95);
        ctx.strokeStyle = `rgba(0, 238, 150, ${((1 - wavePhase) * 0.65 * s.energyLevel).toFixed(3)})`;
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, rWave, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(0, 215, 132, ${(0.5 * s.energyLevel).toFixed(3)})`;
        ctx.lineWidth = 1.25;
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, 34 + s.energyLevel * 52, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Right-Hold Spatial Distortion Wave
      if (s.distortionLevel > 0.02) {
        const dRadius = 125 + s.distortionLevel * 165;
        ctx.strokeStyle = `rgba(175, 248, 220, ${(0.5 * s.distortionLevel).toFixed(3)})`;
        ctx.lineWidth = 1.4;
        ctx.setLineDash([7, 7]);
        ctx.beginPath();
        ctx.arc(s.smoothX, s.smoothY, dRadius * 0.68, now * 0.0025, now * 0.0025 + Math.PI * 1.65);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Dynamic Interaction Radii
      const interactRadius = isPublic
        ? s.activeMode === 'energy'
          ? 380
          : s.activeMode === 'distortion'
            ? 410
            : (isMobile ? 175 : 285) + velFactor * 75
        : 155;

      const ambientConnectDist = isPublic ? (isMobile ? 125 : 162) : 115;
      const cursorConnectDist = isPublic
        ? s.activeMode === 'energy'
          ? 220
          : (isMobile ? 145 : 192) + velFactor * 40
        : 125;

      const cellSize = Math.ceil(Math.max(ambientConnectDist, cursorConnectDist));
      grid.clear();

      const nearIndices: { idx: number; dist: number }[] = [];

      // Step 1: Physics integration + Spatial Grid insertion
      for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        if (!reduced) {
          p.phase += dt * 0.72 * p.depth;
          const organicVx = Math.sin(p.phase) * 0.22;
          const organicVy = Math.cos(p.phase * 0.85) * 0.22;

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
            p.charge = Math.min(1, p.charge + dt * 3.8);

            if (s.activeMode === 'energy') {
              const pull = factor * 1.5 * p.depth;
              const swirl = factor * 2.0 * p.depth;
              p.vx += normDx * pull - normDy * swirl + s.vx * 0.04 * factor;
              p.vy += normDy * pull + normDx * swirl + s.vy * 0.04 * factor;
            } else if (s.activeMode === 'distortion') {
              const push = factor * 3.3 * p.depth;
              const twist = factor * 1.4;
              p.vx -= normDx * push + normDy * twist;
              p.vy -= normDy * push - normDx * twist;
            } else {
              const followCursor = factor * (0.03 + velFactor * 0.04) * p.depth;
              const gentleOrbit = factor * 0.38 * p.depth;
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
                ? proximityFactor * (0.21 + (a.charge + b.charge) * 0.25 + velFactor * 0.18) * sectionMultiplier
                : proximityFactor * 0.1;

              if (s.activeMode === 'energy' && aNear) {
                lineAlpha = Math.min(0.78, lineAlpha * 1.45);
              }

              ctx.strokeStyle =
                s.activeMode === 'distortion' && aNear
                  ? `rgba(175, 248, 220, ${Math.min(0.85, lineAlpha).toFixed(3)})`
                  : `rgba(0, 218, 134, ${Math.min(0.85, lineAlpha).toFixed(3)})`;

              ctx.lineWidth = aNear
                ? 0.9 + proximityFactor * (1.0 + velFactor * 1.2 + s.energyLevel * 0.95)
                : 0.78;

              ctx.beginPath();
              ctx.moveTo(a.x, a.y);

              if (s.distortionLevel > 0.04 && aNear) {
                const midX = (a.x + b.x) * 0.5;
                const midY = (a.y + b.y) * 0.5;
                const mdx = midX - s.smoothX;
                const mdy = midY - s.smoothY;
                const mDist = Math.max(1, Math.hypot(mdx, mdy));
                const bend = Math.max(0, 1 - mDist / interactRadius) * 50 * s.distortionLevel;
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

      // Step 3: Direct Cursor-to-Node Neural Filaments
      if (isPublic && nearIndices.length > 0 && !s.isTouch) {
        nearIndices.sort((a, b) => a.dist - b.dist);
        const maxCursorLinks = s.activeMode === 'energy' ? 20 : 13;
        const count = Math.min(maxCursorLinks, nearIndices.length);

        for (let k = 0; k < count; k++) {
          const item = nearIndices[k];
          const p = particles[item.idx];
          const f = 1 - item.dist / interactRadius;
          const alpha =
            s.activeMode === 'energy'
              ? 0.28 + f * 0.5
              : s.activeMode === 'distortion'
                ? 0.2 + f * 0.36
                : 0.14 + f * (0.28 + velFactor * 0.25);

          ctx.strokeStyle =
            s.activeMode === 'distortion'
              ? `rgba(185, 250, 224, ${alpha.toFixed(3)})`
              : `rgba(0, 232, 142, ${alpha.toFixed(3)})`;
          ctx.lineWidth = s.activeMode === 'energy' ? 1.25 + f * 1.5 : 0.85 + f * 0.95;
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

          if (s.activeMode === 'energy' && k > 0 && k < 11) {
            const prevP = particles[nearIndices[k - 1].idx];
            ctx.strokeStyle = `rgba(0, 224, 136, ${(f * 0.38).toFixed(3)})`;
            ctx.lineWidth = 0.95;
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
          ? Math.min(0.98, p.alpha + prox * (0.58 + velFactor * 0.22))
          : p.alpha;

        if (isPublic && near && prox > 0.2) {
          ctx.fillStyle =
            s.activeMode === 'distortion'
              ? `rgba(185, 250, 224, ${(prox * 0.26).toFixed(3)})`
              : `rgba(0, 228, 138, ${(prox * 0.28).toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size * (2.8 + velFactor * 1.4), 0, Math.PI * 2);
          ctx.fill();
        }

        if (s.activeMode === 'distortion' && near) {
          ctx.fillStyle = `rgba(210, 255, 236, ${alpha.toFixed(3)})`;
        } else if (near || p.depth > 1.0) {
          ctx.fillStyle = `rgba(0, 228, 138, ${alpha.toFixed(3)})`;
        } else {
          ctx.fillStyle = `rgba(170, 226, 200, ${(alpha * 0.78).toFixed(3)})`;
        }

        const radius = p.size * (near ? 1.2 + prox * 0.6 + s.energyLevel * 0.35 : 1.05);
        ctx.beginPath();
        ctx.arc(p.x, p.y, radius, 0, Math.PI * 2);
        ctx.fill();
      }

      // Step 5: Velocity-Reactive Energy Trail
      if (!reduced && !s.isTouch && trail.length > 1) {
        const maxAge = s.activeMode === 'energy' ? 0.65 : 0.42;
        for (let i = trail.length - 1; i >= 0; i--) {
          trail[i].age += dt;
          if (trail[i].age > maxAge) trail.splice(i, 1);
        }

        ctx.lineCap = 'round';
        for (let i = 1; i < trail.length; i++) {
          const t0 = trail[i - 1];
          const t1 = trail[i];
          const life = Math.max(0, 1 - t1.age / maxAge);
          const velBoost = Math.min(1, t1.speed / 26);
          const isEnergy = t1.mode === 'energy';
          const isDistort = t1.mode === 'distortion';

          ctx.strokeStyle = isDistort
            ? `rgba(185, 250, 224, ${(life * (0.4 + velBoost * 0.48)).toFixed(3)})`
            : isEnergy
              ? `rgba(0, 238, 148, ${(life * (0.62 + velBoost * 0.38)).toFixed(3)})`
              : `rgba(0, 220, 136, ${(life * (0.24 + velBoost * 0.42)).toFixed(3)})`;
          ctx.lineWidth = isEnergy
            ? 2.0 + life * (3.0 + velBoost * 3.6)
            : 1.15 + life * velBoost * 2.6;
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
          const alpha = (1 - sp.life / sp.maxLife) * 0.92;
          ctx.fillStyle = sp.isDistortion
            ? `rgba(205, 252, 232, ${alpha.toFixed(3)})`
            : `rgba(40, 248, 165, ${alpha.toFixed(3)})`;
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
            'radial-gradient(62% 52% at 22% 18%, rgba(6, 38, 26, 0.85) 0%, rgba(5, 7, 6, 0) 72%), radial-gradient(54% 48% at 80% 72%, rgba(11, 52, 36, 0.58) 0%, rgba(5, 7, 6, 0) 74%)',
        }}
      />
      <canvas ref={canvasRef} className="absolute inset-0 w-full h-full" />
    </div>
  );
}
