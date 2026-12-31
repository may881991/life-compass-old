import type {Goal, GoalCategory} from '../types/compass';

export type WorldLandmarkKind = 'tree' | 'house' | 'garden' | 'bus-stop' | 'observatory';

export interface LandmarkKindOption {
  id: WorldLandmarkKind;
  label: string;
  tagline: string;
  accent: string;
}

export const LANDMARK_KIND_OPTIONS: LandmarkKindOption[] = [
  {
    id: 'tree',
    label: 'Growing Tree',
    tagline: 'Grows from seed to blooming canopy',
    accent: '#34D399',
  },
  {
    id: 'house',
    label: 'Sanctuary House',
    tagline: 'Builds stone by stone into a warm home',
    accent: '#F5B971',
  },
  {
    id: 'garden',
    label: 'Living Garden',
    tagline: 'Blooms across terraced flower beds',
    accent: '#4ADE80',
  },
  {
    id: 'bus-stop',
    label: 'Bus Stop Station',
    tagline: 'An illuminated stop on the road to 2027',
    accent: '#38BDF8',
  },
  {
    id: 'observatory',
    label: 'Star Observatory',
    tagline: 'A high-altitude dome watching the horizon',
    accent: '#A78BFA',
  },
];

const LANDMARK_PREFS_PREFIX = 'life_compass_world_landmarks_v1_';

export function loadLandmarkKinds(userId: string): Record<string, WorldLandmarkKind> {
  try {
    const raw = localStorage.getItem(`${LANDMARK_PREFS_PREFIX}${userId}`);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, WorldLandmarkKind>) : {};
  } catch {
    return {};
  }
}

export function saveLandmarkKind(
  userId: string,
  goalId: string,
  kind: WorldLandmarkKind
): Record<string, WorldLandmarkKind> {
  const next = {...loadLandmarkKinds(userId), [goalId]: kind};
  try {
    localStorage.setItem(`${LANDMARK_PREFS_PREFIX}${userId}`, JSON.stringify(next));
  } catch {
    // ignore storage errors
  }
  return next;
}

export function inferDefaultLandmarkKind(goal: Pick<Goal, 'title' | 'category'>, index: number): WorldLandmarkKind {
  const lower = goal.title.toLowerCase();
  if (
    lower.includes('weight') ||
    lower.includes('fitness') ||
    lower.includes('workout') ||
    lower.includes('run') ||
    lower.includes('health') ||
    lower.includes('body')
  ) {
    return 'tree';
  }
  if (
    lower.includes('house') ||
    lower.includes('home') ||
    lower.includes('save') ||
    lower.includes('business') ||
    lower.includes('studio') ||
    lower.includes('wealth')
  ) {
    return 'house';
  }
  if (
    lower.includes('garden') ||
    lower.includes('peace') ||
    lower.includes('mind') ||
    lower.includes('habit') ||
    lower.includes('family') ||
    lower.includes('relationship')
  ) {
    return 'garden';
  }
  if (
    lower.includes('travel') ||
    lower.includes('career') ||
    lower.includes('launch') ||
    lower.includes('degree') ||
    lower.includes('move')
  ) {
    return 'bus-stop';
  }

  const byCategory: Partial<Record<GoalCategory, WorldLandmarkKind>> = {
    'Health & Wellbeing': 'tree',
    Finance: 'house',
    Business: 'house',
    Relationships: 'garden',
    'Spiritual Growth': 'observatory',
    Education: 'observatory',
    Career: 'bus-stop',
    'Personal Development': 'tree',
  };

  if (byCategory[goal.category]) return byCategory[goal.category]!;
  const fallback: WorldLandmarkKind[] = ['tree', 'house', 'garden', 'bus-stop', 'observatory'];
  return fallback[index % fallback.length];
}

export function getGoalGrowthStage(progress: number, kind: WorldLandmarkKind): {
  stage: 0 | 1 | 2 | 3;
  label: string;
} {
  const pct = Math.max(0, Math.min(100, progress));
  if (kind === 'tree') {
    if (pct < 20) return {stage: 0, label: 'Planted Seed'};
    if (pct < 50) return {stage: 1, label: 'Young Sapling'};
    if (pct < 85) return {stage: 2, label: 'Strong Canopy'};
    return {stage: 3, label: 'Blossoming Tree'};
  }
  if (kind === 'house') {
    if (pct < 20) return {stage: 0, label: 'Foundation Laid'};
    if (pct < 50) return {stage: 1, label: 'Timber Frame'};
    if (pct < 85) return {stage: 2, label: 'Warm Cottage'};
    return {stage: 3, label: 'Radiant Sanctuary'};
  }
  if (kind === 'garden') {
    if (pct < 20) return {stage: 0, label: 'Prepared Soil'};
    if (pct < 50) return {stage: 1, label: 'First Sprouts'};
    if (pct < 85) return {stage: 2, label: 'Flowering Beds'};
    return {stage: 3, label: 'Full Bloom Garden'};
  }
  if (kind === 'bus-stop') {
    if (pct < 20) return {stage: 0, label: 'Trail Signpost'};
    if (pct < 50) return {stage: 1, label: 'Waystation Bench'};
    if (pct < 85) return {stage: 2, label: 'Lantern Bus Stop'};
    return {stage: 3, label: 'Horizon Express Stop'};
  }
  if (pct < 20) return {stage: 0, label: 'Stone Base'};
  if (pct < 50) return {stage: 1, label: 'Dome Rising'};
  if (pct < 85) return {stage: 2, label: 'Starlit Dome'};
  return {stage: 3, label: 'Horizon Beacon'};
}

export function getSeedGrowthStage(streak: number, completedToday: boolean): {
  stage: 0 | 1 | 2 | 3;
  label: string;
} {
  const effective = completedToday ? Math.max(streak, 1) : streak;
  if (effective <= 0) return {stage: 0, label: 'Resting Seed'};
  if (effective <= 2) return {stage: 1, label: 'Tender Sprout'};
  if (effective <= 6) return {stage: 2, label: 'Growing Stem'};
  return {stage: 3, label: 'Thriving Bloom'};
}

// Logical SVG world dimensions
export const PLAYGROUND_WIDTH = 2200;
export const PLAYGROUND_HEIGHT = 1320;

// Curated scenic slots along the curved upper meadow for 2027 Goal Landmarks
export const GOAL_LANDMARK_SLOTS: Array<{x: number; y: number}> = [
  {x: 690, y: 740},
  {x: 1120, y: 650},
  {x: 1525, y: 660},
  {x: 420, y: 825},
  {x: 910, y: 675},
  {x: 1335, y: 645},
  {x: 1715, y: 720},
  {x: 560, y: 785},
];

// Curated roadside slots directly along the winding path to 2027 for Project Bus Stops
export const BUS_STOP_SLOTS: Array<{x: number; y: number}> = [
  {x: 575, y: 920},
  {x: 960, y: 830},
  {x: 1350, y: 785},
  {x: 1695, y: 715},
  {x: 780, y: 875},
  {x: 1165, y: 800},
];

// Curated foreground garden terrace slots for Daily Habit Seeds
export const HABIT_SEED_SLOTS: Array<{x: number; y: number}> = [
  {x: 660, y: 1110},
  {x: 865, y: 1085},
  {x: 1075, y: 1075},
  {x: 1285, y: 1085},
  {x: 1490, y: 1110},
  {x: 475, y: 1145},
  {x: 1680, y: 1145},
  {x: 970, y: 1170},
];

// Sample points along the winding road from Today (t=0) to 2027 Horizon Gate (t=1)
export function pointOn2027Road(tRaw: number): {x: number; y: number} {
  const t = Math.max(0, Math.min(1, tRaw));
  // Smooth cubic Bezier matching the SVG road path: M 255 1030 C 660 950, 1180 790, 1895 590
  const p0 = {x: 255, y: 1030};
  const p1 = {x: 660, y: 950};
  const p2 = {x: 1180, y: 790};
  const p3 = {x: 1895, y: 590};
  const u = 1 - t;
  const x =
    u * u * u * p0.x +
    3 * u * u * t * p1.x +
    3 * u * t * t * p2.x +
    t * t * t * p3.x;
  const y =
    u * u * u * p0.y +
    3 * u * u * t * p1.y +
    3 * u * t * t * p2.y +
    t * t * t * p3.y;
  return {x, y};
}
