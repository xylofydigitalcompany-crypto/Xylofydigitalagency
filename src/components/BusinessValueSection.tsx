import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SITE_CONFIG } from '../data/siteConfig';
import { pointerManager } from '../interaction/pointerManager';
import { prefersReducedMotion } from '../three/engine';
import Magnetic from './Magnetic';
import ReactiveText from './ReactiveText';

gsap.registerPlugin(ScrollTrigger);

interface CodeToken {
  text: string;
  kind: 'keyword' | 'variable' | 'punct' | 'key' | 'value' | 'comment';
}

const CODE_LINES: CodeToken[][] = [
  [
    { text: '/* Xylofy Digital Intelligence Engine */', kind: 'comment' },
  ],
  [
    { text: 'const ', kind: 'keyword' },
    { text: 'businessValue', kind: 'variable' },
    { text: ' = {', kind: 'punct' },
  ],
  [
    { text: '  clarity', kind: 'key' },
    { text: ': ', kind: 'punct' },
    { text: 'true', kind: 'value' },
    { text: ',', kind: 'punct' },
  ],
  [
    { text: '  strategy', kind: 'key' },
    { text: ': ', kind: 'punct' },
    { text: '"intelligent"', kind: 'value' },
    { text: ',', kind: 'punct' },
  ],
  [
    { text: '  performance', kind: 'key' },
    { text: ': ', kind: 'punct' },
    { text: '"measurable"', kind: 'value' },
    { text: ',', kind: 'punct' },
  ],
  [
    { text: '  growth', kind: 'key' },
    { text: ': ', kind: 'punct' },
    { text: '"continuous"', kind: 'value' },
  ],
  [{ text: '};', kind: 'punct' }],
];

const TOTAL_CHARS = CODE_LINES.reduce(
  (acc, line) => acc + line.reduce((lAcc, tok) => lAcc + tok.text.length, 0),
  0
);

const TOKEN_CLASSES: Record<CodeToken['kind'], string> = {
  keyword: 'text-[#34D399]',
  variable: 'text-[#10B981] font-semibold',
  punct: 'text-[#E8EEE9]/85',
  key: 'text-[#E8EEE9]',
  value: 'text-[#00C878] font-medium',
  comment: 'text-[#89958E]',
};

const EDITORIAL_STATEMENTS = [
  'DESIGNED FOR CLARITY.',
  'ENGINEERED FOR ADVANTAGE.',
  'BUILT TO CREATE IMPACT.',
];

interface BgCodeStream {
  x: number;
  y: number;
  speed: number;
  depth: number;
  text: string;
  alpha: number;
}

interface DataParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
}

const STREAM_SNIPPETS = [
  'architecture.compile(clarity)',
  'system.sync({ latency: optimal })',
  'brand.identity -> resonance',
  'pipeline.automate(workflows)',
  'search.index(semanticGraph)',
  'experience.render(spatial)',
  'telemetry.stream(outcomes)',
  'value.transform(strategy)',
];

export default function BusinessValueSection() {
  const containerRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const codeBlockRef = useRef<HTMLDivElement | null>(null);

  const progressRef = useRef(0);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [activeOutcomeIdx, setActiveOutcomeIdx] = useState(0);
  const [hoveredTokenKey, setHoveredTokenKey] = useState<string | null>(null);

  // GSAP ScrollTrigger driving code typing -> editorial typography -> visual dissolution
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    if (prefersReducedMotion()) {
      progressRef.current = 0.88;
      setScrollProgress(0.88);
      return;
    }

    const st = ScrollTrigger.create({
      trigger: el,
      start: 'top top',
      end: 'bottom bottom',
      scrub: 0.35,
      onUpdate: (self) => {
        progressRef.current = self.progress;
        setScrollProgress(self.progress);
      },
    });

    return () => st.kill();
  }, []);

  // Multi-depth code layers, perspective digital grid, data particles & energy streams canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = prefersReducedMotion();
    let width = canvas.parentElement?.clientWidth || window.innerWidth;
    let height = canvas.parentElement?.clientHeight || window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = canvas.parentElement?.clientWidth || window.innerWidth;
      height = canvas.parentElement?.clientHeight || window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const streams: BgCodeStream[] = Array.from({ length: width < 768 ? 10 : 22 }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      speed: 14 + Math.random() * 24,
      depth: 0.35 + (i % 3) * 0.3,
      text: STREAM_SNIPPETS[i % STREAM_SNIPPETS.length],
      alpha: 0.14 + (i % 3) * 0.08,
    }));

    const dataParticles: DataParticle[] = Array.from(
      { length: width < 768 ? 40 : 95 },
      () => ({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.35,
        vy: (Math.random() - 0.5) * 0.35,
        size: 1.2 + Math.random() * 2.0,
        alpha: 0.34 + Math.random() * 0.5,
      })
    );

    const localTrail: { x: number; y: number; age: number }[] = [];
    let rafId = 0;
    let last = performance.now();

    window.addEventListener('resize', resize);

    const tick = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;

      const s = pointerManager.state;
      const rect = canvas.getBoundingClientRect();
      const lx = s.smoothX - rect.left;
      const ly = s.smoothY - rect.top;
      const inside =
        lx >= -120 && lx <= width + 120 && ly >= -120 && ly <= height + 120;

      // Subtle magnetic tilt on code block when pointer moves
      if (codeBlockRef.current && inside && !reduced) {
        const rx = ((ly / Math.max(1, height)) - 0.5) * -5;
        const ry = ((lx / Math.max(1, width)) - 0.5) * 6;
        codeBlockRef.current.style.transform = `perspective(1000px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      }

      ctx.clearRect(0, 0, width, height);

      // 1. Perspective Digital Grid reacting to cursor & distorting on right-drag
      const cols = width < 768 ? 10 : 18;
      const rows = 10;
      const cellW = width / cols;
      const cellH = height / rows;
      const distort = s.distortionLevel;

      ctx.lineWidth = 0.7;
      for (let c = 0; c <= cols; c++) {
        ctx.beginPath();
        for (let r = 0; r <= rows; r++) {
          let px = c * cellW;
          let py = r * cellH;
          if (inside) {
            const dx = px - lx;
            const dy = py - ly;
            const d = Math.hypot(dx, dy);
            if (d < 260 && d > 1) {
              const f = (1 - d / 260);
              const warp = distort > 0.02 ? -f * 36 * distort : f * 12;
              px += (dx / d) * warp + s.normX * -8;
              py += (dy / d) * warp + s.normY * 8;
            }
          }
          if (r === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle =
          distort > 0.05
            ? `rgba(170, 240, 212, ${(0.1 + distort * 0.14).toFixed(3)})`
            : 'rgba(0, 200, 120, 0.105)';
        ctx.stroke();
      }

      for (let r = 0; r <= rows; r++) {
        ctx.beginPath();
        for (let c = 0; c <= cols; c++) {
          let px = c * cellW;
          let py = r * cellH;
          if (inside) {
            const dx = px - lx;
            const dy = py - ly;
            const d = Math.hypot(dx, dy);
            if (d < 260 && d > 1) {
              const f = 1 - d / 260;
              const warp = distort > 0.02 ? -f * 36 * distort : f * 12;
              px += (dx / d) * warp + s.normX * -8;
              py += (dy / d) * warp + s.normY * 8;
            }
          }
          if (c === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle =
          distort > 0.05
            ? `rgba(170, 240, 212, ${(0.1 + distort * 0.14).toFixed(3)})`
            : 'rgba(0, 200, 120, 0.105)';
        ctx.stroke();
      }

      // 2. Multi-Depth Animated Background Code Layers
      ctx.font = '12px "JetBrains Mono", monospace';
      for (let i = 0; i < streams.length; i++) {
        const st = streams[i];
        if (!reduced) {
          st.y -= st.speed * st.depth * dt;
          if (st.y < -30) {
            st.y = height + 30;
            st.x = Math.random() * width;
          }
        }
        const ox = st.x + (inside ? s.normX * -22 * st.depth : 0);
        const oy = st.y + (inside ? s.normY * 18 * st.depth : 0);
        const dist = inside ? Math.hypot(ox - lx, oy - ly) : 999;
        const boost = dist < 210 ? (1 - dist / 210) * 0.25 : 0;
        ctx.fillStyle = `rgba(0, 200, 120, ${(st.alpha + boost).toFixed(3)})`;
        ctx.fillText(st.text, ox, oy);
      }

      // 3. Animated Green Energy Streams Connecting Code Matrix Nodes
      const pVal = progressRef.current;
      const streamNodes = [
        { x: width * 0.16, y: height * 0.28 },
        { x: width * 0.5, y: height * 0.5 },
        { x: width * 0.84, y: height * 0.34 },
        { x: width * 0.78, y: height * 0.78 },
        { x: width * 0.24, y: height * 0.76 },
      ];
      ctx.lineWidth = 1;
      for (let i = 0; i < streamNodes.length; i++) {
        const a = streamNodes[i];
        const b = streamNodes[(i + 1) % streamNodes.length];
        ctx.strokeStyle = 'rgba(0, 200, 120, 0.28)';
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.quadraticCurveTo(
          width * 0.5 + Math.sin(now * 0.001 + i) * 40,
          height * 0.5 + Math.cos(now * 0.001 + i) * 40,
          b.x,
          b.y
        );
        ctx.stroke();

        // Traveling pulse packet
        const t = ((now * 0.00035 + i * 0.2 + pVal * 0.4) % 1);
        const px = (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * (width * 0.5) + t * t * b.x;
        const py = (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * (height * 0.5) + t * t * b.y;
        ctx.fillStyle = 'rgba(0, 224, 136, 0.85)';
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      // 4. Data Particles Attracted to Cursor (or Reversed on Right-Drag)
      for (let i = 0; i < dataParticles.length; i++) {
        const dp = dataParticles[i];
        if (!reduced) {
          if (inside) {
            const dx = lx - dp.x;
            const dy = ly - dp.y;
            const d = Math.hypot(dx, dy);
            if (d < 260 && d > 2) {
              const force = (1 - d / 260);
              if (s.activeMode === 'distortion') {
                // Reversed particle flow away from pointer
                dp.vx -= (dx / d) * force * 1.4;
                dp.vy -= (dy / d) * force * 1.4;
              } else {
                // Gentle attraction toward cursor
                dp.vx += (dx / d) * force * (s.activeMode === 'energy' ? 1.15 : 0.38);
                dp.vy += (dy / d) * force * (s.activeMode === 'energy' ? 1.15 : 0.38);
              }
            }
          }
          dp.vx *= 0.94;
          dp.vy *= 0.94;
          dp.x += dp.vx * (dt * 60);
          dp.y += dp.vy * (dt * 60);
          if (dp.x < 0) dp.x = width;
          if (dp.x > width) dp.x = 0;
          if (dp.y < 0) dp.y = height;
          if (dp.y > height) dp.y = 0;
        }

        ctx.fillStyle =
          s.activeMode === 'distortion'
            ? `rgba(190, 248, 224, ${dp.alpha.toFixed(2)})`
            : `rgba(0, 200, 120, ${dp.alpha.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(dp.x, dp.y, dp.size, 0, Math.PI * 2);
        ctx.fill();
      }

      // 5. Left-Hold Digital Energy Trail inside Intelligence Engine
      if (inside && s.activeMode === 'energy' && !reduced) {
        localTrail.push({ x: lx, y: ly, age: 0 });
        if (localTrail.length > 28) localTrail.shift();
      }
      for (let i = localTrail.length - 1; i >= 0; i--) {
        localTrail[i].age += dt;
        if (localTrail[i].age > 0.5) localTrail.splice(i, 1);
      }
      if (localTrail.length > 1) {
        ctx.lineCap = 'round';
        for (let i = 1; i < localTrail.length; i++) {
          const p0 = localTrail[i - 1];
          const p1 = localTrail[i];
          const life = 1 - p1.age / 0.5;
          ctx.strokeStyle = `rgba(0, 220, 135, ${(life * 0.72).toFixed(3)})`;
          ctx.lineWidth = 1.5 + life * 3.5;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      }

      if (!reduced) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (prefersReducedMotion()) {
      tick(performance.now());
    } else {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  // Compute typed character count based on scroll progress (0.04 -> 0.44)
  const typingNorm = Math.max(0, Math.min(1, (scrollProgress - 0.03) / 0.38));
  const visibleChars = Math.round(typingNorm * TOTAL_CHARS);

  // Phase weights
  const codeOpacity =
    scrollProgress < 0.48
      ? 1
      : Math.max(0, 1 - (scrollProgress - 0.48) / 0.16);
  const statementOpacity =
    scrollProgress < 0.38
      ? 0
      : scrollProgress < 0.78
        ? Math.min(1, (scrollProgress - 0.38) / 0.12)
        : Math.max(0, 1 - (scrollProgress - 0.78) / 0.14);
  const dissolveOpacity =
    scrollProgress < 0.72 ? 0 : Math.min(1, (scrollProgress - 0.72) / 0.18);

  const jumpToPhase = (targetProgress: number) => {
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const docTop = window.scrollY + rect.top;
    const travel = Math.max(1, el.offsetHeight - window.innerHeight);
    window.scrollTo({
      top: docTop + travel * targetProgress,
      behavior: prefersReducedMotion() ? 'auto' : 'smooth',
    });
  };

  let charCursor = 0;

  return (
    <section
      id="value"
      ref={containerRef}
      aria-labelledby="value-heading"
      className="relative min-h-[260vh] border-t border-[#E8EEE9]/10 bg-[#050706]/30"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden flex flex-col justify-between py-20 sm:py-24 px-5 sm:px-8">
        {/* Background Digital Intelligence Canvas */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 w-full h-full z-0"
          aria-hidden="true"
        />

        {/* Top Section Label */}
        <div className="relative z-10 max-w-[1400px] w-full mx-auto flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-mono-tabular tracking-[0.22em] text-[#00C878] mb-2">
              DIGITAL INTELLIGENCE ENGINE · BUSINESS VALUE
            </p>
            <h2
              id="value-heading"
              className="font-display text-xl sm:text-2xl font-medium text-[#E8EEE9]/90"
            >
              Designed for clarity, engineered for measurable advantage.
            </h2>
          </div>

          <p className="text-xs text-[#89958E] hidden md:block">
            Hold Left-Drag for Energy Stream · Hold Right-Drag for Space Distortion
          </p>
        </div>

        {/* Center Transformation Stage */}
        <div className="relative z-10 max-w-[1400px] w-full mx-auto flex-1 flex items-center justify-center">
          {/* PHASE 1: Scroll-Controlled Syntax-Highlighted Code Typing */}
          <div
            ref={codeBlockRef}
            style={{
              opacity: codeOpacity,
              transform: `scale(${(1 - (1 - codeOpacity) * 0.08).toFixed(3)})`,
              pointerEvents: codeOpacity > 0.2 ? 'auto' : 'none',
            }}
            className="w-full max-w-3xl transition-opacity duration-200 will-change-transform"
          >
            <div className="rounded-xl border border-[#00C878]/30 bg-[#050706]/88 p-6 sm:p-10 shadow-[0_0_60px_rgba(0,200,120,0.08)]">
              <div className="flex items-center justify-between border-b border-[#E8EEE9]/10 pb-4 mb-6 text-xs text-[#89958E] font-mono-tabular">
                <span>businessValue.ts</span>
                <span className="text-[#00C878]">
                  {Math.round(typingNorm * 100)}% compiled
                </span>
              </div>

              <pre className="font-mono-tabular text-sm sm:text-lg md:text-xl leading-relaxed sm:leading-loose whitespace-pre-wrap">
                {CODE_LINES.map((line, lIdx) => (
                  <div key={lIdx} className="min-h-[1.7em]">
                    {line.map((token, tIdx) => {
                      const start = charCursor;
                      const end = start + token.text.length;
                      charCursor = end;

                      if (visibleChars <= start) return null;
                      const sliceLen = Math.min(token.text.length, visibleChars - start);
                      const shown = token.text.slice(0, sliceLen);
                      const tokenKey = `${lIdx}-${tIdx}`;
                      const isLit = hoveredTokenKey === tokenKey;

                      return (
                        <span
                          key={tokenKey}
                          onMouseEnter={() => setHoveredTokenKey(tokenKey)}
                          onMouseLeave={() => setHoveredTokenKey(null)}
                          className={`${TOKEN_CLASSES[token.kind]} inline-block transition-all duration-150 ${
                            isLit
                              ? 'text-[#00C878] drop-shadow-[0_0_10px_rgba(0,200,120,0.85)] -translate-y-0.5'
                              : ''
                          }`}
                        >
                          {shown}
                        </span>
                      );
                    })}
                    {lIdx === CODE_LINES.length - 1 && visibleChars < TOTAL_CHARS && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-2.5 h-5 bg-[#00C878] align-middle ml-1 animate-pulse"
                      />
                    )}
                    {lIdx === 0 && visibleChars === 0 && (
                      <span
                        aria-hidden="true"
                        className="inline-block w-2.5 h-5 bg-[#00C878] align-middle animate-pulse"
                      />
                    )}
                  </div>
                ))}
              </pre>
            </div>
          </div>

          {/* PHASE 2: Code Metamorphosis into Editorial Statements */}
          <div
            style={{
              opacity: statementOpacity,
              pointerEvents: statementOpacity > 0.2 ? 'auto' : 'none',
            }}
            className="absolute inset-0 flex flex-col items-start justify-center max-w-5xl mx-auto px-2 transition-opacity duration-200"
          >
            <div className="space-y-4 sm:space-y-6 w-full">
              {EDITORIAL_STATEMENTS.map((stmt, idx) => {
                const revealThresh = 0.4 + idx * 0.085;
                const active = scrollProgress >= revealThresh;
                return (
                  <Magnetic key={stmt} strength={0.14} radius={75} className="block">
                    <p
                      className={`font-display text-[clamp(2rem,4.8vw,4.5rem)] font-semibold leading-[1.02] tracking-[-0.025em] transition-all duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
                        active
                          ? 'opacity-100 translate-y-0'
                          : 'opacity-0 translate-y-8'
                      } ${idx === 1 ? 'text-[#00C878]' : 'text-[#E8EEE9]'}`}
                    >
                      <ReactiveText text={stmt} mode="chars" repelStrength={8} revealed={active} />
                    </p>
                  </Magnetic>
                );
              })}
            </div>
          </div>

          {/* PHASE 3: Dissolved Digital Visual Composition (Interactive Outcome Matrix, No Ordinary Cards) */}
          <div
            style={{
              opacity: dissolveOpacity,
              pointerEvents: dissolveOpacity > 0.25 ? 'auto' : 'none',
            }}
            className="absolute inset-0 flex items-center justify-center transition-opacity duration-300"
          >
            <div className="w-full max-w-[1280px] grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
              {/* Interactive Radial Value Selector */}
              <div className="lg:col-span-6 space-y-2 border-y border-[#E8EEE9]/12 divide-y divide-[#E8EEE9]/10">
                {SITE_CONFIG.valueOutcomes.map((outcome, idx) => {
                  const isActive = idx === activeOutcomeIdx;
                  return (
                    <button
                      key={outcome.number}
                      type="button"
                      onMouseEnter={() => setActiveOutcomeIdx(idx)}
                      onClick={() => setActiveOutcomeIdx(idx)}
                      className={`w-full text-left py-3.5 sm:py-4 px-3 flex items-center justify-between gap-4 transition-colors cursor-pointer ${
                        isActive
                          ? 'bg-[#061A13]/75 text-[#00C878]'
                          : 'text-[#E8EEE9] hover:text-[#00C878]'
                      }`}
                    >
                      <span className="flex items-baseline gap-4">
                        <span className="font-mono-tabular text-xs text-[#00C878]">
                          {outcome.number}
                        </span>
                        <span className="font-display text-lg sm:text-xl font-semibold">
                          {outcome.title}
                        </span>
                      </span>
                      <span
                        className={`text-xs font-mono-tabular transition-opacity ${
                          isActive ? 'opacity-100 text-[#00C878]' : 'opacity-30'
                        }`}
                      >
                        {isActive ? 'ACTIVE' : 'VIEW'}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Luminous Visual Composition Display */}
              <div className="lg:col-span-6 relative p-8 sm:p-10 rounded-xl border border-[#00C878]/35 bg-[#061A13]/45 overflow-hidden">
                <svg
                  className="pointer-events-none absolute -right-12 -bottom-12 w-64 h-64 opacity-25"
                  viewBox="0 0 200 200"
                  aria-hidden="true"
                >
                  <circle cx="100" cy="100" r="85" fill="none" stroke="#00C878" strokeWidth="1" strokeDasharray="4 4" />
                  <circle cx="100" cy="100" r="52" fill="none" stroke="#E8EEE9" strokeWidth="0.8" />
                </svg>

                <span className="font-mono-tabular text-xs tracking-[0.2em] text-[#00C878]">
                  OUTCOME {SITE_CONFIG.valueOutcomes[activeOutcomeIdx].number}
                </span>
                <h3 className="font-display text-2xl sm:text-4xl font-semibold text-[#E8EEE9] mt-3">
                  {SITE_CONFIG.valueOutcomes[activeOutcomeIdx].title}
                </h3>
                <p className="mt-4 text-base sm:text-lg text-[#89958E] leading-relaxed relative z-10">
                  {SITE_CONFIG.valueOutcomes[activeOutcomeIdx].description}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Interactive Stage Indicator & Scrubber */}
        <div className="relative z-10 max-w-[1400px] w-full mx-auto flex flex-wrap items-center justify-between gap-4 border-t border-[#E8EEE9]/10 pt-4">
          <div className="flex items-center gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => jumpToPhase(0.24)}
              className={`px-3 py-1.5 rounded text-xs font-mono-tabular transition-colors cursor-pointer ${
                scrollProgress < 0.45
                  ? 'bg-[#00C878] text-[#050706] font-semibold'
                  : 'text-[#89958E] hover:text-[#E8EEE9]'
              }`}
            >
              01. Code Synthesis
            </button>
            <button
              type="button"
              onClick={() => jumpToPhase(0.6)}
              className={`px-3 py-1.5 rounded text-xs font-mono-tabular transition-colors cursor-pointer ${
                scrollProgress >= 0.45 && scrollProgress < 0.76
                  ? 'bg-[#00C878] text-[#050706] font-semibold'
                  : 'text-[#89958E] hover:text-[#E8EEE9]'
              }`}
            >
              02. Typography Transform
            </button>
            <button
              type="button"
              onClick={() => jumpToPhase(0.9)}
              className={`px-3 py-1.5 rounded text-xs font-mono-tabular transition-colors cursor-pointer ${
                scrollProgress >= 0.76
                  ? 'bg-[#00C878] text-[#050706] font-semibold'
                  : 'text-[#89958E] hover:text-[#E8EEE9]'
              }`}
            >
              03. Value Matrix
            </button>
          </div>

          <span className="font-mono-tabular text-xs text-[#89958E]">
            Scroll sequence · {Math.round(scrollProgress * 100)}%
          </span>
        </div>
      </div>
    </section>
  );
}
