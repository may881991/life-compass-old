import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Eye,
  Minus,
  Pause,
  Play,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';

type UseCaseFilter = 'all' | 'morning' | 'deep-work' | 'night';
type CurrencyCode = 'USD' | 'MMK' | 'EUR' | 'GBP' | 'SGD';

interface ExhibitionArtifact {
  id: string;
  indexLabel: string;
  useCase: Exclude<UseCaseFilter, 'all'>;
  useCaseLabel: string;
  theme: 'light' | 'dark';
  title: string;
  shortTitle: string;
  craftStory: string;
  impactMetric: string;
  impactDetail: string;
  priceUsd: number;
  imageUrl: string;
  pairedModule: string;
  specs: Array<{label: string; value: string}>;
}

const CURRENCIES: Record<CurrencyCode, {symbol: string; rate: number; decimals: number}> = {
  USD: {symbol: '$', rate: 1, decimals: 0},
  MMK: {symbol: 'Ks ', rate: 2100, decimals: 0},
  EUR: {symbol: '€', rate: 0.92, decimals: 0},
  GBP: {symbol: '£', rate: 0.79, decimals: 0},
  SGD: {symbol: 'S$', rate: 1.34, decimals: 0},
};

const ARTIFACTS: ExhibitionArtifact[] = [
  {
    id: 'daily-action-planner',
    indexLabel: '01',
    useCase: 'morning',
    useCaseLabel: 'Morning Focus',
    theme: 'light',
    title: 'Olive Linen Daily Action Planner',
    shortTitle: 'Action Planner',
    craftStory:
      'Smyth-sewn in deep olive-pine bookcloth with 120gsm cotton pages designed around one daily intention, three non-negotiable priorities, and a single One Important Step block.',
    impactMetric: '94% top-3 daily completion',
    impactDetail: 'Reported by users pairing morning paper planning with Life Compass sync',
    priceUsd: 48,
    imageUrl: '/src/assets/images/exhibit_linen_planner.png',
    pairedModule: 'Daily Planner & Top 3 Actions',
    specs: [
      {label: 'Binding', value: 'Lay-flat Smyth-sewn olive linen'},
      {label: 'Paper', value: '120gsm archival cream cotton (240 pp)'},
      {label: 'Bookmark', value: 'Woven brushed-brass satin ribbon'},
      {label: 'Workspace Sync', value: 'Includes QR templates for Daily Planner'},
    ],
  },
  {
    id: 'north-star-compass',
    indexLabel: '02',
    useCase: 'morning',
    useCaseLabel: 'Morning Focus',
    theme: 'light',
    title: 'Machined Brass North Star Compass',
    shortTitle: 'Brass Compass',
    craftStory:
      'CNC-turned from solid C36000 brushed brass with a deep olive dial and liquid-damped needle—a physical desk anchor that reminds you to choose direction before speed.',
    impactMetric: '15 min faster morning clarity',
    impactDetail: 'Tactile cue to review your annual Vision & Core Values before inbox',
    priceUsd: 76,
    imageUrl: '/src/assets/images/exhibit_brass_compass.png',
    pairedModule: 'My Vision & Core Values',
    specs: [
      {label: 'Material', value: 'Solid brushed brass & mineral glass'},
      {label: 'Dimensions', value: '58mm diameter × 16mm profile'},
      {label: 'Finish', value: 'Unlacquered living satin patina'},
      {label: 'Origin', value: 'Small-batch precision milled'},
    ],
  },
  {
    id: 'walnut-focus-timer',
    indexLabel: '03',
    useCase: 'deep-work',
    useCaseLabel: 'Deep Work',
    theme: 'light',
    title: 'Walnut & Satin Brass Focus Dial',
    shortTitle: 'Focus Dial',
    craftStory:
      'Sculpted American walnut housing a knurled satin-brass rotary bezel—twist once to commit 25 or 45 distraction-free minutes to your single highest-leverage goal step.',
    impactMetric: '2.4× uninterrupted focus blocks',
    impactDetail: 'Eliminates phone-timer distractions during One-Step Focus sessions',
    priceUsd: 92,
    imageUrl: '/src/assets/images/exhibit_focus_timer.png',
    pairedModule: 'One-Step Focus Timer',
    specs: [
      {label: 'Housing', value: 'Hand-oiled solid American walnut'},
      {label: 'Dial', value: 'Knurled anodized brass (0–60 min)'},
      {label: 'Mechanism', value: 'Silent sweep quartz with soft chime'},
      {label: 'Power', value: 'USB-C rechargeable · 90-day standby'},
    ],
  },
  {
    id: 'milestone-project-folio',
    indexLabel: '04',
    useCase: 'deep-work',
    useCaseLabel: 'Deep Work',
    theme: 'light',
    title: 'Stone Linen Goal & Project Folio',
    shortTitle: 'Project Folio',
    craftStory:
      'Structured warm-stone linen archive holding tabbed quarterly timeline, milestone, research, and notes index cards—complete with a solid brass fountain pen clipped to the spine.',
    impactMetric: '3.1× quarterly milestone finish',
    impactDetail: 'Bridges Mind Map visual outlines into tangible milestone reviews',
    priceUsd: 84,
    imageUrl: '/src/assets/images/exhibit_goal_folio.png',
    pairedModule: 'Goals, Projects & Mind Map',
    specs: [
      {label: 'Case', value: 'Woven raw stone-taupe Belgian linen'},
      {label: 'Dividers', value: '4 heavyweight die-cut cotton index tabs'},
      {label: 'Instrument', value: 'Fine-nib machined brass fountain pen'},
      {label: 'Capacity', value: 'Holds up to 4 active quarterly projects'},
    ],
  },
  {
    id: 'celestial-lunar-disc',
    indexLabel: '05',
    useCase: 'night',
    useCaseLabel: 'Night Ritual',
    theme: 'dark',
    title: 'Obsidian & Gold Lunar Planisphere',
    shortTitle: 'Lunar Disc',
    craftStory:
      'Matte volcanic-black composite inlaid with brushed warm gold zodiac and lunar phase graduations. Rotate the pointer each week to reflect on natural pacing cycles and seasonal resets.',
    impactMetric: '4× monthly review consistency',
    impactDetail: 'Aligns New & Full Moon checkpoints with Life Compass astrology cues',
    priceUsd: 118,
    imageUrl: '/src/assets/images/exhibit_celestial_disc.png',
    pairedModule: 'My Astrology & Moon Calendar',
    specs: [
      {label: 'Body', value: 'Matte black stone-composite & brass bezel'},
      {label: 'Dial', value: 'Engraved 29.5-day lunar illumination ring'},
      {label: 'Diameter', value: '115mm display & desk medallion'},
      {label: 'Guidance', value: 'Paired with live ephemeris in My Astrology'},
    ],
  },
  {
    id: 'evening-reflection-journal',
    indexLabel: '06',
    useCase: 'night',
    useCaseLabel: 'Night Ritual',
    theme: 'dark',
    title: 'Espresso Leather Evening Journal',
    shortTitle: 'Evening Journal',
    craftStory:
      'Full-grain smoked-espresso vegetable-tanned leather reinforced with aged brass corners and paired with a matte obsidian fountain pen for quiet nightly decompression and gratitude.',
    impactMetric: '12 min calmer evening wind-down',
    impactDetail: 'Closes the loop on daily wins before syncing weekly AI reviews',
    priceUsd: 68,
    imageUrl: '/src/assets/images/exhibit_evening_journal.png',
    pairedModule: 'Personal Journal & Weekly Review',
    specs: [
      {label: 'Cover', value: 'Full-grain vegetable-tanned espresso leather'},
      {label: 'Hardware', value: 'Antiqued solid brass corner guards'},
      {label: 'Pen Included', value: 'Matte black aluminum & gold-steel nib'},
      {label: 'Refills', value: 'Standard A5 archival fountain-pen paper'},
    ],
  },
];

const FILTERS: Array<{id: UseCaseFilter; label: string}> = [
  {id: 'all', label: 'All'},
  {id: 'morning', label: 'Morning Focus'},
  {id: 'deep-work', label: 'Deep Work'},
  {id: 'night', label: 'Night Ritual'},
];

const AUTO_GLIDE_MS = 9000;

interface EditorialExhibitionStageProps {
  onLaunchDemo: () => void;
}

export const EditorialExhibitionStage: React.FC<EditorialExhibitionStageProps> = ({
  onLaunchDemo,
}) => {
  const sectionRef = useRef<HTMLElement | null>(null);
  const prefersReducedMotion = useReducedMotion();

  const [activeFilter, setActiveFilter] = useState<UseCaseFilter>('all');
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  const [autoGlide, setAutoGlide] = useState(() => !prefersReducedMotion);
  const [isStagePaused, setIsStagePaused] = useState(false);
  const [currency, setCurrency] = useState<CurrencyCode>('USD');

  const [inspectedArtifact, setInspectedArtifact] = useState<ExhibitionArtifact | null>(null);
  const [bagOpen, setBagOpen] = useState(false);
  const [bagItems, setBagItems] = useState<Record<string, number>>({});
  const [justAddedId, setJustAddedId] = useState<string | null>(null);
  const [orderNotice, setOrderNotice] = useState('');

  const touchStartXRef = useRef<number | null>(null);

  // Subtle 3D pointer-tilt perspective (1200px)
  const pointerX = useMotionValue(0);
  const pointerY = useMotionValue(0);
  const tiltY = useSpring(useTransform(pointerX, [-0.5, 0.5], [-7, 7]), {
    stiffness: 180,
    damping: 22,
  });
  const tiltX = useSpring(useTransform(pointerY, [-0.5, 0.5], [7, -7]), {
    stiffness: 180,
    damping: 22,
  });
  const shadowX = useSpring(useTransform(pointerX, [-0.5, 0.5], [14, -14]), {
    stiffness: 160,
    damping: 24,
  });

  // Scroll parallax for giant 4.5%-opacity slide index numeral
  const {scrollYProgress} = useScroll({
    target: sectionRef,
    offset: ['start end', 'end start'],
  });
  const numeralY = useTransform(scrollYProgress, [0, 1], [36, -42]);

  const filteredArtifacts = useMemo(() => {
    if (activeFilter === 'all') return ARTIFACTS;
    return ARTIFACTS.filter((a) => a.useCase === activeFilter);
  }, [activeFilter]);

  const safeIndex = activeIndex % filteredArtifacts.length;
  const currentArtifact = filteredArtifacts[safeIndex] || ARTIFACTS[0];
  const prevArtifact =
    filteredArtifacts[(safeIndex - 1 + filteredArtifacts.length) % filteredArtifacts.length];
  const nextArtifact = filteredArtifacts[(safeIndex + 1) % filteredArtifacts.length];

  const isDarkStage = currentArtifact.theme === 'dark';

  const filterCounts = useMemo(() => {
    const map: Record<UseCaseFilter, number> = {
      all: ARTIFACTS.length,
      morning: ARTIFACTS.filter((a) => a.useCase === 'morning').length,
      'deep-work': ARTIFACTS.filter((a) => a.useCase === 'deep-work').length,
      night: ARTIFACTS.filter((a) => a.useCase === 'night').length,
    };
    return map;
  }, []);

  const stepSlide = useCallback(
    (delta: number) => {
      setDirection(delta >= 0 ? 1 : -1);
      setActiveIndex((prev) => (prev + delta + filteredArtifacts.length) % filteredArtifacts.length);
    },
    [filteredArtifacts.length]
  );

  const selectSlide = (idx: number) => {
    if (idx === safeIndex) return;
    setDirection(idx > safeIndex ? 1 : -1);
    setActiveIndex(idx);
  };

  const handleFilterChange = (filter: UseCaseFilter) => {
    setActiveFilter(filter);
    setActiveIndex(0);
    setDirection(1);
  };

  // Calm 9-second auto-glide interval (honors prefers-reduced-motion, pause, hover, & open modals)
  useEffect(() => {
    if (!autoGlide || prefersReducedMotion || isStagePaused || inspectedArtifact || bagOpen) {
      return;
    }
    if (filteredArtifacts.length <= 1) return;
    const timer = setInterval(() => {
      stepSlide(1);
    }, AUTO_GLIDE_MS);
    return () => clearInterval(timer);
  }, [
    autoGlide,
    prefersReducedMotion,
    isStagePaused,
    inspectedArtifact,
    bagOpen,
    filteredArtifacts.length,
    stepSlide,
  ]);

  const formatPrice = useCallback(
    (usd: number) => {
      const cfg = CURRENCIES[currency];
      const converted = Math.round(usd * cfg.rate);
      return `${cfg.symbol}${converted.toLocaleString()}`;
    },
    [currency]
  );

  const addToBag = (artifact: ExhibitionArtifact) => {
    setBagItems((prev) => ({...prev, [artifact.id]: (prev[artifact.id] || 0) + 1}));
    setJustAddedId(artifact.id);
    setOrderNotice('');
    setTimeout(() => {
      setJustAddedId((curr) => (curr === artifact.id ? null : curr));
    }, 1800);
  };

  const updateBagQty = (id: string, delta: number) => {
    setBagItems((prev) => {
      const nextQty = (prev[id] || 0) + delta;
      if (nextQty <= 0) {
        const copy = {...prev};
        delete copy[id];
        return copy;
      }
      return {...prev, [id]: nextQty};
    });
  };

  const totalBagCount = Object.values(bagItems).reduce((sum, qty) => sum + qty, 0);
  const bagSubtotalUsd = Object.entries(bagItems).reduce((sum, [id, qty]) => {
    const item = ARTIFACTS.find((a) => a.id === id);
    return sum + (item ? item.priceUsd * qty : 0);
  }, 0);

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (prefersReducedMotion) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width - 0.5;
    const ny = (e.clientY - rect.top) / rect.height - 0.5;
    pointerX.set(nx);
    pointerY.set(ny);
  };

  const handlePointerLeave = () => {
    pointerX.set(0);
    pointerY.set(0);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      stepSlide(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      stepSlide(-1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    touchStartXRef.current = e.touches[0]?.clientX ?? null;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const diff = endX - touchStartXRef.current;
    touchStartXRef.current = null;
    if (Math.abs(diff) > 45) {
      stepSlide(diff < 0 ? 1 : -1);
    }
  };

  return (
    <section
      ref={sectionRef}
      id="exhibition"
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onMouseEnter={() => setIsStagePaused(true)}
      onMouseLeave={() => setIsStagePaused(false)}
      aria-label="Curated Goal-to-Action Product Exhibition"
      className={`relative overflow-hidden transition-colors duration-700 focus:outline-none ${
        isDarkStage
          ? 'bg-[#151412] text-[#F2EDE4]'
          : 'bg-[#F5F1E9] text-[#1F241E]'
      }`}
    >
      {/* Subtle Ambient Surface Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 transition-opacity duration-700"
        style={{
          background: isDarkStage
            ? 'radial-gradient(ellipse 68% 58% at 34% 52%, rgba(213,158,94,0.09), transparent 70%)'
            : 'radial-gradient(ellipse 68% 58% at 34% 52%, rgba(33,48,38,0.06), transparent 70%)',
        }}
      />

      {/* Single-Row Editorial Header (max-w-7xl with 12% bottom border) */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 pt-12 sm:pt-16">
        <div
          className={`pb-7 border-b transition-colors duration-700 flex flex-col lg:flex-row lg:items-end justify-between gap-6 ${
            isDarkStage ? 'border-[#F2EDE4]/12' : 'border-[#1F241E]/12'
          }`}
        >
          {/* Left: Eyebrow + Heavy Sans/Italic Serif Display Headline + Concise One-Line Value Prop */}
          <div className="max-w-xl">
            <div className="inline-flex items-center gap-2.5 font-mono text-[11px] uppercase tracking-[0.18em]">
              <span
                className={`w-1.5 h-1.5 shrink-0 transition-colors duration-500 ${
                  isDarkStage ? 'bg-[#D59E5E]' : 'bg-[#B87B3E]'
                }`}
                aria-hidden="true"
              />
              <span className={isDarkStage ? 'text-[#E6B87A]' : 'text-[#B87B3E]'}>
                Curated Atelier · Ritual Objects
              </span>
            </div>

            <h2 className="mt-2.5 font-sans text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold leading-[1.08] tracking-[-0.03em]">
              Tactile tools for{' '}
              <span
                className={`font-serif italic font-normal ${
                  isDarkStage ? 'text-[#E6B87A]' : 'text-[#213026]'
                }`}
              >
                intentional
              </span>{' '}
              daily action.
            </h2>

            <p
              className={`mt-2.5 text-sm leading-relaxed transition-colors duration-500 ${
                isDarkStage ? 'text-[#F2EDE4]/68' : 'text-[#1F241E]/68'
              }`}
            >
              Museum-grade desk instruments paired with Life Compass to turn ambitions into calm daily follow-through.
            </p>
          </div>

          {/* Right: Scrollable Horizontal Filter Tablist + Auto-Glide Toggle + High-Contrast "Shop All ->" CTA */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3 lg:justify-end min-w-0">
            <div
              role="tablist"
              aria-label="Filter objects by everyday use case"
              className={`flex items-center gap-1 p-1 rounded-xl border overflow-x-auto max-w-full transition-colors duration-500 ${
                isDarkStage
                  ? 'bg-[#1F1D19] border-[#F2EDE4]/12'
                  : 'bg-[#FCFBF8] border-[#1F241E]/12'
              }`}
            >
              {FILTERS.map((f) => {
                const selected = activeFilter === f.id;
                return (
                  <button
                    key={f.id}
                    role="tab"
                    type="button"
                    aria-selected={selected}
                    onClick={() => handleFilterChange(f.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer flex items-center gap-1.5 ${
                      selected
                        ? isDarkStage
                          ? 'bg-[#D59E5E] text-[#18231C] font-semibold'
                          : 'bg-[#213026] text-[#F5F1E9] font-semibold'
                        : isDarkStage
                        ? 'text-[#F2EDE4]/70 hover:text-[#F2EDE4]'
                        : 'text-[#1F241E]/68 hover:text-[#1F241E]'
                    }`}
                  >
                    <span>{f.label}</span>
                    <span className="font-mono text-[10px] opacity-75 tabular-nums">
                      ({filterCounts[f.id]})
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={() => setAutoGlide((v) => !v)}
                aria-pressed={autoGlide && !prefersReducedMotion}
                title={
                  prefersReducedMotion
                    ? 'Auto-glide paused for reduced motion'
                    : autoGlide
                    ? 'Pause 9s auto-glide'
                    : 'Resume 9s auto-glide'
                }
                className={`h-9 px-3 rounded-xl border inline-flex items-center gap-1.5 text-[11px] font-mono transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isDarkStage
                    ? 'border-[#F2EDE4]/16 text-[#F2EDE4]/80 hover:border-[#D59E5E]/60'
                    : 'border-[#1F241E]/16 text-[#1F241E]/75 hover:border-[#213026]'
                }`}
              >
                {autoGlide && !prefersReducedMotion ? (
                  <Pause className="w-3.5 h-3.5" />
                ) : (
                  <Play className="w-3.5 h-3.5" />
                )}
                <span>9s</span>
              </button>

              <button
                type="button"
                onClick={() => setBagOpen(true)}
                className={`h-9 px-4 rounded-xl text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isDarkStage
                    ? 'bg-[#F5F1E9] text-[#151412] hover:bg-[#E6B87A]'
                    : 'bg-[#1F241E] text-[#F5F1E9] hover:bg-[#213026]'
                }`}
              >
                <span>Shop All</span>
                {totalBagCount > 0 ? (
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[#D59E5E] text-[#18231C] tabular-nums">
                    {totalBagCount}
                  </span>
                ) : (
                  <ArrowRight className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 12-Column Interactive Exhibition Stage */}
      <div
        className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 py-10 sm:py-14 lg:py-16"
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
      >
        {/* Giant 4.5%-Opacity Slide Index Numeral with Subtle Scroll Parallax */}
        <motion.div
          aria-hidden="true"
          style={prefersReducedMotion ? undefined : {y: numeralY}}
          className="pointer-events-none select-none absolute left-4 sm:left-10 top-4 sm:top-6 font-sans font-extrabold text-[11rem] sm:text-[16rem] lg:text-[21rem] leading-none tracking-[-0.06em] opacity-[0.045] tabular-nums"
        >
          {currentArtifact.indexLabel}
        </motion.div>

        {/* Ghosted Previous & Next Silhouette Previews Flanking XL Viewports */}
        {filteredArtifacts.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => stepSlide(-1)}
              aria-label={`Previous artifact: ${prevArtifact.title}`}
              className="hidden xl:flex flex-col items-center justify-center absolute -left-14 top-1/2 -translate-y-1/2 w-36 h-44 opacity-[0.14] hover:opacity-45 transition-all duration-300 hover:scale-105 cursor-pointer z-20"
            >
              <img
                src={prevArtifact.imageUrl}
                alt=""
                className="w-full h-full object-contain pointer-events-none select-none grayscale"
              />
            </button>

            <button
              type="button"
              onClick={() => stepSlide(1)}
              aria-label={`Next artifact: ${nextArtifact.title}`}
              className="hidden xl:flex flex-col items-center justify-center absolute -right-14 top-1/2 -translate-y-1/2 w-36 h-44 opacity-[0.14] hover:opacity-45 transition-all duration-300 hover:scale-105 cursor-pointer z-20"
            >
              <img
                src={nextArtifact.imageUrl}
                alt=""
                className="w-full h-full object-contain pointer-events-none select-none grayscale"
              />
            </button>
          </>
        )}

        <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
          {/* Left 7 Columns: Frameless, Borderless Transparent PNG Cutout with 3D Pointer-Tilt (1200px) & Soft Floor Shadow */}
          <div
            onPointerMove={handlePointerMove}
            onPointerLeave={handlePointerLeave}
            className="lg:col-span-7 relative flex flex-col items-center justify-center min-h-[320px] sm:min-h-[420px] lg:min-h-[470px]"
            style={{perspective: '1200px'}}
          >
            <AnimatePresence mode="wait" custom={direction}>
              <motion.div
                key={currentArtifact.id}
                custom={direction}
                initial={
                  prefersReducedMotion
                    ? {opacity: 0}
                    : {opacity: 0, x: direction * 44, scale: 0.94}
                }
                animate={
                  prefersReducedMotion
                    ? {opacity: 1}
                    : {opacity: 1, x: 0, scale: 1}
                }
                exit={
                  prefersReducedMotion
                    ? {opacity: 0}
                    : {opacity: 0, x: direction * -44, scale: 0.94}
                }
                transition={
                  prefersReducedMotion
                    ? {duration: 0.2}
                    : {type: 'spring', stiffness: 210, damping: 24, mass: 0.85}
                }
                style={
                  prefersReducedMotion
                    ? undefined
                    : {
                        rotateX: tiltX,
                        rotateY: tiltY,
                        transformStyle: 'preserve-3d',
                      }
                }
                className="relative z-10 w-full max-w-[430px] sm:max-w-[470px] aspect-square flex items-center justify-center select-none"
              >
                <img
                  src={currentArtifact.imageUrl}
                  alt={currentArtifact.title}
                  draggable={false}
                  className="w-full h-full object-contain drop-shadow-[0_22px_32px_rgba(15,18,14,0.22)]"
                />
              </motion.div>
            </AnimatePresence>

            {/* Soft Blurred Floor Contact Shadow */}
            <motion.div
              aria-hidden="true"
              style={prefersReducedMotion ? undefined : {x: shadowX}}
              className={`pointer-events-none -mt-6 w-64 sm:w-80 h-8 rounded-full blur-2xl transition-colors duration-700 ${
                isDarkStage ? 'bg-black/75' : 'bg-[#1F241E]/22'
              }`}
            />

            {/* Subtle Prev/Next Stage Arrow Controls on Mobile/Tablet */}
            {filteredArtifacts.length > 1 && (
              <div className="mt-4 flex items-center gap-2 lg:hidden">
                <button
                  type="button"
                  onClick={() => stepSlide(-1)}
                  aria-label="Previous object"
                  className={`p-2 rounded-full border transition-colors cursor-pointer ${
                    isDarkStage
                      ? 'border-[#F2EDE4]/20 text-[#F2EDE4]/80'
                      : 'border-[#1F241E]/20 text-[#1F241E]/80'
                  }`}
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <span className="font-mono text-xs tabular-nums opacity-65 px-2">
                  {safeIndex + 1} / {filteredArtifacts.length}
                </span>
                <button
                  type="button"
                  onClick={() => stepSlide(1)}
                  aria-label="Next object"
                  className={`p-2 rounded-full border transition-colors cursor-pointer ${
                    isDarkStage
                      ? 'border-[#F2EDE4]/20 text-[#F2EDE4]/80'
                      : 'border-[#1F241E]/20 text-[#1F241E]/80'
                  }`}
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            )}
          </div>

          {/* Right 5 Columns: Clean Curatorial Placard */}
          <div className="lg:col-span-5">
            <AnimatePresence mode="wait">
              <motion.div
                key={currentArtifact.id}
                initial={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: 12}}
                animate={{opacity: 1, y: 0}}
                exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: -10}}
                transition={{duration: 0.32, ease: [0.16, 1, 0.3, 1]}}
                className="space-y-5"
              >
                {/* Category Tag & Index */}
                <div className="flex items-center justify-between gap-4">
                  <span
                    className={`font-mono text-[11px] uppercase tracking-[0.16em] ${
                      isDarkStage ? 'text-[#E6B87A]' : 'text-[#B87B3E]'
                    }`}
                  >
                    {currentArtifact.useCaseLabel} · {currentArtifact.theme === 'dark' ? 'Nocturne Edition' : 'Daylight Edition'}
                  </span>
                  <span className="font-mono text-xs tabular-nums opacity-55">
                    NO. {currentArtifact.indexLabel} / 0{ARTIFACTS.length}
                  </span>
                </div>

                {/* Title */}
                <h3 className="font-sans text-2xl sm:text-3xl lg:text-[2.1rem] font-bold tracking-tight leading-[1.14]">
                  {currentArtifact.title}
                </h3>

                {/* Craft Story */}
                <p
                  className={`text-sm sm:text-[15px] leading-relaxed ${
                    isDarkStage ? 'text-[#F2EDE4]/76' : 'text-[#1F241E]/74'
                  }`}
                >
                  {currentArtifact.craftStory}
                </p>

                {/* Impact Metric */}
                <div
                  className={`py-4 border-y transition-colors duration-500 ${
                    isDarkStage ? 'border-[#F2EDE4]/12' : 'border-[#1F241E]/12'
                  }`}
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <span className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-55">
                      Measured Impact
                    </span>
                    <span
                      className={`font-mono text-xs font-semibold tabular-nums ${
                        isDarkStage ? 'text-[#95AD95]' : 'text-[#213026]'
                      }`}
                    >
                      {currentArtifact.impactMetric}
                    </span>
                  </div>
                  <p
                    className={`mt-1.5 text-xs leading-relaxed ${
                      isDarkStage ? 'text-[#F2EDE4]/62' : 'text-[#1F241E]/62'
                    }`}
                  >
                    {currentArtifact.impactDetail} · Syncs with{' '}
                    <span className="font-medium">{currentArtifact.pairedModule}</span>.
                  </p>
                </div>

                {/* Price + Multi-Currency Switcher */}
                <div className="flex items-center justify-between gap-4">
                  <div>
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-55">
                      Edition Price
                    </p>
                    <p className="mt-0.5 font-sans text-2xl sm:text-3xl font-bold tracking-tight tabular-nums">
                      {formatPrice(currentArtifact.priceUsd)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1" role="group" aria-label="Select currency">
                    {(Object.keys(CURRENCIES) as CurrencyCode[]).map((code) => (
                      <button
                        key={code}
                        type="button"
                        onClick={() => setCurrency(code)}
                        className={`px-2 py-1 rounded-md font-mono text-[11px] transition-colors cursor-pointer ${
                          currency === code
                            ? isDarkStage
                              ? 'bg-[#D59E5E] text-[#18231C] font-semibold'
                              : 'bg-[#213026] text-[#F5F1E9] font-semibold'
                            : isDarkStage
                            ? 'text-[#F2EDE4]/55 hover:text-[#F2EDE4]'
                            : 'text-[#1F241E]/55 hover:text-[#1F241E]'
                        }`}
                      >
                        {code}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Inspect & Add to Bag Actions */}
                <div className="pt-1 flex flex-wrap sm:flex-nowrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setInspectedArtifact(currentArtifact)}
                    className={`flex-1 py-3 px-5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                      isDarkStage
                        ? 'border-[#F2EDE4]/22 text-[#F2EDE4] hover:border-[#D59E5E] hover:text-[#E6B87A]'
                        : 'border-[#1F241E]/22 text-[#1F241E] hover:border-[#213026] hover:bg-[#FCFBF8]'
                    }`}
                  >
                    <Eye className="w-4 h-4" />
                    <span>Inspect</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => addToBag(currentArtifact)}
                    className={`flex-1 py-3 px-5 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer ${
                      isDarkStage
                        ? 'bg-[#D59E5E] text-[#18231C] hover:bg-[#e1ae70]'
                        : 'bg-[#213026] text-[#F5F1E9] hover:bg-[#2B3E31]'
                    }`}
                  >
                    {justAddedId === currentArtifact.id ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Added to Bag</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4" />
                        <span>Add to Bag</span>
                      </>
                    )}
                  </button>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Compact Bottom Thumbnail Scrubber Rail (Click, Keyboard Arrows & Swipe) */}
        <div
          className={`mt-10 pt-6 border-t transition-colors duration-700 ${
            isDarkStage ? 'border-[#F2EDE4]/12' : 'border-[#1F241E]/12'
          }`}
        >
          <div className="flex items-center justify-between gap-4 mb-3">
            <span className="font-mono text-[10px] uppercase tracking-[0.16em] opacity-55">
              Exhibition Rail · Click, Swipe, or Use ← / → Keys
            </span>
            <div className="hidden sm:flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => stepSlide(-1)}
                aria-label="Previous exhibition item"
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  isDarkStage
                    ? 'border-[#F2EDE4]/16 hover:border-[#D59E5E]'
                    : 'border-[#1F241E]/16 hover:border-[#213026]'
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => stepSlide(1)}
                aria-label="Next exhibition item"
                className={`p-1.5 rounded-lg border transition-colors cursor-pointer ${
                  isDarkStage
                    ? 'border-[#F2EDE4]/16 hover:border-[#D59E5E]'
                    : 'border-[#1F241E]/16 hover:border-[#213026]'
                }`}
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-stretch gap-2.5 overflow-x-auto pb-1">
            {filteredArtifacts.map((item, idx) => {
              const active = idx === safeIndex;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => selectSlide(idx)}
                  aria-current={active ? 'true' : undefined}
                  className={`relative flex-1 min-w-[140px] sm:min-w-[155px] p-2.5 rounded-xl border text-left transition-all flex items-center gap-3 overflow-hidden cursor-pointer ${
                    active
                      ? isDarkStage
                        ? 'bg-[#1F1D19] border-[#D59E5E]/55'
                        : 'bg-[#FCFBF8] border-[#213026]/45 shadow-xs'
                      : isDarkStage
                      ? 'bg-[#1F1D19]/45 border-[#F2EDE4]/10 opacity-65 hover:opacity-100'
                      : 'bg-[#FCFBF8]/55 border-[#1F241E]/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <div className="w-10 h-10 shrink-0 flex items-center justify-center">
                    <img
                      src={item.imageUrl}
                      alt=""
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p
                      className={`font-mono text-[10px] tabular-nums ${
                        active
                          ? isDarkStage
                            ? 'text-[#E6B87A]'
                            : 'text-[#B87B3E]'
                          : 'opacity-55'
                      }`}
                    >
                      {item.indexLabel} · {item.useCaseLabel}
                    </p>
                    <p className="text-xs font-semibold truncate mt-0.5">{item.shortTitle}</p>
                  </div>

                  {/* Calm 9-second auto-glide progress indicator on active rail item */}
                  {active && autoGlide && !prefersReducedMotion && !isStagePaused && !inspectedArtifact && !bagOpen && (
                    <motion.span
                      key={`${item.id}-${activeFilter}`}
                      initial={{scaleX: 0}}
                      animate={{scaleX: 1}}
                      transition={{duration: AUTO_GLIDE_MS / 1000, ease: 'linear'}}
                      className={`absolute bottom-0 left-0 right-0 h-[2px] origin-left ${
                        isDarkStage ? 'bg-[#D59E5E]' : 'bg-[#213026]'
                      }`}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Curatorial Inspection Modal */}
      <AnimatePresence>
        {inspectedArtifact && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 bg-[#151412]/72 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6"
            onClick={() => setInspectedArtifact(null)}
            role="dialog"
            aria-modal="true"
            aria-label={`Inspect ${inspectedArtifact.title}`}
          >
            <motion.div
              initial={prefersReducedMotion ? false : {opacity: 0, scale: 0.96, y: 12}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={prefersReducedMotion ? undefined : {opacity: 0, scale: 0.96, y: 12}}
              transition={{duration: 0.22}}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-3xl rounded-2xl border overflow-hidden grid grid-cols-1 md:grid-cols-12 ${
                inspectedArtifact.theme === 'dark'
                  ? 'bg-[#181715] text-[#F2EDE4] border-[#F2EDE4]/14'
                  : 'bg-[#F5F1E9] text-[#1F241E] border-[#1F241E]/14'
              }`}
            >
              <div
                className={`md:col-span-5 p-8 flex flex-col items-center justify-center ${
                  inspectedArtifact.theme === 'dark' ? 'bg-[#121110]' : 'bg-[#FCFBF8]'
                }`}
              >
                <img
                  src={inspectedArtifact.imageUrl}
                  alt={inspectedArtifact.title}
                  className="w-56 h-56 sm:w-64 sm:h-64 object-contain drop-shadow-[0_18px_24px_rgba(15,18,14,0.22)]"
                />
                <div
                  className={`mt-3 w-36 h-4 rounded-full blur-xl ${
                    inspectedArtifact.theme === 'dark' ? 'bg-black/80' : 'bg-[#1F241E]/20'
                  }`}
                />
              </div>

              <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between gap-6">
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#B87B3E]">
                        Edition {inspectedArtifact.indexLabel} · {inspectedArtifact.useCaseLabel}
                      </p>
                      <h3 className="mt-1 font-sans text-2xl font-bold tracking-tight">
                        {inspectedArtifact.title}
                      </h3>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectedArtifact(null)}
                      aria-label="Close inspection sheet"
                      className="p-1.5 rounded-lg opacity-65 hover:opacity-100 cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="mt-3 text-sm opacity-78 leading-relaxed">
                    {inspectedArtifact.craftStory}
                  </p>

                  <dl
                    className={`mt-5 pt-4 border-t divide-y text-xs ${
                      inspectedArtifact.theme === 'dark'
                        ? 'border-[#F2EDE4]/12 divide-[#F2EDE4]/8'
                        : 'border-[#1F241E]/12 divide-[#1F241E]/8'
                    }`}
                  >
                    {inspectedArtifact.specs.map((spec) => (
                      <div key={spec.label} className="py-2 flex items-baseline justify-between gap-4">
                        <dt className="font-mono opacity-55 uppercase text-[10px] tracking-wider">
                          {spec.label}
                        </dt>
                        <dd className="text-right font-medium">{spec.value}</dd>
                      </div>
                    ))}
                  </dl>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-current/12">
                  <div>
                    <span className="font-mono text-[10px] uppercase tracking-wider opacity-55 block">
                      Price ({currency})
                    </span>
                    <span className="font-sans text-2xl font-bold tabular-nums">
                      {formatPrice(inspectedArtifact.priceUsd)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setInspectedArtifact(null);
                        onLaunchDemo();
                      }}
                      className="px-4 py-2.5 rounded-xl border border-current/20 text-xs font-medium inline-flex items-center gap-1.5 hover:border-[#D59E5E] cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-[#D59E5E]" />
                      <span>Try Digital Module</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        addToBag(inspectedArtifact);
                        setInspectedArtifact(null);
                        setBagOpen(true);
                      }}
                      className={`px-5 py-2.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        inspectedArtifact.theme === 'dark'
                          ? 'bg-[#D59E5E] text-[#18231C]'
                          : 'bg-[#213026] text-[#F5F1E9]'
                      }`}
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Add to Bag</span>
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Shop All / Interactive Bag Drawer */}
      <AnimatePresence>
        {bagOpen && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="fixed inset-0 z-50 bg-[#151412]/65 backdrop-blur-xs flex justify-end"
            onClick={() => setBagOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Exhibition Collection and Bag"
          >
            <motion.div
              initial={prefersReducedMotion ? false : {x: '100%'}}
              animate={{x: 0}}
              exit={prefersReducedMotion ? undefined : {x: '100%'}}
              transition={{type: 'spring', stiffness: 280, damping: 30}}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md h-full bg-[#FCFBF8] text-[#1F241E] border-l border-[#1F241E]/12 flex flex-col shadow-2xl"
            >
              <div className="px-6 py-5 border-b border-[#1F241E]/12 flex items-center justify-between gap-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#B87B3E]">
                    Life Compass Atelier
                  </p>
                  <h3 className="font-sans text-xl font-bold tracking-tight">
                    Exhibition Bag ({totalBagCount})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setBagOpen(false)}
                  aria-label="Close bag drawer"
                  className="p-2 rounded-lg hover:bg-[#1F241E]/8 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-6 space-y-6">
                {orderNotice && (
                  <div className="p-3.5 rounded-xl bg-[#6D826E]/15 border border-[#6D826E]/35 text-xs text-[#213026] leading-relaxed">
                    {orderNotice}
                  </div>
                )}

                {totalBagCount > 0 && (
                  <div className="space-y-3">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#1F241E]/55">
                      Selected in Your Bag
                    </p>
                    {Object.entries(bagItems).map(([id, qty]) => {
                      const item = ARTIFACTS.find((a) => a.id === id);
                      if (!item) return null;
                      return (
                        <div
                          key={id}
                          className="p-3 rounded-xl bg-[#F5F1E9] border border-[#1F241E]/10 flex items-center gap-3"
                        >
                          <img
                            src={item.imageUrl}
                            alt={item.title}
                            className="w-12 h-12 object-contain shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{item.title}</p>
                            <p className="font-mono text-xs text-[#B87B3E] tabular-nums mt-0.5">
                              {formatPrice(item.priceUsd * qty)}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => updateBagQty(id, -1)}
                              aria-label={`Decrease quantity of ${item.title}`}
                              className="p-1 rounded border border-[#1F241E]/15 hover:bg-white cursor-pointer"
                            >
                              {qty === 1 ? <Trash2 className="w-3 h-3" /> : <Minus className="w-3 h-3" />}
                            </button>
                            <span className="font-mono text-xs w-5 text-center tabular-nums">
                              {qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateBagQty(id, 1)}
                              aria-label={`Increase quantity of ${item.title}`}
                              className="p-1 rounded border border-[#1F241E]/15 hover:bg-white cursor-pointer"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#1F241E]/55">
                      Complete 2026 Collection ({ARTIFACTS.length})
                    </p>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                      aria-label="Bag currency"
                      className="font-mono text-[11px] bg-[#F5F1E9] border border-[#1F241E]/15 rounded-md px-2 py-1"
                    >
                      {(Object.keys(CURRENCIES) as CurrencyCode[]).map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="divide-y divide-[#1F241E]/10">
                    {ARTIFACTS.map((item) => (
                      <div key={item.id} className="py-3 flex items-center gap-3">
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          className="w-11 h-11 object-contain shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold truncate">{item.title}</p>
                          <p className="text-[11px] text-[#1F241E]/60 truncate">
                            {item.useCaseLabel} · {formatPrice(item.priceUsd)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToBag(item)}
                          className="px-3 py-1.5 rounded-lg bg-[#213026] text-[#F5F1E9] text-[11px] font-semibold hover:bg-[#2B3E31] whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          + Add
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="p-6 border-t border-[#1F241E]/12 bg-[#F5F1E9] space-y-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-medium text-[#1F241E]/70">
                    Estimated Subtotal ({currency})
                  </span>
                  <span className="font-sans text-xl font-bold tabular-nums">
                    {formatPrice(bagSubtotalUsd)}
                  </span>
                </div>
                <button
                  type="button"
                  disabled={totalBagCount === 0}
                  onClick={() => {
                    setOrderNotice(
                      `Reservation saved for ${totalBagCount} ritual object${totalBagCount > 1 ? 's' : ''} (${formatPrice(bagSubtotalUsd)}). Open your Life Compass workspace to pair them with your daily plan.`
                    );
                    setBagItems({});
                  }}
                  className="w-full py-3 rounded-xl bg-[#213026] text-[#F5F1E9] text-xs font-semibold hover:bg-[#2B3E31] disabled:opacity-40 transition-colors cursor-pointer"
                >
                  Reserve Exhibition Order
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
};
