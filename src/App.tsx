import { Component, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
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
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import { testFirestoreConnection } from './firebase/config';
import { ActiveSectionId, pointerManager } from './interaction/pointerManager';
import AdminPage from './pages/admin/AdminPage';
import ClientPortalPage from './pages/ClientPortalPage';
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

class AppErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || 'Unexpected rendering error' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#050706] text-[#E8EEE9] flex items-center justify-center p-6">
          <div className="max-w-md rounded-xl border border-[#E8EEE9]/15 bg-[#06120D] p-8 space-y-4 text-center">
            <p className="font-mono-tabular text-xs text-[#00C878]">XYLOFY STUDIO</p>
            <h1 className="font-display text-2xl font-semibold">Unable to render view</h1>
            <p className="text-xs text-[#89958E]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-5 py-2.5 rounded-md bg-[#00C878] text-[#050706] text-xs font-semibold cursor-pointer"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function normalizePath(pathname: string): '/' | '/admin' | '/client/messages' {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/admin' || clean.startsWith('/admin/')) return '/admin';
  if (clean === '/client/messages' || clean.startsWith('/client/')) return '/client/messages';
  return '/';
}

function PublicLanding({
  onNavigateRoute,
}: {
  onNavigateRoute: (path: string, query?: string) => void;
}) {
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
      {/* Centralized Cursor-Reactive WebGL Shader Field & Extreme Neural Network */}
      <CursorEnvironment intensity="public" />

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
          onOpenClientPortal={(email, refId) => {
            const q = new URLSearchParams();
            if (email) q.set('email', email);
            if (refId) q.set('ref', refId);
            const qs = q.toString();
            onNavigateRoute('/client/messages', qs ? `?${qs}` : '');
          }}
        />

        <LaptopEndingSection
          onRestartJourney={handleRestartJourney}
          onNavigate={scrollToTarget}
          onOpenRoute={(path) => onNavigateRoute(path)}
        />
      </main>
    </div>
  );
}

export default function App() {
  const [route, setRoute] = useState<'/' | '/admin' | '/client/messages'>(() =>
    normalizePath(window.location.pathname)
  );

  useEffect(() => {
    testFirestoreConnection();
    const onPopState = () => {
      setRoute(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigateRoute = useCallback((path: string, query = '') => {
    const next = normalizePath(path);
    const full = `${next}${query}`;
    if (window.location.pathname + window.location.search !== full) {
      window.history.pushState({}, '', full);
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  return (
    <AppErrorBoundary>
      <SiteSettingsProvider>
        {route === '/admin' ? (
          <AdminPage onNavigateRoute={(p) => navigateRoute(p)} />
        ) : route === '/client/messages' ? (
          <ClientPortalPage onNavigateRoute={(p) => navigateRoute(p)} />
        ) : (
          <PublicLanding onNavigateRoute={navigateRoute} />
        )}
      </SiteSettingsProvider>
    </AppErrorBoundary>
  );
}
