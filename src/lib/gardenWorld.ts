import type {Goal, GoalCategory, Habit, HabitCategory} from '../types/compass';

export type GardenLandmarkStyle = 'tree' | 'wisteria' | 'magnolia' | 'cottage' | 'greenhouse';
export type GardenAtmosphere = 'golden' | 'morning' | 'moon';
export type FlowerPersonalityId = 'sunflower' | 'tulip' | 'daisy' | 'bluebell' | 'rose' | 'lotus';

export interface GardenStyleOption {
  id: GardenLandmarkStyle;
  label: string;
  tagline: string;
  accent: string;
}

export const GARDEN_STYLE_OPTIONS: GardenStyleOption[] = [
  {
    id: 'tree',
    label: 'Sakura Blossom Tree',
    tagline: 'Pink cherry blossoms drifting in the home breeze',
    accent: '#E88DA3',
  },
  {
    id: 'wisteria',
    label: 'Lavender Wisteria Tree',
    tagline: 'Cascading lilac flower garlands & glowing petals',
    accent: '#A98BD8',
  },
  {
    id: 'magnolia',
    label: 'Golden Magnolia Tree',
    tagline: 'Luminous sunlit cream & apricot tree blossoms',
    accent: '#E9B15E',
  },
  {
    id: 'cottage',
    label: 'Rose Garden Cottage',
    tagline: 'A cozy flower-draped home cottage with warm windows',
    accent: '#C98A4B',
  },
  {
    id: 'greenhouse',
    label: 'Floral Greenhouse',
    tagline: 'Sunlit glass flowerhouse filled with blooming orchids',
    accent: '#5C9EAD',
  },
];

export interface FlowerPersonalityMeta {
  id: FlowerPersonalityId;
  name: string;
  trait: string;
  accent: string;
  waterWhispers: string[];
  idleMood: string;
}

export const FLOWER_PERSONALITIES: FlowerPersonalityMeta[] = [
  {
    id: 'sunflower',
    name: 'Sunny Sunflower',
    trait: 'Cheerful & Radiant',
    accent: '#F5B942',
    idleMood: 'Chasing sunbeams!',
    waterWhispers: [
      'Yay! Sunshine & sweet water!',
      'Beaming bright with you today!',
      'Ooh, I grew an inch taller!',
    ],
  },
  {
    id: 'tulip',
    name: 'Blush Tulip',
    trait: 'Sweet & Dreamy',
    accent: '#F08CA8',
    idleMood: 'Humming softly...',
    waterWhispers: [
      'Aww, thank you for the dew!',
      'My pink petals are dancing!',
      'Feeling cozy & loved today!',
    ],
  },
  {
    id: 'daisy',
    name: 'Bouncy Daisy',
    trait: 'Playful & Witty',
    accent: '#F8D46B',
    idleMood: 'Ready to bounce!',
    waterWhispers: [
      'Woohoo! Splash party!',
      'Another streak day—high five!',
      'Spinning with happy sparkles!',
    ],
  },
  {
    id: 'bluebell',
    name: 'Starry Bellflower',
    trait: 'Calm & Musical',
    accent: '#8FA5EC',
    idleMood: 'Chiming gently...',
    waterWhispers: [
      'Ding-a-ling! Pure magic!',
      'Peaceful drops, glowing bells!',
      'Our rhythm feels so serene!',
    ],
  },
  {
    id: 'rose',
    name: 'Velvet Rose',
    trait: 'Bold & Proud',
    accent: '#E76E7A',
    idleMood: 'Blooming proudly',
    waterWhispers: [
      'Magnificent! Watch me bloom!',
      'Unstoppable grace today!',
      'Shining like a royal rose!',
    ],
  },
  {
    id: 'lotus',
    name: 'Serene Lotus',
    trait: 'Mindful & Wise',
    accent: '#F2A79C',
    idleMood: 'Breathing deeply',
    waterWhispers: [
      'Calm roots, luminous petals.',
      'Gentle consistency wins!',
      'Thank you, kindred gardener!',
    ],
  },
];

export function getFlowerPersonality(id: FlowerPersonalityId): FlowerPersonalityMeta {
  return FLOWER_PERSONALITIES.find((f) => f.id === id) || FLOWER_PERSONALITIES[0];
}

export function inferFlowerPersonality(habit: Pick<Habit, 'name' | 'category'>, index: number): FlowerPersonalityId {
  const lower = habit.name.toLowerCase();
  if (lower.includes('workout') || lower.includes('run') || lower.includes('move') || lower.includes('walk')) {
    return 'sunflower';
  }
  if (lower.includes('read') || lower.includes('study') || lower.includes('learn') || lower.includes('book')) {
    return 'daisy';
  }
  if (lower.includes('gratitude') || lower.includes('journal') || lower.includes('thank') || lower.includes('kind')) {
    return 'tulip';
  }
  if (lower.includes('sleep') || lower.includes('rest') || lower.includes('evening') || lower.includes('night')) {
    return 'bluebell';
  }
  if (lower.includes('meditat') || lower.includes('stillness') || lower.includes('breath') || lower.includes('calm')) {
    return 'lotus';
  }
  if (lower.includes('focus') || lower.includes('deep') || lower.includes('build') || lower.includes('create')) {
    return 'rose';
  }

  const byCat: Partial<Record<HabitCategory, FlowerPersonalityId>> = {
    Movement: 'sunflower',
    Mindfulness: 'lotus',
    Learning: 'daisy',
    Reflection: 'tulip',
    'Sleep & Rest': 'bluebell',
    Focus: 'rose',
  };
  return byCat[habit.category] || FLOWER_PERSONALITIES[index % FLOWER_PERSONALITIES.length].id;
}

export interface GardenPreferences {
  landmarkStyles: Record<string, GardenLandmarkStyle>; // goalId -> style
  habitGoalLinks: Record<string, string>; // habitId -> goalId
  flowerPersonalities: Record<string, FlowerPersonalityId>; // habitId -> flower personality
  showAstrologySky: boolean;
  atmosphere: GardenAtmosphere;
}

const GARDEN_PREFS_PREFIX = 'life_compass_garden_prefs_v3_';

export function loadGardenPreferences(userId: string): GardenPreferences {
  try {
    const raw = localStorage.getItem(`${GARDEN_PREFS_PREFIX}${userId}`);
    if (!raw) {
      return {
        landmarkStyles: {},
        habitGoalLinks: {},
        flowerPersonalities: {},
        showAstrologySky: false,
        atmosphere: 'golden',
      };
    }
    const parsed = JSON.parse(raw) as Partial<GardenPreferences>;
    const atmosphere: GardenAtmosphere =
      parsed.atmosphere === 'morning' || parsed.atmosphere === 'moon' || parsed.atmosphere === 'golden'
        ? parsed.atmosphere
        : 'golden';
    return {
      landmarkStyles:
        parsed.landmarkStyles && typeof parsed.landmarkStyles === 'object'
          ? parsed.landmarkStyles
          : {},
      habitGoalLinks:
        parsed.habitGoalLinks && typeof parsed.habitGoalLinks === 'object'
          ? parsed.habitGoalLinks
          : {},
      flowerPersonalities:
        parsed.flowerPersonalities && typeof parsed.flowerPersonalities === 'object'
          ? parsed.flowerPersonalities
          : {},
      showAstrologySky: atmosphere === 'moon',
      atmosphere,
    };
  } catch {
    return {
      landmarkStyles: {},
      habitGoalLinks: {},
      flowerPersonalities: {},
      showAstrologySky: false,
      atmosphere: 'golden',
    };
  }
}

export function saveGardenPreferences(userId: string, prefs: GardenPreferences): GardenPreferences {
  try {
    localStorage.setItem(`${GARDEN_PREFS_PREFIX}${userId}`, JSON.stringify(prefs));
  } catch {
    // Ignore storage quota errors
  }
  return prefs;
}

/**
 * Most goals grow as lush flowering trees (Sakura, Wisteria, Magnolia), with optional Rose Cottage
 */
export function inferGardenLandmarkStyle(
  goal: Pick<Goal, 'title' | 'category'>,
  index: number
): GardenLandmarkStyle {
  const lower = goal.title.toLowerCase();
  if (lower.includes('house') || lower.includes('home') || lower.includes('studio') || lower.includes('practice')) {
    return 'cottage';
  }
  if (
    lower.includes('weight') ||
    lower.includes('fitness') ||
    lower.includes('health') ||
    lower.includes('energy') ||
    lower.includes('workout')
  ) {
    return 'tree'; // Pink Sakura Blossom Tree
  }
  if (lower.includes('peace') || lower.includes('spirit') || lower.includes('mind') || lower.includes('ship') || lower.includes('product')) {
    return 'wisteria'; // Cascading Lavender Wisteria Tree
  }
  if (lower.includes('finan') || lower.includes('wealth') || lower.includes('save') || lower.includes('career')) {
    return 'magnolia'; // Golden Magnolia Flowering Tree
  }

  // Default predominantly to flowering trees!
  const floweringTreeCycle: GardenLandmarkStyle[] = ['tree', 'magnolia', 'wisteria', 'tree', 'cottage'];
  const byCategory: Partial<Record<GoalCategory, GardenLandmarkStyle>> = {
    'Health & Wellbeing': 'tree',
    Finance: 'magnolia',
    Business: 'cottage',
    Education: 'wisteria',
    'Personal Development': 'tree',
    Career: 'magnolia',
    'Spiritual Growth': 'wisteria',
    Relationships: 'tree',
  };

  return byCategory[goal.category] || floweringTreeCycle[index % floweringTreeCycle.length];
}

export function getGardenGrowthStage(
  progress: number,
  style: GardenLandmarkStyle
): {
  stage: 0 | 1 | 2 | 3;
  label: string;
} {
  const pct = Math.max(0, Math.min(100, progress));
  if (style === 'tree') {
    if (pct < 20) return {stage: 0, label: 'Sakura Seedling'};
    if (pct < 50) return {stage: 1, label: 'Budding Cherry Tree'};
    if (pct < 85) return {stage: 2, label: 'Flowering Sakura'};
    return {stage: 3, label: 'Full Sakura Wonderland'};
  }
  if (style === 'wisteria') {
    if (pct < 20) return {stage: 0, label: 'Wisteria Vine'};
    if (pct < 50) return {stage: 1, label: 'Lilac Buds'};
    if (pct < 85) return {stage: 2, label: 'Cascading Wisteria'};
    return {stage: 3, label: 'Radiant Wisteria Canopy'};
  }
  if (style === 'magnolia') {
    if (pct < 20) return {stage: 0, label: 'Magnolia Sapling'};
    if (pct < 50) return {stage: 1, label: 'Sunlit Blossoms'};
    if (pct < 85) return {stage: 2, label: 'Golden Magnolia'};
    return {stage: 3, label: 'Full Golden Crown'};
  }
  if (style === 'cottage') {
    if (pct < 20) return {stage: 0, label: 'Garden Stone Base'};
    if (pct < 50) return {stage: 1, label: 'Timber & Roses'};
    if (pct < 85) return {stage: 2, label: 'Rose-Draped Cottage'};
    return {stage: 3, label: 'Wonderland Home'};
  }
  if (pct < 20) return {stage: 0, label: 'Prepared Flowerbed'};
  if (pct < 50) return {stage: 1, label: 'Glass Frame Rising'};
  if (pct < 85) return {stage: 2, label: 'Blooming Glasshouse'};
  return {stage: 3, label: 'Orchid Wonderland'};
}

export function getSeedBloomStage(
  streak: number,
  wateredToday: boolean
): {
  stage: 0 | 1 | 2 | 3;
  label: string;
} {
  const effective = wateredToday ? Math.max(streak, 1) : streak;
  if (effective <= 0) return {stage: 0, label: 'Sleepy Seed'};
  if (effective <= 2) return {stage: 1, label: 'Happy Sprout'};
  if (effective <= 6) return {stage: 2, label: 'Dancing Bud'};
  return {stage: 3, label: 'Radiant Bloom'};
}

const GOAL_TO_HABIT_AFFINITY: Record<GoalCategory, HabitCategory[]> = {
  'Health & Wellbeing': ['Movement', 'Sleep & Rest'],
  'Personal Development': ['Learning', 'Focus', 'Reflection'],
  Career: ['Focus', 'Learning'],
  Business: ['Focus', 'Learning'],
  Finance: ['Reflection', 'Focus'],
  Education: ['Learning', 'Focus'],
  Relationships: ['Mindfulness', 'Reflection'],
  'Spiritual Growth': ['Mindfulness', 'Reflection', 'Sleep & Rest'],
};

export function getHabitsForGoalPlot(
  goal: Goal,
  habits: Habit[],
  habitGoalLinks: Record<string, string>
): {linked: Habit[]; suggested: Habit[]} {
  const explicitlyLinked: Habit[] = [];
  const affinityMatched: Habit[] = [];
  const affinities = GOAL_TO_HABIT_AFFINITY[goal.category] || [];

  for (const habit of habits) {
    const explicitGoalId = habitGoalLinks[habit.id];
    if (explicitGoalId === goal.id) {
      explicitlyLinked.push(habit);
    } else if (!explicitGoalId && affinities.includes(habit.category)) {
      affinityMatched.push(habit);
    }
  }

  return {
    linked: explicitlyLinked,
    suggested: affinityMatched,
  };
}

// Logical SVG dimensions for the Home Flower Wonderland Estate
export const GARDEN_WIDTH = 2240;
export const GARDEN_HEIGHT = 1380;

// Home Conservatory & Vision Pavilion perched on the sunlit northern ridge
export const CONSERVATORY_POS = {x: 1120, y: 370};

// 2027 Flower Arch overlooking the eastern hillside
export const HORIZON_ARCH_POS = {x: 1935, y: 555};

// Generously spaced, non-overlapping scenic knolls for Flowering Goal Trees
export const GARDEN_GOAL_SLOTS: Array<{x: number; y: number}> = [
  {x: 415, y: 690},
  {x: 805, y: 585},
  {x: 1455, y: 585},
  {x: 1140, y: 675},
  {x: 1735, y: 695},
  {x: 615, y: 780},
  {x: 1380, y: 775},
  {x: 960, y: 545},
];

// Curving garden walkway Bezier sweeping across the flower valley & pond bridge
export function pointOnGardenPath(tRaw: number): {x: number; y: number} {
  const t = Math.max(0, Math.min(1, tRaw));
  const p0 = {x: 225, y: 975};
  const p1 = {x: 710, y: 985};
  const p2 = {x: 1360, y: 895};
  const p3 = {x: 1925, y: 585};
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

export const GARDEN_PATH_STOP_T = [0.16, 0.34, 0.52, 0.7, 0.85, 0.94];
export const GARDEN_PATH_STOPS: Array<{x: number; y: number}> = GARDEN_PATH_STOP_T.map((t) =>
  pointOnGardenPath(t)
);

// Foreground animated flowerbed terrace slots for Daily Habit Flowers
export const GARDEN_COURTYARD_BEDS: Array<{x: number; y: number}> = [
  {x: 675, y: 1145},
  {x: 970, y: 1126},
  {x: 1270, y: 1126},
  {x: 1565, y: 1145},
  {x: 445, y: 1178},
  {x: 1795, y: 1178},
  {x: 825, y: 1228},
  {x: 1415, y: 1228},
];
