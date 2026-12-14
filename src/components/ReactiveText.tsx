import { useEffect, useRef } from 'react';
import { prefersReducedMotion } from '../three/engine';

interface ReactiveTextProps {
  text: string;
  className?: string;
  repelStrength?: number;
  baseDelayMs?: number;
  wordStaggerMs?: number;
  revealed?: boolean;
}

/**
 * Editorial word-staggered reveal + subtle cursor-proximity repulsion
 * so individual words gently part and breathe near the pointer without hurting legibility.
 */
export default function ReactiveText({
  text,
  className = '',
  repelStrength = 10,
  baseDelayMs = 0,
  wordStaggerMs = 55,
  revealed = true,
}: ReactiveTextProps) {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);

  const words = text.split(' ');

  useEffect(() => {
    const container = containerRef.current;
    if (!container || prefersReducedMotion()) return;
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let rafId = 0;
    let pointerX = -9999;
    let pointerY = -9999;
    let isNear = false;

    const offsets = words.map(() => ({ x: 0, y: 0 }));

    const update = () => {
      let moving = false;
      wordRefs.current.forEach((span, idx) => {
        if (!span) return;
        const rect = span.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const dx = cx - pointerX;
        const dy = cy - pointerY;
        const dist = Math.hypot(dx, dy);
        const radius = 150;

        let tx = 0;
        let ty = 0;
        if (isNear && dist < radius && dist > 1) {
          const factor = (1 - dist / radius) * repelStrength;
          tx = (dx / dist) * factor;
          ty = (dy / dist) * (factor * 0.55);
        }

        offsets[idx].x += (tx - offsets[idx].x) * 0.14;
        offsets[idx].y += (ty - offsets[idx].y) * 0.14;

        if (Math.abs(offsets[idx].x) > 0.04 || Math.abs(offsets[idx].y) > 0.04) {
          moving = true;
          span.style.transform = `translate3d(${offsets[idx].x.toFixed(2)}px, ${offsets[idx].y.toFixed(2)}px, 0)`;
        } else {
          span.style.transform = '';
        }
      });

      if (isNear || moving) {
        rafId = requestAnimationFrame(update);
      } else {
        rafId = 0;
      }
    };

    const onMove = (e: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      const pad = 160;
      const inside =
        e.clientX >= rect.left - pad &&
        e.clientX <= rect.right + pad &&
        e.clientY >= rect.top - pad &&
        e.clientY <= rect.bottom + pad;

      pointerX = e.clientX;
      pointerY = e.clientY;
      isNear = inside;

      if (inside && !rafId) {
        rafId = requestAnimationFrame(update);
      }
    };

    window.addEventListener('mousemove', onMove, { passive: true });
    return () => {
      window.removeEventListener('mousemove', onMove);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [words.length, repelStrength]);

  return (
    <span ref={containerRef} className={`inline-block ${className}`}>
      {words.map((word, idx) => (
        <span key={`${word}-${idx}`} className="inline-block overflow-hidden align-top mr-[0.26em] last:mr-0">
          <span
            ref={(el) => {
              wordRefs.current[idx] = el;
            }}
            className="inline-block will-change-transform transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.16,1,0.3,1)]"
            style={{
              opacity: revealed ? 1 : 0,
              transform: revealed ? 'translate3d(0, 0, 0)' : 'translate3d(0, 105%, 0)',
              transitionDelay: `${baseDelayMs + idx * wordStaggerMs}ms`,
            }}
          >
            {word}
          </span>
        </span>
      ))}
    </span>
  );
}
