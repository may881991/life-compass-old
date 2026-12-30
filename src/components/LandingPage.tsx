import React, {useEffect, useState} from 'react';
import {ArrowRight, Menu, X} from 'lucide-react';
import {VISION_SERENITY_IMAGE} from '../lib/storage';
import {PWAInstallButton} from './PWAControls';
import {CinematicHeroBanner} from './CinematicHeroBanner';
import {EditorialExhibitionStage} from './EditorialExhibitionStage';

interface LandingPageProps {
  onOpenAuth: (mode: 'signup' | 'login') => void;
  onLaunchDemo: () => void;
}

const CAPABILITIES = [
  {
    index: '01.',
    title: 'Vision to Daily One Step',
    mechanism:
      'Cascade annual horizons into quarterly targets, three daily priorities, and a single One Important Step focus card.',
    outcome:
      'Eliminate decision fatigue each morning while keeping daily effort aligned with long-term values.',
  },
  {
    index: '02.',
    title: 'Interactive Mind Map & Projects',
    mechanism:
      'Arrange goals, projects, milestones, and ideas on a drag-and-drop canvas and convert any node directly into a scheduled task.',
    outcome:
      'Bridge visual brainstorming and concrete execution without switching between disconnected apps.',
  },
  {
    index: '03.',
    title: 'Astronomical Reflection (Optional)',
    mechanism:
      'Compute tropical natal placements, lunar phase calendars, and 12-month retrograde windows with VSOP87 astronomical precision.',
    outcome:
      'Use seasonal lunar rhythms as contemplative journaling prompts—with full planning access even without birth details.',
  },
  {
    index: '04.',
    title: 'User-Authorized AI Life Coach',
    mechanism:
      'Toggle module-by-module privacy permissions so your coach breaks down goals, shapes realistic daily plans, and synthesizes weekly reviews.',
    outcome:
      'Receive grounded, realistic next steps while retaining strict ownership over what private data is shared.',
  },
];

const PLAN_COMPARISON = [
  {feature: 'Personal Dashboard & Daily One Step', free: 'Included', premium: 'Customizable layout'},
  {feature: 'Goals & Life Vision Horizon', free: 'Up to 5 active goals', premium: 'Unlimited goals & horizons'},
  {feature: 'Projects & Interactive Mind Map', free: 'Up to 3 projects', premium: 'Unlimited projects & mind maps'},
  {feature: 'Habit Tracker & Private Journal', free: 'Daily logging & streaks', premium: 'Weekly charts & full review archive'},
  {feature: 'Personal Astrology', free: 'Moon calendar & sun/moon overview', premium: 'Full natal wheel, transits & retrogrades'},
  {feature: 'AI Life Coach', free: 'Basic daily reflection prompts', premium: 'Full goal breakdown, chat & weekly reviews'},
  {feature: 'Calendar & Offline PWA', free: 'Monthly calendar & installable PWA', premium: 'Full .ics calendar export & priority reminders'},
];

export const LandingPage: React.FC<LandingPageProps> = ({onOpenAuth, onLaunchDemo}) => {
  const [editorialImgFailed, setEditorialImgFailed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [scrolledPastHero, setScrolledPastHero] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setScrolledPastHero(window.scrollY > 80);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, {passive: true});
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleJumpToExhibition = () => {
    const el = document.getElementById('exhibition');
    if (el) {
      el.scrollIntoView({behavior: 'smooth'});
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F1E9] text-[#1F241E] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract (Translucent over 100svh Hero, Warm Linen on Scroll) */}
      <header
        className={`fixed top-0 inset-x-0 z-40 transition-all duration-300 ${
          scrolledPastHero || mobileMenuOpen
            ? 'bg-[#F5F1E9]/94 text-[#1F241E] backdrop-blur-md border-b border-[#1F241E]/10'
            : 'bg-transparent text-[#F5F1E9] border-b border-[#F5F1E9]/10'
        }`}
      >
        <div className="max-w-7xl mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-sans text-lg font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            Life Compass
          </a>

          <nav
            className={`hidden md:flex items-center gap-8 text-sm transition-colors ${
              scrolledPastHero ? 'text-[#1F241E]/75' : 'text-[#F5F1E9]/82'
            }`}
            aria-label="Primary"
          >
            <a href="#exhibition" className="hover:text-[#D59E5E] transition-colors whitespace-nowrap shrink-0">
              Exhibition
            </a>
            <a href="#system" className="hover:text-[#D59E5E] transition-colors whitespace-nowrap shrink-0">
              System
            </a>
            <a href="#philosophy" className="hover:text-[#D59E5E] transition-colors whitespace-nowrap shrink-0">
              Philosophy
            </a>
            <a href="#plans" className="hover:text-[#D59E5E] transition-colors whitespace-nowrap shrink-0">
              Plans
            </a>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="hover:text-[#D59E5E] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Sign In
            </button>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className={`hidden sm:inline-flex items-center px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                scrolledPastHero
                  ? 'text-[#F5F1E9] bg-[#213026] hover:bg-[#2B3E31]'
                  : 'text-[#18231C] bg-[#D59E5E] hover:bg-[#e1ae70]'
              }`}
            >
              Start Planning
            </button>
            <button
              type="button"
              onClick={() => setMobileMenuOpen((v) => !v)}
              className="md:hidden p-2 rounded-lg hover:bg-current/10"
              aria-label="Toggle navigation menu"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="md:hidden border-t border-[#1F241E]/10 bg-[#FCFBF8] text-[#1F241E] px-6 py-4 space-y-3 text-sm">
            <a href="#exhibition" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#1F241E]/80">
              Exhibition
            </a>
            <a href="#system" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#1F241E]/80">
              System
            </a>
            <a href="#philosophy" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#1F241E]/80">
              Philosophy
            </a>
            <a href="#plans" onClick={() => setMobileMenuOpen(false)} className="block py-1 text-[#1F241E]/80">
              Plans
            </a>
            <div className="pt-2 flex items-center gap-3 border-t border-[#1F241E]/10">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('login');
                }}
                className="flex-1 py-2.5 text-xs font-medium border border-[#1F241E]/20 rounded-lg text-[#1F241E]"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuth('signup');
                }}
                className="flex-1 py-2.5 text-xs font-semibold bg-[#213026] text-[#F5F1E9] rounded-lg"
              >
                Start Planning
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {/* Full-Viewport (100svh) Cinematic Hero Banner */}
        <CinematicHeroBanner
          onOpenAuth={onOpenAuth}
          onLaunchDemo={onLaunchDemo}
          onJumpToExhibition={handleJumpToExhibition}
        />

        {/* Museum-Grade Editorial Header Unified with Interactive 12-Column Product Exhibition Stage */}
        <EditorialExhibitionStage onLaunchDemo={onLaunchDemo} />

        {/* Mechanism-to-Outcome Capabilities Section (Alabaster editorial breath) */}
        <section id="system" className="bg-[#FCFBF8] text-[#1F241E] py-20 lg:py-28 border-y border-[#1F241E]/10">
          <div className="max-w-7xl mx-auto px-6 lg:px-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-end">
              <div className="lg:col-span-7">
                <p className="text-xs font-semibold text-[#B87B3E]">Integrated Planning System</p>
                <h2 className="mt-3 font-sans text-3xl sm:text-4xl lg:text-[2.65rem] font-bold tracking-tight leading-tight text-[#1F241E]">
                  From long-term clarity to <span className="text-[#213026] font-medium">quiet daily craft.</span>
                </h2>
              </div>
              <p className="lg:col-span-5 text-sm sm:text-base text-[#1F241E]/70 leading-relaxed">
                Rather than scattering your ambitions, habits, and reflections across disconnected tools, Life Compass gathers them into one calm, breathable cadence.
              </p>
            </div>

            <div className="mt-14 grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-12">
              {CAPABILITIES.map((cap) => (
                <div key={cap.index} className="pt-6 border-t border-[#1F241E]/14">
                  <div className="flex items-baseline gap-3">
                    <span className="font-mono text-xs font-medium text-[#B87B3E] tabular-nums">
                      {cap.index}
                    </span>
                    <h3 className="font-sans text-xl font-bold tracking-tight text-[#1F241E]">
                      {cap.title}
                    </h3>
                  </div>
                  <p className="mt-3 text-sm text-[#1F241E]/74 leading-relaxed">
                    {cap.mechanism}
                  </p>
                  <p className="mt-3 text-sm font-medium text-[#213026] leading-relaxed">
                    Outcome: {cap.outcome}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* The Way to Live Philosophy & Astrology Section (Deep Olive-Pine sanctuary) */}
        <section id="philosophy" className="bg-[#213026] text-[#F2EDE4] py-20 lg:py-28 way-surface-glow">
          <div className="max-w-7xl mx-auto px-6 lg:px-10 grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-between">
              <div>
                <p className="text-xs font-semibold text-[#E6B87A]">
                  North Star IT Solution · Mindful Reflection &amp; Astrology
                </p>
                <h2 className="mt-3 font-sans text-3xl sm:text-4xl font-bold tracking-tight leading-tight">
                  Astronomical rhythm paired with <span className="text-[#E6B87A] font-medium">intentional living.</span>
                </h2>
                <p className="mt-4 text-sm sm:text-base text-[#F2EDE4]/78 leading-relaxed">
                  Explore your Western tropical natal chart, live planetary transits, lunar quarters, and 12-month retrograde windows—presented strictly as contemplative cues for pacing and self-inquiry, never fatalistic prediction.
                </p>
              </div>

              <ol className="mt-8 pt-6 border-t border-[#F2EDE4]/14 space-y-4 text-sm text-[#F2EDE4]/86">
                <li className="flex gap-3.5">
                  <span className="font-mono text-xs text-[#E6B87A] pt-0.5 tabular-nums">01</span>
                  <span>Self-awareness clarifies your values before you commit your calendar.</span>
                </li>
                <li className="flex gap-3.5">
                  <span className="font-mono text-xs text-[#E6B87A] pt-0.5 tabular-nums">02</span>
                  <span>Goal horizons link yearly direction to monthly craft and daily stillness.</span>
                </li>
                <li className="flex gap-3.5">
                  <span className="font-mono text-xs text-[#E6B87A] pt-0.5 tabular-nums">03</span>
                  <span>One meaningful daily step builds lasting momentum without rush.</span>
                </li>
              </ol>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[340px] rounded-2xl overflow-hidden border border-[#F2EDE4]/14 bg-[#18231C] relative">
                {!editorialImgFailed ? (
                  <img
                    src={VISION_SERENITY_IMAGE}
                    alt="Unhurried morning sanctuary with raw oak table, linen curtains, and olive branch in soft daylight"
                    referrerPolicy="no-referrer"
                    onError={() => setEditorialImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center p-8 text-center">
                    <p className="font-serif italic text-2xl text-[#E6B87A]">Reflect · Plan · Act</p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-[#18231C]/80 via-transparent to-transparent" />
                <div className="absolute bottom-6 left-6 right-6">
                  <p className="font-mono text-xs text-[#E6B87A]">Reflect · Plan · Act</p>
                  <p className="font-serif italic text-xl text-[#F2EDE4] mt-1">
                    “Space to think clearly is the foundation of a well-designed life.”
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Transparent Plans Matrix */}
        <section id="plans" className="bg-[#F5F1E9] text-[#1F241E] py-20 lg:py-28">
          <div className="max-w-5xl mx-auto px-6 lg:px-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <p className="text-xs font-semibold text-[#B87B3E]">Simple Access</p>
                <h2 className="mt-2 font-sans text-3xl sm:text-4xl font-bold tracking-tight">
                  Begin simply, expand as your horizon grows.
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onOpenAuth('signup')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-[#F5F1E9] bg-[#213026] rounded-lg hover:bg-[#2B3E31] transition-colors whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
              >
                Create Free Account
                <ArrowRight className="w-3.5 h-3.5 text-[#D59E5E]" />
              </button>
            </div>

            <div className="mt-10 overflow-x-auto bg-[#FCFBF8] border border-[#1F241E]/12 rounded-2xl">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#1F241E]/12 bg-[#EFE9DD]/70 text-xs">
                    <th className="py-4 px-5 font-medium text-[#1F241E]/70">Capability</th>
                    <th className="py-4 px-5 font-medium text-[#1F241E]">
                      Free Plan
                      <span className="block text-[11px] font-normal text-[#1F241E]/55 mt-0.5">
                        For personal daily clarity
                      </span>
                    </th>
                    <th className="py-4 px-5 font-medium text-[#213026]">
                      Premium Plan
                      <span className="block text-[11px] font-normal text-[#1F241E]/55 mt-0.5">
                        For deep projects & AI coaching
                      </span>
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1F241E]/10 text-sm">
                  {PLAN_COMPARISON.map((row) => (
                    <tr key={row.feature} className="hover:bg-[#F5F1E9]/60 transition-colors">
                      <td className="py-3.5 px-5 font-medium text-[#1F241E]">{row.feature}</td>
                      <td className="py-3.5 px-5 text-[#1F241E]/68">{row.free}</td>
                      <td className="py-3.5 px-5 text-[#213026] font-medium">{row.premium}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#1F241E]/12 bg-[#FCFBF8] py-12">
        <div className="max-w-7xl mx-auto px-6 lg:px-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div>
            <p className="font-sans text-base font-bold tracking-tight text-[#1F241E]">
              Life Compass
            </p>
            <p className="mt-1 text-xs text-[#1F241E]/65 max-w-md leading-relaxed">
              Powered by North Star IT Solution — turn your goals into concrete daily actions and lasting momentum.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <PWAInstallButton variant="subtle" showFallbackHint />
            <button
              type="button"
              onClick={onLaunchDemo}
              className="text-xs text-[#1F241E]/75 hover:text-[#B87B3E] transition-colors cursor-pointer"
            >
              Demo Workspace
            </button>
            <button
              type="button"
              onClick={() => onOpenAuth('login')}
              className="text-xs text-[#1F241E]/75 hover:text-[#B87B3E] transition-colors cursor-pointer"
            >
              Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
