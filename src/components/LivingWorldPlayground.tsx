import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowRight,
  Bus,
  Check,
  CheckCircle2,
  Circle,
  Compass,
  Droplets,
  Flame,
  Flower2,
  Globe,
  Home as HomeIcon,
  Minus,
  Plus,
  RotateCcw,
  Sparkles,
  Sprout,
  Target,
  Trees,
  X,
} from 'lucide-react';
import type {
  Goal,
  GoalCategory,
  Habit,
  HabitCategory,
  NavSection,
  Project,
  Task,
  UserWorkspace,
} from '../types/compass';
import {GOAL_CATEGORIES, HABIT_CATEGORIES} from '../types/compass';
import {computeCurrentSky, formatISODate} from '../lib/astrology';
import {calculateHabitStreak, calculateHabitWeeklyRate, uid} from '../lib/storage';
import {
  BUS_STOP_SLOTS,
  GOAL_LANDMARK_SLOTS,
  HABIT_SEED_SLOTS,
  LANDMARK_KIND_OPTIONS,
  PLAYGROUND_HEIGHT,
  PLAYGROUND_WIDTH,
  getGoalGrowthStage,
  getSeedGrowthStage,
  inferDefaultLandmarkKind,
  loadLandmarkKinds,
  pointOn2027Road,
  saveLandmarkKind,
  type WorldLandmarkKind,
} from '../lib/livingWorld';

interface LivingWorldPlaygroundProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
  onNavigate: (section: NavSection) => void;
}

interface CameraState {
  x: number;
  y: number;
  scale: number;
}

type SelectedEntity =
  | {kind: 'goal'; id: string}
  | {kind: 'habit'; id: string}
  | {kind: 'project'; id: string}
  | {kind: 'step'; id: string}
  | {kind: 'horizon'};

type BuilderMode = 'goal' | 'habit' | 'stop' | null;

interface WorldRipple {
  key: string;
  x: number;
  y: number;
  color: string;
}

const MIN_SCALE = 0.44;
const MAX_SCALE = 2.05;
const DRAG_THRESHOLD_PX = 10;
const TAP_MAX_MS = 450;

const PLAYGROUND_STARS = Array.from({length: 135}, (_, idx) => {
  const seed = (idx + 1) * 7919 + 31337;
  const rx = ((seed * 233280) % 10000) / 10000;
  const ry = ((seed * 1103515245) % 10000) / 10000;
  const x = Math.round((idx * 167 + rx * 210) % PLAYGROUND_WIDTH);
  const y = Math.round(Math.pow(((idx * 89 + ry * 140) % 1000) / 1000, 1.35) * 690);
  const r = idx % 11 === 0 ? 2.1 : idx % 4 === 0 ? 1.45 : 0.95;
  const delay = ((idx * 0.47) % 5.5).toFixed(2);
  const tint = idx % 8 === 0 ? '#BAE6FD' : idx % 13 === 0 ? '#FDE68A' : '#FFFFFF';
  return {id: idx, x, y, r, delay, twinkle: idx % 3 === 0, tint};
});

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function clampCamera(cam: CameraState, vw: number, vh: number): CameraState {
  const scale = clamp(cam.scale, MIN_SCALE, MAX_SCALE);
  const scaledW = PLAYGROUND_WIDTH * scale;
  const scaledH = PLAYGROUND_HEIGHT * scale;
  const padX = Math.max(90, vw * 0.12);
  const padY = Math.max(80, vh * 0.12);

  const x =
    scaledW <= vw ? (vw - scaledW) / 2 : clamp(cam.x, vw - scaledW - padX, padX);
  const y =
    scaledH <= vh ? (vh - scaledH) / 2 : clamp(cam.y, vh - scaledH - padY, padY);

  return {x, y, scale};
}

function computeInitialCamera(vw: number, vh: number): CameraState {
  const scaleForWidth = vw / 1680;
  const scaleForHeight = vh / 940;
  const baseScale = clamp(Math.max(scaleForWidth, scaleForHeight, 0.56), 0.52, 1.02);
  // Center on the heart of the living meadow, road, and discipline garden
  const x = vw / 2 - 1090 * baseScale;
  const y = vh / 2 - 810 * baseScale;
  return clampCamera({x, y, scale: baseScale}, vw, vh);
}

function getLast7DaysISO(now: Date): string[] {
  const days: string[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now);
    d.setDate(now.getDate() - i);
    days.push(formatISODate(d));
  }
  return days;
}

/* ============================================================================
   Illustrated Living Landmarks (SVG) — Grow visibly with real user progress!
   ============================================================================ */

const TreeLandmarkArt: React.FC<{stage: 0 | 1 | 2 | 3}> = ({stage}) => (
  <g>
    {/* Warm earthen mound */}
    <ellipse cx="0" cy="24" rx="44" ry="13" fill="#13332B" stroke="#34D399" strokeOpacity="0.35" strokeWidth="1.2" />
    <ellipse cx="0" cy="22" rx="31" ry="8" fill="#1B4332" />

    {stage === 0 && (
      <g>
        <path d="M 0 20 Q 0 8 0 0" stroke="#86EFAC" strokeWidth="3.5" strokeLinecap="round" fill="none" />
        <path d="M 0 6 C -16 -2, -20 -16, -4 -14 C 0 -10, 0 -2, 0 6 Z" fill="#4ADE80" />
        <path d="M 0 4 C 16 -4, 22 -18, 5 -16 C 0 -11, 0 -3, 0 4 Z" fill="#34D399" />
        <circle cx="0" cy="-18" r="3" fill="#FDE68A" opacity="0.85" />
      </g>
    )}

    {stage === 1 && (
      <g>
        <path d="M 0 21 C -2 4, -2 -18, 0 -34" stroke="#8D6E63" strokeWidth="6" strokeLinecap="round" fill="none" />
        <path d="M -1 -8 L -18 -20 M 0 -16 L 17 -28" stroke="#8D6E63" strokeWidth="3.2" strokeLinecap="round" />
        <circle cx="-18" cy="-26" r="16" fill="#22C55E" opacity="0.88" />
        <circle cx="17" cy="-32" r="17" fill="#34D399" opacity="0.9" />
        <circle cx="0" cy="-42" r="21" fill="#4ADE80" />
      </g>
    )}

    {stage === 2 && (
      <g>
        <path d="M -5 22 Q -2 -10 -4 -36 L 5 -36 Q 3 -10 7 22 Z" fill="#7C5A46" />
        <path d="M -2 -14 L -26 -30 M 2 -20 L 26 -34" stroke="#7C5A46" strokeWidth="4.5" strokeLinecap="round" />
        <circle cx="-28" cy="-36" r="24" fill="#10B981" />
        <circle cx="28" cy="-38" r="24" fill="#059669" />
        <circle cx="-10" cy="-58" r="26" fill="#34D399" />
        <circle cx="14" cy="-56" r="24" fill="#4ADE80" />
        <circle cx="0" cy="-42" r="22" fill="#22C55E" opacity="0.92" />
        <circle cx="-18" cy="-46" r="3" fill="#FDE68A" />
        <circle cx="20" cy="-52" r="2.6" fill="#FDE68A" />
        <circle cx="4" cy="-70" r="2.8" fill="#BAE6FD" />
      </g>
    )}

    {stage === 3 && (
      <g>
        {/* Radiant canopy glow */}
        <circle cx="0" cy="-50" r="56" fill="#F5B971" opacity="0.14" />
        <path d="M -8 22 Q -3 -12 -5 -42 L 6 -42 Q 4 -12 10 22 Z" fill="#8C624A" />
        <path d="M -3 -16 L -32 -36 M 3 -22 L 32 -38" stroke="#8C624A" strokeWidth="5" strokeLinecap="round" />
        <circle cx="-32" cy="-42" r="27" fill="#10B981" />
        <circle cx="32" cy="-42" r="27" fill="#0D9488" />
        <circle cx="-14" cy="-68" r="30" fill="#34D399" />
        <circle cx="16" cy="-66" r="28" fill="#4ADE80" />
        <circle cx="0" cy="-48" r="26" fill="#22C55E" />
        {/* Golden blossoms */}
        <circle cx="-24" cy="-56" r="4.5" fill="#F5B971" />
        <circle cx="22" cy="-54" r="4.2" fill="#FDE68A" />
        <circle cx="0" cy="-76" r="5" fill="#F5B971" />
        <circle cx="-8" cy="-38" r="3.6" fill="#FDE68A" />
        <circle cx="14" cy="-72" r="3.5" fill="#7DD3FC" />
      </g>
    )}
  </g>
);

const HouseLandmarkArt: React.FC<{stage: 0 | 1 | 2 | 3}> = ({stage}) => (
  <g>
    <ellipse cx="0" cy="24" rx="48" ry="13" fill="#17253B" stroke="#F5B971" strokeOpacity="0.35" strokeWidth="1.2" />
    {/* Foundation platform */}
    <rect x="-34" y="12" width="68" height="12" rx="3" fill="#475569" stroke="#94A3B8" strokeWidth="1" />

    {stage === 0 && (
      <g>
        <line x1="-26" y1="12" x2="-26" y2="-16" stroke="#F5B971" strokeWidth="2.5" strokeDasharray="4 3" />
        <line x1="26" y1="12" x2="26" y2="-16" stroke="#F5B971" strokeWidth="2.5" strokeDasharray="4 3" />
        <line x1="-26" y1="-16" x2="0" y2="-32" stroke="#7DD3FC" strokeWidth="2" strokeDasharray="4 3" />
        <line x1="26" y1="-16" x2="0" y2="-32" stroke="#7DD3FC" strokeWidth="2" strokeDasharray="4 3" />
        <circle cx="0" cy="-4" r="5" fill="#F5B971" opacity="0.85" />
      </g>
    )}

    {stage === 1 && (
      <g>
        <rect x="-28" y="-20" width="56" height="32" rx="2" fill="#334155" stroke="#CBD5E1" strokeWidth="1.4" />
        <path d="M -32 -20 L 0 -42 L 32 -20" fill="none" stroke="#F5B971" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="-7" y="-4" width="14" height="16" rx="2" fill="#F5B971" opacity="0.7" />
      </g>
    )}

    {stage >= 2 && (
      <g>
        {stage === 3 && <circle cx="0" cy="-24" r="52" fill="#F5B971" opacity="0.14" />}
        {/* Chimney */}
        <rect x="14" y="-50" width="9" height="20" rx="1.5" fill="#64748B" />
        {stage === 3 && (
          <g opacity="0.75">
            <circle cx="19" cy="-58" r="4" fill="#E2E8F0" />
            <circle cx="24" cy="-68" r="5.5" fill="#BAE6FD" opacity="0.65" />
          </g>
        )}
        {/* Walls */}
        <rect x="-30" y="-24" width="60" height="36" rx="3" fill="#E2E8F0" stroke="#94A3B8" strokeWidth="1.2" />
        {/* Roof */}
        <path d="M -38 -22 L 0 -52 L 38 -22 Z" fill={stage === 3 ? '#D97706' : '#1E3A5F'} stroke="#F5B971" strokeWidth="1.5" strokeLinejoin="round" />
        {/* Warm glowing windows & arched door */}
        <rect x="-21" y="-13" width="12" height="11" rx="2" fill="#FDE68A" />
        <rect x="9" y="-13" width="12" height="11" rx="2" fill="#FDE68A" />
        <path d="M -6 12 L -6 -3 A 6 6 0 0 1 6 -3 L 6 12 Z" fill="#F59E0B" />
        {stage === 3 && (
          <>
            <circle cx="-15" cy="-7" r="10" fill="#FDE68A" opacity="0.22" />
            <circle cx="15" cy="-7" r="10" fill="#FDE68A" opacity="0.22" />
            <circle cx="0" cy="-35" r="4" fill="#7DD3FC" />
          </>
        )}
      </g>
    )}
  </g>
);

const GardenLandmarkArt: React.FC<{stage: 0 | 1 | 2 | 3}> = ({stage}) => (
  <g>
    {/* Terraced garden planter */}
    <ellipse cx="0" cy="22" rx="50" ry="15" fill="#13332B" stroke="#4ADE80" strokeOpacity="0.4" strokeWidth="1.2" />
    <rect x="-38" y="4" width="76" height="16" rx="7" fill="#5C4033" stroke="#A78B71" strokeWidth="1.3" />
    <ellipse cx="0" cy="5" rx="34" ry="7" fill="#3B271E" />

    {stage === 0 && (
      <g>
        <circle cx="-16" cy="4" r="3" fill="#F5B971" />
        <circle cx="0" cy="3" r="3.4" fill="#F5B971" />
        <circle cx="16" cy="4" r="3" fill="#F5B971" />
      </g>
    )}

    {stage >= 1 && (
      <g>
        {[-20, 0, 20].map((gx, i) => (
          <g key={gx} transform={`translate(${gx}, 2)`}>
            <path
              d={`M 0 2 Q 0 -10 ${i === 1 ? 0 : gx > 0 ? 3 : -3} -${stage === 1 ? 14 : stage === 2 ? 24 : 32}`}
              stroke="#4ADE80"
              strokeWidth="2.8"
              strokeLinecap="round"
              fill="none"
            />
            <ellipse cx="-6" cy="-10" rx="6" ry="3" transform="rotate(-25 -6 -10)" fill="#34D399" />
            <ellipse cx="6" cy="-12" rx="6" ry="3" transform="rotate(25 6 -12)" fill="#22C55E" />
            {stage >= 2 && (
              <circle
                cx={i === 1 ? 0 : gx > 0 ? 3 : -3}
                cy={stage === 2 ? -26 : -34}
                r={stage === 3 ? 7.5 : 5.5}
                fill={i === 1 ? '#F5B971' : i === 0 ? '#7DD3FC' : '#F472B6'}
              />
            )}
            {stage === 3 && (
              <circle
                cx={i === 1 ? 0 : gx > 0 ? 3 : -3}
                cy={-34}
                r="2.6"
                fill="#FFFFFF"
              />
            )}
          </g>
        ))}
        {stage === 3 && (
          <path
            d="M -30 4 C -30 -52, 30 -52, 30 4"
            fill="none"
            stroke="#7DD3FC"
            strokeOpacity="0.45"
            strokeWidth="1.6"
            strokeDasharray="4 3"
          />
        )}
      </g>
    )}
  </g>
);

const BusStopLandmarkArt: React.FC<{stage: 0 | 1 | 2 | 3}> = ({stage}) => (
  <g>
    <ellipse cx="0" cy="24" rx="46" ry="12" fill="#0F2544" stroke="#38BDF8" strokeOpacity="0.4" strokeWidth="1.2" />
    {/* Signpost always present */}
    <line x1="22" y1="22" x2="22" y2="-36" stroke="#CBD5E1" strokeWidth="3.2" strokeLinecap="round" />
    <circle cx="22" cy="-42" r="10" fill="#0EA5E9" stroke="#E0F2FE" strokeWidth="1.6" />
    <text x="22" y="-39" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="700" fontFamily="monospace">
      27
    </text>

    {stage >= 1 && (
      <g>
        {/* Bench */}
        <rect x="-26" y="6" width="38" height="5" rx="2" fill="#F5B971" />
        <line x1="-22" y1="11" x2="-22" y2="21" stroke="#94A3B8" strokeWidth="2.5" />
        <line x1="8" y1="11" x2="8" y2="21" stroke="#94A3B8" strokeWidth="2.5" />
      </g>
    )}

    {stage >= 2 && (
      <g>
        {/* Shelter frame & glass roof */}
        <line x1="-30" y1="21" x2="-30" y2="-30" stroke="#94A3B8" strokeWidth="3" />
        <line x1="12" y1="21" x2="12" y2="-30" stroke="#94A3B8" strokeWidth="3" />
        <rect x="-34" y="-36" width="52" height="7" rx="3" fill="#1E3A8A" stroke="#7DD3FC" strokeWidth="1.4" />
        <rect x="-28" y="-29" width="38" height="32" fill="#38BDF8" fillOpacity="0.14" />
        {/* Warm hanging lantern */}
        <circle cx="-9" cy="-22" r="4.5" fill="#FDE68A" />
        <circle cx="-9" cy="-22" r="12" fill="#FDE68A" opacity="0.22" />
      </g>
    )}

    {stage === 3 && (
      <g>
        <circle cx="-9" cy="-22" r="24" fill="#F5B971" opacity="0.16" />
        <path d="M -30 -36 Q -9 -54 14 -36" fill="none" stroke="#F5B971" strokeWidth="2.2" />
        <circle cx="-9" cy="-46" r="4" fill="#F5B971" />
      </g>
    )}
  </g>
);

const ObservatoryLandmarkArt: React.FC<{stage: 0 | 1 | 2 | 3}> = ({stage}) => (
  <g>
    <ellipse cx="0" cy="24" rx="44" ry="12" fill="#1A1538" stroke="#A78BFA" strokeOpacity="0.4" strokeWidth="1.2" />
    <rect x="-26" y="4" width="52" height="18" rx="4" fill="#334155" stroke="#94A3B8" strokeWidth="1.2" />
    {stage >= 1 && (
      <path d="M -24 4 A 24 24 0 0 1 24 4 Z" fill={stage >= 2 ? '#1E293B' : 'none'} stroke="#A78BFA" strokeWidth="2.2" />
    )}
    {stage >= 2 && (
      <>
        <line x1="6" y1="-16" x2="22" y2="-34" stroke="#F5B971" strokeWidth="4" strokeLinecap="round" />
        <circle cx="0" cy="-6" r="5" fill="#7DD3FC" />
      </>
    )}
    {stage === 3 && (
      <path d="M 22 -34 L 56 -72 L 38 -78 Z" fill="#7DD3FC" opacity="0.22" />
    )}
  </g>
);

const HabitSeedPlantArt: React.FC<{stage: 0 | 1 | 2 | 3; wateredToday: boolean}> = ({
  stage,
  wateredToday,
}) => (
  <g>
    {/* Wooden soil planter bed */}
    <ellipse
      cx="0"
      cy="18"
      rx="36"
      ry="11"
      fill={wateredToday ? '#113A34' : '#1A2438'}
      stroke={wateredToday ? '#34D399' : '#7DD3FC'}
      strokeOpacity={wateredToday ? 0.7 : 0.32}
      strokeWidth="1.4"
    />
    <ellipse cx="0" cy="15" rx="26" ry="7" fill="#3B2920" />

    {stage === 0 && (
      <g>
        <ellipse cx="0" cy="13" rx="6" ry="4" fill="#F5B971" />
        <circle cx="0" cy="12" r="2" fill="#FEF3C7" />
      </g>
    )}

    {stage === 1 && (
      <g>
        <path d="M 0 14 Q 0 2 0 -6" stroke="#86EFAC" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M 0 -2 C -12 -8, -14 -18, -2 -14 Z" fill="#4ADE80" />
        <path d="M 0 -4 C 12 -10, 14 -20, 2 -16 Z" fill="#34D399" />
      </g>
    )}

    {stage === 2 && (
      <g>
        <path d="M 0 14 Q -2 -4 0 -24" stroke="#4ADE80" strokeWidth="3.4" strokeLinecap="round" fill="none" />
        <path d="M 0 -4 C -15 -10, -17 -22, -2 -16 Z" fill="#22C55E" />
        <path d="M 0 -10 C 16 -16, 18 -26, 2 -20 Z" fill="#34D399" />
        <circle cx="0" cy="-27" r="6" fill="#F5B971" />
        <circle cx="0" cy="-27" r="2.2" fill="#FFFFFF" />
      </g>
    )}

    {stage === 3 && (
      <g>
        <circle cx="0" cy="-26" r="28" fill="#34D399" opacity="0.16" />
        <path d="M 0 14 Q -2 -8 0 -32" stroke="#4ADE80" strokeWidth="3.8" strokeLinecap="round" fill="none" />
        <path d="M 0 -2 C -18 -8, -20 -22, -2 -15 Z" fill="#10B981" />
        <path d="M 0 -10 C 18 -16, 20 -28, 2 -21 Z" fill="#34D399" />
        <path d="M 0 -18 C -14 -24, -14 -34, -2 -28 Z" fill="#4ADE80" />
        {/* Blooming flower */}
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="0"
            cy="-41"
            rx="4"
            ry="7"
            fill="#F5B971"
            transform={`rotate(${deg} 0 -33)`}
          />
        ))}
        <circle cx="0" cy="-33" r="4.5" fill="#FEF3C7" />
      </g>
    )}

    {/* Soft dewdrop invite when not watered today */}
    {!wateredToday && (
      <g transform="translate(24, -24)">
        <circle cx="0" cy="0" r="11" fill="#0EA5E9" fillOpacity="0.22" stroke="#7DD3FC" strokeWidth="1.2" />
        <path d="M 0 -5 C 3 -1, 4 2, 0 5 C -4 2, -3 -1, 0 -5 Z" fill="#7DD3FC" />
      </g>
    )}
    {wateredToday && (
      <g transform="translate(24, -24)">
        <circle cx="0" cy="0" r="10" fill="#10B981" />
        <path d="M -4 0 L -1 3 L 4.5 -3" fill="none" stroke="#040814" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      </g>
    )}
  </g>
);

export const LivingWorldPlayground: React.FC<LivingWorldPlaygroundProps> = ({
  workspace,
  onUpdateWorkspace,
  onNavigate,
}) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [viewportSize, setViewportSize] = useState({width: 1120, height: 640});
  const [camera, setCamera] = useState<CameraState>({x: -260, y: -220, scale: 0.74});
  const [smoothTransition, setSmoothTransition] = useState(false);
  const [isDraggingUI, setIsDraggingUI] = useState(false);

  const [selected, setSelected] = useState<SelectedEntity | null>(null);
  const [builderMode, setBuilderMode] = useState<BuilderMode>(null);
  const [ripples, setRipples] = useState<WorldRipple[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [landmarkKinds, setLandmarkKinds] = useState<Record<string, WorldLandmarkKind>>(() =>
    loadLandmarkKinds(workspace.userId)
  );

  // Builder form states
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalCategory, setNewGoalCategory] = useState<GoalCategory>('Health & Wellbeing');
  const [newGoalLandmark, setNewGoalLandmark] = useState<WorldLandmarkKind>('tree');
  const [newGoalLinkedHabit, setNewGoalLinkedHabit] = useState('');

  const [newHabitName, setNewHabitName] = useState('');
  const [newHabitCategory, setNewHabitCategory] = useState<HabitCategory>('Movement');

  const [newStopTitle, setNewStopTitle] = useState('');
  const [newStopMilestone, setNewStopMilestone] = useState('');

  // Inline inspector additions
  const [newCriterionText, setNewCriterionText] = useState('');
  const [newMilestoneText, setNewMilestoneText] = useState('');
  const [visionDraft, setVisionDraft] = useState(workspace.vision.visionStatement);

  const now = useMemo(() => new Date(), []);
  const todayISO = formatISODate(now);
  const last7Days = useMemo(() => getLast7DaysISO(now), [todayISO]);
  const sky = useMemo(() => computeCurrentSky(now), [todayISO]);

  // Reload landmark kinds if user switches accounts
  useEffect(() => {
    setLandmarkKinds(loadLandmarkKinds(workspace.userId));
  }, [workspace.userId]);

  useEffect(() => {
    setVisionDraft(workspace.vision.visionStatement);
  }, [workspace.vision.visionStatement]);

  // Gesture refs for 60fps pan & pinch without React lag
  const cameraRef = useRef(camera);
  cameraRef.current = camera;
  const viewportSizeRef = useRef(viewportSize);
  viewportSizeRef.current = viewportSize;

  const activePointersRef = useRef<Map<number, {x: number; y: number}>>(new Map());
  const dragSessionRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    startCamX: number;
    startCamY: number;
    startTime: number;
    moved: boolean;
    targetEntity: SelectedEntity | null;
  } | null>(null);
  const pinchSessionRef = useRef<{
    initialDistance: number;
    initialScale: number;
    worldMidX: number;
    worldMidY: number;
  } | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 2800);
  }, []);

  const triggerRipple = useCallback((x: number, y: number, color: string) => {
    const key = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setRipples((prev) => [...prev.slice(-6), {key, x, y, color}]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.key !== key));
    }, 2400);
  }, []);

  // Measure viewport and initialize camera
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    let initialized = false;

    const updateSize = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width < 40 || rect.height < 40) return;
      setViewportSize({width: rect.width, height: rect.height});
      if (!initialized) {
        initialized = true;
        setCamera(computeInitialCamera(rect.width, rect.height));
      } else {
        setCamera((prev) => clampCamera(prev, rect.width, rect.height));
      }
    };

    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Derived world entities from real workspace data
  const goals = workspace.goals;
  const projects = workspace.projects.filter((p) => p.status !== 'Paused').slice(0, 6);
  const habits = workspace.habits.slice(0, 8);

  const oneStepTask: Task | null =
    workspace.tasks.find((t) => t.isOneStep && !t.completed) ||
    workspace.tasks.find((t) => t.isOneStep) ||
    workspace.tasks.find((t) => t.isTopPriority && !t.completed) ||
    null;

  const isHabitDoneToday = useCallback(
    (habitId: string) =>
      workspace.habitLogs.some((l) => l.habitId === habitId && l.date === todayISO && l.completed),
    [workspace.habitLogs, todayISO]
  );

  const wateredTodayCount = habits.filter((h) => isHabitDoneToday(h.id)).length;
  const avgGoalProgress =
    goals.length > 0
      ? Math.round(goals.reduce((sum, g) => sum + g.progress, 0) / goals.length)
      : 0;

  // Overall journey progress (0..1) positions the traveler avatar along the road to 2027
  const roadProgress = useMemo(() => {
    const habitBoost = habits.length > 0 ? (wateredTodayCount / habits.length) * 0.2 : 0;
    const goalPart = (avgGoalProgress / 100) * 0.72;
    return clamp(0.1 + goalPart + habitBoost, 0.1, 0.92);
  }, [avgGoalProgress, habits.length, wateredTodayCount]);

  const travelerPos = useMemo(() => pointOn2027Road(roadProgress), [roadProgress]);

  // Smooth camera helpers
  const panToWorldPoint = useCallback((wx: number, wy: number, targetScale?: number) => {
    const {width, height} = viewportSizeRef.current;
    const nextScale = targetScale ?? Math.max(cameraRef.current.scale, 0.9);
    const nextCam = clampCamera(
      {
        x: width / 2 - wx * nextScale,
        y: height / 2 - wy * nextScale,
        scale: nextScale,
      },
      width,
      height
    );
    setSmoothTransition(true);
    setCamera(nextCam);
    window.setTimeout(() => setSmoothTransition(false), 380);
  }, []);

  const handleZoomBy = useCallback((factor: number) => {
    const {width, height} = viewportSizeRef.current;
    const cur = cameraRef.current;
    const nextScale = clamp(cur.scale * factor, MIN_SCALE, MAX_SCALE);
    const worldCenterX = (width / 2 - cur.x) / cur.scale;
    const worldCenterY = (height / 2 - cur.y) / cur.scale;
    setSmoothTransition(true);
    setCamera(
      clampCamera(
        {
          x: width / 2 - worldCenterX * nextScale,
          y: height / 2 - worldCenterY * nextScale,
          scale: nextScale,
        },
        width,
        height
      )
    );
    window.setTimeout(() => setSmoothTransition(false), 260);
  }, []);

  const handleResetView = useCallback(() => {
    const {width, height} = viewportSizeRef.current;
    setSmoothTransition(true);
    setCamera(computeInitialCamera(width, height));
    window.setTimeout(() => setSmoothTransition(false), 360);
  }, []);

  // Wheel zoom around cursor
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const localX = e.clientX - rect.left;
      const localY = e.clientY - rect.top;
      const cur = cameraRef.current;
      const zoomFactor = e.deltaY < 0 ? 1.1 : 0.91;
      const nextScale = clamp(cur.scale * zoomFactor, MIN_SCALE, MAX_SCALE);
      const wx = (localX - cur.x) / cur.scale;
      const wy = (localY - cur.y) / cur.scale;
      setSmoothTransition(false);
      setCamera(
        clampCamera(
          {x: localX - wx * nextScale, y: localY - wy * nextScale, scale: nextScale},
          rect.width,
          rect.height
        )
      );
    };
    el.addEventListener('wheel', onWheel, {passive: false});
    return () => el.removeEventListener('wheel', onWheel);
  }, []);

  // Parse data-world-entity attribute from tapped SVG group
  const extractEntityFromTarget = (target: EventTarget | null): SelectedEntity | null => {
    let node = target as Element | null;
    while (node && node !== viewportRef.current) {
      const kind = node.getAttribute?.('data-entity-kind');
      const id = node.getAttribute?.('data-entity-id');
      if (kind === 'horizon') return {kind: 'horizon'};
      if ((kind === 'goal' || kind === 'habit' || kind === 'project' || kind === 'step') && id) {
        return {kind, id};
      }
      node = node.parentElement;
    }
    return null;
  };

  // Pointer handlers (drag vs tap discrimination + 2-finger pinch)
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if ((e.target as HTMLElement)?.closest('[data-world-hud="true"]')) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    activePointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});
    setSmoothTransition(false);

    if (activePointersRef.current.size === 1) {
      const entity = extractEntityFromTarget(e.target);
      dragSessionRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        startCamX: cameraRef.current.x,
        startCamY: cameraRef.current.y,
        startTime: Date.now(),
        moved: false,
        targetEntity: entity,
      };
      pinchSessionRef.current = null;
    } else if (activePointersRef.current.size === 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = viewportRef.current?.getBoundingClientRect();
      if (rect && dist > 8) {
        const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
        const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
        pinchSessionRef.current = {
          initialDistance: dist,
          initialScale: cameraRef.current.scale,
          worldMidX: (midX - cameraRef.current.x) / cameraRef.current.scale,
          worldMidY: (midY - cameraRef.current.y) / cameraRef.current.scale,
        };
      }
      dragSessionRef.current = null;
      setIsDraggingUI(true);
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, {x: e.clientX, y: e.clientY});

    if (activePointersRef.current.size === 2 && pinchSessionRef.current) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const midX = (pts[0].x + pts[1].x) / 2 - rect.left;
      const midY = (pts[0].y + pts[1].y) / 2 - rect.top;
      const ratio = dist / pinchSessionRef.current.initialDistance;
      const nextScale = clamp(
        pinchSessionRef.current.initialScale * ratio,
        MIN_SCALE,
        MAX_SCALE
      );
      setCamera(
        clampCamera(
          {
            x: midX - pinchSessionRef.current.worldMidX * nextScale,
            y: midY - pinchSessionRef.current.worldMidY * nextScale,
            scale: nextScale,
          },
          rect.width,
          rect.height
        )
      );
      return;
    }

    const drag = dragSessionRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const dx = e.clientX - drag.startX;
    const dy = e.clientY - drag.startY;
    if (!drag.moved && Math.hypot(dx, dy) > DRAG_THRESHOLD_PX) {
      drag.moved = true;
      setIsDraggingUI(true);
    }

    if (drag.moved) {
      const {width, height} = viewportSizeRef.current;
      setCamera(
        clampCamera(
          {
            x: drag.startCamX + dx,
            y: drag.startCamY + dy,
            scale: cameraRef.current.scale,
          },
          width,
          height
        )
      );
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    const drag = dragSessionRef.current;

    if (drag && drag.pointerId === e.pointerId) {
      const elapsed = Date.now() - drag.startTime;
      if (!drag.moved && elapsed <= TAP_MAX_MS) {
        if (drag.targetEntity) {
          setBuilderMode(null);
          setSelected(drag.targetEntity);
        } else {
          setSelected(null);
        }
      }
      dragSessionRef.current = null;
    }

    if (activePointersRef.current.size < 2) {
      pinchSessionRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      setIsDraggingUI(false);
    }
  };

  /* ==========================================================================
     Workspace Mutations (Persisted directly to Firestore via onUpdateWorkspace)
     ========================================================================== */

  const toggleHabitToday = (habit: Habit, slotX?: number, slotY?: number) => {
    const alreadyDone = isHabitDoneToday(habit.id);
    onUpdateWorkspace((prev) => {
      const exists = prev.habitLogs.some((l) => l.habitId === habit.id && l.date === todayISO);
      const nextLogs = exists
        ? prev.habitLogs.map((l) =>
            l.habitId === habit.id && l.date === todayISO ? {...l, completed: !l.completed} : l
          )
        : [...prev.habitLogs, {habitId: habit.id, date: todayISO, completed: true}];
      return {...prev, habitLogs: nextLogs};
    });

    if (!alreadyDone) {
      if (slotX !== undefined && slotY !== undefined) {
        triggerRipple(slotX, slotY, '#34D399');
      }
      showToast(`Watered "${habit.name}" — your world grows stronger today!`);
    }
  };

  const updateGoalProgress = (goalId: string, progress: number) => {
    const clamped = Math.max(0, Math.min(100, Math.round(progress)));
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              progress: clamped,
              status: clamped >= 100 ? 'Completed' : clamped > 0 ? 'In Progress' : 'Not Started',
            }
          : g
      ),
    }));
  };

  const toggleGoalCriterion = (goalId: string, criterionId: string) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) => {
        if (g.id !== goalId) return g;
        const nextCriteria = g.successCriteria.map((sc) =>
          sc.id === criterionId ? {...sc, done: !sc.done} : sc
        );
        const doneCount = nextCriteria.filter((c) => c.done).length;
        const computedProgress =
          nextCriteria.length > 0 ? Math.round((doneCount / nextCriteria.length) * 100) : g.progress;
        return {
          ...g,
          successCriteria: nextCriteria,
          progress: computedProgress,
          status:
            computedProgress >= 100
              ? 'Completed'
              : computedProgress > 0
                ? 'In Progress'
                : 'Not Started',
        };
      }),
    }));
  };

  const addGoalCriterion = (goalId: string) => {
    const clean = newCriterionText.trim();
    if (!clean) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      goals: prev.goals.map((g) =>
        g.id === goalId
          ? {
              ...g,
              successCriteria: [...g.successCriteria, {id: uid('sc'), text: clean, done: false}],
            }
          : g
      ),
    }));
    setNewCriterionText('');
  };

  const changeGoalLandmarkKind = (goalId: string, kind: WorldLandmarkKind) => {
    const updated = saveLandmarkKind(workspace.userId, goalId, kind);
    setLandmarkKinds(updated);
    const idx = goals.findIndex((g) => g.id === goalId);
    const slot = GOAL_LANDMARK_SLOTS[Math.max(0, idx) % GOAL_LANDMARK_SLOTS.length];
    triggerRipple(slot.x, slot.y, '#7DD3FC');
  };

  const toggleProjectMilestone = (projectId: string, milestoneId: string, slotX?: number, slotY?: number) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              milestones: p.milestones.map((m) =>
                m.id === milestoneId ? {...m, completed: !m.completed} : m
              ),
            }
          : p
      ),
    }));
    if (slotX !== undefined && slotY !== undefined) {
      triggerRipple(slotX, slotY, '#F5B971');
    }
  };

  const addProjectMilestone = (projectId: string) => {
    const clean = newMilestoneText.trim();
    if (!clean) return;
    onUpdateWorkspace((prev) => ({
      ...prev,
      projects: prev.projects.map((p) =>
        p.id === projectId
          ? {
              ...p,
              milestones: [...p.milestones, {id: uid('ms'), title: clean, completed: false}],
            }
          : p
      ),
    }));
    setNewMilestoneText('');
  };

  const toggleOneStepTask = (task: Task) => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === task.id
          ? {
              ...t,
              completed: !t.completed,
              completedAt: !t.completed ? new Date().toISOString() : undefined,
            }
          : t
      ),
    }));
    if (!task.completed) {
      triggerRipple(travelerPos.x, travelerPos.y, '#F5B971');
      showToast('One Important Step completed! Moving closer to 2027.');
    }
  };

  const handlePlantGoalInWorld = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newGoalTitle.trim();
    if (!title) return;

    const goalId = uid('goal');
    const linkedHabitTitle = newGoalLinkedHabit.trim();
    const nextSlotIdx = goals.length % GOAL_LANDMARK_SLOTS.length;
    const slot = GOAL_LANDMARK_SLOTS[nextSlotIdx];

    const updatedKinds = saveLandmarkKind(workspace.userId, goalId, newGoalLandmark);
    setLandmarkKinds(updatedKinds);

    onUpdateWorkspace((prev) => {
      const nextGoal: Goal = {
        id: goalId,
        title,
        description: `Planted as a ${newGoalLandmark} on my 2027 journey.`,
        category: newGoalCategory,
        horizon: 'Yearly',
        targetDate: '2027-12-31',
        priority: 'High',
        status: 'In Progress',
        progress: 12,
        successCriteria: [
          {id: uid('sc'), text: 'Show up consistently for the first 14 days', done: false},
          {id: uid('sc'), text: 'Reach halfway milestone toward 2027', done: false},
        ],
        createdAt: new Date().toISOString(),
      };

      const nextHabits = linkedHabitTitle
        ? [
            ...prev.habits,
            {
              id: uid('hab'),
              name: linkedHabitTitle,
              category:
                newGoalCategory === 'Health & Wellbeing'
                  ? ('Movement' as const)
                  : newGoalCategory === 'Education'
                    ? ('Learning' as const)
                    : ('Focus' as const),
              targetDaysPerWeek: 6,
              createdAt: new Date().toISOString(),
            },
          ]
        : prev.habits;

      return {
        ...prev,
        goals: [nextGoal, ...prev.goals],
        habits: nextHabits,
      };
    });

    setNewGoalTitle('');
    setNewGoalLinkedHabit('');
    setBuilderMode(null);
    setSelected({kind: 'goal', id: goalId});
    panToWorldPoint(slot.x, slot.y, 0.96);
    triggerRipple(slot.x, slot.y, '#34D399');
    showToast(
      linkedHabitTitle
        ? `Planted "${title}" and seeded "${linkedHabitTitle}" in your world!`
        : `Planted "${title}" in your 2027 world!`
    );
  };

  const handleSeedHabitInWorld = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newHabitName.trim();
    if (!name) return;

    const habitId = uid('hab');
    const slot = HABIT_SEED_SLOTS[habits.length % HABIT_SEED_SLOTS.length];

    onUpdateWorkspace((prev) => ({
      ...prev,
      habits: [
        ...prev.habits,
        {
          id: habitId,
          name,
          category: newHabitCategory,
          targetDaysPerWeek: 7,
          createdAt: new Date().toISOString(),
        },
      ],
    }));

    setNewHabitName('');
    setBuilderMode(null);
    setSelected({kind: 'habit', id: habitId});
    panToWorldPoint(slot.x, slot.y, 1.0);
    triggerRipple(slot.x, slot.y, '#34D399');
    showToast(`Seeded daily discipline "${name}" in your garden!`);
  };

  const handleAddBusStop = (e: React.FormEvent) => {
    e.preventDefault();
    const title = newStopTitle.trim();
    if (!title) return;

    const projectId = uid('proj');
    const slot = BUS_STOP_SLOTS[projects.length % BUS_STOP_SLOTS.length];
    const firstMs = newStopMilestone.trim() || 'First milestone step';

    onUpdateWorkspace((prev) => {
      const nextProj: Project = {
        id: projectId,
        title,
        description: 'Waystation stop along my road to 2027.',
        status: 'Active',
        targetDate: '2027-06-30',
        milestones: [{id: uid('ms'), title: firstMs, completed: false}],
        notes: '',
        createdAt: new Date().toISOString(),
      };
      return {...prev, projects: [nextProj, ...prev.projects]};
    });

    setNewStopTitle('');
    setNewStopMilestone('');
    setBuilderMode(null);
    setSelected({kind: 'project', id: projectId});
    panToWorldPoint(slot.x, slot.y, 0.98);
    triggerRipple(slot.x, slot.y, '#38BDF8');
    showToast(`Built bus stop "${title}" along your 2027 road!`);
  };

  // Resolve currently selected record for floating inspector
  const selectedGoal =
    selected?.kind === 'goal' ? goals.find((g) => g.id === selected.id) || null : null;
  const selectedHabit =
    selected?.kind === 'habit' ? workspace.habits.find((h) => h.id === selected.id) || null : null;
  const selectedProject =
    selected?.kind === 'project'
      ? workspace.projects.find((p) => p.id === selected.id) || null
      : null;

  const skyWarmthOpacity = clamp(
    0.16 + (habits.length > 0 ? (wateredTodayCount / habits.length) * 0.28 : 0.08),
    0.16,
    0.48
  );

  return (
    <div className="relative w-full h-[calc(100vh-11.5rem)] min-h-[540px] max-h-[820px] rounded-2xl overflow-hidden border border-sky-300/20 bg-[#040814] text-white shadow-2xl shadow-slate-950/30 select-none">
      {/* Interactive Pan/Zoom/Pinch Viewport */}
      <div
        ref={viewportRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        style={{touchAction: 'none'}}
        className={`relative w-full h-full overflow-hidden ${
          isDraggingUI ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        <div
          style={{
            width: PLAYGROUND_WIDTH,
            height: PLAYGROUND_HEIGHT,
            transform: `translate3d(${camera.x}px, ${camera.y}px, 0) scale(${camera.scale})`,
            transformOrigin: '0 0',
            transition: smoothTransition
              ? 'transform 340ms cubic-bezier(0.16, 1, 0.3, 1)'
              : 'none',
            willChange: 'transform',
          }}
          className="absolute top-0 left-0"
        >
          <svg
            width={PLAYGROUND_WIDTH}
            height={PLAYGROUND_HEIGHT}
            viewBox={`0 0 ${PLAYGROUND_WIDTH} ${PLAYGROUND_HEIGHT}`}
            className="block"
            role="img"
            aria-label="Your Interactive Living 2027 World Playground"
          >
            <defs>
              {/* Space to Earth atmospheric sky gradient */}
              <linearGradient id="lwSkyGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#030712" />
                <stop offset="32%" stopColor="#07122B" />
                <stop offset="56%" stopColor="#0C244E" />
                <stop offset="72%" stopColor="#164E7A" />
                <stop offset="86%" stopColor="#0D2936" />
                <stop offset="100%" stopColor="#081C21" />
              </linearGradient>

              {/* Glowing blue atmospheric limb separating Earth and space */}
              <radialGradient id="lwAtmosphereHalo" cx="50%" cy="76%" r="58%">
                <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.48" />
                <stop offset="45%" stopColor="#0EA5E9" stopOpacity="0.18" />
                <stop offset="100%" stopColor="#040814" stopOpacity="0" />
              </radialGradient>

              {/* Golden dawn horizon glow that brightens as you water today's habits */}
              <radialGradient id="lwDawnWarmth" cx="84%" cy="54%" r="36%">
                <stop offset="0%" stopColor="#F5B971" stopOpacity={skyWarmthOpacity} />
                <stop offset="55%" stopColor="#F59E0B" stopOpacity={skyWarmthOpacity * 0.38} />
                <stop offset="100%" stopColor="#040814" stopOpacity="0" />
              </radialGradient>

              {/* Emerald-cyan aurora ribbon */}
              <linearGradient id="lwAurora" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stopColor="#34D399" stopOpacity="0" />
                <stop offset="30%" stopColor="#34D399" stopOpacity="0.28" />
                <stop offset="65%" stopColor="#38BDF8" stopOpacity="0.24" />
                <stop offset="100%" stopColor="#A78BFA" stopOpacity="0" />
              </linearGradient>

              {/* Curved Earth hillscape gradient */}
              <linearGradient id="lwMeadowBack" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#133A3A" />
                <stop offset="55%" stopColor="#0E2D30" />
                <stop offset="100%" stopColor="#081C22" />
              </linearGradient>

              <linearGradient id="lwMeadowFront" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#18473F" />
                <stop offset="60%" stopColor="#10322E" />
                <stop offset="100%" stopColor="#091D20" />
              </linearGradient>

              {/* Sunlit winding road to 2027 */}
              <linearGradient id="lwRoadGrad" x1="0" y1="1" x2="1" y2="0">
                <stop offset="0%" stopColor="#F5B971" stopOpacity="0.65" />
                <stop offset="50%" stopColor="#7DD3FC" stopOpacity="0.78" />
                <stop offset="100%" stopColor="#FDE68A" stopOpacity="0.95" />
              </linearGradient>

              <filter id="lwSoftGlow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="8" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            {/* 1. Deep Space-to-Earth Sky */}
            <rect x="0" y="0" width={PLAYGROUND_WIDTH} height={PLAYGROUND_HEIGHT} fill="url(#lwSkyGrad)" />
            <rect x="0" y="0" width={PLAYGROUND_WIDTH} height={PLAYGROUND_HEIGHT} fill="url(#lwAtmosphereHalo)" />
            <rect x="0" y="0" width={PLAYGROUND_WIDTH} height={PLAYGROUND_HEIGHT} fill="url(#lwDawnWarmth)" />

            {/* 2. Starfield */}
            <g>
              {PLAYGROUND_STARS.map((s) => (
                <circle
                  key={s.id}
                  cx={s.x}
                  cy={s.y}
                  r={s.r}
                  fill={s.tint}
                  className={s.twinkle ? 'world-star-twinkle' : undefined}
                  style={s.twinkle ? {animationDelay: `${s.delay}s`} : {opacity: 0.55}}
                />
              ))}
            </g>

            {/* 3. Drifting Aurora Veil */}
            <g className="world-aurora-drift">
              <path
                d="M 140 300 Q 620 180 1120 270 T 2060 220 L 2060 340 Q 1580 390 1120 350 T 140 410 Z"
                fill="url(#lwAurora)"
              />
            </g>

            {/* 4. Moon reflecting today's sky */}
            <g transform="translate(360, 225)">
              <circle cx="0" cy="0" r="46" fill="#7DD3FC" opacity="0.1" />
              <circle cx="0" cy="0" r="24" fill="#E2E8F0" opacity="0.92" />
              <circle cx="9" cy="-4" r="21" fill="#07122B" />
              <text
                x="0"
                y="46"
                textAnchor="middle"
                fill="#94A3B8"
                fontSize="12"
                fontFamily="monospace"
              >
                {sky.moonPhaseName}
              </text>
            </g>

            {/* 5. Curved Blue Atmospheric Rim behind Earth */}
            <path
              d="M -120 820 Q 1100 500 2320 820"
              fill="none"
              stroke="#7DD3FC"
              strokeWidth="8"
              strokeOpacity="0.4"
              filter="url(#lwSoftGlow)"
            />
            <path
              d="M -120 825 Q 1100 505 2320 825"
              fill="none"
              stroke="#E0F2FE"
              strokeWidth="2"
              strokeOpacity="0.7"
            />

            {/* 6. Curved Living Earth Terrain Layers */}
            <path
              d="M -120 830 Q 1100 512 2320 830 L 2320 1400 L -120 1400 Z"
              fill="url(#lwMeadowBack)"
            />
            {/* Secondary sunlit ridge */}
            <path
              d="M -120 960 Q 720 790 1380 865 T 2320 915 L 2320 1400 L -120 1400 Z"
              fill="url(#lwMeadowFront)"
              opacity="0.92"
            />

            {/* Tranquil reflection pond on the left meadow */}
            <ellipse
              cx="340"
              cy="945"
              rx="135"
              ry="34"
              fill="#0C4A6E"
              fillOpacity="0.55"
              stroke="#7DD3FC"
              strokeOpacity="0.28"
              strokeWidth="1.5"
            />
            <ellipse cx="330" cy="942" rx="82" ry="14" fill="#38BDF8" fillOpacity="0.16" />

            {/* Foreground Discipline Garden Terrace */}
            <path
              d="M 355 1120 Q 1080 995 1810 1120 Q 1860 1235 1680 1265 Q 1080 1300 470 1265 Q 305 1235 355 1120 Z"
              fill="#113630"
              fillOpacity="0.78"
              stroke="#34D399"
              strokeOpacity="0.24"
              strokeWidth="2"
              strokeDasharray="8 8"
            />
            <text
              x="1080"
              y="1028"
              textAnchor="middle"
              fill="#A7F3D0"
              fillOpacity="0.75"
              fontSize="13"
              fontWeight="600"
              letterSpacing="2.4"
              fontFamily="monospace"
            >
              DAILY DISCIPLINE GARDEN · WATER YOUR SEEDS EVERY DAY
            </text>

            {/* 7. Delicate root-light lines connecting Habit Seeds to 2027 Goal Landmarks */}
            <g opacity="0.26">
              {habits.map((h, hIdx) => {
                const hSlot = HABIT_SEED_SLOTS[hIdx % HABIT_SEED_SLOTS.length];
                const gSlot =
                  goals.length > 0
                    ? GOAL_LANDMARK_SLOTS[hIdx % Math.min(goals.length, GOAL_LANDMARK_SLOTS.length)]
                    : {x: 1120, y: 650};
                const watered = isHabitDoneToday(h.id);
                return (
                  <path
                    key={`root_${h.id}`}
                    d={`M ${hSlot.x} ${hSlot.y - 12} Q ${(hSlot.x + gSlot.x) / 2} ${(hSlot.y + gSlot.y) / 2 + 40} ${gSlot.x} ${gSlot.y + 22}`}
                    fill="none"
                    stroke={watered ? '#34D399' : '#7DD3FC'}
                    strokeWidth={watered ? 2.2 : 1.3}
                    strokeDasharray={watered ? 'none' : '5 7'}
                  />
                );
              })}
            </g>

            {/* 8. Winding Sunlit Road from TODAY to 2027 HORIZON GATE */}
            <path
              d="M 255 1030 C 660 950, 1180 790, 1895 590"
              fill="none"
              stroke="#081626"
              strokeWidth="42"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M 255 1030 C 660 950, 1180 790, 1895 590"
              fill="none"
              stroke="url(#lwRoadGrad)"
              strokeWidth="22"
              strokeLinecap="round"
              opacity="0.4"
            />
            <path
              d="M 255 1030 C 660 950, 1180 790, 1895 590"
              fill="none"
              stroke="#FEF3C7"
              strokeWidth="2.4"
              strokeDasharray="10 14"
              strokeLinecap="round"
              opacity="0.72"
            />

            {/* Trailhead Sign ("TODAY") */}
            <g transform="translate(235, 1028)">
              <circle cx="0" cy="0" r="14" fill="#F5B971" fillOpacity="0.22" stroke="#F5B971" strokeWidth="1.6" />
              <circle cx="0" cy="0" r="5" fill="#F5B971" />
              <text
                x="0"
                y="34"
                textAnchor="middle"
                fill="#FDE68A"
                fontSize="12"
                fontWeight="700"
                fontFamily="monospace"
                letterSpacing="1.6"
              >
                TODAY
              </text>
            </g>

            {/* 9. THE 2027 HORIZON STAR GATE (Interactive Destination!) */}
            <g
              transform="translate(1905, 575)"
              data-entity-kind="horizon"
              className="cursor-pointer"
            >
              <circle cx="0" cy="-15" r="88" fill="#F5B971" opacity="0.12" />
              <circle
                cx="0"
                cy="-15"
                r="62"
                fill="none"
                stroke="#7DD3FC"
                strokeOpacity="0.35"
                strokeWidth="1.5"
                strokeDasharray="6 6"
                className="world-orbit-ring"
              />
              {/* Twin horizon arch */}
              <path
                d="M -42 28 L -42 -26 A 42 42 0 0 1 42 -26 L 42 28"
                fill="#0A1B3D"
                fillOpacity="0.55"
                stroke="#F5B971"
                strokeWidth="4"
                strokeLinecap="round"
              />
              <path
                d="M -30 28 L -30 -24 A 30 30 0 0 1 30 -24 L 30 28"
                fill="none"
                stroke="#7DD3FC"
                strokeWidth="1.6"
                strokeOpacity="0.7"
              />
              {/* North Star crest */}
              <path
                d="M 0 -84 L 4 -72 L 16 -68 L 4 -64 L 0 -52 L -4 -64 L -16 -68 L -4 -72 Z"
                fill="#FDE68A"
              />
              <text
                x="0"
                y="-14"
                textAnchor="middle"
                fill="#FFFFFF"
                fontSize="22"
                fontWeight="800"
                fontFamily="sans-serif"
              >
                2027
              </text>
              <text
                x="0"
                y="6"
                textAnchor="middle"
                fill="#7DD3FC"
                fontSize="11"
                fontWeight="600"
                fontFamily="monospace"
              >
                {avgGoalProgress}% READY
              </text>
              <rect x="-58" y="34" width="116" height="22" rx="11" fill="#060D1E" fillOpacity="0.88" stroke="#F5B971" strokeOpacity="0.45" />
              <text
                x="0"
                y="49"
                textAnchor="middle"
                fill="#F5B971"
                fontSize="11"
                fontWeight="600"
              >
                2027 Horizon Gate
              </text>
            </g>

            {/* 10. 2027 GOAL LANDMARKS (Trees, Houses, Gardens, Bus Stops, Observatories) */}
            {goals.slice(0, GOAL_LANDMARK_SLOTS.length).map((goal, idx) => {
              const slot = GOAL_LANDMARK_SLOTS[idx];
              const kind = landmarkKinds[goal.id] || inferDefaultLandmarkKind(goal, idx);
              const growth = getGoalGrowthStage(goal.progress, kind);
              const isSelected = selected?.kind === 'goal' && selected.id === goal.id;

              return (
                <g
                  key={goal.id}
                  transform={`translate(${slot.x}, ${slot.y})`}
                  data-entity-kind="goal"
                  data-entity-id={goal.id}
                  className="cursor-pointer"
                >
                  {/* Selection halo */}
                  {isSelected && (
                    <ellipse
                      cx="0"
                      cy="22"
                      rx="62"
                      ry="20"
                      fill="#7DD3FC"
                      fillOpacity="0.16"
                      stroke="#7DD3FC"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                  )}

                  {kind === 'tree' && <TreeLandmarkArt stage={growth.stage} />}
                  {kind === 'house' && <HouseLandmarkArt stage={growth.stage} />}
                  {kind === 'garden' && <GardenLandmarkArt stage={growth.stage} />}
                  {kind === 'bus-stop' && <BusStopLandmarkArt stage={growth.stage} />}
                  {kind === 'observatory' && <ObservatoryLandmarkArt stage={growth.stage} />}

                  {/* Crisp floating label plaque */}
                  <g transform="translate(0, 48)">
                    <rect
                      x="-96"
                      y="-14"
                      width="192"
                      height="40"
                      rx="10"
                      fill="#060D1E"
                      fillOpacity="0.88"
                      stroke={isSelected ? '#7DD3FC' : 'rgba(255,255,255,0.16)'}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />
                    <text
                      x="0"
                      y="2"
                      textAnchor="middle"
                      fill="#FFFFFF"
                      fontSize="12.5"
                      fontWeight="700"
                    >
                      {goal.title.length > 24 ? `${goal.title.slice(0, 23)}…` : goal.title}
                    </text>
                    <text
                      x="0"
                      y="18"
                      textAnchor="middle"
                      fill="#7DD3FC"
                      fontSize="10.5"
                      fontFamily="monospace"
                    >
                      {growth.label} · {goal.progress}%
                    </text>
                  </g>
                </g>
              );
            })}

            {/* Empty-world gentle invitation if user has zero goals */}
            {goals.length === 0 && (
              <g
                transform="translate(1100, 690)"
                className="cursor-pointer"
                onClick={() => setBuilderMode('goal')}
              >
                <circle cx="0" cy="0" r="56" fill="#34D399" fillOpacity="0.1" stroke="#34D399" strokeOpacity="0.55" strokeWidth="1.8" strokeDasharray="6 6" />
                <text x="0" y="-4" textAnchor="middle" fill="#A7F3D0" fontSize="14" fontWeight="700">
                  + Plant Your First 2027 Goal
                </text>
                <text x="0" y="16" textAnchor="middle" fill="#CBD5E1" fontSize="11">
                  Tree, House, Garden, or Bus Stop
                </text>
              </g>
            )}

            {/* 11. PROJECT / MILESTONE BUS STOPS ALONG THE 2027 ROAD */}
            {projects.map((proj, idx) => {
              const slot = BUS_STOP_SLOTS[idx % BUS_STOP_SLOTS.length];
              const doneMs = proj.milestones.filter((m) => m.completed).length;
              const totalMs = proj.milestones.length;
              const pct = totalMs > 0 ? Math.round((doneMs / totalMs) * 100) : 25;
              const stage: 0 | 1 | 2 | 3 =
                pct >= 85 ? 3 : pct >= 50 ? 2 : pct >= 20 ? 1 : 0;
              const isSelected = selected?.kind === 'project' && selected.id === proj.id;

              return (
                <g
                  key={proj.id}
                  transform={`translate(${slot.x}, ${slot.y}) scale(0.88)`}
                  data-entity-kind="project"
                  data-entity-id={proj.id}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <ellipse
                      cx="0"
                      cy="24"
                      rx="58"
                      ry="18"
                      fill="#F5B971"
                      fillOpacity="0.18"
                      stroke="#F5B971"
                      strokeWidth="2"
                      strokeDasharray="6 4"
                    />
                  )}
                  <BusStopLandmarkArt stage={stage} />

                  {/* Milestone lanterns row */}
                  {proj.milestones.slice(0, 5).map((ms, mIdx) => (
                    <circle
                      key={ms.id}
                      cx={-22 + mIdx * 11}
                      cy="-42"
                      r="3.6"
                      fill={ms.completed ? '#F5B971' : '#334155'}
                      stroke={ms.completed ? '#FEF3C7' : '#64748B'}
                      strokeWidth="1"
                    />
                  ))}

                  <g transform="translate(0, 48)">
                    <rect
                      x="-88"
                      y="-13"
                      width="176"
                      height="36"
                      rx="9"
                      fill="#081229"
                      fillOpacity="0.9"
                      stroke={isSelected ? '#F5B971' : 'rgba(125,211,252,0.28)'}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />
                    <text x="0" y="2" textAnchor="middle" fill="#FFFFFF" fontSize="12" fontWeight="700">
                      {proj.title.length > 22 ? `${proj.title.slice(0, 21)}…` : proj.title}
                    </text>
                    <text x="0" y="16" textAnchor="middle" fill="#F5B971" fontSize="10" fontFamily="monospace">
                      Stop {idx + 1} · {doneMs}/{totalMs} milestones
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 12. DAILY HABIT SEEDS (Disciplines You Water Every Day!) */}
            {habits.map((habit, idx) => {
              const slot = HABIT_SEED_SLOTS[idx % HABIT_SEED_SLOTS.length];
              const watered = isHabitDoneToday(habit.id);
              const streak = calculateHabitStreak(habit.id, workspace.habitLogs);
              const growth = getSeedGrowthStage(streak, watered);
              const isSelected = selected?.kind === 'habit' && selected.id === habit.id;

              return (
                <g
                  key={habit.id}
                  transform={`translate(${slot.x}, ${slot.y})`}
                  data-entity-kind="habit"
                  data-entity-id={habit.id}
                  className="cursor-pointer"
                >
                  {isSelected && (
                    <ellipse
                      cx="0"
                      cy="16"
                      rx="48"
                      ry="16"
                      fill="#34D399"
                      fillOpacity="0.18"
                      stroke="#34D399"
                      strokeWidth="2"
                      strokeDasharray="5 4"
                    />
                  )}

                  <HabitSeedPlantArt stage={growth.stage} wateredToday={watered} />

                  <g transform="translate(0, 40)">
                    <rect
                      x="-78"
                      y="-12"
                      width="156"
                      height="34"
                      rx="9"
                      fill="#060D1E"
                      fillOpacity="0.9"
                      stroke={watered ? 'rgba(52,211,153,0.45)' : 'rgba(255,255,255,0.16)'}
                      strokeWidth="1.2"
                    />
                    <text x="0" y="2" textAnchor="middle" fill="#FFFFFF" fontSize="11.5" fontWeight="700">
                      {habit.name.length > 20 ? `${habit.name.slice(0, 19)}…` : habit.name}
                    </text>
                    <text
                      x="0"
                      y="15"
                      textAnchor="middle"
                      fill={watered ? '#34D399' : '#7DD3FC'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {watered ? `Watered · ${streak}d streak` : `Tap to water · ${growth.label}`}
                    </text>
                  </g>
                </g>
              );
            })}

            {/* 13. YOUR TRAVELER AVATAR ON THE 2027 ROAD (+ One Step Lantern) */}
            <g
              transform={`translate(${travelerPos.x}, ${travelerPos.y})`}
              data-entity-kind={oneStepTask ? 'step' : 'horizon'}
              data-entity-id={oneStepTask?.id || 'horizon'}
              className="cursor-pointer"
            >
              <circle cx="0" cy="-16" r="34" fill="#F5B971" opacity="0.18" />
              {/* Traveler figure */}
              <circle cx="0" cy="-34" r="9.5" fill="#F5B971" stroke="#FFFFFF" strokeWidth="1.8" />
              <path
                d="M -11 -4 C -11 -22, 11 -22, 11 -4 L 7 12 L -7 12 Z"
                fill="#0EA5E9"
                stroke="#BAE6FD"
                strokeWidth="1.5"
              />
              {/* Guiding lantern held ahead */}
              <line x1="10" y1="-14" x2="22" y2="-22" stroke="#FDE68A" strokeWidth="2" />
              <circle cx="24" cy="-24" r="5" fill="#FDE68A" />
              <circle cx="24" cy="-24" r="13" fill="#FDE68A" opacity="0.28" />

              <rect
                x="-64"
                y="18"
                width="128"
                height="24"
                rx="12"
                fill="#F5B971"
              />
              <text
                x="0"
                y="34"
                textAnchor="middle"
                fill="#040814"
                fontSize="11"
                fontWeight="800"
              >
                {workspace.profile.displayName.split(' ')[0]} · On the Way
              </text>
            </g>

            {/* 14. Soft Bloom Ripples when watering seeds or building landmarks */}
            {ripples.map((r) => (
              <g key={r.key} transform={`translate(${r.x}, ${r.y})`} pointerEvents="none">
                <circle
                  cx="0"
                  cy="0"
                  r="28"
                  fill="none"
                  stroke={r.color}
                  strokeWidth="3"
                  className="world-bloom-ripple"
                />
                <circle
                  cx="0"
                  cy="0"
                  r="16"
                  fill={r.color}
                  fillOpacity="0.3"
                  className="world-bloom-ripple"
                  style={{animationDelay: '180ms'}}
                />
              </g>
            ))}
          </svg>
        </div>
      </div>

      {/* ====================================================================
          FLOATING HUD OVERLAYS (Minimal, non-blocking, pointer-isolated)
          ==================================================================== */}

      {/* Top-Left World Status Bar */}
      <div
        data-world-hud="true"
        className="absolute top-3.5 left-3.5 z-20 flex flex-wrap items-center gap-2 max-w-[calc(100%-6rem)]"
      >
        <div className="px-3.5 py-2 rounded-xl bg-[#060D1E]/86 backdrop-blur-md border border-white/14 flex items-center gap-3">
          <div>
            <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7DD3FC]">
              {workspace.profile.displayName.split(' ')[0]}’s Living 2027 World
            </p>
            <p className="text-xs text-slate-200 font-medium tabular-nums">
              {goals.length} {goals.length === 1 ? 'landmark' : 'landmarks'} · {wateredTodayCount}/
              {habits.length} seeds watered today
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onNavigate('world')}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#060D1E]/82 hover:bg-[#0B1733] backdrop-blur-md border border-sky-300/20 text-xs font-medium text-[#7DD3FC] transition-colors cursor-pointer"
        >
          <Globe className="w-3.5 h-3.5" />
          <span>Shared Sky</span>
        </button>
      </div>

      {/* Toast Notification */}
      <AnimatePresence>
        {toastMsg && (
          <motion.div
            data-world-hud="true"
            initial={{opacity: 0, y: -10}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -8}}
            className="absolute top-16 sm:top-4 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-xl bg-[#08162F]/95 border border-emerald-400/40 text-xs font-medium text-emerald-100 shadow-lg flex items-center gap-2 whitespace-nowrap max-w-[92%] truncate"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#34D399] shrink-0" />
            <span className="truncate">{toastMsg}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Bottom-Center World Builder Dock */}
      <div
        data-world-hud="true"
        className="absolute bottom-3.5 left-3.5 sm:left-1/2 sm:-translate-x-1/2 z-20 flex items-center gap-1.5 p-1.5 rounded-xl bg-[#060D1E]/90 backdrop-blur-md border border-white/14 shadow-xl"
      >
        <button
          type="button"
          onClick={() => {
            setSelected(null);
            setBuilderMode('goal');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#F5B971] text-[#040814] hover:bg-[#F7C588] text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Trees className="w-3.5 h-3.5" />
          <span>Plant Goal</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelected(null);
            setBuilderMode('habit');
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-400/15 text-emerald-200 hover:bg-emerald-400/25 border border-emerald-400/30 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Sprout className="w-3.5 h-3.5" />
          <span>Seed Habit</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setSelected(null);
            setBuilderMode('stop');
          }}
          className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-sky-400/15 text-sky-200 hover:bg-sky-400/25 border border-sky-400/30 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Bus className="w-3.5 h-3.5" />
          <span>Add Bus Stop</span>
        </button>
      </div>

      {/* Bottom-Right Zoom & Reset Controls */}
      <div
        data-world-hud="true"
        className="absolute bottom-3.5 right-3.5 z-20 flex flex-col gap-1 p-1 rounded-xl bg-[#060D1E]/88 backdrop-blur-md border border-white/14"
      >
        <button
          type="button"
          onClick={() => handleZoomBy(1.22)}
          aria-label="Zoom in"
          className="p-2 rounded-lg text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Plus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={() => handleZoomBy(0.82)}
          aria-label="Zoom out"
          className="p-2 rounded-lg text-slate-200 hover:bg-white/10 transition-colors cursor-pointer"
        >
          <Minus className="w-4 h-4" />
        </button>
        <button
          type="button"
          onClick={handleResetView}
          aria-label="Reset camera"
          title="Reset view"
          className="p-2 rounded-lg text-[#7DD3FC] hover:bg-white/10 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>

      {/* ====================================================================
          FLOATING INSPECTOR SHEET (Tap any Tree, House, Bus Stop, or Seed)
          ==================================================================== */}
      <AnimatePresence>
        {selected && (
          <motion.aside
            data-world-hud="true"
            initial={{opacity: 0, x: 24}}
            animate={{opacity: 1, x: 0}}
            exit={{opacity: 0, x: 24}}
            transition={{duration: 0.18}}
            className="absolute top-3.5 right-3.5 bottom-16 sm:bottom-3.5 z-30 w-[calc(100%-1.75rem)] sm:w-[340px] rounded-2xl bg-[#071127]/95 backdrop-blur-lg border border-sky-300/24 shadow-2xl p-5 overflow-y-auto flex flex-col justify-between"
          >
            <div>
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-white/10">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7DD3FC]">
                    {selected.kind === 'goal' && '2027 Goal Landmark'}
                    {selected.kind === 'habit' && 'Daily Discipline Seed'}
                    {selected.kind === 'project' && '2027 Road Bus Stop'}
                    {selected.kind === 'step' && 'Today’s One Step'}
                    {selected.kind === 'horizon' && '2027 Horizon Gate'}
                  </p>
                  <h3 className="mt-1 font-sans text-lg font-bold text-white leading-snug">
                    {selectedGoal?.title}
                    {selectedHabit?.name}
                    {selectedProject?.title}
                    {selected.kind === 'step' && (oneStepTask?.title || 'Today’s Step')}
                    {selected.kind === 'horizon' && 'Your 2027 North Star'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setSelected(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  aria-label="Close inspector"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* GOAL LANDMARK INSPECTOR */}
              {selectedGoal && (() => {
                const idx = goals.findIndex((g) => g.id === selectedGoal.id);
                const activeKind =
                  landmarkKinds[selectedGoal.id] || inferDefaultLandmarkKind(selectedGoal, idx);
                const growth = getGoalGrowthStage(selectedGoal.progress, activeKind);

                return (
                  <div className="mt-4 space-y-4">
                    <div className="p-3.5 rounded-xl bg-white/[0.04] border border-white/10">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-300 font-medium">{growth.label}</span>
                        <span className="font-mono text-[#F5B971] font-bold tabular-nums">
                          {selectedGoal.progress}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={5}
                        value={selectedGoal.progress}
                        onChange={(e) =>
                          updateGoalProgress(selectedGoal.id, Number(e.target.value))
                        }
                        className="mt-2.5 w-full accent-[#34D399] cursor-pointer"
                      />
                      <p className="mt-1 text-[11px] text-slate-400">
                        Slide or check milestones below to watch this landmark grow live.
                      </p>
                    </div>

                    {/* Choose Landmark Form */}
                    <div>
                      <p className="text-[11px] font-medium text-slate-300 mb-2">
                        Landmark Form in Your World
                      </p>
                      <div className="grid grid-cols-5 gap-1.5">
                        {LANDMARK_KIND_OPTIONS.map((opt) => {
                          const active = activeKind === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => changeGoalLandmarkKind(selectedGoal.id, opt.id)}
                              title={opt.label}
                              className={`py-2 px-1 rounded-lg border text-[10px] font-semibold transition-colors cursor-pointer flex flex-col items-center gap-1 ${
                                active
                                  ? 'bg-[#38BDF8]/20 border-[#7DD3FC] text-white'
                                  : 'bg-white/[0.03] border-white/10 text-slate-400 hover:text-white'
                              }`}
                            >
                              {opt.id === 'tree' && <Trees className="w-3.5 h-3.5" />}
                              {opt.id === 'house' && <HomeIcon className="w-3.5 h-3.5" />}
                              {opt.id === 'garden' && <Flower2 className="w-3.5 h-3.5" />}
                              {opt.id === 'bus-stop' && <Bus className="w-3.5 h-3.5" />}
                              {opt.id === 'observatory' && <Compass className="w-3.5 h-3.5" />}
                              <span>{opt.label.split(' ')[0]}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Milestones / Success Criteria */}
                    <div>
                      <p className="text-[11px] font-medium text-slate-300 mb-2">
                        Growth Milestones
                      </p>
                      <div className="space-y-1.5">
                        {selectedGoal.successCriteria.map((sc) => (
                          <button
                            key={sc.id}
                            type="button"
                            onClick={() => toggleGoalCriterion(selectedGoal.id, sc.id)}
                            className="w-full text-left flex items-start gap-2 p-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.07] transition-colors cursor-pointer"
                          >
                            {sc.done ? (
                              <CheckCircle2 className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" />
                            ) : (
                              <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                            )}
                            <span
                              className={`text-xs leading-snug ${
                                sc.done ? 'line-through text-slate-500' : 'text-slate-200'
                              }`}
                            >
                              {sc.text}
                            </span>
                          </button>
                        ))}
                      </div>
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          addGoalCriterion(selectedGoal.id);
                        }}
                        className="mt-2 flex gap-1.5"
                      >
                        <input
                          type="text"
                          value={newCriterionText}
                          onChange={(e) => setNewCriterionText(e.target.value)}
                          placeholder="Add a milestone..."
                          className="flex-1 px-2.5 py-1.5 text-xs rounded-lg bg-[#040814] border border-white/14 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#7DD3FC]"
                        />
                        <button
                          type="submit"
                          className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold cursor-pointer"
                        >
                          Add
                        </button>
                      </form>
                    </div>

                    {/* Seed a daily habit directly for this goal */}
                    <button
                      type="button"
                      onClick={() => {
                        setNewHabitName(`Daily discipline for ${selectedGoal.title}`);
                        setSelected(null);
                        setBuilderMode('habit');
                      }}
                      className="w-full py-2.5 px-3 rounded-xl bg-emerald-400/15 hover:bg-emerald-400/25 border border-emerald-400/30 text-xs font-semibold text-emerald-200 flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sprout className="w-3.5 h-3.5" />
                      <span>Seed a Daily Habit for This Goal</span>
                    </button>
                  </div>
                );
              })()}

              {/* DAILY HABIT SEED INSPECTOR */}
              {selectedHabit && (() => {
                const idx = habits.findIndex((h) => h.id === selectedHabit.id);
                const slot = HABIT_SEED_SLOTS[Math.max(0, idx) % HABIT_SEED_SLOTS.length];
                const watered = isHabitDoneToday(selectedHabit.id);
                const streak = calculateHabitStreak(selectedHabit.id, workspace.habitLogs);
                const weeklyRate = calculateHabitWeeklyRate([selectedHabit], workspace.habitLogs);
                const growth = getSeedGrowthStage(streak, watered);

                return (
                  <div className="mt-4 space-y-4">
                    <div className="p-4 rounded-xl bg-white/[0.04] border border-emerald-400/20 text-center">
                      <p className="font-mono text-[11px] text-emerald-300 uppercase tracking-wider">
                        {growth.label}
                      </p>
                      <div className="mt-2 flex items-center justify-center gap-4 text-xs text-slate-300 tabular-nums">
                        <span className="inline-flex items-center gap-1">
                          <Flame className="w-3.5 h-3.5 text-[#F5B971]" />
                          {streak}d streak
                        </span>
                        <span>·</span>
                        <span>{weeklyRate}% this week</span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleHabitToday(selectedHabit, slot.x, slot.y)}
                        className={`mt-4 w-full py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                          watered
                            ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40 hover:bg-emerald-500/30'
                            : 'bg-[#34D399] text-[#040814] hover:bg-[#4ADE80]'
                        }`}
                      >
                        {watered ? (
                          <>
                            <Check className="w-4 h-4" />
                            <span>Watered Today (Tap to Undo)</span>
                          </>
                        ) : (
                          <>
                            <Droplets className="w-4 h-4" />
                            <span>Water Seed · Complete Today’s Discipline</span>
                          </>
                        )}
                      </button>
                    </div>

                    {/* 7-Day Watering Rhythm */}
                    <div>
                      <p className="text-[11px] font-medium text-slate-300 mb-2">
                        7-Day Discipline Rhythm
                      </p>
                      <div className="grid grid-cols-7 gap-1.5">
                        {last7Days.map((iso) => {
                          const done = workspace.habitLogs.some(
                            (l) => l.habitId === selectedHabit.id && l.date === iso && l.completed
                          );
                          const dayLabel = new Date(`${iso}T12:00:00`).toLocaleDateString(
                            undefined,
                            {weekday: 'narrow'}
                          );
                          return (
                            <div
                              key={iso}
                              className={`py-2 rounded-lg text-center border text-[10px] font-mono ${
                                done
                                  ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                                  : 'bg-white/[0.03] border-white/10 text-slate-500'
                              }`}
                            >
                              <div>{dayLabel}</div>
                              <div className="mt-0.5">{done ? '●' : '○'}</div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                );
              })()}

              {/* PROJECT BUS STOP INSPECTOR */}
              {selectedProject && (() => {
                const idx = projects.findIndex((p) => p.id === selectedProject.id);
                const slot = BUS_STOP_SLOTS[Math.max(0, idx) % BUS_STOP_SLOTS.length];
                return (
                  <div className="mt-4 space-y-4">
                    <p className="text-xs text-slate-300/85 leading-relaxed">
                      {selectedProject.description || 'Check off each milestone lantern along this stop.'}
                    </p>
                    <div className="space-y-1.5">
                      {selectedProject.milestones.map((ms) => (
                        <button
                          key={ms.id}
                          type="button"
                          onClick={() =>
                            toggleProjectMilestone(selectedProject.id, ms.id, slot.x, slot.y)
                          }
                          className="w-full text-left flex items-start gap-2 p-2.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] transition-colors cursor-pointer"
                        >
                          {ms.completed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#F5B971] shrink-0 mt-0.5" />
                          ) : (
                            <Circle className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <span
                            className={`text-xs ${
                              ms.completed ? 'line-through text-slate-500' : 'text-slate-100'
                            }`}
                          >
                            {ms.title}
                          </span>
                        </button>
                      ))}
                    </div>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        addProjectMilestone(selectedProject.id);
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={newMilestoneText}
                        onChange={(e) => setNewMilestoneText(e.target.value)}
                        placeholder="Add next stop milestone..."
                        className="flex-1 px-2.5 py-2 text-xs rounded-lg bg-[#040814] border border-white/14 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#7DD3FC]"
                      />
                      <button
                        type="submit"
                        className="px-3 py-2 rounded-lg bg-[#F5B971] text-[#040814] text-xs font-semibold cursor-pointer"
                      >
                        Add
                      </button>
                    </form>
                  </div>
                );
              })()}

              {/* ONE IMPORTANT STEP INSPECTOR */}
              {selected.kind === 'step' && oneStepTask && (
                <div className="mt-4 space-y-4">
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Your traveler carries this single lantern forward today. Completing it lights up
                    your path toward 2027.
                  </p>
                  <button
                    type="button"
                    onClick={() => toggleOneStepTask(oneStepTask)}
                    className={`w-full py-3 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer ${
                      oneStepTask.completed
                        ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                        : 'bg-[#F5B971] text-[#040814] hover:bg-[#F7C588]'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>
                      {oneStepTask.completed ? 'Completed Today ✓' : 'Complete Today’s One Step'}
                    </span>
                  </button>
                </div>
              )}

              {/* 2027 HORIZON GATE INSPECTOR */}
              {selected.kind === 'horizon' && (
                <div className="mt-4 space-y-4">
                  <p className="text-xs text-slate-300/85 leading-relaxed">
                    Every tree you grow, bus stop you pass, and daily habit seed you water moves you
                    closer to this horizon.
                  </p>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1.5">
                      My 2027 Vision Statement
                    </label>
                    <textarea
                      rows={3}
                      value={visionDraft}
                      onChange={(e) => setVisionDraft(e.target.value)}
                      className="w-full px-3 py-2 text-xs rounded-xl bg-[#040814] border border-white/14 text-white focus:outline-none focus:border-[#7DD3FC] leading-relaxed"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateWorkspace((prev) => ({
                          ...prev,
                          vision: {...prev.vision, visionStatement: visionDraft.trim()},
                        }));
                        showToast('2027 Vision updated at the Horizon Gate.');
                      }}
                      className="mt-2 px-3.5 py-2 rounded-lg bg-[#F5B971] text-[#040814] text-xs font-semibold cursor-pointer"
                    >
                      Save Vision
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 pt-3 border-t border-white/10 flex items-center justify-between text-[11px]">
              <button
                type="button"
                onClick={() =>
                  onNavigate(
                    selected.kind === 'habit' || selected.kind === 'step'
                      ? 'planner'
                      : selected.kind === 'horizon'
                        ? 'vision'
                        : 'goals'
                  )
                }
                className="inline-flex items-center gap-1 text-[#7DD3FC] hover:text-sky-200 font-medium cursor-pointer"
              >
                <span>Open Full Module</span>
                <ArrowRight className="w-3 h-3" />
              </button>
              <span className="text-slate-500 font-mono">Synced</span>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* ====================================================================
          WORLD BUILDER MODAL (Plant Goal / Seed Habit / Add Bus Stop)
          ==================================================================== */}
      <AnimatePresence>
        {builderMode && (
          <motion.div
            data-world-hud="true"
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            className="absolute inset-0 z-40 bg-[#020510]/72 backdrop-blur-xs flex items-center justify-center p-4"
          >
            <motion.div
              initial={{scale: 0.96, y: 12}}
              animate={{scale: 1, y: 0}}
              exit={{scale: 0.96, y: 8}}
              className="w-full max-w-md rounded-2xl bg-[#081229] border border-sky-300/24 p-6 text-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-2 mb-4">
                <div>
                  <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#7DD3FC]">
                    Build Your 2027 World
                  </p>
                  <h3 className="mt-1 font-sans text-xl font-bold">
                    {builderMode === 'goal' && 'Plant a 2027 Goal Landmark'}
                    {builderMode === 'habit' && 'Seed a Daily Discipline'}
                    {builderMode === 'stop' && 'Build a Road Bus Stop'}
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => setBuilderMode(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {builderMode === 'goal' && (
                <form onSubmit={handlePlantGoalInWorld} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1.5">
                      What 2027 goal are you growing?
                    </label>
                    <input
                      type="text"
                      value={newGoalTitle}
                      onChange={(e) => setNewGoalTitle(e.target.value)}
                      placeholder="e.g., Weight loss in 2027"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#040814] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#7DD3FC]"
                      required
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1.5">
                      Choose what it builds in your world
                    </label>
                    <div className="grid grid-cols-5 gap-1.5">
                      {LANDMARK_KIND_OPTIONS.map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setNewGoalLandmark(opt.id)}
                          className={`py-2.5 px-1 rounded-xl border text-[10px] font-semibold flex flex-col items-center gap-1 cursor-pointer transition-colors ${
                            newGoalLandmark === opt.id
                              ? 'bg-[#38BDF8]/22 border-[#7DD3FC] text-white'
                              : 'bg-[#040814] border-white/12 text-slate-400 hover:text-white'
                          }`}
                        >
                          {opt.id === 'tree' && <Trees className="w-4 h-4" />}
                          {opt.id === 'house' && <HomeIcon className="w-4 h-4" />}
                          {opt.id === 'garden' && <Flower2 className="w-4 h-4" />}
                          {opt.id === 'bus-stop' && <Bus className="w-4 h-4" />}
                          {opt.id === 'observatory' && <Compass className="w-4 h-4" />}
                          <span>{opt.label.split(' ')[0]}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-200 mb-1.5">
                        Life Area
                      </label>
                      <select
                        value={newGoalCategory}
                        onChange={(e) => setNewGoalCategory(e.target.value as GoalCategory)}
                        className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#040814] border border-white/15 text-white focus:outline-none focus:border-[#7DD3FC]"
                      >
                        {GOAL_CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-emerald-300 mb-1.5">
                        Seed Daily Discipline (Optional)
                      </label>
                      <input
                        type="text"
                        value={newGoalLinkedHabit}
                        onChange={(e) => setNewGoalLinkedHabit(e.target.value)}
                        placeholder="e.g., Workout every day"
                        className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#040814] border border-emerald-400/30 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-300"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#F5B971] text-[#040814] hover:bg-[#F7C588] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Target className="w-4 h-4" />
                    <span>Plant in My World</span>
                  </button>
                </form>
              )}

              {builderMode === 'habit' && (
                <form onSubmit={handleSeedHabitInWorld} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1.5">
                      Daily Discipline Seed
                    </label>
                    <input
                      type="text"
                      value={newHabitName}
                      onChange={(e) => setNewHabitName(e.target.value)}
                      placeholder="e.g., Do workout every day (30 min)"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#040814] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1.5">
                      Garden Category
                    </label>
                    <select
                      value={newHabitCategory}
                      onChange={(e) => setNewHabitCategory(e.target.value as HabitCategory)}
                      className="w-full px-3 py-2.5 text-xs rounded-xl bg-[#040814] border border-white/15 text-white focus:outline-none focus:border-emerald-400"
                    >
                      {HABIT_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#34D399] text-[#040814] hover:bg-[#4ADE80] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Sprout className="w-4 h-4" />
                    <span>Plant Seed in Garden</span>
                  </button>
                </form>
              )}

              {builderMode === 'stop' && (
                <form onSubmit={handleAddBusStop} className="space-y-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1.5">
                      Bus Stop / Project Name
                    </label>
                    <input
                      type="text"
                      value={newStopTitle}
                      onChange={(e) => setNewStopTitle(e.target.value)}
                      placeholder="e.g., 12-Week Strength & Cardio Stop"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#040814] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#7DD3FC]"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-200 mb-1.5">
                      First Milestone Lantern
                    </label>
                    <input
                      type="text"
                      value={newStopMilestone}
                      onChange={(e) => setNewStopMilestone(e.target.value)}
                      placeholder="e.g., Complete first 7 workout days"
                      className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#040814] border border-white/15 text-white placeholder:text-slate-500 focus:outline-none focus:border-[#7DD3FC]"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-xl bg-[#7DD3FC] text-[#040814] hover:bg-[#BAE6FD] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Bus className="w-4 h-4" />
                    <span>Build Bus Stop on 2027 Road</span>
                  </button>
                </form>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
