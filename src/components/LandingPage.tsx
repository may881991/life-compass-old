import React, {useState} from 'react';
import {Menu, X} from 'lucide-react';
import {CinematicHeroBanner} from './CinematicHeroBanner';

interface LandingPageProps {
  onOpenAuth: (mode: 'signup' | 'login') => void;
  onLaunchDemo: () => void;
  onOpenSharedWorld: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenAuth,
  onLaunchDemo,
  onOpenSharedWorld,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <div className="min-h-screen bg-[#151412] text-[#F5F1E9] flex flex-col">
      {/* Strict 3-Zone Top Header matching the classic sanctuary layout */}
      <header className="fixed top-0 inset-x-0 z-40 border-b border-white/10 bg-[#151412]/35 backdrop-blur-xs">
        <div className="max-w-7xl mx-auto px-6 sm:px-10 h-16 flex items-center justify-between gap-6">
          <a
            href="#top"
            className="font-sans text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            Life Compass
          </a>

          <nav className="hidden md:flex items-center gap-8 text-xs font-medium text-[#F5F1E9]/82">
            <button
              type="button"
              onClick={onOpenSharedWorld}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Shared World
            </button>
            <button
              type="button"
              onClick={onLaunchDemo}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Live Demo
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="hidden md:flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-[#E5AE66] text-[#171613] hover:bg-[#EEBC78] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Start Free
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden p-2 rounded-lg text-white hover:bg-white/10 cursor-pointer"
            aria-label="Toggle menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden px-6 pb-5 pt-3 bg-[#151412]/95 border-t border-white/10 space-y-3">
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenSharedWorld();
              }}
              className="block w-full text-left py-1.5 text-sm font-medium text-[#F5F1E9]"
            >
              Shared World
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onLaunchDemo();
              }}
              className="block w-full text-left py-1.5 text-sm font-medium text-[#F5F1E9]"
            >
              Explore Live Demo
            </button>
            <div className="pt-3 border-t border-white/10 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('login');
                }}
                className="flex-1 py-2.5 text-xs font-semibold rounded-lg border border-white/20 text-white cursor-pointer"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('signup');
                }}
                className="flex-1 py-2.5 text-xs font-semibold rounded-lg bg-[#E5AE66] text-[#171613] cursor-pointer"
              >
                Start Free
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Single-section full-viewport landing page */}
      <CinematicHeroBanner
        onOpenAuth={onOpenAuth}
        onLaunchDemo={onLaunchDemo}
        onOpenSharedWorld={onOpenSharedWorld}
      />
    </div>
  );
};
