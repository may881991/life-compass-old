import React, {useState} from 'react';
import {ArrowRight, ArrowUpRight, Compass, Globe, Sparkles} from 'lucide-react';
import {HERO_IMAGE_PATH} from '../lib/storage';

interface CinematicHeroBannerProps {
  onOpenAuth: (mode: 'signup' | 'login') => void;
  onLaunchDemo: () => void;
  onOpenSharedWorld: () => void;
}

export const CinematicHeroBanner: React.FC<CinematicHeroBannerProps> = ({
  onOpenAuth,
  onLaunchDemo,
  onOpenSharedWorld,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  return (
    <section
      id="top"
      className="relative min-h-screen w-full flex flex-col justify-between overflow-hidden bg-[#151412] text-[#F5F1E9]"
    >
      {/* Full-bleed atmospheric desk & brass compass photography */}
      {!heroImgFailed && (
        <img
          src={HERO_IMAGE_PATH}
          alt="Sunlit stone desk with an open journal, brass compass, and warm cup of tea"
          onError={() => setHeroImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover object-center opacity-52 scale-[1.01]"
        />
      )}

      {/* Moody warm charcoal vignette matching the classic sanctuary atmosphere */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-b from-[#141310]/76 via-[#151411]/46 to-[#11100E]/92"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-[radial-gradient(ellipse_75%_65%_at_50%_42%,rgba(229,174,102,0.12),transparent_68%)]"
      />

      {/* Top spacer for fixed 3-zone header */}
      <div className="h-16 sm:h-20 shrink-0" />

      {/* Center Display Hero Composition */}
      <div className="relative z-10 max-w-5xl w-full mx-auto px-6 sm:px-10 py-10 sm:py-14 flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-white/[0.06] border border-white/18 backdrop-blur-xs">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E5AE66]" aria-hidden="true" />
          <span className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.22em] text-[#E6C79C]">
            Goal-to-Action Life System · 2026
          </span>
        </div>

        <h1 className="mt-7 font-sans text-4xl sm:text-6xl lg:text-[68px] font-bold tracking-tight leading-[1.04]">
          <span className="block text-white">Achieve Your Goals</span>
          <span className="block mt-1 bg-gradient-to-r from-[#F4DFC1] via-[#E8B878] to-[#D69B52] bg-clip-text text-transparent">
            With Clear Daily Action.
          </span>
        </h1>

        <div className="mt-9 flex flex-wrap items-center justify-center gap-3.5">
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-semibold rounded-full bg-[#E5AE66] text-[#171613] hover:bg-[#EEBC78] transition-colors shadow-lg shadow-black/30 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Start Planning Free</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onLaunchDemo}
            className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-medium rounded-full bg-white/[0.09] hover:bg-white/[0.15] border border-white/25 text-white transition-colors backdrop-blur-xs whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#E5AE66]" />
            <span>Explore Live Demo</span>
          </button>
        </div>
      </div>

      {/* Bottom 3-Zone Editorial Anchor Dock */}
      <div className="relative z-10 max-w-7xl w-full mx-auto px-6 sm:px-10 pb-8 sm:pb-10">
        <div className="pt-7 border-t border-white/14 grid grid-cols-1 lg:grid-cols-12 gap-6 items-end">
          {/* Left Philosophy Anchor */}
          <div className="lg:col-span-5 text-left">
            <p className="font-mono text-[10px] sm:text-[11px] uppercase tracking-[0.2em] text-[#D8A768]">
              One Direction · Three Priorities · Daily Momentum
            </p>
            <p className="mt-2 text-xs sm:text-sm text-[#F5F1E9]/72 leading-relaxed max-w-md">
              Unite yearly goals, project roadmaps, three daily priorities, rituals, reflection,
              and AI coaching in one private sanctuary.
            </p>
          </div>

          {/* Center Shared World Portal */}
          <div className="lg:col-span-3 flex flex-col items-center justify-center text-center gap-2">
            <button
              type="button"
              onClick={onOpenSharedWorld}
              className="group inline-flex flex-col items-center gap-2 text-[#F5F1E9]/75 hover:text-[#F5F1E9] transition-colors cursor-pointer"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.22em]">
                Enter Shared World
              </span>
              <span className="w-9 h-9 rounded-full border border-white/24 bg-white/[0.05] group-hover:border-[#E5AE66] group-hover:bg-[#E5AE66]/15 flex items-center justify-center transition-colors">
                <Globe className="w-4 h-4 text-[#E5AE66]" />
              </span>
            </button>
            <span className="text-[10px] text-[#F5F1E9]/40">
              Powered by North Star IT Solution
            </span>
          </div>

          {/* Right Open Access Card */}
          <div className="lg:col-span-4 flex lg:justify-end">
            <button
              type="button"
              onClick={() => onOpenAuth('signup')}
              className="w-full max-w-sm text-left p-4 rounded-2xl bg-black/32 hover:bg-black/45 border border-white/14 hover:border-[#E5AE66]/45 backdrop-blur-xs transition-colors flex items-center gap-3.5 group cursor-pointer"
            >
              <span className="w-11 h-11 rounded-xl bg-[#E5AE66]/14 border border-[#E5AE66]/35 flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5 text-[#E5AE66]" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#D8A768]">
                    Open Access · Free Now
                  </p>
                  <ArrowUpRight className="w-3.5 h-3.5 text-white/55 group-hover:text-[#E5AE66] transition-colors shrink-0" />
                </div>
                <p className="mt-0.5 text-sm font-semibold text-white truncate">
                  Every Module Unlocked Free
                </p>
                <p className="mt-0.5 text-[11px] text-[#F5F1E9]/60 truncate">
                  2027 mind map, projects, astrology &amp; AI coach
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
