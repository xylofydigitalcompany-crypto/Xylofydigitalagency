import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SITE_CONFIG } from '../data/siteConfig';
import { prefersReducedMotion } from '../three/engine';
import Magnetic from './Magnetic';
import ReactiveText from './ReactiveText';

gsap.registerPlugin(ScrollTrigger);

export default function AboutSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const geometryRef = useRef<SVGSVGElement | null>(null);
  const principleRefs = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || prefersReducedMotion()) return;

    const ctx = gsap.context(() => {
      if (geometryRef.current) {
        gsap.to(geometryRef.current, {
          rotation: 45,
          y: -48,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom top',
            scrub: 0.8,
          },
        });
      }

      principleRefs.current.forEach((el, idx) => {
        if (!el) return;
        gsap.fromTo(
          el,
          { opacity: 0, y: 36 },
          {
            opacity: 1,
            y: 0,
            duration: 0.8,
            delay: idx * 0.08,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: el,
              start: 'top 86%',
              toggleActions: 'play none none reverse',
            },
          }
        );
      });
    }, section);

    return () => ctx.revert();
  }, []);

  return (
    <section
      id="about"
      ref={sectionRef}
      aria-labelledby="about-heading"
      className="relative py-24 sm:py-36 px-5 sm:px-8 border-t border-[#E8EEE9]/10 overflow-hidden"
    >
      {/* Interactive Geometric Parallax Backdrop */}
      <div
        className="pointer-events-none absolute right-[-12%] top-12 w-[520px] h-[520px] opacity-25"
        aria-hidden="true"
      >
        <svg
          ref={geometryRef}
          viewBox="0 0 400 400"
          className="w-full h-full will-change-transform"
        >
          <circle cx="200" cy="200" r="185" fill="none" stroke="#00C878" strokeOpacity="0.35" strokeWidth="0.8" />
          <circle cx="200" cy="200" r="130" fill="none" stroke="#E8EEE9" strokeOpacity="0.18" strokeWidth="0.7" />
          <rect
            x="88"
            y="88"
            width="224"
            height="224"
            fill="none"
            stroke="#00C878"
            strokeOpacity="0.28"
            strokeWidth="0.8"
            transform="rotate(24 200 200)"
          />
          <line x1="200" y1="0" x2="200" y2="400" stroke="#E8EEE9" strokeOpacity="0.08" strokeWidth="0.7" />
          <line x1="0" y1="200" x2="400" y2="200" stroke="#E8EEE9" strokeOpacity="0.08" strokeWidth="0.7" />
        </svg>
      </div>

      <div className="relative z-10 max-w-[1400px] mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          <div className="lg:col-span-7">
            <p className="text-xs font-mono-tabular tracking-[0.22em] text-[#00C878] mb-5">
              ABOUT XYLOFY
            </p>
            <h2
              id="about-heading"
              className="font-display text-[clamp(2.15rem,4.6vw,4.35rem)] font-semibold leading-[1.04] tracking-[-0.02em] text-[#E8EEE9]"
            >
              <ReactiveText text={SITE_CONFIG.about.headline} repelStrength={8} />
            </h2>
          </div>

          <div className="lg:col-span-5 lg:pt-10">
            <p className="text-lg sm:text-xl text-[#89958E] leading-relaxed">
              {SITE_CONFIG.about.supporting}
            </p>
          </div>
        </div>

        {/* Three Studio Principles */}
        <div className="mt-20 sm:mt-28 divide-y divide-[#E8EEE9]/12 border-y border-[#E8EEE9]/12">
          {SITE_CONFIG.about.principles.map((principle, idx) => (
            <div
              key={principle.number}
              ref={(el) => {
                principleRefs.current[idx] = el;
              }}
              className="group py-10 sm:py-14 grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-10 items-baseline transition-colors duration-300 hover:bg-[#061A13]/45 px-2 sm:px-4"
            >
              <div className="md:col-span-2">
                <span className="font-mono-tabular text-sm sm:text-base text-[#00C878] tracking-widest">
                  {principle.number}
                </span>
              </div>

              <div className="md:col-span-5">
                <Magnetic strength={0.14} radius={65}>
                  <h3 className="font-display text-2xl sm:text-3xl lg:text-4xl font-semibold tracking-tight text-[#E8EEE9] group-hover:text-[#00C878] transition-colors duration-300">
                    {principle.title}
                  </h3>
                </Magnetic>
              </div>

              <div className="md:col-span-5">
                <p className="text-base sm:text-lg text-[#89958E] group-hover:text-[#E8EEE9]/90 leading-relaxed transition-colors duration-300">
                  {principle.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
