import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import CursorEnvironment from './components/CursorEnvironment';
import Navbar from './components/Navbar';
import HeroSection from './components/HeroSection';
import AboutSection from './components/AboutSection';
import ServicesUniverseSection from './components/ServicesUniverseSection';
import PortfolioGallerySection from './components/PortfolioGallerySection';
import ProcessSection from './components/ProcessSection';
import TechnologyOrbitSection from './components/TechnologyOrbitSection';
import BusinessValueSection from './components/BusinessValueSection';
import ContactSection from './components/ContactSection';
import LaptopEndingSection from './components/LaptopEndingSection';
import { ActiveSectionId, pointerManager } from './interaction/pointerManager';
import { prefersReducedMotion } from './three/engine';

gsap.registerPlugin(ScrollTrigger);

const TRACKED_SECTIONS: ActiveSectionId[] = [
  'home',
  'about',
  'services',
  'work',
  'process',
  'technologies',
  'value',
  'contact',
  'finale',
];

export default function App() {
  const lenisRef = useRef<Lenis | null>(null);
  const [activeSection, setActiveSection] = useState('home');
  const [preselectedService, setPreselectedService] = useState<string | null>(null);
  const [prefillNote, setPrefillNote] = useState<string | null>(null);
  const [externalProjectId, setExternalProjectId] = useState<string | null>(null);

  // Smooth scrolling via Lenis synced with GSAP ScrollTrigger
  useEffect(() => {
    if (prefersReducedMotion()) return;

    const lenis = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
    });
    lenisRef.current = lenis;

    lenis.on('scroll', ScrollTrigger.update);

    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, []);

  // Track active section for Navigation and Centralized Pointer Manager
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const id = entry.target.id as ActiveSectionId;
            pointerManager.setActiveSection(id);
            if (['home', 'about', 'services', 'work', 'process', 'contact'].includes(id)) {
              setActiveSection(id);
            } else if (id === 'technologies' || id === 'value') {
              setActiveSection('process');
            }
          }
        }
      },
      { rootMargin: '-35% 0px -45% 0px', threshold: 0.05 }
    );

    TRACKED_SECTIONS.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => observer.disconnect();
  }, []);

  const scrollToTarget = useCallback((href: string) => {
    const id = href.replace('#', '');
    const target = document.getElementById(id);
    if (!target) return;

    const topOffset = id === 'home' ? 0 : -72;
    if (lenisRef.current) {
      lenisRef.current.scrollTo(target, { offset: topOffset });
    } else {
      const y = target.getBoundingClientRect().top + window.scrollY + topOffset;
      window.scrollTo({
        top: Math.max(0, y),
        behavior: prefersReducedMotion() ? 'auto' : 'smooth',
      });
    }
  }, []);

  const handleInquireService = useCallback(
    (serviceTitle: string) => {
      setPreselectedService(serviceTitle);
      scrollToTarget('#contact');
    },
    [scrollToTarget]
  );

  const handleStartProjectFromWork = useCallback(
    (projectName: string) => {
      setPrefillNote(projectName);
      scrollToTarget('#contact');
    },
    [scrollToTarget]
  );

  const handleRestartJourney = useCallback(() => {
    if (lenisRef.current) {
      lenisRef.current.scrollTo(0);
    } else {
      window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }, []);

  return (
    <div className="relative min-h-screen bg-[#050706] text-[#E8EEE9]">
      {/* Centralized Cursor-Reactive WebGL Shader Field & Physics Particles */}
      <CursorEnvironment />

      {/* Minimal Floating 3-Zone Navigation */}
      <Navbar activeSection={activeSection} onNavigate={scrollToTarget} />

      <main className="relative z-10">
        <HeroSection onExplore={() => scrollToTarget('#about')} />

        <AboutSection />

        <ServicesUniverseSection
          onInquireService={handleInquireService}
          onSelectProject={(projectId) => setExternalProjectId(projectId)}
        />

        <PortfolioGallerySection
          externalSelectedProjectId={externalProjectId}
          onClearExternalProject={() => setExternalProjectId(null)}
          onStartProjectFromWork={handleStartProjectFromWork}
        />

        <ProcessSection />

        <TechnologyOrbitSection />

        <BusinessValueSection />

        <ContactSection
          preselectedService={preselectedService}
          prefillNote={prefillNote}
        />

        <LaptopEndingSection
          onRestartJourney={handleRestartJourney}
          onNavigate={scrollToTarget}
        />
      </main>
    </div>
  );
}
