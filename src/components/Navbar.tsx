import { useEffect, useState } from 'react';
import { Menu, X, ArrowUpRight } from 'lucide-react';
import { SITE_CONFIG } from '../data/siteConfig';
import Magnetic from './Magnetic';

interface NavbarProps {
  activeSection: string;
  onNavigate: (href: string) => void;
}

export default function Navbar({ activeSection, onNavigate }: NavbarProps) {
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 40);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleLinkClick = (href: string) => {
    setMobileOpen(false);
    onNavigate(href);
  };

  return (
    <>
      <header
        className={`fixed top-0 left-0 right-0 z-40 transition-colors duration-300 ${
          scrolled
            ? 'bg-[#050706]/92 border-b border-[#E8EEE9]/10'
            : 'bg-transparent border-b border-transparent'
        }`}
      >
        <div className="max-w-[1400px] mx-auto px-5 sm:px-8 h-16 sm:h-[72px] flex items-center justify-between gap-8">
          {/* Zone 1: Clean single-element Brand Wordmark */}
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('#home');
            }}
            className="font-display text-lg sm:text-xl font-bold tracking-[0.14em] text-[#E8EEE9] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878] rounded-sm px-1"
          >
            {SITE_CONFIG.brandName}
          </a>

          {/* Zone 2: 5 concise single-line text navigation links */}
          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 lg:gap-9"
          >
            {SITE_CONFIG.navigation.map((item) => {
              const sectionKey = item.href.replace('#', '');
              const isActive = activeSection === sectionKey;
              return (
                <Magnetic key={item.href} strength={0.2} radius={55}>
                  <a
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      handleLinkClick(item.href);
                    }}
                    className={`editorial-link text-sm font-medium whitespace-nowrap shrink-0 transition-[color,letter-spacing] duration-200 hover:tracking-[0.06em] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878] rounded-sm px-1 py-0.5 ${
                      isActive
                        ? 'text-[#00C878]'
                        : 'text-[#89958E] hover:text-[#00C878]'
                    }`}
                  >
                    {item.label}
                  </a>
                </Magnetic>
              );
            })}
          </nav>

          {/* Zone 3: 1 Primary Action + Mobile Menu Trigger */}
          <div className="flex items-center gap-3 shrink-0">
            <Magnetic strength={0.22} radius={65} className="hidden md:inline-block">
              <button
                type="button"
                onClick={() => handleLinkClick('#contact')}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs sm:text-sm font-semibold text-[#050706] bg-[#00C878] hover:bg-[#19DC8C] rounded-md transition-colors duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E8EEE9]"
              >
                <span>Start a Project</span>
                <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </Magnetic>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className="md:hidden inline-flex items-center justify-center w-11 h-11 text-[#E8EEE9] border border-[#E8EEE9]/15 rounded-md bg-[#061A13]/80 hover:border-[#00C878]/50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00C878]"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>
      </header>

      {/* Responsive Mobile Navigation Drawer */}
      <div
        className={`fixed inset-0 z-30 md:hidden bg-[#050706]/98 transition-all duration-300 ${
          mobileOpen
            ? 'opacity-100 pointer-events-auto'
            : 'opacity-0 pointer-events-none'
        }`}
        aria-hidden={!mobileOpen}
      >
        <nav
          aria-label="Mobile Navigation"
          className="flex flex-col justify-center h-full px-8 pt-16 pb-10 gap-5"
        >
          <a
            href="#home"
            onClick={(e) => {
              e.preventDefault();
              handleLinkClick('#home');
            }}
            className={`font-display text-3xl font-semibold tracking-tight transition-colors ${
              activeSection === 'home' ? 'text-[#00C878]' : 'text-[#E8EEE9]'
            }`}
          >
            Home
          </a>
          {SITE_CONFIG.navigation.map((item, idx) => {
            const sectionKey = item.href.replace('#', '');
            const isActive = activeSection === sectionKey;
            return (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  e.preventDefault();
                  handleLinkClick(item.href);
                }}
                className={`font-display text-3xl font-semibold tracking-tight flex items-baseline gap-4 transition-all duration-300 ${
                  isActive ? 'text-[#00C878]' : 'text-[#E8EEE9] hover:text-[#00C878]'
                }`}
                style={{
                  transitionDelay: mobileOpen ? `${idx * 45}ms` : '0ms',
                  transform: mobileOpen ? 'translate3d(0,0,0)' : 'translate3d(0,12px,0)',
                }}
              >
                <span className="font-mono-tabular text-xs text-[#89958E]">
                  0{idx + 1}
                </span>
                <span>{item.label}</span>
              </a>
            );
          })}
          <div className="pt-6 border-t border-[#E8EEE9]/10 mt-4">
            <button
              type="button"
              onClick={() => handleLinkClick('#contact')}
              className="w-full py-3.5 px-6 text-sm font-semibold text-[#050706] bg-[#00C878] rounded-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>Start a Project</span>
              <ArrowUpRight className="w-4 h-4" />
            </button>
          </div>
        </nav>
      </div>
    </>
  );
}
