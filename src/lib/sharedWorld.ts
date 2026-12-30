export type AtmosphericChoiceId =
  | 'dawn-ember'
  | 'aurora-veil'
  | 'stratosphere-blue'
  | 'noctilucent-silver'
  | 'starlight-violet';

export interface AtmosphericChoice {
  id: AtmosphericChoiceId;
  label: string;
  poeticHint: string;
  color: string;
  glow: string;
  ring: string;
}

export const ATMOSPHERIC_CHOICES: AtmosphericChoice[] = [
  {
    id: 'dawn-ember',
    label: 'Dawn Ember',
    poeticHint: 'First sunlight along Earth’s curve',
    color: '#F59E0B',
    glow: 'rgba(245, 158, 11, 0.55)',
    ring: '#FDE68A',
  },
  {
    id: 'aurora-veil',
    label: 'Aurora Veil',
    poeticHint: 'Emerald ribbon in the upper sky',
    color: '#34D399',
    glow: 'rgba(52, 211, 153, 0.55)',
    ring: '#A7F3D0',
  },
  {
    id: 'stratosphere-blue',
    label: 'Stratosphere Blue',
    poeticHint: 'Clear thin air above the clouds',
    color: '#38BDF8',
    glow: 'rgba(56, 189, 248, 0.55)',
    ring: '#BAE6FD',
  },
  {
    id: 'noctilucent-silver',
    label: 'Noctilucent Silver',
    poeticHint: 'High ice-clouds catching twilight',
    color: '#E2E8F0',
    glow: 'rgba(226, 232, 240, 0.55)',
    ring: '#FFFFFF',
  },
  {
    id: 'starlight-violet',
    label: 'Starlight Violet',
    poeticHint: 'Stillness at the edge of orbit',
    color: '#A78BFA',
    glow: 'rgba(167, 139, 250, 0.55)',
    ring: '#DDD6FE',
  },
];

export function getAtmosphericChoice(id: string): AtmosphericChoice {
  return (
    ATMOSPHERIC_CHOICES.find((c) => c.id === id) || ATMOSPHERIC_CHOICES[2]
  );
}

export interface WorldSpot {
  id: string;
  name: string;
  altitudeKm: number;
  layer: 'Troposphere Edge' | 'Stratosphere' | 'Mesosphere' | 'Kármán Line' | 'Low Orbit';
  prompt: string;
  description: string;
  x: number; // Logical world coordinates in 2400 x 1500 world
  y: number;
  accent: string;
}

export const WORLD_WIDTH = 2400;
export const WORLD_HEIGHT = 1500;

export const WORLD_SPOTS: WorldSpot[] = [
  {
    id: 'dawn-limb',
    name: 'Dawn Limb',
    altitudeKm: 32,
    layer: 'Troposphere Edge',
    prompt: 'What new beginning are you stepping toward?',
    description: 'Right where the first warm band of sunlight grazes Earth’s curved horizon.',
    x: 1920,
    y: 1110,
    accent: '#F59E0B',
  },
  {
    id: 'cloud-observatory',
    name: 'Cloud Observatory',
    altitudeKm: 44,
    layer: 'Stratosphere',
    prompt: 'What feels clearer from above the noise?',
    description: 'A calm overlook floating above the weather, where patterns finally make sense.',
    x: 560,
    y: 1095,
    accent: '#38BDF8',
  },
  {
    id: 'cobalt-drift',
    name: 'Cobalt Drift',
    altitudeKm: 56,
    layer: 'Stratosphere',
    prompt: 'Leave a steady wish for your next chapter.',
    description: 'Deep sapphire air at the heart of the blue halo wrapping the planet.',
    x: 1210,
    y: 1035,
    accent: '#60A5FA',
  },
  {
    id: 'aurora-ribbon',
    name: 'Aurora Ribbon',
    altitudeKm: 68,
    layer: 'Mesosphere',
    prompt: 'Share something that made you feel alive recently.',
    description: 'Inside the luminous curtains of emerald and cyan light shimmering over the poles.',
    x: 845,
    y: 840,
    accent: '#34D399',
  },
  {
    id: 'twilight-ridge',
    name: 'Twilight Ridge',
    altitudeKm: 74,
    layer: 'Mesosphere',
    prompt: 'What are you gratefully letting go of?',
    description: 'The quiet band where warm sunset meets the velvet stillness of evening.',
    x: 1625,
    y: 875,
    accent: '#FB923C',
  },
  {
    id: 'mesosphere-echo',
    name: 'Noctilucent Shelf',
    altitudeKm: 84,
    layer: 'Mesosphere',
    prompt: 'Leave a kind word for the next traveler who passes.',
    description: 'Delicate electric-silver clouds glowing 84 km above the sleeping earth.',
    x: 410,
    y: 740,
    accent: '#E2E8F0',
  },
  {
    id: 'karman-arch',
    name: 'The Kármán Arch',
    altitudeKm: 100,
    layer: 'Kármán Line',
    prompt: 'Where is your compass pointing this year?',
    description: 'The invisible boundary at 100 km—half sky, half cosmos, shared by everyone passing through.',
    x: 1200,
    y: 670,
    accent: '#38BDF8',
  },
  {
    id: 'north-star-relay',
    name: 'North Star Relay',
    altitudeKm: 114,
    layer: 'Kármán Line',
    prompt: 'Name one promise you intend to keep.',
    description: 'A quiet orbital beacon aligned with true north, holding steady intentions.',
    x: 1995,
    y: 685,
    accent: '#FBBF24',
  },
  {
    id: 'zenith-lanterns',
    name: 'Zenith Lanterns',
    altitudeKm: 126,
    layer: 'Low Orbit',
    prompt: 'Send a small hope out into the quiet.',
    description: 'Drifting pockets of warmth where visitors leave brief lanterns of thought.',
    x: 910,
    y: 465,
    accent: '#A78BFA',
  },
  {
    id: 'moonrise-balcony',
    name: 'Moonrise Balcony',
    altitudeKm: 138,
    layer: 'Low Orbit',
    prompt: 'What are you grateful for tonight?',
    description: 'A silver-lit vantage point facing the waxing crescent above the dark limb.',
    x: 1550,
    y: 455,
    accent: '#E2E8F0',
  },
  {
    id: 'solstice-drift',
    name: 'Solstice Drift',
    altitudeKm: 152,
    layer: 'Low Orbit',
    prompt: 'What does your 2027 self thank you for?',
    description: 'A far-horizon waypoint for long dreams and unhurried becoming.',
    x: 545,
    y: 350,
    accent: '#34D399',
  },
  {
    id: 'quiet-comet',
    name: 'Quiet Comet',
    altitudeKm: 168,
    layer: 'Low Orbit',
    prompt: 'Leave your signature at the outer edge.',
    description: 'A pale streak of dust and starlight at the highest edge of our shared sky.',
    x: 1850,
    y: 310,
    accent: '#A78BFA',
  },
];

export interface SharedWorldMark {
  id: string;
  clientMarkId?: string;
  spotId: string;
  name: string;
  message: string;
  choice: AtmosphericChoiceId;
  createdAt: string;
}

const OWNED_MARKS_KEY = 'life_compass_owned_world_marks_v1';

export function loadOwnedMarkIds(): Set<string> {
  try {
    const raw = localStorage.getItem(OWNED_MARKS_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed.map(String)) : new Set();
  } catch {
    return new Set();
  }
}

export function rememberOwnedMarkId(id: string): void {
  try {
    const set = loadOwnedMarkIds();
    set.add(id);
    const list = Array.from(set).slice(-100);
    localStorage.setItem(OWNED_MARKS_KEY, JSON.stringify(list));
  } catch {
    // ignore storage errors
  }
}

export function formatRelativeMarkTime(iso: string): string {
  const ts = Date.parse(iso);
  if (Number.isNaN(ts)) return 'Recently';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString(undefined, {month: 'short', day: 'numeric'});
}
