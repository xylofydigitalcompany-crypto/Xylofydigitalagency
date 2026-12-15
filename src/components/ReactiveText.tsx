import { useEffect, useMemo, useRef } from 'react';
import { prefersReducedMotion } from '../three/engine';
import { pointerManager } from '../interaction/pointerManager';

interface ReactiveTextProps {
  text: string;
  className?: string;
  mode?: 'chars' | 'words';
  repelStrength?: number;
  baseDelayMs?: number;
  wordStaggerMs?: number;
  revealed?: boolean;
  accentColor?: string;
}

/**
 * Advanced Typography Hover System:
 * - Preserves word wrapping integrity while enabling character-level cursor physics.
 * - Letters smoothly expand apart around the cursor, shift directionally with cursor travel,
 *   transition into glowing emerald, and smoothly return to baseline when the cursor leaves.
 */
export default function ReactiveText({
  text,
  className = '',
  mode = 'chars',
  repelStrength = 10,
  baseDelayMs = 0,
  wordStaggerMs = 45,
  revealed = true,
  accentColor = '#00C878',
}: ReactiveTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const unitRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const words = useMemo(() => text.split(' '), [text]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || prefersReducedMotion()) return;
    if (
      window.matchMedia('(pointer: coarse)').matches &&
      !window.matchMedia('(any-pointer: fine)').matches
    ) {
      return;
    }

    let rafId = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let isNear = false;

    const totalUnits =
      mode === 'chars'
        ? words.reduce((acc, w) => acc + w.length, 0)
        : words.length;

    const states = Array.from({ length: totalUnits }, () => ({
      x: 0,
      y: 0,
      scale: 1,
      glow: 0,
    }));

    const update = () => {
      let moving = false;
      const p = pointerManager.state;
      const velBias = Math.min(1, p.smoothSpeed / 25);
      const radius = mode === 'chars' ? 135 : 155;

      for (let i = 0; i < totalUnits; i++) {
        const span = unitRefs.current[i];
        if (!span) continue;

        let tx = 0;
        let ty = 0;
        let tScale = 1;
        let tGlow = 0;

        if (isNear) {
          const rect = span.getBoundingClientRect();
          const cx = rect.left + rect.width / 2;
          const cy = rect.top + rect.height / 2;
          const dx = cx - pointerX;
          const dy = cy - pointerY;
          const dist = Math.hypot(dx, dy);

          if (dist < radius) {
            const prox = 1 - dist / radius;
            const eased = prox * prox * (3 - 2 * prox);
            const normDx = dist > 1 ? dx / dist : 0;
            const normDy = dist > 1 ? dy / dist : 0;

            // 1. Dynamic letter-spacing expansion outward from cursor
            const spread = eased * repelStrength * (mode === 'chars' ? 0.72 : 1.0);
            // 2. Directional velocity follow (cursor moving right nudges nearby characters right)
            const dirPushX = p.dirX * velBias * eased * 5.5;
            const dirPushY = p.dirY * velBias * eased * 2.5;

            tx = normDx * spread + dirPushX;
            ty = normDy * (spread * 0.45) - eased * 3.0 + dirPushY;
            tScale = 1 + eased * (mode === 'chars' ? 0.08 : 0.04);
            tGlow = eased;
          }
        }

        const st = states[i];
        st.x += (tx - st.x) * 0.16;
        st.y += (ty - st.y) * 0.16;
        st.scale += (tScale - st.scale) * 0.16;
        st.glow += (tGlow - st.glow) * 0.18;

        if (
          Math.abs(st.x) > 0.04 ||
          Math.abs(st.y) > 0.04 ||
          Math.abs(st.scale - 1) > 0.002 ||
          st.glow > 0.02
        ) {
          moving = true;
          span.style.transform = `translate3d(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px, 0) scale(${st.scale.toFixed(3)})`;
          if (st.glow > 0.08) {
            span.style.color = accentColor;
            span.style.textShadow = `0 0 ${(st.glow * 16).toFixed(1)}px rgba(0, 200, 120, ${(st.glow * 0.42).toFixed(2)})`;
          } else {
            span.style.color = '';
            span.style.textShadow = '';
          }
        } else {
          span.style.transform = '';
          span.style.color = '';
          span.style.textShadow = '';
        }
      }

      if (isNear || moving) {
        rafId = requestAnimationFrame(update);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const pad = 145;
      const inside =
        e.clientX >= rect.left - pad &&
        e.clientX <= rect.right + pad &&
        e.clientY >= rect.top - pad &&
        e.clientY <= rect.bottom + pad;

      pointerX = e.clientX;
      pointerY = e.clientY;
      isNear = inside;

      if ((inside || !rafId) && inside) {
        if (!rafId) rafId = requestAnimationFrame(update);
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [words, mode, repelStrength, accentColor]);

  let unitCounter = 0;

  return (
    <span ref={containerRef} className={`inline-block ${className}`}>
      {words.map((word, wIdx) => {
        if (mode === 'words') {
          const idx = unitCounter++;
          return (
            <span
              key={`${word}-${wIdx}`}
              className="inline-block overflow-hidden align-top mr-[0.26em] last:mr-0"
            >
              <span
                ref={(el) => {
                  unitRefs.current[idx] = el;
                }}
                className="inline-block will-change-transform transition-[opacity,color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                style={{
                  opacity: revealed ? 1 : 0,
                  transform: revealed ? 'translate3d(0, 0, 0)' : 'translate3d(0, 105%, 0)',
                  transitionDelay: `${baseDelayMs + wIdx * wordStaggerMs}ms`,
                }}
              >
                {word}
              </span>
            </span>
          );
        }

        const chars = Array.from(word);
        return (
          <span
            key={`${word}-${wIdx}`}
            className="inline-block whitespace-nowrap align-top mr-[0.27em] last:mr-0"
          >
            {chars.map((ch, cIdx) => {
              const idx = unitCounter++;
              return (
                <span
                  key={`${wIdx}-${cIdx}-${ch}`}
                  ref={(el) => {
                    unitRefs.current[idx] = el;
                  }}
                  className="inline-block will-change-transform transition-[opacity,color] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
                  style={{
                    opacity: revealed ? 1 : 0,
                    transform: revealed ? 'translate3d(0, 0, 0)' : 'translate3d(0, 40%, 0)',
                    transitionDelay: `${baseDelayMs + wIdx * wordStaggerMs + cIdx * 16}ms`,
                  }}
                >
                  {ch}
                </span>
              );
            })}
          </span>
        );
      })}
    </span>
  );
}
