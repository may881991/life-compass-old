import React, {useRef, useState} from 'react';
import {motion, useReducedMotion, useScroll, useTransform} from 'framer-motion';
import {ArrowDown, ArrowRight, ArrowUpRight, Compass, Sparkles} from 'lucide-react';
import {HERO_IMAGE_PATH} from '../lib/storage';

interface CinematicHeroBannerProps {
  onOpenAuth: (mode: 'signup' | 'login') => void;
  onLaunchDemo: () => void;
  onJumpToExhibition: () => void;
}

export const CinematicHeroBanner: React.FC<CinematicHeroBannerProps> = ({
  onOpenAuth,
  onLaunchDemo,
  onJumpToExhibition,
}) => {
  const heroRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();
  const [bgFailed, setBgFailed] = useState(false);

  const {scrollYProgress} = useScroll({
    target: heroRef,
    offset: ['start start', 'end start'],
  });

  // Subtle scroll-linked parallax depth & content elevation/fade
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '18%']);
  const bgScale = useTransform(scrollYProgress, [0, 1], [1.03, 1.12]);
  const contentY = useTransform(scrollYProgress, [0, 1], [0, -48]);
  const contentOpacity = useTransform(scrollYProgress, [0, 0.72], [1, 0]);
  const dockOpacity = useTransform(scrollYProgress, [0, 0.55], [1, 0.15]);

  return (
    <section
      ref={heroRef}
      id="top"
      className="relative min-h-[100svh] w-full overflow-hidden bg-[#18231C] text-[#F5F1E9] flex flex-col justify-between pt-20 pb-8 sm:pb-10"
    >
      {/* Full-Bleed Atmospheric Backdrop with Scroll-Linked Parallax Depth */}
      <motion.div
        aria-hidden="true"
        style={prefersReducedMotion ? undefined : {y: bgY, scale: bgScale}}
        className="pointer-events-none absolute inset-0 -top-10 -bottom-10 will-change-transform"
      >
        {!bgFailed ? (
          <img
            src={HERO_IMAGE_PATH}
            alt=""
            referrerPolicy="no-referrer"
            onError={() => setBgFailed(true)}
            className="h-full w-full object-cover object-center brightness-[0.82] saturate-[0.92]"
          />
        ) : (
          <div className="h-full w-full bg-gradient-to-br from-[#213026] via-[#18231C] to-[#151412]" />
        )}
      </motion.div>

      {/* Balanced Multi-Stop Contrast Scrim */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#151412]/72 via-[#18231C]/48 to-[#151412]/88"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_75%_60%_at_50%_42%,rgba(24,35,28,0.18),rgba(21,20,18,0.62))]"
      />

      {/* Softly Animated Ambient Light & Warm Mist Gradients */}
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                opacity: [0.34, 0.56, 0.34],
                scale: [1, 1.08, 1],
                x: ['-2%', '2%', '-2%'],
              }
        }
        transition={{duration: 14, repeat: Infinity, ease: 'easeInOut'}}
        className="pointer-events-none absolute -top-24 left-1/2 -translate-x-1/2 w-[78vw] max-w-4xl h-[54vh] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(213,158,94,0.28) 0%, rgba(149,173,149,0.14) 46%, transparent 72%)',
        }}
      />
      <motion.div
        aria-hidden="true"
        animate={
          prefersReducedMotion
            ? undefined
            : {
                opacity: [0.22, 0.4, 0.22],
                x: ['3%', '-3%', '3%'],
              }
        }
        transition={{duration: 18, repeat: Infinity, ease: 'easeInOut'}}
        className="pointer-events-none absolute bottom-12 -right-24 w-[52vw] max-w-2xl h-[42vh] rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(149,173,149,0.24) 0%, rgba(33,48,38,0.16) 55%, transparent 75%)',
        }}
      />

      {/* Subtle Editorial Grain Texture Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-[0.045] mix-blend-overlay"
        style={{
          backgroundImage:
            "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.82' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")",
        }}
      />

      {/* Center Stage Headline & CTAs (Elevate & Fade Gently on Scroll) */}
      <motion.div
        style={prefersReducedMotion ? undefined : {y: contentY, opacity: contentOpacity}}
        className="relative z-10 flex-1 flex flex-col items-center justify-center text-center max-w-5xl mx-auto px-6 py-12 sm:py-16"
      >
        {/* Refined Pill Eyebrow Label */}
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 12}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.55, ease: [0.16, 1, 0.3, 1]}}
          className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-[#F5F1E9]/10 backdrop-blur-md border border-[#F5F1E9]/20 text-[11px] font-mono uppercase tracking-[0.18em] text-[#E6B87A]"
        >
          <span className="w-1.5 h-1.5 rounded-full bg-[#D59E5E]" aria-hidden="true" />
          <span>Goal-to-Action Life System · 2026</span>
        </motion.div>

        {/* Bold High-Contrast Two-Line Display Headline */}
        <motion.h1
          initial={prefersReducedMotion ? false : {opacity: 0, y: 18}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.65, delay: 0.08, ease: [0.16, 1, 0.3, 1]}}
          className="mt-7 font-sans text-4xl sm:text-6xl lg:text-[4.5rem] font-extrabold leading-[1.04] tracking-[-0.035em] text-[#F5F1E9] max-w-4xl"
        >
          <span className="block">Achieve Your Goals</span>
          <span className="block mt-1 bg-gradient-to-r from-[#F5E2C3] via-[#D59E5E] to-[#E6B87A] bg-clip-text text-transparent">
            With Clear Daily Action.
          </span>
        </motion.h1>

        {/* Primary Solid-Accent Pill CTA + Secondary Translucent Glass CTA */}
        <motion.div
          initial={prefersReducedMotion ? false : {opacity: 0, y: 16}}
          animate={{opacity: 1, y: 0}}
          transition={{duration: 0.65, delay: 0.16, ease: [0.16, 1, 0.3, 1]}}
          className="mt-9 flex flex-wrap items-center justify-center gap-3.5 sm:gap-4"
        >
          <button
            type="button"
            onClick={() => onOpenAuth('signup')}
            className="inline-flex items-center gap-2.5 px-7 py-3.5 text-sm font-semibold text-[#18231C] bg-[#D59E5E] hover:bg-[#e1ae70] rounded-full shadow-[0_12px_36px_rgba(213,158,94,0.28)] transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Start Planning Free</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={onLaunchDemo}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 text-sm font-medium text-[#F5F1E9] bg-[#F5F1E9]/10 hover:bg-[#F5F1E9]/18 backdrop-blur-md border border-[#F5F1E9]/24 rounded-full transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Sparkles className="w-4 h-4 text-[#E6B87A]" />
            <span>Explore Live Demo</span>
          </button>
        </motion.div>
      </motion.div>

      {/* Bottom Edge: 3-Column Utility Dock */}
      <motion.div
        style={prefersReducedMotion ? undefined : {opacity: dockOpacity}}
        className="relative z-10 w-full max-w-7xl mx-auto px-6 lg:px-10 pt-4"
      >
        <div className="pt-6 border-t border-[#F5F1E9]/14 grid grid-cols-1 md:grid-cols-12 gap-6 items-end">
          {/* Left: Concise Positioning Statement */}
          <div className="md:col-span-4 text-left">
            <p className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#E6B87A]/90">
              One Direction · Three Priorities · Daily Momentum
            </p>
            <p className="mt-2 text-xs sm:text-[13px] text-[#F5F1E9]/76 leading-relaxed max-w-sm">
              Unite yearly goals, project roadmaps, three daily priorities, rituals, reflection, and AI coaching in one private sanctuary.
            </p>
          </div>

          {/* Center: Animated Scroll Indicator */}
          <div className="md:col-span-4 flex justify-start md:justify-center">
            <button
              type="button"
              onClick={onJumpToExhibition}
              className="group inline-flex flex-col items-center gap-2 text-[#F5F1E9]/75 hover:text-[#E6B87A] transition-colors cursor-pointer"
              aria-label="Scroll to interactive product exhibition"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.2em]">
                Scroll to Exhibition
              </span>
              <motion.span
                animate={prefersReducedMotion ? undefined : {y: [0, 5, 0]}}
                transition={{duration: 2.2, repeat: Infinity, ease: 'easeInOut'}}
                className="w-8 h-8 rounded-full border border-[#F5F1E9]/22 bg-[#F5F1E9]/6 backdrop-blur-sm flex items-center justify-center group-hover:border-[#D59E5E]/60"
              >
                <ArrowDown className="w-3.5 h-3.5" />
              </motion.span>
            </button>
          </div>

          {/* Right: Frosted Glassmorphic Spotlight Card */}
          <div className="md:col-span-4 flex md:justify-end">
            <button
              type="button"
              onClick={onJumpToExhibition}
              className="group w-full max-w-sm text-left rounded-2xl bg-[#18231C]/52 hover:bg-[#18231C]/68 backdrop-blur-xl border border-[#F5F1E9]/18 hover:border-[#D59E5E]/45 p-3.5 transition-all duration-200 flex items-center gap-3.5 cursor-pointer"
            >
              <div className="w-14 h-14 rounded-xl bg-[#F5F1E9]/10 border border-[#F5F1E9]/14 flex items-center justify-center shrink-0 overflow-hidden p-1.5">
                <img
                  src="/src/assets/images/exhibit_linen_planner.png"
                  alt="Daily Action Linen Planner"
                  className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#E6B87A]">
                    Featured Edition · 01
                  </span>
                  <ArrowUpRight className="w-3.5 h-3.5 text-[#F5F1E9]/60 group-hover:text-[#E6B87A] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
                </div>
                <p className="mt-0.5 text-sm font-semibold text-[#F5F1E9] truncate">
                  The Daily Action Companion
                </p>
                <p className="text-[11px] text-[#F5F1E9]/65 truncate flex items-center gap-1.5 mt-0.5">
                  <Compass className="w-3 h-3 text-[#95AD95] shrink-0" />
                  <span>6 tactile tools · Inspect exhibition</span>
                </p>
              </div>
            </button>
          </div>
        </div>
      </motion.div>
    </section>
  );
};
