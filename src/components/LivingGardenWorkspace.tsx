import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  AlertCircle,
  ArrowRight,
  BookOpen,
  CalendarCheck,
  Check,
  CloudSun,
  Compass,
  Droplets,
  Flower2,
  LogOut,
  Minus,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  RotateCcw,
  Settings,
  Sparkles,
  Sprout,
  Sun,
  Sunset,
  Target,
  X,
} from 'lucide-react';
import type {
  Goal,
  GoalCategory,
  HabitCategory,
  NavSection,
  Project,
  UserAccount,
  UserWorkspace,
} from '../types/compass';
import {GOAL_CATEGORIES, HABIT_CATEGORIES} from '../types/compass';
import {
  CONSERVATORY_POS,
  FLOWER_PERSONALITIES,
  GARDEN_COURTYARD_BEDS,
  GARDEN_GOAL_SLOTS,
  GARDEN_HEIGHT,
  GARDEN_PATH_STOPS,
  GARDEN_STYLE_OPTIONS,
  GARDEN_WIDTH,
  HORIZON_ARCH_POS,
  getFlowerPersonality,
  getGardenGrowthStage,
  getHabitsForGoalPlot,
  getSeedBloomStage,
  inferFlowerPersonality,
  inferGardenLandmarkStyle,
  loadGardenPreferences,
  pointOnGardenPath,
  saveGardenPreferences,
  type FlowerPersonalityId,
  type GardenAtmosphere,
  type GardenLandmarkStyle,
  type GardenPreferences,
} from '../lib/gardenWorld';
import {
  ZODIAC_SIGNS,
  computeCurrentSky,
  computeNatalChart,
  formatISODate,
} from '../lib/astrology';
import {calculateHabitStreak, uid} from '../lib/storage';
import {
  GardenMoonDiscSVG,
  GoalLandmarkSVG,
  HabitPlantSVG,
  MeadowCompanionFlowerSVG,
  NorthConservatorySVG,
  ZodiacGlyphSVG,
} from './GardenArt';
import {GoalSanctuaryPlot} from './GoalSanctuaryPlot';
import {VisionModule} from './VisionModule';
import {GoalsProjectsModule} from './GoalsProjectsModule';
import {DailyPlannerModule} from './DailyPlannerModule';
import {AstrologyModule} from './AstrologyModule';
import {JournalModule} from './JournalModule';
import {AICoachModule} from './AICoachModule';
import {SettingsModule} from './SettingsModule';
import {PWAInstallButton} from './PWAControls';

type DrawerModule =
  | 'vision'
  | 'goals'
  | 'planner'
  | 'astrology'
  | 'journal'
  | 'coach'
  | 'settings';

type EstateSelection =
  | {kind: 'conservatory'}
  | {kind: 'goal'; goalId: string}
  | {kind: 'project'; projectId: string}
  | null;

interface CameraState {
  x: number;
  y: number;
  scale: number;
}

interface PondRipple {
  id: string;
  x: number;
  y: number;
}

interface LivingGardenWorkspaceProps {
  account: UserAccount;
  workspace: UserWorkspace;
  isCloudSession: boolean;
  cloudNotice: string | null;
  retryingSync: boolean;
  onRetryCloudSync: () => void;
  onDismissCloudNotice: () => void;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
}

const MIN_SCALE = 0.44;
const MAX_SCALE = 2.0;
const DRAG_THRESHOLD_PX = 8;
const TAP_MAX_MS = 380;

// Background flowering hill trees for storybook wonderland depth
const RIDGE_FLOWER_TREES = [
  {x: 165, y: 502, s: 1.0, blossom: '#F4A8BD'},
  {x: 245, y: 486, s: 0.85, blossom: '#FBE09B'},
  {x: 545, y: 465, s: 0.96, blossom: '#CBB4EE'},
  {x: 615, y: 472, s: 0.8, blossom: '#F5ACC0'},
  {x: 845, y: 454, s: 0.78, blossom: '#FCE4A6'},
  {x: 1385, y: 450, s: 0.82, blossom: '#F5ACC0'},
  {x: 1595, y: 462, s: 1.0, blossom: '#CBB4EE'},
  {x: 1710, y: 472, s: 0.9, blossom: '#F4A8BD'},
  {x: 2045, y: 505, s: 1.05, blossom: '#FBE09B'},
];

// Interactive Meadow Companion Flowers — each with a unique personality & greeting!
const WONDERLAND_COMPANIONS: Array<{
  id: string;
  x: number;
  y: number;
  personality: FlowerPersonalityId;
  greeting: string;
}> = [
  {
    id: 'meadow-sunny',
    x: 295,
    y: 785,
    personality: 'sunflower',
    greeting: 'Good day, gardener! Sunshine suits you!',
  },
  {
    id: 'meadow-tulip',
    x: 680,
    y: 725,
    personality: 'tulip',
    greeting: 'Hehe, the pink blossoms smell wonderful!',
  },
  {
    id: 'meadow-daisy',
    x: 965,
    y: 805,
    personality: 'daisy',
    greeting: 'Bounce, bounce! Every tiny step blooms!',
  },
  {
    id: 'meadow-bell',
    x: 1310,
    y: 735,
    personality: 'bluebell',
    greeting: 'Ding-a-ling~ listen to the garden breeze!',
  },
  {
    id: 'meadow-lotus',
    x: 1415,
    y: 925,
    personality: 'lotus',
    greeting: 'Tap the pond to watch the koi dance!',
  },
  {
    id: 'meadow-rose',
    x: 1845,
    y: 795,
    personality: 'rose',
    greeting: 'Your 2027 flower arch is glowing bright!',
  },
];

// Wildflower carpet scattered across the hills
const MEADOW_FLOWERS = [
  {x: 345, y: 740, c: '#F8A9BE'},
  {x: 368, y: 748, c: '#FCE3A0'},
  {x: 525, y: 695, c: '#FFF5DB'},
  {x: 545, y: 702, c: '#F59BB3'},
  {x: 745, y: 730, c: '#CBB8EE'},
  {x: 764, y: 738, c: '#FFF5DB'},
  {x: 1015, y: 760, c: '#FBE3A3'},
  {x: 1035, y: 754, c: '#F59BB3'},
  {x: 1255, y: 675, c: '#FFF5DB'},
  {x: 1278, y: 682, c: '#CBB8EE'},
  {x: 1590, y: 650, c: '#FBE3A3'},
  {x: 1615, y: 660, c: '#F59BB3'},
  {x: 1810, y: 750, c: '#FFF5DB'},
  {x: 1835, y: 762, c: '#CBB8EE'},
  {x: 410, y: 1042, c: '#F59BB3'},
  {x: 438, y: 1048, c: '#FBE3A3'},
  {x: 1795, y: 1042, c: '#CBB8EE'},
  {x: 1822, y: 1050, c: '#F59BB3'},
];

// Warm garden bollard lanterns illuminating the path & flower terrace
const PATH_LANTERNS = [
  {x: 365, y: 942},
  {x: 845, y: 912},
  {x: 1270, y: 838},
  {x: 1795, y: 632},
  {x: 545, y: 1074},
  {x: 1695, y: 1074},
];

// Gentle falling blossom petals across the sunlit wonderland
const FALLING_PETALS = Array.from({length: 20}, (_, i) => ({
  id: i,
  x: 180 + ((i * 197) % 1880),
  y: 260 + ((i * 113) % 520),
  color: i % 3 === 0 ? '#FFC1D3' : i % 3 === 1 ? '#E1D1FA' : '#FCE5A6',
  delay: `${((i * 0.65) % 10).toFixed(2)}s`,
}));

// Cobblestone pavers sampled cleanly along the curved Bezier path
const COBBLESTONES = Array.from({length: 34}, (_, idx) => {
  const t = (idx + 0.5) / 34;
  return pointOnGardenPath(t);
});

const BUTTERFLIES = [
  {x: 495, y: 605, color: '#F9D689', delay: '0s'},
  {x: 1245, y: 545, color: '#F7A8BE', delay: '2.2s'},
  {x: 1585, y: 785, color: '#B4E3DC', delay: '4.6s'},
  {x: 875, y: 1015, color: '#D3BEF8', delay: '3.1s'},
  {x: 1390, y: 1020, color: '#F9D689', delay: '5.8s'},
];

const FIREFLIES = Array.from({length: 28}, (_, i) => ({
  id: i,
  x: 220 + ((i * 193) % 1800),
  y: 500 + ((i * 119) % 680),
  r: i % 3 === 0 ? 3.2 : 2.1,
  delay: `${((i * 0.53) % 6.5).toFixed(2)}s`,
}));

const TWILIGHT_STARS = Array.from({length: 78}, (_, i) => ({
  id: i,
  x: 80 + ((i * 211) % (GARDEN_WIDTH - 160)),
  y: 35 + ((i * 79) % 345),
  r: i % 7 === 0 ? 2.1 : 1.25,
  delay: `${((i * 0.47) % 5).toFixed(2)}s`,
}));

const ATMOSPHERE_ORDER: GardenAtmosphere[] = ['golden', 'morning', 'moon'];

const ATMOSPHERE_META: Record<
  GardenAtmosphere,
  {label: string; icon: React.ComponentType<{className?: string}>}
> = {
  golden: {label: 'Golden Hour', icon: Sunset},
  morning: {label: 'Morning Dew', icon: CloudSun},
  moon: {label: 'Moon Sky', icon: Moon},
};

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clampCamera(cam: CameraState, vw: number, vh: number): CameraState {
  const scale = clamp(cam.scale, MIN_SCALE, MAX_SCALE);
  const scaledW = GARDEN_WIDTH * scale;
  const scaledH = GARDEN_HEIGHT * scale;
  const padX = Math.max(70, vw * 0.08);
  const padY = Math.max(60, vh * 0.08);

  let x = cam.x;
  let y = cam.y;

  if (scaledW <= vw) {
    x = (vw - scaledW) / 2;
  } else {
    x = clamp(x, vw - scaledW - padX, padX);
  }

  if (scaledH <= vh) {
    y = (vh - scaledH) / 2;
  } else {
    y = clamp(y, vh - scaledH - padY, padY);
  }

  return {x, y, scale};
}

function computeInitialCamera(vw: number, vh: number): CameraState {
  const scaleW = vw / 1720;
  const scaleH = vh / 1060;
  const scale = clamp(Math.max(scaleW, scaleH, 0.56), 0.5, 0.94);
  const x = vw / 2 - 1120 * scale;
  const y = vh / 2 - 735 * scale;
  return clampCamera({x, y, scale}, vw, vh);
}

const BotanicalCompassIcon: React.FC<{className?: string}> = ({className = 'w-5 h-5'}) => (
  <svg viewBox="0 0 28 28" fill="none" className={className} aria-hidden="true">
    <circle cx="14" cy="14" r="11.5" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" />
    <circle cx="14" cy="14" r="2.2" fill="currentColor" />
    <path d="M14 2.5L15.7 11.4L14 14L12.3 11.4L14 2.5Z" fill="currentColor" />
    <path
      d="M14 25.5L12.3 16.6L14 14L15.7 16.6L14 25.5Z"
      fill="currentColor"
      fillOpacity="0.4"
    />
    <path d="M2.5 14H9.5M18.5 14H25.5" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.2" />
  </svg>
);

const DRAWER_META: Record<
  DrawerModule,
  {title: string; subtitle: string; icon: React.ComponentType<{className?: string}>}
> = {
  vision: {
    title: 'Home Flower Conservatory · Vision Board',
    subtitle: 'Your guiding horizon, values, and visual inspiration',
    icon: Compass,
  },
  goals: {
    title: 'Goals, Projects & Mind Map',
    subtitle: 'Shape your 2027 flowering trees and milestone paths',
    icon: Target,
  },
  planner: {
    title: 'Daily Planner & Focus Rhythm',
    subtitle: 'Today’s priorities, deep focus timer, and daily flowers',
    icon: CalendarCheck,
  },
  astrology: {
    title: 'My Astrology & Garden Sky',
    subtitle: 'Live moon phases, natal chart, and retrogrades',
    icon: Moon,
  },
  journal: {
    title: 'Garden Bench · Journal',
    subtitle: 'Quiet reflections, gratitude, and seasonal reviews',
    icon: BookOpen,
  },
  coach: {
    title: 'AI Life Coach',
    subtitle: 'Thoughtful guidance aligned with your goals and rhythm',
    icon: Sparkles,
  },
  settings: {
    title: 'Workspace Settings',
    subtitle: 'Profile, privacy, notifications, and account preferences',
    icon: Settings,
  },
};

export const LivingGardenWorkspace: React.FC<LivingGardenWorkspaceProps> = ({
  account,
  workspace,
  isCloudSession,
  cloudNotice,
  retryingSync,
  onRetryCloudSync,
  onDismissCloudNotice,
  onUpdateWorkspace,
  onSignOut,
  onDeleteAccount,
}) => {
  const [activePlotGoalId, setActivePlotGoalId] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<DrawerModule | null>(null);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [selection, setSelection] = useState<EstateSelection>(null);
  const [justWateredIds, setJustWateredIds] = useState<Set<string>>(new Set());
  const [flowerWhispers, setFlowerWhispers] = useState<Record<string, string>>({});
  const [poppingMeadowId, setPoppingMeadowId] = useState<string | null>(null);
  const [pondRipples, setPondRipples] = useState<PondRipple[]>([]);

  // Quick in-garden plant modal ('goal' | 'habit' | null)
  const [quickPlantMode, setQuickPlantMode] = useState<'goal' | 'habit' | null>(null);
  const [quickGoalTitle, setQuickGoalTitle] = useState('');
  const [quickGoalCategory, setQuickGoalCategory] = useState<GoalCategory>('Health & Wellbeing');
  const [quickHabitName, setQuickHabitName] = useState('');
  const [quickHabitCategory, setQuickHabitCategory] = useState<HabitCategory>('Movement');
  const [quickHabitPersonality, setQuickHabitPersonality] =
    useState<FlowerPersonalityId>('sunflower');
  const [quickHabitGoalId, setQuickHabitGoalId] = useState<string>('');

  // Local garden preferences
  const [gardenPrefs, setGardenPrefs] = useState<GardenPreferences>(() =>
    loadGardenPreferences(workspace.userId)
  );

  useEffect(() => {
    setGardenPrefs(loadGardenPreferences(workspace.userId));
  }, [workspace.userId]);

  const updateGardenPrefs = useCallback(
    (updater: (prev: GardenPreferences) => GardenPreferences) => {
      setGardenPrefs((prev) => {
        const next = updater(prev);
        return saveGardenPreferences(workspace.userId, next);
      });
    },
    [workspace.userId]
  );

  const atmosphere = gardenPrefs.atmosphere;
  const isMoonSky = atmosphere === 'moon';
  const isMorning = atmosphere === 'morning';

  const handleCycleAtmosphere = () => {
    const idx = ATMOSPHERE_ORDER.indexOf(atmosphere);
    const next = ATMOSPHERE_ORDER[(idx + 1) % ATMOSPHERE_ORDER.length];
    updateGardenPrefs((prev) => ({
      ...prev,
      atmosphere: next,
      showAstrologySky: next === 'moon',
    }));
  };

  // Camera & touch gesture refs for Level 1 Home Garden
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [camera, setCamera] = useState<CameraState>({x: -220, y: -120, scale: 0.72});
  const [smoothTransition, setSmoothTransition] = useState(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);
  const cameraRef = useRef<CameraState>(camera);
  cameraRef.current = camera;

  const activePointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const gestureRef = useRef<{
    primaryPointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    startTime: number;
    maxDistance: number;
    hasDragged: boolean;
    wasPinching: boolean;
    pinchStartDist: number;
    pinchStartScale: number;
    pinchWorldX: number;
    pinchWorldY: number;
    tapTarget:
      | {kind: 'conservatory'}
      | {kind: 'goal'; id: string}
      | {kind: 'project'; id: string}
      | {kind: 'habit'; id: string}
      | {kind: 'meadow'; id: string}
      | {kind: 'moon'}
      | {kind: 'pond'}
      | null;
  }>({
    primaryPointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    startTime: 0,
    maxDistance: 0,
    hasDragged: false,
    wasPinching: false,
    pinchStartDist: 1,
    pinchStartScale: 1,
    pinchWorldX: 0,
    pinchWorldY: 0,
    tapTarget: null,
  });

  // Initialize & re-clamp camera on resize
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      setCamera(computeInitialCamera(rect.width, rect.height));
    }
    const onResize = () => {
      if (!viewportRef.current) return;
      const r = viewportRef.current.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        setCamera((prev) => clampCamera(prev, r.width, r.height));
      }
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [activePlotGoalId]);

  // Escape key closes overlays cleanly
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (activeDrawer) {
          setActiveDrawer(null);
        } else if (quickPlantMode) {
          setQuickPlantMode(null);
        } else if (moreMenuOpen) {
          setMoreMenuOpen(false);
        } else if (selection) {
          setSelection(null);
        } else if (activePlotGoalId) {
          setActivePlotGoalId(null);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeDrawer, activePlotGoalId, moreMenuOpen, quickPlantMode, selection]);

  // Wheel zoom on desktop
  useEffect(() => {
    const el = viewportRef.current;
    if (!el || activePlotGoalId) return;
    const onWheel = (e: WheelEvent) => {
      if (activeDrawer) return;
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const zoomFactor = e.deltaY < 0 ? 1.12 : 0.89;
      setSmoothTransition(false);
      setCamera((prev) => {
        const nextScale = clamp(prev.scale * zoomFactor, MIN_SCALE, MAX_SCALE);
        const worldX = (localX - prev.x) / prev.scale;
        const worldY = (localY - prev.y) / prev.scale;
        return clampCamera(
          {
            x: localX - worldX * nextScale,
            y: localY - worldY * nextScale,
            scale: nextScale,
          },
          rect.width,
          rect.height
        );
      });
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, [activePlotGoalId, activeDrawer]);

  const todayISO = formatISODate(new Date());
  const currentSky = useMemo(() => computeCurrentSky(new Date()), [todayISO]);
  const natalChart = useMemo(
    () => (workspace.birthProfile.enabled ? computeNatalChart(workspace.birthProfile) : null),
    [workspace.birthProfile]
  );

  const completedTodaySet = useMemo(() => {
    const s = new Set<string>();
    for (const log of workspace.habitLogs) {
      if (log.date === todayISO && log.completed) s.add(log.habitId);
    }
    return s;
  }, [workspace.habitLogs, todayISO]);

  const oneImportantStep = useMemo(
    () => workspace.tasks.find((t) => t.isOneStep && !t.completed) || null,
    [workspace.tasks]
  );

  const averageGoalProgress = useMemo(() => {
    if (workspace.goals.length === 0) return 0;
    const sum = workspace.goals.reduce((acc, g) => acc + g.progress, 0);
    return Math.round(sum / workspace.goals.length);
  }, [workspace.goals]);

  const travelerPos = useMemo(
    () => pointOnGardenPath(Math.max(0.08, Math.min(0.92, averageGoalProgress / 100))),
    [averageGoalProgress]
  );

  const activePlotGoal = useMemo(
    () => workspace.goals.find((g) => g.id === activePlotGoalId) || null,
    [workspace.goals, activePlotGoalId]
  );

  const resolveGoalStyle = useCallback(
    (goal: Goal, index: number): GardenLandmarkStyle =>
      gardenPrefs.landmarkStyles[goal.id] || inferGardenLandmarkStyle(goal, index),
    [gardenPrefs.landmarkStyles]
  );

  const resolveHabitPersonality = useCallback(
    (habit: {id: string; name: string; category: HabitCategory}, index: number): FlowerPersonalityId =>
      gardenPrefs.flowerPersonalities[habit.id] || inferFlowerPersonality(habit, index),
    [gardenPrefs.flowerPersonalities]
  );

  const showFlowerWhisper = useCallback((id: string, message: string) => {
    setFlowerWhispers((prev) => ({...prev, [id]: message}));
    window.setTimeout(() => {
      setFlowerWhispers((prev) => {
        const next = {...prev};
        delete next[id];
        return next;
      });
    }, 2600);
  }, []);

  const triggerPondRipple = useCallback(() => {
    const id = uid('rip');
    const rx = 1580 + Math.round((Math.random() - 0.5) * 140);
    const ry = 875 + Math.round((Math.random() - 0.5) * 34);
    setPondRipples((prev) => [...prev.slice(-4), {id, x: rx, y: ry}]);
    window.setTimeout(() => {
      setPondRipples((prev) => prev.filter((r) => r.id !== id));
    }, 2400);
  }, []);

  const handleToggleWaterHabit = useCallback(
    (habitId: string) => {
      const habitIdx = workspace.habits.findIndex((h) => h.id === habitId);
      const habit = habitIdx >= 0 ? workspace.habits[habitIdx] : null;
      const wasCompleted = completedTodaySet.has(habitId);

      if (!wasCompleted && habit) {
        const personality = resolveHabitPersonality(habit, habitIdx);
        const meta = getFlowerPersonality(personality);
        const msg = meta.waterWhispers[Math.floor(Math.random() * meta.waterWhispers.length)];
        setJustWateredIds((prev) => new Set(prev).add(habitId));
        showFlowerWhisper(habitId, msg);
        window.setTimeout(() => {
          setJustWateredIds((prev) => {
            const next = new Set(prev);
            next.delete(habitId);
            return next;
          });
        }, 1150);
      }

      onUpdateWorkspace((prev) => {
        const idx = prev.habitLogs.findIndex(
          (l) => l.habitId === habitId && l.date === todayISO
        );
        const nextLogs = [...prev.habitLogs];
        if (idx >= 0) {
          nextLogs[idx] = {...nextLogs[idx], completed: !nextLogs[idx].completed};
        } else {
          nextLogs.push({habitId, date: todayISO, completed: true});
        }
        return {...prev, habitLogs: nextLogs};
      });
    },
    [
      completedTodaySet,
      onUpdateWorkspace,
      resolveHabitPersonality,
      showFlowerWhisper,
      todayISO,
      workspace.habits,
    ]
  );

  const handleTapMeadowCompanion = useCallback(
    (companionId: string) => {
      const companion = WONDERLAND_COMPANIONS.find((c) => c.id === companionId);
      if (!companion) return;
      setPoppingMeadowId(companionId);
      showFlowerWhisper(companionId, companion.greeting);
      window.setTimeout(() => {
        setPoppingMeadowId((curr) => (curr === companionId ? null : curr));
      }, 700);
    },
    [showFlowerWhisper]
  );

  const handleCompleteOneStep = () => {
    if (!oneImportantStep) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === oneImportantStep.id
          ? {...t, completed: true, completedAt: new Date().toISOString()}
          : t
      ),
    }));
  };

  const handleNudgeGoalProgress = (goalId: string, delta: number) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextPct = clamp(g.progress + delta, 0, 100);
        return {
          ...g,
          progress: nextPct,
          status:
            nextPct === 100
              ? 'Completed'
              : nextPct > 0
                ? 'In Progress'
                : 'Not Started',
        };
      }),
    }));
  };

  const handleFocusCameraOn = useCallback((worldX: number, worldY: number, minScale = 0.84) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const targetScale = clamp(Math.max(cameraRef.current.scale, minScale), MIN_SCALE, MAX_SCALE);
    setSmoothTransition(true);
    setCamera(
      clampCamera(
        {
          x: rect.width / 2 - worldX * targetScale,
          y: rect.height / 2 - worldY * targetScale,
          scale: targetScale,
        },
        rect.width,
        rect.height
      )
    );
  }, []);

  const handleZoomBy = (factor: number) => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.width / 2;
    const cy = rect.height / 2;
    setSmoothTransition(true);
    setCamera((prev) => {
      const nextScale = clamp(prev.scale * factor, MIN_SCALE, MAX_SCALE);
      const worldX = (cx - prev.x) / prev.scale;
      const worldY = (cy - prev.y) / prev.scale;
      return clampCamera(
        {
          x: cx - worldX * nextScale,
          y: cy - worldY * nextScale,
          scale: nextScale,
        },
        rect.width,
        rect.height
      );
    });
  };

  const handleResetCamera = () => {
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setSmoothTransition(true);
    setCamera(computeInitialCamera(rect.width, rect.height));
  };

  // Pointer gesture handlers (crisp mobile tap vs. drag + pinch zoom)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement | null;
    if (target?.closest('[data-garden-hud="true"]')) return;

    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    el.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, {x: localX, y: localY});
    setSmoothTransition(false);

    const g = gestureRef.current;

    if (activePointersRef.current.size === 1) {
      const nodeEl = target?.closest<HTMLElement>('[data-garden-node]');
      const nodeKind = nodeEl?.dataset.gardenNode;
      const nodeId = nodeEl?.dataset.nodeId;

      let tapTarget: typeof g.tapTarget = null;
      if (nodeKind === 'conservatory') tapTarget = {kind: 'conservatory'};
      else if (nodeKind === 'goal' && nodeId) tapTarget = {kind: 'goal', id: nodeId};
      else if (nodeKind === 'project' && nodeId) tapTarget = {kind: 'project', id: nodeId};
      else if (nodeKind === 'habit' && nodeId) tapTarget = {kind: 'habit', id: nodeId};
      else if (nodeKind === 'meadow' && nodeId) tapTarget = {kind: 'meadow', id: nodeId};
      else if (nodeKind === 'moon') tapTarget = {kind: 'moon'};
      else if (nodeKind === 'pond') tapTarget = {kind: 'pond'};

      g.primaryPointerId = e.pointerId;
      g.startX = localX;
      g.startY = localY;
      g.lastX = localX;
      g.lastY = localY;
      g.startTime = performance.now();
      g.maxDistance = 0;
      g.hasDragged = false;
      g.wasPinching = false;
      g.tapTarget = tapTarget;
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const cam = cameraRef.current;

      g.wasPinching = true;
      g.hasDragged = true;
      g.tapTarget = null;
      g.pinchStartDist = Math.max(dist, 12);
      g.pinchStartScale = cam.scale;
      g.pinchWorldX = (midX - cam.x) / cam.scale;
      g.pinchWorldY = (midY - cam.y) / cam.scale;
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    const el = viewportRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const localX = e.clientX - rect.left;
    const localY = e.clientY - rect.top;

    activePointersRef.current.set(e.pointerId, {x: localX, y: localY});
    const g = gestureRef.current;

    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;

      const ratio = dist / Math.max(g.pinchStartDist, 12);
      const nextScale = clamp(g.pinchStartScale * ratio, MIN_SCALE, MAX_SCALE);

      setCamera(
        clampCamera(
          {
            x: midX - g.pinchWorldX * nextScale,
            y: midY - g.pinchWorldY * nextScale,
            scale: nextScale,
          },
          rect.width,
          rect.height
        )
      );
      return;
    }

    if (e.pointerId !== g.primaryPointerId) return;

    const totalDist = Math.hypot(localX - g.startX, localY - g.startY);
    if (totalDist > g.maxDistance) g.maxDistance = totalDist;

    if (!g.hasDragged && totalDist > DRAG_THRESHOLD_PX) {
      g.hasDragged = true;
      g.tapTarget = null;
      setIsDraggingUI(true);
    }

    if (g.hasDragged) {
      const dx = localX - g.lastX;
      const dy = localY - g.lastY;
      setCamera((prev) =>
        clampCamera(
          {x: prev.x + dx, y: prev.y + dy, scale: prev.scale},
          rect.width,
          rect.height
        )
      );
    }

    g.lastX = localX;
    g.lastY = localY;
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.delete(e.pointerId);
    const g = gestureRef.current;

    if (activePointersRef.current.size === 1) {
      const [remId, pos] = Array.from(activePointersRef.current.entries())[0];
      g.primaryPointerId = remId;
      g.lastX = pos.x;
      g.lastY = pos.y;
      g.hasDragged = true;
      g.wasPinching = true;
      g.tapTarget = null;
      return;
    }

    const elapsed = performance.now() - g.startTime;
    const isCleanTap =
      e.type === 'pointerup' &&
      !g.hasDragged &&
      !g.wasPinching &&
      g.maxDistance <= DRAG_THRESHOLD_PX &&
      elapsed <= TAP_MAX_MS;

    const tapTarget = g.tapTarget;

    g.primaryPointerId = null;
    g.hasDragged = false;
    g.wasPinching = false;
    g.tapTarget = null;
    g.maxDistance = 0;
    setIsDraggingUI(false);

    if (!isCleanTap) return;

    if (!tapTarget) {
      setSelection(null);
      setMoreMenuOpen(false);
      return;
    }

    if (tapTarget.kind === 'conservatory') {
      setSelection({kind: 'conservatory'});
      handleFocusCameraOn(CONSERVATORY_POS.x, CONSERVATORY_POS.y + 45, 0.85);
    } else if (tapTarget.kind === 'goal') {
      const idx = workspace.goals.findIndex((goal) => goal.id === tapTarget.id);
      if (idx >= 0) {
        const slot = GARDEN_GOAL_SLOTS[idx % GARDEN_GOAL_SLOTS.length];
        setSelection({kind: 'goal', goalId: tapTarget.id});
        handleFocusCameraOn(slot.x, slot.y, 0.88);
      }
    } else if (tapTarget.kind === 'project') {
      setSelection({kind: 'project', projectId: tapTarget.id});
    } else if (tapTarget.kind === 'habit') {
      handleToggleWaterHabit(tapTarget.id);
    } else if (tapTarget.kind === 'meadow') {
      handleTapMeadowCompanion(tapTarget.id);
    } else if (tapTarget.kind === 'moon') {
      setActiveDrawer('astrology');
    } else if (tapTarget.kind === 'pond') {
      triggerPondRipple();
    }
  };

  const handleModuleNavigate = useCallback((section: NavSection) => {
    if (section === 'home' || section === 'world') {
      setActiveDrawer(null);
      return;
    }
    setActiveDrawer(section as DrawerModule);
  }, []);

  const handleQuickPlantGoal = (e: React.FormEvent) => {
    e.preventDefault();
    const title = quickGoalTitle.trim();
    if (!title) return;
    const newGoalId = uid('goal');
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: [
        ...prev.goals,
        {
          id: newGoalId,
          title,
          description: '',
          category: quickGoalCategory,
          horizon: 'Yearly',
          targetDate: '2027-12-31',
          priority: 'High',
          status: 'In Progress',
          progress: 10,
          successCriteria: [],
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    setQuickGoalTitle('');
    setQuickPlantMode(null);
    setSelection({kind: 'goal', goalId: newGoalId});
  };

  const handleQuickPlantHabit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = quickHabitName.trim();
    if (!name) return;
    const newHabitId = uid('hab');
    onUpdateWorkspace((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: newHabitId,
          name,
          category: quickHabitCategory,
          targetDaysPerWeek: 6,
          createdAt: new Date().toISOString(),
        },
      ],
    }));
    updateGardenPrefs((prev) => ({
      ...prev,
      flowerPersonalities: {
        ...prev.flowerPersonalities,
        [newHabitId]: quickHabitPersonality,
      },
      habitGoalLinks: quickHabitGoalId
        ? {...prev.habitGoalLinks, [newHabitId]: quickHabitGoalId}
        : prev.habitGoalLinks,
    }));
    setQuickHabitName('');
    setQuickHabitGoalId('');
    setQuickPlantMode(null);
  };

  const visibleProjects = workspace.projects.slice(0, GARDEN_PATH_STOPS.length);
  const visibleCourtyardHabits = workspace.habits.slice(0, GARDEN_COURTYARD_BEDS.length);
  const courtyardWateredCount = visibleCourtyardHabits.filter((h) =>
    completedTodaySet.has(h.id)
  ).length;
  const unwateredCourtyardHabits = visibleCourtyardHabits.filter(
    (h) => !completedTodaySet.has(h.id)
  );

  // Morning Rain shower — waters all thirsty courtyard flowers in a joyful ripple!
  const handleMorningRainAll = () => {
    if (unwateredCourtyardHabits.length === 0) return;
    const ids = unwateredCourtyardHabits.map((h) => h.id);
    setJustWateredIds(new Set(ids));
    unwateredCourtyardHabits.forEach((h, idx) => {
      const p = resolveHabitPersonality(h, idx);
      const meta = getFlowerPersonality(p);
      showFlowerWhisper(h.id, meta.waterWhispers[0]);
    });
    window.setTimeout(() => {
      setJustWateredIds(new Set());
    }, 1300);

    onUpdateWorkspace((prev) => {
      const nextLogs = [...prev.habitLogs];
      for (const hid of ids) {
        const idx = nextLogs.findIndex((l) => l.habitId === hid && l.date === todayISO);
        if (idx >= 0) nextLogs[idx] = {...nextLogs[idx], completed: true};
        else nextLogs.push({habitId: hid, date: todayISO, completed: true});
      }
      return {...prev, habitLogs: nextLogs};
    });
  };

  const selectedGoalObj =
    selection?.kind === 'goal'
      ? workspace.goals.find((g) => g.id === selection.goalId) || null
      : null;

  const selectedGoalIndex = selectedGoalObj
    ? workspace.goals.findIndex((g) => g.id === selectedGoalObj.id)
    : 0;

  const selectedProjectObj: Project | null =
    selection?.kind === 'project'
      ? workspace.projects.find((p) => p.id === selection.projectId) || null
      : null;

  const darkChrome = isMoonSky && !activePlotGoalId;
  const AtmosphereIcon = ATMOSPHERE_META[atmosphere].icon;
  const firstName = workspace.profile.displayName.split(' ')[0] || 'My';

  return (
    <div className="relative h-[100svh] w-screen overflow-hidden bg-[#F1E6D7] text-[#1C2C22] select-none">
      {/* ===================================================================== */}
      {/* FLOATING TOP BAR (Shared World Hidden — Pure Home Flower Wonderland!) */}
      {/* ===================================================================== */}
      <header
        data-garden-hud="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-30 px-3 sm:px-5 pt-3 flex items-center justify-between gap-2"
      >
        {/* Left: Botanical Home Compass */}
        <button
          type="button"
          onClick={() => {
            setActivePlotGoalId(null);
            setSelection(null);
            handleResetCamera();
          }}
          className={`pointer-events-auto inline-flex items-center gap-2 min-h-[44px] px-3 sm:px-3.5 rounded-2xl backdrop-blur-md border shadow-sm transition-all cursor-pointer ${
            darkChrome
              ? 'bg-[#122026]/80 text-[#F8F3E8] border-white/15 hover:bg-[#192C34]/90'
              : 'bg-[#FFFDF8]/90 text-[#1D2D23] border-[#24382A]/12 hover:bg-white'
          }`}
          title="Center Home Garden"
        >
          <span className="w-7 h-7 rounded-xl bg-[#274332] text-[#F5C57B] flex items-center justify-center shrink-0">
            <BotanicalCompassIcon className="w-4 h-4" />
          </span>
          <span className="hidden sm:inline font-sans text-sm font-bold tracking-tight">
            Life Compass
          </span>
        </button>

        {/* Center: Cozy Home Flower Garden Nameplate & Bloom Counter */}
        <div
          className={`pointer-events-auto inline-flex items-center gap-2.5 min-h-[44px] px-3.5 sm:px-4 rounded-2xl backdrop-blur-md border shadow-sm ${
            darkChrome
              ? 'bg-[#122026]/82 border-white/15 text-[#F8F3E8]'
              : 'bg-[#FFFDF8]/92 border-[#24382A]/12 text-[#1D2D23]'
          }`}
        >
          <Flower2 className="w-4 h-4 text-[#E6829B] shrink-0" />
          <span className="text-xs sm:text-[13px] font-bold tracking-tight truncate max-w-[165px] sm:max-w-none">
            {firstName}&apos;s Home Garden
          </span>
          {visibleCourtyardHabits.length > 0 && (
            <>
              <span className="opacity-35" aria-hidden="true">
                ·
              </span>
              <span
                className={`font-mono text-[11px] tabular-nums font-semibold ${
                  darkChrome ? 'text-[#F5CC82]' : 'text-[#447551]'
                }`}
              >
                {courtyardWateredCount}/{visibleCourtyardHabits.length} blooms
              </span>
            </>
          )}
          {!activePlotGoalId && unwateredCourtyardHabits.length > 0 && (
            <button
              type="button"
              onClick={handleMorningRainAll}
              className="hidden sm:inline-flex items-center gap-1 ml-1 px-2.5 py-1 rounded-xl bg-[#EAF5EE] hover:bg-[#D8EDE0] text-[#265A38] text-[11px] font-semibold transition-colors cursor-pointer"
              title="Give all thirsty flowers a gentle morning shower"
            >
              <Droplets className="w-3 h-3 text-[#3E8E9E]" />
              <span>Water All</span>
            </button>
          )}
        </div>

        {/* Right: 3-Mode Sky Atmosphere Cycle + Profile */}
        <div className="pointer-events-auto flex items-center gap-2">
          {!activePlotGoalId && (
            <button
              type="button"
              onClick={handleCycleAtmosphere}
              className={`inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl backdrop-blur-md border text-xs font-semibold shadow-sm transition-all cursor-pointer ${
                isMoonSky
                  ? 'bg-[#192B36]/86 text-[#FCE8BC] border-[#E7C88B]/38 hover:bg-[#223947]'
                  : 'bg-[#FFFDF8]/90 text-[#293E2F] border-[#24382A]/12 hover:bg-white'
              }`}
              title="Switch garden light: Golden Hour · Morning Dew · Moon Sky (Astrology)"
            >
              <AtmosphereIcon
                className={`w-3.5 h-3.5 ${
                  isMoonSky
                    ? 'text-[#F6CB7A]'
                    : isMorning
                      ? 'text-[#5495A6]'
                      : 'text-[#D69244]'
                }`}
              />
              <span className="hidden md:inline">{ATMOSPHERE_META[atmosphere].label}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveDrawer('settings')}
            className={`inline-flex items-center justify-center w-11 h-11 rounded-2xl backdrop-blur-md border shadow-sm overflow-hidden transition-all cursor-pointer ${
              darkChrome
                ? 'bg-[#122026]/80 border-white/15'
                : 'bg-[#FFFDF8]/92 border-[#24382A]/12'
            }`}
            title={`${workspace.profile.displayName} · Settings`}
            aria-label="Open workspace settings"
          >
            {workspace.profile.photoUrl ? (
              <img
                src={workspace.profile.photoUrl}
                alt={workspace.profile.displayName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            ) : (
              <span className="text-xs font-bold text-[#D99B48]">
                {workspace.profile.displayName.slice(0, 2).toUpperCase()}
              </span>
            )}
          </button>
        </div>
      </header>

      {/* Quiet Floating "Today's One Step" Whisper Pill */}
      {!activePlotGoalId && oneImportantStep && (
        <div
          data-garden-hud="true"
          className="hidden sm:flex fixed top-18 left-5 z-20 items-center gap-2.5 max-w-xs px-3.5 py-2 rounded-2xl backdrop-blur-md border shadow-sm transition-all"
          style={{
            backgroundColor: isMoonSky ? 'rgba(18, 33, 40, 0.78)' : 'rgba(255, 253, 248, 0.9)',
            borderColor: isMoonSky ? 'rgba(236, 208, 148, 0.22)' : 'rgba(36, 56, 42, 0.12)',
          }}
        >
          <button
            type="button"
            onClick={handleCompleteOneStep}
            className="w-5 h-5 rounded-full border border-[#4E895A] flex items-center justify-center text-transparent hover:bg-[#4E895A] hover:text-white transition-colors shrink-0 cursor-pointer"
            title="Complete today's one important step"
            aria-label="Complete today's one important step"
          >
            <Check className="w-3 h-3" />
          </button>
          <button
            type="button"
            onClick={() => setActiveDrawer('planner')}
            className="min-w-0 text-left cursor-pointer"
          >
            <p
              className={`font-mono text-[9.5px] uppercase tracking-wider ${
                isMoonSky ? 'text-[#F2D399]' : 'text-[#B25C74]'
              }`}
            >
              Today&apos;s One Step
            </p>
            <p
              className={`text-xs font-semibold truncate ${
                isMoonSky ? 'text-[#F8F3E8]' : 'text-[#1D2D23]'
              }`}
            >
              {oneImportantStep.title}
            </p>
          </button>
        </div>
      )}

      {/* Optional Cloud Sync Notice */}
      {cloudNotice && (
        <div
          data-garden-hud="true"
          className="fixed top-18 left-1/2 -translate-x-1/2 z-40 w-[min(92vw,620px)] p-3 rounded-2xl bg-[#FFFDF7] border border-amber-500/40 text-xs text-slate-900 shadow-xl flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2 leading-relaxed">
            <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
            <span>{cloudNotice}</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isCloudSession && (
              <button
                type="button"
                onClick={onRetryCloudSync}
                disabled={retryingSync}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#213327] text-white text-[11px] font-semibold cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className={`w-3 h-3 ${retryingSync ? 'animate-spin' : ''}`} />
                Retry
              </button>
            )}
            <button
              type="button"
              onClick={onDismissCloudNotice}
              className="p-1 rounded-md hover:bg-black/5 cursor-pointer"
              aria-label="Dismiss sync notice"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* ACTIVE MAIN CANVAS: HOME FLOWER WONDERLAND <-> GOAL SANCTUARY PLOT    */}
      {/* ===================================================================== */}
      <AnimatePresence mode="wait">
        {activePlotGoal ? (
          <GoalSanctuaryPlot
            key={`plot-${activePlotGoal.id}`}
            goal={activePlotGoal}
            workspace={workspace}
            landmarkStyle={resolveGoalStyle(
              activePlotGoal,
              Math.max(
                0,
                workspace.goals.findIndex((g) => g.id === activePlotGoal.id)
              )
            )}
            habitGoalLinks={gardenPrefs.habitGoalLinks}
            flowerPersonalities={gardenPrefs.flowerPersonalities}
            onChangeLandmarkStyle={(style) =>
              updateGardenPrefs((prev) => ({
                ...prev,
                landmarkStyles: {...prev.landmarkStyles, [activePlotGoal.id]: style},
              }))
            }
            onChangeFlowerPersonality={(habitId, personality) =>
              updateGardenPrefs((prev) => ({
                ...prev,
                flowerPersonalities: {
                  ...prev.flowerPersonalities,
                  [habitId]: personality,
                },
              }))
            }
            onLinkHabitToGoal={(habitId, goalId) =>
              updateGardenPrefs((prev) => ({
                ...prev,
                habitGoalLinks: {...prev.habitGoalLinks, [habitId]: goalId},
              }))
            }
            onUnlinkHabit={(habitId) =>
              updateGardenPrefs((prev) => {
                const nextLinks = {...prev.habitGoalLinks};
                delete nextLinks[habitId];
                return {...prev, habitGoalLinks: nextLinks};
              })
            }
            onUpdateWorkspace={onUpdateWorkspace}
            onBackToEstate={() => setActivePlotGoalId(null)}
            onOpenGoalsDrawer={() => setActiveDrawer('goals')}
          />
        ) : (
          <motion.div
            key="garden-wonderland"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.24}}
            className="relative w-full h-full overflow-hidden"
          >
            {/* Pan & Pinch Interactive Viewport */}
            <div
              ref={viewportRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUpOrCancel}
              onPointerCancel={handlePointerUpOrCancel}
              className={`absolute inset-0 overflow-hidden touch-none ${
                isDraggingUI ? 'cursor-grabbing' : 'cursor-grab'
              }`}
              role="application"
              aria-label="My Home Flower Wonderland. Drag to explore, pinch to zoom, tap any flowering tree, lively flower companion, or koi pond."
            >
              {/* GPU-Composited Home Wonderland World */}
              <div
                style={{
                  width: GARDEN_WIDTH,
                  height: GARDEN_HEIGHT,
                  transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
                  transformOrigin: '0 0',
                  transition: smoothTransition
                    ? 'transform 380ms cubic-bezier(0.16, 1, 0.3, 1)'
                    : 'none',
                  willChange: 'transform',
                }}
                className="relative"
              >
                {/* Storybook Wonderland Landscape SVG */}
                <svg
                  width={GARDEN_WIDTH}
                  height={GARDEN_HEIGHT}
                  viewBox={`0 0 ${GARDEN_WIDTH} ${GARDEN_HEIGHT}`}
                  className="absolute inset-0 block pointer-events-none"
                  aria-hidden="true"
                >
                  <defs>
                    <linearGradient id="wonderSkyGolden" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#85A9BD" />
                      <stop offset="22%" stopColor="#C8D7D9" />
                      <stop offset="44%" stopColor="#FBE5CE" />
                      <stop offset="60%" stopColor="#FBD3BA" />
                      <stop offset="100%" stopColor="#A6C5A2" />
                    </linearGradient>

                    <linearGradient id="wonderSkyMorning" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#8EBAD0" />
                      <stop offset="28%" stopColor="#C8E4E2" />
                      <stop offset="52%" stopColor="#F5F3E8" />
                      <stop offset="100%" stopColor="#B1CFAF" />
                    </linearGradient>

                    <linearGradient id="wonderSkyMoon" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#0E1B26" />
                      <stop offset="28%" stopColor="#1D3445" />
                      <stop offset="52%" stopColor="#3E5866" />
                      <stop offset="66%" stopColor="#84797A" />
                      <stop offset="100%" stopColor="#1F382B" />
                    </linearGradient>

                    <radialGradient id="wonderSunAura" cx="50%" cy="32%" r="48%">
                      <stop
                        offset="0%"
                        stopColor={isMoonSky ? '#F5D494' : '#FFF8E3'}
                        stopOpacity={isMoonSky ? '0.2' : '0.84'}
                      />
                      <stop
                        offset="55%"
                        stopColor={isMoonSky ? '#E4B062' : '#FAD0BE'}
                        stopOpacity={isMoonSky ? '0.07' : '0.32'}
                      />
                      <stop offset="100%" stopColor="#F5D494" stopOpacity="0" />
                    </radialGradient>

                    <linearGradient id="wonderSunBeam" x1="0%" y1="0%" x2="100%" y2="100%">
                      <stop offset="0%" stopColor="#FFF8E2" stopOpacity="0.34" />
                      <stop offset="100%" stopColor="#FFF8E2" stopOpacity="0" />
                    </linearGradient>

                    <linearGradient id="hillFar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={isMoonSky ? '#344F4B' : isMorning ? '#7FA99A' : '#8AAD92'} />
                      <stop offset="100%" stopColor={isMoonSky ? '#253C35' : isMorning ? '#62907A' : '#689372'} />
                    </linearGradient>
                    <linearGradient id="hillMid" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={isMoonSky ? '#284437' : isMorning ? '#679B75' : '#6B9C6B'} />
                      <stop offset="100%" stopColor={isMoonSky ? '#1C3327' : isMorning ? '#4B7D5A' : '#4E8155'} />
                    </linearGradient>
                    <linearGradient id="hillNear" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={isMoonSky ? '#1E3629' : isMorning ? '#51855E' : '#568A5A'} />
                      <stop offset="100%" stopColor={isMoonSky ? '#15271D' : isMorning ? '#3C6849' : '#3E6C48'} />
                    </linearGradient>
                    <linearGradient id="courtyardFloor" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={isMoonSky ? '#26382C' : '#6A7B62'} />
                      <stop offset="14%" stopColor={isMoonSky ? '#1B2B21' : '#3E6147'} />
                      <stop offset="100%" stopColor={isMoonSky ? '#121E17' : '#2B4734'} />
                    </linearGradient>

                    <radialGradient id="koiPondGrad" cx="45%" cy="40%" r="60%">
                      <stop offset="0%" stopColor={isMoonSky ? '#477C84' : '#A4D7D1'} />
                      <stop offset="65%" stopColor={isMoonSky ? '#2A515A' : '#6BAEAC'} />
                      <stop offset="100%" stopColor={isMoonSky ? '#1C3B44' : '#4F9090'} />
                    </radialGradient>

                    <linearGradient id="cobbleWalkway" x1="0%" y1="100%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#E9DBC5" />
                      <stop offset="50%" stopColor="#F3E8D6" />
                      <stop offset="100%" stopColor="#FAF1E0" />
                    </linearGradient>
                  </defs>

                  {/* Sky Canvas */}
                  <rect
                    width={GARDEN_WIDTH}
                    height={GARDEN_HEIGHT}
                    fill={
                      isMoonSky
                        ? 'url(#wonderSkyMoon)'
                        : isMorning
                          ? 'url(#wonderSkyMorning)'
                          : 'url(#wonderSkyGolden)'
                    }
                  />
                  <ellipse cx="1120" cy="370" rx="920" ry="370" fill="url(#wonderSunAura)" />

                  {/* Volumetric Sunbeams */}
                  {!isMoonSky && (
                    <g opacity={isMorning ? 0.45 : 0.72}>
                      <polygon points="880,0 1160,0 1560,720 1180,720" fill="url(#wonderSunBeam)" />
                      <polygon points="1180,0 1380,0 1820,660 1560,660" fill="url(#wonderSunBeam)" />
                    </g>
                  )}

                  {/* Drifting Clouds */}
                  <g
                    className="garden-cloud-drift"
                    opacity={isMoonSky ? 0.14 : isMorning ? 0.74 : 0.68}
                  >
                    <path
                      d="M210 215 Q265 180, 340 198 Q400 170, 470 205 Q525 198, 555 224 L190 224 Z"
                      fill={isMoonSky ? '#B6D0D4' : '#FFF9F0'}
                    />
                    <path
                      d="M1480 180 Q1545 148, 1630 166 Q1695 140, 1775 174 Q1835 168, 1875 194 L1455 194 Z"
                      fill={isMoonSky ? '#B6D0D4' : '#FFF9F0'}
                    />
                    <path
                      d="M780 148 Q830 125, 895 140 Q945 124, 995 148 Z"
                      fill={isMoonSky ? '#B6D0D4' : '#FFF9F0'}
                      opacity="0.72"
                    />
                  </g>

                  {/* Moon Sky Live Astrolabe Rings */}
                  {isMoonSky && (
                    <g>
                      {TWILIGHT_STARS.map((st) => (
                        <circle
                          key={st.id}
                          cx={st.x}
                          cy={st.y}
                          r={st.r}
                          fill="#FFF6DF"
                          className="world-star-twinkle"
                          style={{animationDelay: st.delay}}
                        />
                      ))}
                      <path
                        d="M 270 435 A 980 560 0 0 1 1970 435"
                        stroke="#EBD095"
                        strokeOpacity="0.32"
                        strokeWidth="1.2"
                        strokeDasharray="4 8"
                        fill="none"
                      />
                      <path
                        d="M 410 455 A 840 480 0 0 1 1830 455"
                        stroke="#EBD095"
                        strokeOpacity="0.18"
                        strokeWidth="1"
                        fill="none"
                      />
                    </g>
                  )}

                  {/* Distant Misty Mountain Silhouette */}
                  <path
                    d="M0 535 Q280 415, 620 468 T1280 422 T1890 468 T2240 495 L2240 1380 L0 1380 Z"
                    fill={isMoonSky ? '#273E3D' : isMorning ? '#A0C2B8' : '#B2BFAF'}
                    fillOpacity="0.72"
                  />

                  {/* Distant Flowering Ridge Trees (Pink Sakura, Lavender & Golden Blossoms!) */}
                  {RIDGE_FLOWER_TREES.map((t, idx) => (
                    <g key={idx} opacity={isMoonSky ? '0.62' : '0.88'}>
                      <line
                        x1={t.x}
                        y1={t.y}
                        x2={t.x}
                        y2={t.y - 26 * t.s}
                        stroke="#5C4435"
                        strokeWidth={3 * t.s}
                        strokeLinecap="round"
                      />
                      <circle cx={t.x} cy={t.y - 34 * t.s} r={16 * t.s} fill={t.blossom} />
                      <circle cx={t.x - 10 * t.s} cy={t.y - 28 * t.s} r={11 * t.s} fill={t.blossom} opacity="0.85" />
                      <circle cx={t.x + 10 * t.s} cy={t.y - 29 * t.s} r={11 * t.s} fill={t.blossom} opacity="0.85" />
                    </g>
                  ))}

                  {/* Rolling Layered Hills */}
                  <path
                    d="M0 605 Q520 445, 1120 460 T2240 585 L2240 1380 L0 1380 Z"
                    fill="url(#hillFar)"
                  />
                  <path
                    d="M0 715 Q480 605, 1100 640 T2240 665 L2240 1380 L0 1380 Z"
                    fill="url(#hillMid)"
                  />
                  <path
                    d="M0 890 Q600 815, 1260 855 T2240 835 L2240 1380 L0 1380 Z"
                    fill="url(#hillNear)"
                  />

                  {/* Shimmering Koi & Lotus Pond */}
                  <g>
                    <ellipse
                      cx="1585"
                      cy="882"
                      rx="218"
                      ry="68"
                      fill={isMoonSky ? '#344F40' : '#80A57C'}
                      fillOpacity="0.65"
                    />
                    <ellipse cx="1585" cy="880" rx="202" ry="58" fill="url(#koiPondGrad)" />
                    <ellipse
                      cx="1540"
                      cy="868"
                      rx="115"
                      ry="20"
                      fill={isMoonSky ? '#D5E9E8' : '#FFF7DF'}
                      fillOpacity={isMoonSky ? '0.14' : '0.34'}
                    />
                    {/* Blooming Pink & Ivory Lotuses */}
                    <ellipse cx="1465" cy="890" rx="16" ry="7" fill="#468356" />
                    <circle cx="1465" cy="885" r="5" fill="#F69FB4" />
                    <circle cx="1465" cy="885" r="2.2" fill="#FFF2C6" />
                    <ellipse cx="1695" cy="872" rx="18" ry="7.5" fill="#3D764C" />
                    <ellipse cx="1720" cy="884" rx="12" ry="5.5" fill="#529160" />
                    <circle cx="1697" cy="867" r="5" fill="#FFE6EC" />
                    <circle cx="1697" cy="867" r="2.2" fill="#F7C76E" />
                    {/* Two Golden Koi */}
                    <path
                      d="M1545 896 Q1562 889, 1576 894 Q1562 900, 1545 896 Z"
                      fill="#EB8C4B"
                      opacity="0.86"
                    />
                    <path
                      d="M1618 874 Q1632 869, 1644 875 Q1630 880, 1618 874 Z"
                      fill="#F6C16C"
                      opacity="0.82"
                    />
                    {pondRipples.map((r) => (
                      <ellipse
                        key={r.id}
                        cx={r.x}
                        cy={r.y}
                        rx="22"
                        ry="9"
                        stroke="#FFF7E2"
                        strokeWidth="1.8"
                        fill="none"
                        className="garden-pond-ripple"
                      />
                    ))}
                  </g>

                  {/* Scenic Winding Garden Stepping Stones from Home Conservatory */}
                  <path
                    d={`M ${CONSERVATORY_POS.x} ${CONSERVATORY_POS.y + 52} C 1120 490, 1020 535, 1055 615 C 1090 695, 1170 760, 1110 895`}
                    stroke="#EFE1CA"
                    strokeOpacity="0.45"
                    strokeWidth="14"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {[
                    {x: 1118, y: 462},
                    {x: 1095, y: 494},
                    {x: 1068, y: 526},
                    {x: 1054, y: 562},
                    {x: 1058, y: 600},
                    {x: 1076, y: 636},
                    {x: 1106, y: 745},
                    {x: 1118, y: 785},
                    {x: 1116, y: 825},
                  ].map((st, idx) => (
                    <ellipse
                      key={idx}
                      cx={st.x}
                      cy={st.y}
                      rx="11"
                      ry="5"
                      fill="#F5EAD6"
                      fillOpacity="0.86"
                      stroke="#9F9076"
                      strokeWidth="0.9"
                    />
                  ))}

                  {/* Winding Cobblestone Garden Walkway -> 2027 Flower Arch */}
                  <path
                    d="M 225 975 C 710 985, 1360 895, 1925 585"
                    stroke="#28422F"
                    strokeOpacity="0.3"
                    strokeWidth="48"
                    strokeLinecap="round"
                    fill="none"
                  />
                  <path
                    d="M 225 975 C 710 985, 1360 895, 1925 585"
                    stroke="url(#cobbleWalkway)"
                    strokeWidth="34"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {COBBLESTONES.map((pt, idx) => (
                    <ellipse
                      key={idx}
                      cx={pt.x}
                      cy={pt.y}
                      rx="10"
                      ry="4.5"
                      fill="#E3D3B4"
                      fillOpacity="0.72"
                    />
                  ))}

                  {/* Cedar Arch Footbridge draped with flower garlands */}
                  <g transform="translate(1432, 772) rotate(-18)">
                    <path
                      d="M0 44 Q58 14, 116 44"
                      stroke="#7D5231"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M6 31 Q58 4, 110 31"
                      stroke="#9E6C44"
                      strokeWidth="3.2"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <line x1="22" y1="25" x2="22" y2="38" stroke="#6E472A" strokeWidth="2.5" />
                    <line x1="58" y1="18" x2="58" y2="30" stroke="#6E472A" strokeWidth="2.5" />
                    <line x1="94" y1="25" x2="94" y2="38" stroke="#6E472A" strokeWidth="2.5" />
                    <circle cx="22" cy="23" r="3.4" fill="#F59BB3" />
                    <circle cx="58" cy="16" r="3.6" fill="#FCE29C" />
                    <circle cx="94" cy="23" r="3.4" fill="#F59BB3" />
                  </g>

                  {/* Wildflower Meadow Carpet */}
                  {MEADOW_FLOWERS.map((f, idx) => (
                    <g key={idx}>
                      <circle cx={f.x} cy={f.y} r="4" fill={f.c} opacity="0.94" />
                      <circle cx={f.x + 8} cy={f.y + 4} r="3" fill={f.c} opacity="0.8" />
                    </g>
                  ))}

                  {/* Warm Terraced Flower Courtyard for Daily Habit Companions */}
                  <path
                    d="M 275 1074 Q 1120 1004, 1965 1074 L 2080 1380 L 160 1380 Z"
                    fill="url(#courtyardFloor)"
                  />
                  <path
                    d="M 295 1078 Q 1120 1008, 1945 1078"
                    stroke="#E5D9C3"
                    strokeOpacity={isMoonSky ? '0.55' : '0.9'}
                    strokeWidth="9"
                    strokeLinecap="round"
                    fill="none"
                  />
                  {/* Delicate glowing fairy-light garland arching across the courtyard terrace */}
                  <path
                    d="M 545 1054 Q 832 1084, 1120 1034 Q 1408 1084, 1695 1054"
                    stroke="#EED9A8"
                    strokeOpacity="0.45"
                    strokeWidth="1.4"
                    fill="none"
                  />
                  {[620, 710, 810, 915, 1020, 1120, 1220, 1325, 1430, 1530, 1620].map((fx, i) => {
                    const fy = 1044 + Math.sin(i * 0.9) * 14;
                    return (
                      <g key={i}>
                        <circle
                          cx={fx}
                          cy={fy}
                          r={isMoonSky ? 9 : 6}
                          fill="#FCE194"
                          fillOpacity={isMoonSky ? '0.34' : '0.22'}
                          className="garden-lantern-pulse"
                          style={{animationDelay: `${(i * 0.35).toFixed(2)}s`}}
                        />
                        <circle cx={fx} cy={fy} r="2.6" fill="#FFF4CC" />
                      </g>
                    );
                  })}

                  <ellipse
                    cx="1120"
                    cy="1168"
                    rx="730"
                    ry="120"
                    fill={isMoonSky ? '#192920' : '#35583F'}
                    stroke="#D6C6AA"
                    strokeOpacity="0.32"
                    strokeWidth="2"
                  />

                  {/* Warm Glowing Brass Path Lanterns */}
                  {PATH_LANTERNS.map((l, idx) => (
                    <g key={idx} transform={`translate(${l.x}, ${l.y})`}>
                      <circle
                        cx="0"
                        cy="-14"
                        r={isMoonSky ? 26 : 16}
                        fill="#F9D07B"
                        fillOpacity={isMoonSky ? '0.34' : '0.2'}
                        className="garden-lantern-pulse"
                      />
                      <line x1="0" y1="0" x2="0" y2="-16" stroke="#36463A" strokeWidth="2.8" />
                      <rect
                        x="-4.5"
                        y="-22"
                        width="9"
                        height="9"
                        rx="2"
                        fill="#FCE09A"
                        stroke="#6C4B24"
                        strokeWidth="1"
                      />
                      <path d="M-6.5 -22 L0 -27 L6.5 -22 Z" fill="#36463A" />
                    </g>
                  ))}

                  {/* 2027 Rose-Climbing Trellis Flower Arch */}
                  <g transform={`translate(${HORIZON_ARCH_POS.x - 58}, ${HORIZON_ARCH_POS.y - 88})`}>
                    <ellipse cx="58" cy="96" rx="48" ry="10" fill="#182A1E" fillOpacity="0.24" />
                    <path
                      d="M18 94 V44 C18 16, 98 16, 98 44 V94"
                      stroke="#7D5635"
                      strokeWidth="6.5"
                      strokeLinecap="round"
                      fill="none"
                    />
                    <path
                      d="M28 94 V46 C28 28, 88 28, 88 46 V94"
                      stroke="#B48556"
                      strokeWidth="2.6"
                      fill="none"
                    />
                    <circle cx="22" cy="42" r="11" fill="#468152" />
                    <circle cx="94" cy="42" r="11" fill="#468152" />
                    <circle cx="58" cy="20" r="13" fill="#5A9A65" />
                    <circle cx="48" cy="18" r="4.2" fill="#F69BB3" />
                    <circle cx="67" cy="22" r="4.2" fill="#FBE09B" />
                    <circle cx="24" cy="36" r="3.8" fill="#F69BB3" />
                    <circle cx="92" cy="36" r="3.8" fill="#C9B2F0" />
                    <text
                      x="58"
                      y="62"
                      textAnchor="middle"
                      fill="#FFF8E6"
                      fontSize="16"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      2027
                    </text>
                  </g>

                  {/* Gently Drifting Falling Flower Petals Across the Wonderland Breeze */}
                  {FALLING_PETALS.map((pt) => (
                    <ellipse
                      key={pt.id}
                      cx={pt.x}
                      cy={pt.y}
                      rx="4.2"
                      ry="2.2"
                      fill={pt.color}
                      className="garden-petal-drift"
                      style={{animationDelay: pt.delay}}
                    />
                  ))}

                  {/* Fireflies by Night / Colorful Butterflies by Day */}
                  {isMoonSky
                    ? FIREFLIES.map((ff) => (
                        <circle
                          key={ff.id}
                          cx={ff.x}
                          cy={ff.y}
                          r={ff.r}
                          fill="#FCE08B"
                          className="garden-firefly"
                          style={{animationDelay: ff.delay}}
                        />
                      ))
                    : BUTTERFLIES.map((bf, idx) => (
                        <g
                          key={idx}
                          transform={`translate(${bf.x}, ${bf.y})`}
                          className="garden-butterfly"
                          style={{animationDelay: bf.delay}}
                        >
                          <ellipse cx="-4.5" cy="-2" rx="5" ry="3.2" fill={bf.color} opacity="0.94" />
                          <ellipse cx="4.5" cy="-2" rx="5" ry="3.2" fill={bf.color} opacity="0.94" />
                          <ellipse cx="-3.2" cy="2.6" rx="3.2" ry="2.2" fill={bf.color} opacity="0.76" />
                          <ellipse cx="3.2" cy="2.6" rx="3.2" ry="2.2" fill={bf.color} opacity="0.76" />
                        </g>
                      ))}
                </svg>

                {/* Vector Gold Astrolabe Glyphs in Moon Sky */}
                {isMoonSky && (
                  <div className="pointer-events-none absolute inset-0">
                    {ZODIAC_SIGNS.map((sign, idx) => {
                      const angle = Math.PI + ((idx + 0.5) / 12) * Math.PI;
                      const zx = 1120 + Math.cos(angle) * 865;
                      const zy = 460 + Math.sin(angle) * 320;
                      const isActive =
                        sign.name === currentSky.moonSign.name ||
                        sign.name === currentSky.sunSign.name;
                      return (
                        <div
                          key={sign.name}
                          style={{left: zx, top: zy}}
                          className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center justify-center rounded-full ${
                            isActive
                              ? 'w-8 h-8 bg-[#EBD095]/18 text-[#FCE6B0] ring-1 ring-[#EBD095]/50 shadow-sm'
                              : 'w-6 h-6 text-[#EBD095]/48'
                          }`}
                        >
                          <ZodiacGlyphSVG sign={sign.name} size={isActive ? 17 : 13} />
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Interactive Koi Pond Hit Target */}
                <button
                  type="button"
                  data-garden-node="pond"
                  style={{left: 1585, top: 880, width: 340, height: 105}}
                  className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-transparent cursor-pointer focus:outline-none"
                  title="Tap the koi pond to ripple the water"
                  aria-label="Koi pond — tap to create water ripples"
                />

                {/* Interactive Wonderland Meadow Companion Flowers */}
                {WONDERLAND_COMPANIONS.map((comp) => {
                  const whisper = flowerWhispers[comp.id];
                  return (
                    <button
                      key={comp.id}
                      type="button"
                      data-garden-node="meadow"
                      data-node-id={comp.id}
                      style={{left: comp.x, top: comp.y}}
                      className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
                      aria-label={`Say hello to wonderland ${comp.personality}`}
                    >
                      <AnimatePresence>
                        {whisper && (
                          <motion.span
                            initial={{opacity: 0, y: 6, scale: 0.9}}
                            animate={{opacity: 1, y: 0, scale: 1}}
                            exit={{opacity: 0, y: -4}}
                            className="absolute -top-9 whitespace-nowrap px-3 py-1 rounded-full bg-[#FFFDF8]/96 text-[#213629] text-[11px] font-semibold shadow-lg border border-[#E99FB4]/45 pointer-events-none"
                          >
                            {whisper}
                          </motion.span>
                        )}
                      </AnimatePresence>
                      <MeadowCompanionFlowerSVG
                        personality={comp.personality}
                        popping={poppingMeadowId === comp.id}
                        className="w-13 h-13 transition-transform duration-200 group-hover:scale-115 drop-shadow-sm"
                      />
                    </button>
                  );
                })}

                {/* Live Astrology Moon Crest in the Sky */}
                <button
                  type="button"
                  data-garden-node="moon"
                  style={{left: 1655, top: 215}}
                  className={`absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-3 px-4 py-2.5 rounded-3xl backdrop-blur-md border text-left shadow-lg transition-transform hover:scale-[1.03] cursor-pointer ${
                    isMoonSky
                      ? 'bg-[#14252F]/82 hover:bg-[#1C3340]/90 border-[#E7C88B]/38 text-[#F9F4E8]'
                      : 'bg-[#FFFDF7]/84 hover:bg-[#FFFDF7]/96 border-[#24382A]/12 text-[#1D2D23]'
                  }`}
                >
                  <GardenMoonDiscSVG phaseAngle={currentSky.moonPhaseAngle} size={42} />
                  <div className="pr-1">
                    <p
                      className={`font-mono text-[10px] uppercase tracking-wider font-semibold ${
                        isMoonSky ? 'text-[#F2D399]' : 'text-[#8C6231]'
                      }`}
                    >
                      {currentSky.moonPhaseName} · {currentSky.moonIllumination}%
                    </p>
                    <p className="text-xs font-semibold mt-0.5 flex items-center gap-1.5">
                      <span>Moon in {currentSky.moonSign.name}</span>
                      <ZodiacGlyphSVG
                        sign={currentSky.moonSign.name}
                        size={13}
                        className={isMoonSky ? 'text-[#F5CC7B]' : 'text-[#9C6C30]'}
                      />
                      {natalChart && (
                        <span className="opacity-75 text-[11px]">
                          · Sun {natalChart.sun.sign.name}
                        </span>
                      )}
                    </p>
                    {currentSky.activeRetrogrades.length > 0 && (
                      <p
                        className={`text-[10px] mt-0.5 ${
                          isMoonSky ? 'text-[#E9B86B]/85' : 'text-[#6A796D]'
                        }`}
                      >
                        {currentSky.activeRetrogrades.map((r) => `${r.body} Rx`).join(', ')}
                      </p>
                    )}
                  </div>
                </button>

                {/* Home Flower Conservatory (Vision Board) */}
                <button
                  type="button"
                  data-garden-node="conservatory"
                  style={{left: CONSERVATORY_POS.x, top: CONSERVATORY_POS.y}}
                  className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
                >
                  <NorthConservatorySVG
                    imageCount={workspace.vision.visionBoard.length}
                    selected={selection?.kind === 'conservatory'}
                    className="w-54 h-36 transition-transform duration-300 group-hover:scale-105 drop-shadow-md"
                  />
                  <span
                    className={`-mt-1 px-3.5 py-1.5 rounded-2xl text-xs font-bold tracking-tight shadow-md border backdrop-blur-md transition-all ${
                      selection?.kind === 'conservatory'
                        ? 'bg-[#213629] text-[#FBF7EE] border-[#E8B86B]/60 scale-105'
                        : 'bg-[#FFFDF7]/94 text-[#1D2D23] border-[#24382A]/12 group-hover:bg-white'
                    }`}
                  >
                    Home Conservatory · Vision
                  </span>
                </button>

                {/* 2027 Flowering Goal Trees */}
                {workspace.goals.map((goal, idx) => {
                  const slot = GARDEN_GOAL_SLOTS[idx % GARDEN_GOAL_SLOTS.length];
                  const style = resolveGoalStyle(goal, idx);
                  const growth = getGardenGrowthStage(goal.progress, style);
                  const isSelected = selection?.kind === 'goal' && selection.goalId === goal.id;
                  const {linked: plotHabits} = getHabitsForGoalPlot(
                    goal,
                    workspace.habits,
                    gardenPrefs.habitGoalLinks
                  );
                  const ringDash = 50.26;
                  const ringOffset = ringDash - (ringDash * clamp(goal.progress, 0, 100)) / 100;

                  return (
                    <button
                      key={goal.id}
                      type="button"
                      data-garden-node="goal"
                      data-node-id={goal.id}
                      onDoubleClick={() => {
                        setSelection(null);
                        setActivePlotGoalId(goal.id);
                      }}
                      style={{left: slot.x, top: slot.y}}
                      className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
                    >
                      <GoalLandmarkSVG
                        style={style}
                        stage={growth.stage}
                        selected={isSelected}
                        className={`w-36 h-36 sm:w-40 sm:h-40 transition-transform duration-300 drop-shadow-md ${
                          isSelected ? 'scale-110' : 'group-hover:scale-105'
                        }`}
                      />
                      <div
                        className={`-mt-3 flex items-center gap-2.5 pl-2 pr-3.5 py-1.5 rounded-2xl border backdrop-blur-md shadow-md max-w-[225px] transition-all ${
                          isSelected
                            ? 'bg-[#1F3527] text-[#FBF7EE] border-[#F2A6BA]/70 scale-105'
                            : 'bg-[#FFFDF8]/94 text-[#1C2C22] border-[#24382A]/12 group-hover:bg-white'
                        }`}
                      >
                        <svg width="24" height="24" viewBox="0 0 24 24" className="shrink-0">
                          <circle
                            cx="12"
                            cy="12"
                            r="8"
                            fill="none"
                            stroke={isSelected ? 'rgba(255,255,255,0.16)' : 'rgba(36,56,42,0.12)'}
                            strokeWidth="2.4"
                          />
                          <circle
                            cx="12"
                            cy="12"
                            r="8"
                            fill="none"
                            stroke={isSelected ? '#F7A9BE' : '#DF7C98'}
                            strokeWidth="2.4"
                            strokeDasharray={ringDash}
                            strokeDashoffset={ringOffset}
                            strokeLinecap="round"
                            transform="rotate(-90 12 12)"
                          />
                          <text
                            x="12"
                            y="14.5"
                            textAnchor="middle"
                            fontSize="6.5"
                            fontWeight="700"
                            fill={isSelected ? '#FBF7EE' : '#24382A'}
                            fontFamily="monospace"
                          >
                            {goal.progress}
                          </text>
                        </svg>
                        <div className="min-w-0 text-left">
                          <p className="text-xs font-bold leading-tight truncate">{goal.title}</p>
                          <p
                            className={`text-[10px] font-medium truncate mt-0.5 ${
                              isSelected ? 'text-[#F8C2D0]' : 'text-[#7A5965]'
                            }`}
                          >
                            {growth.label}
                            {plotHabits.length > 0 ? ` · ${plotHabits.length} flowers` : ''}
                          </p>
                        </div>
                      </div>
                    </button>
                  );
                })}

                {/* Project Stepping-Stone Medallions */}
                {visibleProjects.map((project, idx) => {
                  const stop = GARDEN_PATH_STOPS[idx % GARDEN_PATH_STOPS.length];
                  const doneMs = project.milestones.filter((m) => m.completed).length;
                  const totalMs = project.milestones.length;
                  const isSelected =
                    selection?.kind === 'project' && selection.projectId === project.id;

                  return (
                    <button
                      key={project.id}
                      type="button"
                      data-garden-node="project"
                      data-node-id={project.id}
                      style={{left: stop.x, top: stop.y}}
                      className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
                    >
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center border-2 shadow-md transition-all ${
                          isSelected
                            ? 'bg-[#F09BB2] border-white text-[#24161B] scale-115 ring-4 ring-[#F09BB2]/35'
                            : 'bg-[#FFF9F1] border-[#B2835B]/60 text-[#5B4023] group-hover:scale-110 group-hover:border-[#E58AA3]'
                        }`}
                      >
                        <span className="font-mono text-[11px] font-bold tabular-nums">
                          {totalMs > 0 ? `${doneMs}/${totalMs}` : idx + 1}
                        </span>
                      </span>
                      <span
                        className={`mt-1.5 px-2.5 py-0.5 rounded-lg text-[10.5px] font-semibold max-w-[160px] truncate shadow-sm transition-all ${
                          isSelected
                            ? 'opacity-100 bg-[#213629] text-[#FBF7EE]'
                            : 'opacity-0 group-hover:opacity-100 bg-[#1F3126]/88 text-[#F7F1E4]'
                        }`}
                      >
                        {project.title}
                      </span>
                    </button>
                  );
                })}

                {/* Traveler Compass Lantern (Clear above path) */}
                <div
                  style={{left: travelerPos.x, top: travelerPos.y - 44}}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center"
                >
                  <span className="px-2.5 py-0.5 rounded-full bg-[#213629]/92 text-[#FCE5B2] font-mono text-[10px] font-semibold tabular-nums shadow-md border border-[#E8B86B]/35 mb-1">
                    You · {averageGoalProgress}% to 2027
                  </span>
                  <span className="w-8 h-8 rounded-full bg-[#F7CC7B] ring-4 ring-[#F7CC7B]/35 shadow-lg flex items-center justify-center text-[#1F3024]">
                    <BotanicalCompassIcon className="w-4.5 h-4.5" />
                  </span>
                </div>

                {/* Foreground Animated Lively Flower Companions Courtyard */}
                <div
                  style={{left: 1120, top: 1052}}
                  className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1C2F23]/84 backdrop-blur-md border border-[#F3D7B6]/30 shadow-sm"
                >
                  <Flower2 className="w-3.5 h-3.5 text-[#F6A5BC]" />
                  <span className="font-mono text-[10.5px] uppercase tracking-widest text-[#FFF7E8]">
                    Lively Flower Courtyard · Tap a Flower to Water &amp; Say Hello
                  </span>
                </div>

                {visibleCourtyardHabits.map((habit, idx) => {
                  const pos = GARDEN_COURTYARD_BEDS[idx % GARDEN_COURTYARD_BEDS.length];
                  const wateredToday = completedTodaySet.has(habit.id);
                  const streak = calculateHabitStreak(habit.id, workspace.habitLogs);
                  const bloom = getSeedBloomStage(streak, wateredToday);
                  const personality = resolveHabitPersonality(habit, idx);
                  const meta = getFlowerPersonality(personality);
                  const whisper = flowerWhispers[habit.id];

                  return (
                    <button
                      key={habit.id}
                      type="button"
                      data-garden-node="habit"
                      data-node-id={habit.id}
                      style={{left: pos.x, top: pos.y}}
                      className="group absolute -translate-x-1/2 -translate-y-1/2 flex flex-col items-center cursor-pointer focus:outline-none"
                    >
                      {/* Animated Personality Whisper Speech Bubble */}
                      <AnimatePresence>
                        {whisper && (
                          <motion.span
                            initial={{opacity: 0, y: 8, scale: 0.9}}
                            animate={{opacity: 1, y: 0, scale: 1}}
                            exit={{opacity: 0, y: -4}}
                            className="absolute -top-8 whitespace-nowrap px-3 py-1 rounded-full bg-[#FFFDF8]/96 text-[#1E3125] text-[11px] font-bold shadow-lg border border-[#F3B0C2]/55 pointer-events-none z-20"
                          >
                            {whisper}
                          </motion.span>
                        )}
                      </AnimatePresence>

                      <HabitPlantSVG
                        stage={bloom.stage}
                        wateredToday={wateredToday}
                        justWatered={justWateredIds.has(habit.id)}
                        personality={personality}
                        className="w-24 h-24 transition-transform duration-200 group-hover:scale-110 drop-shadow-md"
                      />
                      <div
                        className={`-mt-1.5 px-3 py-1.5 rounded-2xl border shadow-md max-w-[205px] transition-all text-center ${
                          wateredToday
                            ? 'bg-[#FFFDF6]/96 text-[#1F4A2B] border-[#529460]/45'
                            : 'bg-[#FFFDF8]/94 text-[#233429] border-[#24382A]/14 group-hover:bg-white'
                        }`}
                      >
                        <p className="text-[11.5px] font-bold flex items-center justify-center gap-1.5">
                          {wateredToday ? (
                            <Check className="w-3.5 h-3.5 text-[#3A7A49] shrink-0" />
                          ) : (
                            <Droplets className="w-3.5 h-3.5 text-[#4B8A99] shrink-0" />
                          )}
                          <span className="truncate">{habit.name}</span>
                          {streak > 0 && (
                            <span className="font-mono text-[10px] text-[#C4712D] tabular-nums shrink-0">
                              {streak}d
                            </span>
                          )}
                        </p>
                        <p className="text-[9.5px] font-medium text-[#7D5E69] truncate mt-0.5">
                          {meta.name} · {wateredToday ? 'Blooming happily!' : meta.idleMood}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* =============================================================== */}
            {/* FLOATING CONTEXT POPOVER FOR SELECTED LANDMARK / CONSERVATORY   */}
            {/* =============================================================== */}
            <AnimatePresence>
              {selection && (
                <motion.div
                  data-garden-hud="true"
                  initial={{opacity: 0, y: 14}}
                  animate={{opacity: 1, y: 0}}
                  exit={{opacity: 0, y: 12}}
                  transition={{duration: 0.2}}
                  className="fixed bottom-24 left-1/2 -translate-x-1/2 sm:left-5 sm:translate-x-0 z-30 w-[min(92vw,395px)] rounded-3xl bg-[#FFFDF8]/97 backdrop-blur-lg border border-[#24382A]/15 shadow-2xl p-4 sm:p-5 text-[#1C2C22]"
                >
                  <button
                    type="button"
                    onClick={() => setSelection(null)}
                    className="absolute top-3.5 right-3.5 p-1.5 rounded-xl text-[#607366] hover:text-[#1C2C22] hover:bg-black/5 cursor-pointer"
                    aria-label="Close card"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  {selection.kind === 'conservatory' && (
                    <div className="space-y-3">
                      <div className="flex items-center gap-2 text-xs font-semibold text-[#B35D74]">
                        <Compass className="w-4 h-4 text-[#D9829A]" />
                        <span>Home Flower Conservatory · Vision</span>
                      </div>
                      <p className="font-serif text-base font-semibold leading-snug text-[#1B2A21] pr-6">
                        {workspace.vision.visionStatement ||
                          'Plant your 2027 life vision inside the conservatory.'}
                      </p>
                      {workspace.vision.dailyIntention && (
                        <p className="text-xs text-[#4C6253] leading-relaxed">
                          Today&apos;s Intention: &ldquo;{workspace.vision.dailyIntention}&rdquo;
                        </p>
                      )}
                      {workspace.vision.visionBoard.length > 0 && (
                        <div className="flex items-center gap-2 overflow-x-auto pb-1">
                          {workspace.vision.visionBoard.slice(0, 4).map((item) => (
                            <div
                              key={item.id}
                              className="w-16 h-12 rounded-xl overflow-hidden bg-[#E5EBDF] border border-[#24382A]/10 shrink-0"
                            >
                              {item.imageUrl ? (
                                <img
                                  src={item.imageUrl}
                                  alt={item.title}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center text-[10px] font-semibold text-[#486350] p-1 text-center">
                                  {item.title}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelection(null);
                          setActiveDrawer('vision');
                        }}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#213629] hover:bg-[#2C4736] text-xs font-semibold text-[#FBF7EE] transition-colors cursor-pointer"
                      >
                        <span>Open Vision Board</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#F2C374]" />
                      </button>
                    </div>
                  )}

                  {selection.kind === 'goal' && selectedGoalObj && (
                    <div className="space-y-3.5">
                      <div className="pr-6">
                        <p className="text-[11px] font-semibold text-[#B45E76]">
                          {selectedGoalObj.category} ·{' '}
                          {
                            getGardenGrowthStage(
                              selectedGoalObj.progress,
                              resolveGoalStyle(selectedGoalObj, selectedGoalIndex)
                            ).label
                          }
                        </p>
                        <h3 className="mt-0.5 font-serif text-lg font-semibold text-[#1B2A21]">
                          {selectedGoalObj.title}
                        </h3>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono tabular-nums">
                          <span className="text-[#516758]">Blossom Growth</span>
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-[#386B45]">
                              {selectedGoalObj.progress}%
                            </span>
                            <button
                              type="button"
                              onClick={() => handleNudgeGoalProgress(selectedGoalObj.id, 10)}
                              disabled={selectedGoalObj.progress >= 100}
                              className="px-2 py-0.5 rounded-lg bg-[#FCEEF2] hover:bg-[#F9DCE4] text-[#9E425D] text-[10.5px] font-bold transition-colors cursor-pointer disabled:opacity-40"
                            >
                              +10%
                            </button>
                          </div>
                        </div>
                        <div className="h-2 w-full rounded-full bg-[#E3EBE0] overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#539360] via-[#F09BB2] to-[#E8B86B] transition-all duration-300"
                            style={{width: `${Math.max(selectedGoalObj.progress, 5)}%`}}
                          />
                        </div>
                      </div>

                      {/* 1-Tap Flowering Tree / Cottage Morph Switcher */}
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {GARDEN_STYLE_OPTIONS.map((opt) => {
                          const currentStyle = resolveGoalStyle(
                            selectedGoalObj,
                            selectedGoalIndex
                          );
                          const active = currentStyle === opt.id;
                          const shortLabel =
                            opt.id === 'tree'
                              ? 'Sakura'
                              : opt.id === 'wisteria'
                                ? 'Wisteria'
                                : opt.id === 'magnolia'
                                  ? 'Magnolia'
                                  : opt.id === 'cottage'
                                    ? 'Rose Cottage'
                                    : 'Greenhouse';
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                updateGardenPrefs((prev) => ({
                                  ...prev,
                                  landmarkStyles: {
                                    ...prev.landmarkStyles,
                                    [selectedGoalObj.id]: opt.id,
                                  },
                                }))
                              }
                              className={`px-2.5 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[#25402E] text-[#FBF7EE]'
                                  : 'bg-[#F4ECE3] text-[#495F50] hover:bg-[#EADDD0]'
                              }`}
                            >
                              {shortLabel}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-2 pt-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            const id = selectedGoalObj.id;
                            setSelection(null);
                            setActivePlotGoalId(id);
                          }}
                          className="flex-1 min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-xl bg-[#274632] hover:bg-[#31583F] text-xs font-semibold text-white shadow-xs transition-colors cursor-pointer"
                        >
                          <Sprout className="w-4 h-4 text-[#F8B7C9]" />
                          <span>Enter Flower Plot</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSelection(null);
                            setActiveDrawer('goals');
                          }}
                          className="min-h-[44px] px-3.5 rounded-xl bg-[#EFE9DC] hover:bg-[#E5DCCB] text-xs font-semibold text-[#2B3F31] transition-colors cursor-pointer"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  )}

                  {selection.kind === 'project' && selectedProjectObj && (
                    <div className="space-y-3">
                      <div className="pr-6">
                        <p className="text-[11px] font-semibold text-[#9E6B38]">
                          Pathway Project Stop · {selectedProjectObj.status}
                        </p>
                        <h3 className="mt-0.5 font-serif text-lg font-semibold text-[#1B2A21]">
                          {selectedProjectObj.title}
                        </h3>
                      </div>
                      {selectedProjectObj.milestones.length > 0 && (
                        <div className="space-y-1.5 max-h-36 overflow-y-auto">
                          {selectedProjectObj.milestones.slice(0, 4).map((m) => (
                            <div
                              key={m.id}
                              className="flex items-center gap-2 text-xs text-[#314738]"
                            >
                              <span
                                className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 ${
                                  m.completed
                                    ? 'bg-[#4E895A] text-white'
                                    : 'border border-[#8B785F]/50'
                                }`}
                              >
                                {m.completed && <Check className="w-2.5 h-2.5" />}
                              </span>
                              <span className={m.completed ? 'line-through opacity-65' : ''}>
                                {m.title}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setSelection(null);
                          setActiveDrawer('goals');
                        }}
                        className="w-full min-h-[42px] inline-flex items-center justify-center gap-2 rounded-xl bg-[#213629] hover:bg-[#2C4736] text-xs font-semibold text-white cursor-pointer"
                      >
                        <span>Manage Project &amp; Mind Map</span>
                        <ArrowRight className="w-3.5 h-3.5 text-[#E8B86B]" />
                      </button>
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>

            {/* =============================================================== */}
            {/* BOTTOM-RIGHT ZOOM & QUICK-PLANT CONTROLS                        */}
            {/* =============================================================== */}
            <div
              data-garden-hud="true"
              className="fixed right-3 sm:right-5 bottom-22 sm:bottom-6 z-20 flex flex-col items-end gap-2"
            >
              <button
                type="button"
                onClick={() => setQuickPlantMode((prev) => (prev ? null : 'habit'))}
                className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 rounded-2xl bg-[#24412E] hover:bg-[#2E533B] text-[#FBF7EE] text-xs font-semibold shadow-lg border border-white/15 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4 text-[#F8B7C9]" />
                <span>Plant</span>
              </button>

              <div className="flex flex-col rounded-2xl overflow-hidden bg-[#FFFDF8]/92 backdrop-blur-md border border-[#24382A]/14 shadow-md">
                <button
                  type="button"
                  onClick={() => handleZoomBy(1.22)}
                  className="w-10 h-10 flex items-center justify-center text-[#1F3024] hover:bg-[#F5EBF0] transition-colors cursor-pointer"
                  aria-label="Zoom in"
                  title="Zoom in"
                >
                  <Plus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => handleZoomBy(0.82)}
                  className="w-10 h-10 flex items-center justify-center text-[#1F3024] hover:bg-[#F5EBF0] border-t border-[#24382A]/10 transition-colors cursor-pointer"
                  aria-label="Zoom out"
                  title="Zoom out"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={handleResetCamera}
                  className="w-10 h-10 flex items-center justify-center text-[#1F3024] hover:bg-[#F5EBF0] border-t border-[#24382A]/10 transition-colors cursor-pointer"
                  aria-label="Reset garden view"
                  title="Reset view"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Quick In-Garden Plant Popover (Flower Companion or Flowering Goal Tree) */}
            <AnimatePresence>
              {quickPlantMode && (
                <motion.div
                  data-garden-hud="true"
                  initial={{opacity: 0, y: 12, scale: 0.97}}
                  animate={{opacity: 1, y: 0, scale: 1}}
                  exit={{opacity: 0, y: 10, scale: 0.97}}
                  className="fixed bottom-24 right-3 sm:right-20 z-30 w-[min(92vw,360px)] rounded-3xl bg-[#FFFDF8]/98 backdrop-blur-lg border border-[#24382A]/15 shadow-2xl p-4 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <div className="inline-flex p-0.5 rounded-xl bg-[#EFE7DD]">
                      <button
                        type="button"
                        onClick={() => setQuickPlantMode('habit')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          quickPlantMode === 'habit'
                            ? 'bg-[#213629] text-white'
                            : 'text-[#44594B]'
                        }`}
                      >
                        Plant Flower
                      </button>
                      <button
                        type="button"
                        onClick={() => setQuickPlantMode('goal')}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer ${
                          quickPlantMode === 'goal'
                            ? 'bg-[#213629] text-white'
                            : 'text-[#44594B]'
                        }`}
                      >
                        Plant Goal Tree
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setQuickPlantMode(null)}
                      className="p-1 rounded-lg text-[#5E7163] hover:bg-black/5 cursor-pointer"
                      aria-label="Close plant form"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {quickPlantMode === 'goal' ? (
                    <form onSubmit={handleQuickPlantGoal} className="space-y-2.5">
                      <input
                        type="text"
                        value={quickGoalTitle}
                        onChange={(e) => setQuickGoalTitle(e.target.value)}
                        placeholder="e.g., Lose 10kg & Feel Strong in 2027"
                        className="w-full h-10 px-3 rounded-xl bg-white border border-[#24382A]/15 text-sm text-[#1C2C22]"
                        required
                      />
                      <select
                        value={quickGoalCategory}
                        onChange={(e) =>
                          setQuickGoalCategory(e.target.value as GoalCategory)
                        }
                        className="w-full h-10 px-3 rounded-xl bg-white border border-[#24382A]/15 text-xs font-medium text-[#1C2C22]"
                      >
                        {GOAL_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                      <button
                        type="submit"
                        className="w-full min-h-[42px] rounded-xl bg-[#386B46] hover:bg-[#2E5A3A] text-xs font-semibold text-white cursor-pointer"
                      >
                        Plant Flowering Tree in Home Garden
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleQuickPlantHabit} className="space-y-2.5">
                      <input
                        type="text"
                        value={quickHabitName}
                        onChange={(e) => setQuickHabitName(e.target.value)}
                        placeholder="e.g., Do workout every day"
                        className="w-full h-10 px-3 rounded-xl bg-white border border-[#24382A]/15 text-sm text-[#1C2C22]"
                        required
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {FLOWER_PERSONALITIES.map((fp) => (
                          <button
                            key={fp.id}
                            type="button"
                            onClick={() => setQuickHabitPersonality(fp.id)}
                            className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold transition-colors cursor-pointer ${
                              quickHabitPersonality === fp.id
                                ? 'bg-[#213629] text-white'
                                : 'bg-[#F3ECE4] text-[#455A4B] hover:bg-[#E7DDD2]'
                            }`}
                          >
                            {fp.name.split(' ')[1] || fp.name}
                          </button>
                        ))}
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        <select
                          value={quickHabitCategory}
                          onChange={(e) =>
                            setQuickHabitCategory(e.target.value as HabitCategory)
                          }
                          className="h-10 px-2.5 rounded-xl bg-white border border-[#24382A]/15 text-xs font-medium text-[#1C2C22]"
                        >
                          {HABIT_CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                        <select
                          value={quickHabitGoalId}
                          onChange={(e) => setQuickHabitGoalId(e.target.value)}
                          className="h-10 px-2.5 rounded-xl bg-white border border-[#24382A]/15 text-xs font-medium text-[#1C2C22]"
                        >
                          <option value="">Home Courtyard</option>
                          {workspace.goals.map((g) => (
                            <option key={g.id} value={g.id}>
                              {g.title}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="w-full min-h-[42px] rounded-xl bg-[#386B46] hover:bg-[#2E5A3A] text-xs font-semibold text-white cursor-pointer"
                      >
                        Plant Lively Flower
                      </button>
                    </form>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ===================================================================== */}
      {/* FLOATING BOTTOM DOCK                                                  */}
      {/* ===================================================================== */}
      <nav
        data-garden-hud="true"
        aria-label="Garden Workspace Modules"
        className="fixed bottom-3.5 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 p-1.5 rounded-2xl bg-[#1D3024]/92 backdrop-blur-lg border border-white/14 shadow-2xl max-w-[94vw]"
      >
        {(
          [
            {id: 'vision', label: 'Vision', icon: Compass},
            {id: 'goals', label: 'Goals', icon: Target},
            {id: 'planner', label: 'Today', icon: CalendarCheck},
            {id: 'astrology', label: 'Astrology', icon: Moon},
          ] as const
        ).map((item) => {
          const Icon = item.icon;
          const active = activeDrawer === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setMoreMenuOpen(false);
                setActiveDrawer((curr) => (curr === item.id ? null : item.id));
              }}
              className={`relative inline-flex items-center gap-1.5 min-h-[44px] px-3 sm:px-4 rounded-xl text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-[#F3C27A] text-[#18261D] shadow-xs'
                  : 'text-[#E7EFE8]/85 hover:text-white hover:bg-white/10'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span className="hidden xs:inline sm:inline">{item.label}</span>
              {item.id === 'planner' && oneImportantStep && !active && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-[#F7A4BA]"
                  aria-label="One important step pending"
                />
              )}
            </button>
          );
        })}

        <div className="relative">
          <button
            type="button"
            onClick={() => setMoreMenuOpen((v) => !v)}
            className={`inline-flex items-center gap-1.5 min-h-[44px] px-3 sm:px-3.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
              moreMenuOpen ||
              activeDrawer === 'journal' ||
              activeDrawer === 'coach' ||
              activeDrawer === 'settings'
                ? 'bg-white/18 text-white'
                : 'text-[#E7EFE8]/85 hover:text-white hover:bg-white/10'
            }`}
            aria-expanded={moreMenuOpen}
            aria-label="More workspace modules"
          >
            <MoreHorizontal className="w-4 h-4" />
            <span className="hidden sm:inline">More</span>
          </button>

          <AnimatePresence>
            {moreMenuOpen && (
              <motion.div
                initial={{opacity: 0, y: 10, scale: 0.96}}
                animate={{opacity: 1, y: 0, scale: 1}}
                exit={{opacity: 0, y: 8, scale: 0.96}}
                transition={{duration: 0.16}}
                className="absolute bottom-14 right-0 w-56 rounded-2xl bg-[#1A2B21]/96 backdrop-blur-xl border border-white/14 shadow-2xl p-2 text-[#F3EFE6] space-y-1"
              >
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setActiveDrawer('journal');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-white/10 cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-[#E8B86B]" />
                  <span>Reflection Journal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setActiveDrawer('coach');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-white/10 cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-[#F6A5BC]" />
                  <span>AI Life Coach</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMoreMenuOpen(false);
                    setActiveDrawer('settings');
                  }}
                  className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-white/10 cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-300" />
                  <span>Settings &amp; Profile</span>
                </button>

                <div className="pt-1 mt-1 border-t border-white/10 space-y-1">
                  <PWAInstallButton variant="sidebar" />
                  <button
                    type="button"
                    onClick={() => {
                      setMoreMenuOpen(false);
                      onSignOut();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-xs font-semibold text-amber-200/90 hover:bg-white/10 cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                  <p className="px-3 pt-1.5 text-[10px] text-slate-300/65">
                    Powered by North Star IT Solution
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </nav>

      {/* ===================================================================== */}
      {/* SLIDE-OVER MODULE DRAWER                                              */}
      {/* ===================================================================== */}
      <AnimatePresence>
        {activeDrawer && (
          <div className="fixed inset-0 z-50 flex justify-end items-end sm:items-stretch">
            <motion.div
              initial={{opacity: 0}}
              animate={{opacity: 1}}
              exit={{opacity: 0}}
              transition={{duration: 0.2}}
              onClick={() => setActiveDrawer(null)}
              className="fixed inset-0 bg-[#101C15]/52 backdrop-blur-[2px]"
            />

            <motion.aside
              initial={{x: '100%', opacity: 0.7}}
              animate={{x: 0, opacity: 1}}
              exit={{x: '100%', opacity: 0.7}}
              transition={{duration: 0.26, ease: [0.16, 1, 0.3, 1]}}
              className="relative z-10 w-full sm:max-w-[820px] h-[92svh] sm:h-full rounded-t-3xl sm:rounded-none bg-[#F7F3EC] text-[#1C2A21] dark:bg-[#0B1410] dark:text-[#F1F5F1] shadow-2xl border-l border-[#24382A]/12 dark:border-white/10 flex flex-col overflow-hidden"
            >
              <div className="shrink-0 px-5 sm:px-7 py-4 flex items-center justify-between gap-3 bg-[#FBF8F1]/95 dark:bg-[#101D17]/95 backdrop-blur-md border-b border-[#24382A]/10 dark:border-white/10">
                <div className="flex items-center gap-3 min-w-0">
                  <span className="w-9 h-9 rounded-xl bg-[#213629] text-[#F5B9CB] flex items-center justify-center shrink-0">
                    {React.createElement(DRAWER_META[activeDrawer].icon, {
                      className: 'w-4.5 h-4.5',
                    })}
                  </span>
                  <div className="min-w-0">
                    <h2 className="text-sm sm:text-base font-bold tracking-tight truncate">
                      {DRAWER_META[activeDrawer].title}
                    </h2>
                    <p className="text-[11.5px] text-[#556B5C] dark:text-slate-400 truncate">
                      {DRAWER_META[activeDrawer].subtitle}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateWorkspace((prev) => ({
                        ...prev,
                        profile: {
                          ...prev.profile,
                          theme: prev.profile.theme === 'dark' ? 'light' : 'dark',
                        },
                      }))
                    }
                    className="w-9 h-9 rounded-xl flex items-center justify-center text-[#4C6253] dark:text-slate-300 hover:bg-black/5 dark:hover:bg-white/10 cursor-pointer"
                    title="Toggle light and dark theme for panels"
                    aria-label="Toggle panel light and dark theme"
                  >
                    {workspace.profile.theme === 'dark' ? (
                      <Sun className="w-4 h-4 text-amber-400" />
                    ) : (
                      <Moon className="w-4 h-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setActiveDrawer(null)}
                    className="w-9 h-9 rounded-xl flex items-center justify-center bg-[#EBE4D6] dark:bg-white/10 text-[#1F2E24] dark:text-white hover:bg-[#DFD6C4] dark:hover:bg-white/20 cursor-pointer"
                    aria-label="Close panel"
                  >
                    <X className="w-4.5 h-4.5" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-4 sm:px-7 py-6">
                {activeDrawer === 'vision' && (
                  <VisionModule
                    workspace={workspace}
                    onUpdateWorkspace={onUpdateWorkspace}
                    onNavigate={handleModuleNavigate}
                  />
                )}
                {activeDrawer === 'goals' && (
                  <GoalsProjectsModule
                    workspace={workspace}
                    onUpdateWorkspace={onUpdateWorkspace}
                  />
                )}
                {activeDrawer === 'planner' && (
                  <DailyPlannerModule
                    workspace={workspace}
                    onUpdateWorkspace={onUpdateWorkspace}
                  />
                )}
                {activeDrawer === 'astrology' && (
                  <AstrologyModule
                    workspace={workspace}
                    onUpdateWorkspace={onUpdateWorkspace}
                  />
                )}
                {activeDrawer === 'journal' && (
                  <JournalModule
                    workspace={workspace}
                    onUpdateWorkspace={onUpdateWorkspace}
                  />
                )}
                {activeDrawer === 'coach' && (
                  <AICoachModule
                    workspace={workspace}
                    onUpdateWorkspace={onUpdateWorkspace}
                  />
                )}
                {activeDrawer === 'settings' && (
                  <SettingsModule
                    account={account}
                    workspace={workspace}
                    onUpdateWorkspace={onUpdateWorkspace}
                    onSignOut={onSignOut}
                    onDeleteAccount={onDeleteAccount}
                  />
                )}
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
