import * as Astronomy from 'astronomy-engine';
import type {BirthProfile} from '../types/compass';

export interface ZodiacSignInfo {
  name: string;
  symbol: string;
  element: 'Fire' | 'Earth' | 'Air' | 'Water';
  modality: 'Cardinal' | 'Fixed' | 'Mutable';
  theme: string;
  reflectionStrength: string;
  growthInvitation: string;
}

export const ZODIAC_SIGNS: ZodiacSignInfo[] = [
  {
    name: 'Aries',
    symbol: '♈',
    element: 'Fire',
    modality: 'Cardinal',
    theme: 'Initiative & Directness',
    reflectionStrength: 'Courageous first steps and decisive momentum',
    growthInvitation: 'Pair bold beginnings with patient follow-through',
  },
  {
    name: 'Taurus',
    symbol: '♉',
    element: 'Earth',
    modality: 'Fixed',
    theme: 'Steadiness & Craft',
    reflectionStrength: 'Grounded consistency and sensory presence',
    growthInvitation: 'Stay open to purposeful shifts when routines outgrow you',
  },
  {
    name: 'Gemini',
    symbol: '♊',
    element: 'Air',
    modality: 'Mutable',
    theme: 'Curiosity & Dialogue',
    reflectionStrength: 'Mental agility, learning, and bridging ideas',
    growthInvitation: 'Anchor curiosity into one finished priority at a time',
  },
  {
    name: 'Cancer',
    symbol: '♋',
    element: 'Water',
    modality: 'Cardinal',
    theme: 'Care & Sanctuary',
    reflectionStrength: 'Emotional intuition and protective devotion',
    growthInvitation: 'Honor personal boundaries alongside caring for others',
  },
  {
    name: 'Leo',
    symbol: '♌',
    element: 'Fire',
    modality: 'Fixed',
    theme: 'Expression & Warmth',
    reflectionStrength: 'Wholehearted creativity and generous leadership',
    growthInvitation: 'Let quiet inner approval outweigh external applause',
  },
  {
    name: 'Virgo',
    symbol: '♍',
    element: 'Earth',
    modality: 'Mutable',
    theme: 'Discernment & Refinement',
    reflectionStrength: 'Thoughtful systems, care for details, and practical craft',
    growthInvitation: 'Choose steady progress over exhausting perfectionism',
  },
  {
    name: 'Libra',
    symbol: '♎',
    element: 'Air',
    modality: 'Cardinal',
    theme: 'Harmony & Perspective',
    reflectionStrength: 'Fairness, aesthetic sensitivity, and relational grace',
    growthInvitation: 'Make clear decisions even when trade-offs are imperfect',
  },
  {
    name: 'Scorpio',
    symbol: '♏',
    element: 'Water',
    modality: 'Fixed',
    theme: 'Depth & Renewal',
    reflectionStrength: 'Focused resilience, honesty, and meaningful transformation',
    growthInvitation: 'Release what is complete to create room for renewal',
  },
  {
    name: 'Sagittarius',
    symbol: '♐',
    element: 'Fire',
    modality: 'Mutable',
    theme: 'Horizon & Meaning',
    reflectionStrength: 'Expansive vision, optimism, and philosophical inquiry',
    growthInvitation: 'Translate big inspiration into small daily agreements',
  },
  {
    name: 'Capricorn',
    symbol: '♑',
    element: 'Earth',
    modality: 'Cardinal',
    theme: 'Structure & Stewardship',
    reflectionStrength: 'Long-term discipline, reliability, and architectural planning',
    growthInvitation: 'Balance enduring ambition with genuine rest and play',
  },
  {
    name: 'Aquarius',
    symbol: '♒',
    element: 'Air',
    modality: 'Fixed',
    theme: 'Originality & Systems',
    reflectionStrength: 'Independent thinking and future-minded clarity',
    growthInvitation: 'Stay connected to human warmth while refining big ideas',
  },
  {
    name: 'Pisces',
    symbol: '♓',
    element: 'Water',
    modality: 'Mutable',
    theme: 'Imagination & Compassion',
    reflectionStrength: 'Empathy, artistic vision, and contemplative depth',
    growthInvitation: 'Give creative inspiration a gentle container and schedule',
  },
];

export interface CityLocation {
  city: string;
  country: string;
  latitude: number;
  longitude: number;
  utcOffsetHours: number;
}

export function formatUtcOffset(hours: number): string {
  const sign = hours >= 0 ? '+' : '-';
  const abs = Math.abs(hours);
  const whole = Math.floor(abs);
  const mins = Math.round((abs - whole) * 60);
  return `UTC${sign}${whole}:${String(mins).padStart(2, '0')}`;
}

export const MYANMAR_CITIES: CityLocation[] = [
  {city: 'Yangon', country: 'Myanmar', latitude: 16.8661, longitude: 96.1951, utcOffsetHours: 6.5},
  {city: 'Mandalay', country: 'Myanmar', latitude: 21.9588, longitude: 96.0891, utcOffsetHours: 6.5},
  {city: 'Naypyidaw', country: 'Myanmar', latitude: 19.7633, longitude: 96.0785, utcOffsetHours: 6.5},
  {city: 'Mawlamyine', country: 'Myanmar', latitude: 16.4905, longitude: 97.6283, utcOffsetHours: 6.5},
  {city: 'Bago', country: 'Myanmar', latitude: 17.3352, longitude: 96.4814, utcOffsetHours: 6.5},
  {city: 'Pathein', country: 'Myanmar', latitude: 16.7792, longitude: 94.7321, utcOffsetHours: 6.5},
  {city: 'Taunggyi', country: 'Myanmar', latitude: 20.7892, longitude: 97.0378, utcOffsetHours: 6.5},
  {city: 'Monywa', country: 'Myanmar', latitude: 22.1086, longitude: 95.1358, utcOffsetHours: 6.5},
  {city: 'Meiktila', country: 'Myanmar', latitude: 20.8778, longitude: 95.8584, utcOffsetHours: 6.5},
  {city: 'Sittwe', country: 'Myanmar', latitude: 20.1462, longitude: 92.8984, utcOffsetHours: 6.5},
  {city: 'Myitkyina', country: 'Myanmar', latitude: 25.3833, longitude: 97.4, utcOffsetHours: 6.5},
  {city: 'Pyay', country: 'Myanmar', latitude: 18.8246, longitude: 95.2222, utcOffsetHours: 6.5},
  {city: 'Lashio', country: 'Myanmar', latitude: 22.9359, longitude: 97.7498, utcOffsetHours: 6.5},
  {city: 'Dawei', country: 'Myanmar', latitude: 14.0823, longitude: 98.1915, utcOffsetHours: 6.5},
  {city: 'Myeik', country: 'Myanmar', latitude: 12.4395, longitude: 98.6003, utcOffsetHours: 6.5},
  {city: 'Hpa-An', country: 'Myanmar', latitude: 16.8906, longitude: 97.6334, utcOffsetHours: 6.5},
  {city: 'Magway', country: 'Myanmar', latitude: 20.1496, longitude: 94.9325, utcOffsetHours: 6.5},
  {city: 'Pakokku', country: 'Myanmar', latitude: 21.3349, longitude: 95.0844, utcOffsetHours: 6.5},
  {city: 'Pyin Oo Lwin', country: 'Myanmar', latitude: 22.035, longitude: 96.4568, utcOffsetHours: 6.5},
  {city: 'Bagan (Nyaung-U)', country: 'Myanmar', latitude: 21.1717, longitude: 94.8585, utcOffsetHours: 6.5},
  {city: 'Kalaw', country: 'Myanmar', latitude: 20.6317, longitude: 96.5656, utcOffsetHours: 6.5},
  {city: 'Taungoo', country: 'Myanmar', latitude: 18.9429, longitude: 96.4341, utcOffsetHours: 6.5},
  {city: 'Sagaing', country: 'Myanmar', latitude: 21.8787, longitude: 95.9797, utcOffsetHours: 6.5},
  {city: 'Hakha', country: 'Myanmar', latitude: 22.6445, longitude: 93.6108, utcOffsetHours: 6.5},
  {city: 'Loikaw', country: 'Myanmar', latitude: 19.6742, longitude: 97.2094, utcOffsetHours: 6.5},
  {city: 'Muse', country: 'Myanmar', latitude: 23.9977, longitude: 97.8975, utcOffsetHours: 6.5},
  {city: 'Kengtung', country: 'Myanmar', latitude: 21.2917, longitude: 99.6078, utcOffsetHours: 6.5},
];

export const INTERNATIONAL_CITIES: CityLocation[] = [
  {city: 'New York', country: 'United States', latitude: 40.7128, longitude: -74.006, utcOffsetHours: -5},
  {city: 'Los Angeles', country: 'United States', latitude: 34.0522, longitude: -118.2437, utcOffsetHours: -8},
  {city: 'San Francisco', country: 'United States', latitude: 37.7749, longitude: -122.4194, utcOffsetHours: -8},
  {city: 'Chicago', country: 'United States', latitude: 41.8781, longitude: -87.6298, utcOffsetHours: -6},
  {city: 'Toronto', country: 'Canada', latitude: 43.6532, longitude: -79.3832, utcOffsetHours: -5},
  {city: 'Vancouver', country: 'Canada', latitude: 49.2827, longitude: -123.1207, utcOffsetHours: -8},
  {city: 'Mexico City', country: 'Mexico', latitude: 19.4326, longitude: -99.1332, utcOffsetHours: -6},
  {city: 'São Paulo', country: 'Brazil', latitude: -23.5505, longitude: -46.6333, utcOffsetHours: -3},
  {city: 'Buenos Aires', country: 'Argentina', latitude: -34.6037, longitude: -58.3816, utcOffsetHours: -3},
  {city: 'London', country: 'United Kingdom', latitude: 51.5074, longitude: -0.1278, utcOffsetHours: 0},
  {city: 'Paris', country: 'France', latitude: 48.8566, longitude: 2.3522, utcOffsetHours: 1},
  {city: 'Berlin', country: 'Germany', latitude: 52.52, longitude: 13.405, utcOffsetHours: 1},
  {city: 'Amsterdam', country: 'Netherlands', latitude: 52.3676, longitude: 4.9041, utcOffsetHours: 1},
  {city: 'Zurich', country: 'Switzerland', latitude: 47.3769, longitude: 8.5417, utcOffsetHours: 1},
  {city: 'Madrid', country: 'Spain', latitude: 40.4168, longitude: -3.7038, utcOffsetHours: 1},
  {city: 'Rome', country: 'Italy', latitude: 41.9028, longitude: 12.4964, utcOffsetHours: 1},
  {city: 'Stockholm', country: 'Sweden', latitude: 59.3293, longitude: 18.0686, utcOffsetHours: 1},
  {city: 'Athens', country: 'Greece', latitude: 37.9838, longitude: 23.7275, utcOffsetHours: 2},
  {city: 'Istanbul', country: 'Turkey', latitude: 41.0082, longitude: 28.9784, utcOffsetHours: 3},
  {city: 'Dubai', country: 'UAE', latitude: 25.2048, longitude: 55.2708, utcOffsetHours: 4},
  {city: 'Mumbai', country: 'India', latitude: 19.076, longitude: 72.8777, utcOffsetHours: 5.5},
  {city: 'Bengaluru', country: 'India', latitude: 12.9716, longitude: 77.5946, utcOffsetHours: 5.5},
  {city: 'Bangkok', country: 'Thailand', latitude: 13.7563, longitude: 100.5018, utcOffsetHours: 7},
  {city: 'Ho Chi Minh City', country: 'Vietnam', latitude: 10.8231, longitude: 106.6297, utcOffsetHours: 7},
  {city: 'Singapore', country: 'Singapore', latitude: 1.3521, longitude: 103.8198, utcOffsetHours: 8},
  {city: 'Hong Kong', country: 'China', latitude: 22.3193, longitude: 114.1694, utcOffsetHours: 8},
  {city: 'Taipei', country: 'Taiwan', latitude: 25.033, longitude: 121.5654, utcOffsetHours: 8},
  {city: 'Tokyo', country: 'Japan', latitude: 35.6762, longitude: 139.6503, utcOffsetHours: 9},
  {city: 'Seoul', country: 'South Korea', latitude: 37.5665, longitude: 126.978, utcOffsetHours: 9},
  {city: 'Sydney', country: 'Australia', latitude: -33.8688, longitude: 151.2093, utcOffsetHours: 10},
  {city: 'Melbourne', country: 'Australia', latitude: -37.8136, longitude: 144.9631, utcOffsetHours: 10},
  {city: 'Auckland', country: 'New Zealand', latitude: -36.8509, longitude: 174.7645, utcOffsetHours: 12},
  {city: 'Cape Town', country: 'South Africa', latitude: -33.9249, longitude: 18.4241, utcOffsetHours: 2},
  {city: 'Nairobi', country: 'Kenya', latitude: -1.2921, longitude: 36.8219, utcOffsetHours: 3},
];

export const WORLD_CITIES: CityLocation[] = [...MYANMAR_CITIES, ...INTERNATIONAL_CITIES];

export interface PlanetPlacement {
  body: string;
  glyph: string;
  longitude: number; // 0..360
  sign: ZodiacSignInfo;
  degreeInSign: number; // 0..30
  retrograde: boolean;
  house?: number;
}

export interface PlanetaryAspect {
  bodyA: string;
  bodyB: string;
  aspectName: 'Conjunction' | 'Sextile' | 'Square' | 'Trine' | 'Opposition';
  symbol: string;
  exactAngle: number;
  orb: number;
  tone: 'Harmonious' | 'Dynamic' | 'Focused';
}

export interface NatalChartData {
  utcDate: Date;
  placements: PlanetPlacement[];
  ascendant?: PlanetPlacement;
  sun: PlanetPlacement;
  moon: PlanetPlacement;
  aspects: PlanetaryAspect[];
}

export interface MoonQuarterEvent {
  quarter: 0 | 1 | 2 | 3;
  name: 'New Moon' | 'First Quarter' | 'Full Moon' | 'Last Quarter';
  date: Date;
  dateStr: string;
  sign: ZodiacSignInfo;
  guidance: string;
}

export interface CurrentSkyData {
  date: Date;
  placements: PlanetPlacement[];
  moonPhaseAngle: number; // 0..360
  moonPhaseName: string;
  moonIllumination: number; // 0..100
  moonSign: ZodiacSignInfo;
  sunSign: ZodiacSignInfo;
  activeRetrogrades: PlanetPlacement[];
  upcomingMoonQuarters: MoonQuarterEvent[];
}

export interface RetrogradeWindow {
  body: string;
  glyph: string;
  startDate: string;
  endDate: string;
  startSign: string;
  endSign: string;
  isCurrent: boolean;
  reflectionTheme: string;
}

const PLANETS: Array<{name: string; body: Astronomy.Body; glyph: string}> = [
  {name: 'Sun', body: Astronomy.Body.Sun, glyph: '☉'},
  {name: 'Moon', body: Astronomy.Body.Moon, glyph: '☽'},
  {name: 'Mercury', body: Astronomy.Body.Mercury, glyph: '☿'},
  {name: 'Venus', body: Astronomy.Body.Venus, glyph: '♀'},
  {name: 'Mars', body: Astronomy.Body.Mars, glyph: '♂'},
  {name: 'Jupiter', body: Astronomy.Body.Jupiter, glyph: '♃'},
  {name: 'Saturn', body: Astronomy.Body.Saturn, glyph: '♄'},
  {name: 'Uranus', body: Astronomy.Body.Uranus, glyph: '♅'},
  {name: 'Neptune', body: Astronomy.Body.Neptune, glyph: '♆'},
  {name: 'Pluto', body: Astronomy.Body.Pluto, glyph: '♇'},
];

const RETROGRADE_THEMES: Record<string, string> = {
  Mercury: 'Revisit drafts, clarify agreements, and slow down routine communication.',
  Venus: 'Reflect on personal values, creative aesthetics, and reciprocal relationships.',
  Mars: 'Recalibrate where you spend energy and refine strategy before pushing harder.',
  Jupiter: 'Consolidate inner wisdom and measure growth by depth rather than speed.',
  Saturn: 'Audit long-term commitments, boundaries, and foundational habits.',
};

function normalizeDeg(deg: number): number {
  return ((deg % 360) + 360) % 360;
}

export function getSignFromLongitude(lon: number): {sign: ZodiacSignInfo; degreeInSign: number} {
  const norm = normalizeDeg(lon);
  const idx = Math.floor(norm / 30) % 12;
  return {
    sign: ZODIAC_SIGNS[idx],
    degreeInSign: norm - idx * 30,
  };
}

function getGeocentricEclipticLongitude(body: Astronomy.Body, date: Date): number {
  const time = Astronomy.MakeTime(date);
  if (body === Astronomy.Body.Sun) {
    return normalizeDeg(Astronomy.SunPosition(time).elon);
  }
  if (body === Astronomy.Body.Moon) {
    return normalizeDeg(Astronomy.EclipticGeoMoon(time).lon);
  }
  const vec = Astronomy.GeoVector(body, time, true);
  const ecl = Astronomy.Ecliptic(vec);
  return normalizeDeg(ecl.elon);
}

function isBodyRetrograde(body: Astronomy.Body, date: Date): boolean {
  if (body === Astronomy.Body.Sun || body === Astronomy.Body.Moon) return false;
  const lonNow = getGeocentricEclipticLongitude(body, date);
  const sixHoursLater = new Date(date.getTime() + 6 * 3600 * 1000);
  const lonLater = getGeocentricEclipticLongitude(body, sixHoursLater);
  let delta = lonLater - lonNow;
  if (delta > 180) delta -= 360;
  if (delta < -180) delta += 360;
  return delta < 0;
}

function computeAscendantLongitude(date: Date, latitude: number, longitude: number): number {
  const time = Astronomy.MakeTime(date);
  const gmstHours = Astronomy.SiderealTime(time);
  const lstDeg = normalizeDeg(gmstHours * 15 + longitude);
  const lstRad = (lstDeg * Math.PI) / 180;
  const latRad = (latitude * Math.PI) / 180;
  const epsRad = (23.439291 * Math.PI) / 180;

  const y = -Math.cos(lstRad);
  const x = Math.sin(lstRad) * Math.cos(epsRad) + Math.tan(latRad) * Math.sin(epsRad);
  let ascRad = Math.atan2(y, x);
  if (ascRad < 0) ascRad += 2 * Math.PI;
  return normalizeDeg((ascRad * 180) / Math.PI + 180);
}

function computeAspectsBetween(
  listA: PlanetPlacement[],
  listB: PlanetPlacement[],
  sameList: boolean
): PlanetaryAspect[] {
  const defs: Array<{
    name: PlanetaryAspect['aspectName'];
    angle: number;
    orb: number;
    symbol: string;
    tone: PlanetaryAspect['tone'];
  }> = [
    {name: 'Conjunction', angle: 0, orb: 7, symbol: '☌', tone: 'Focused'},
    {name: 'Sextile', angle: 60, orb: 4.5, symbol: '⚹', tone: 'Harmonious'},
    {name: 'Square', angle: 90, orb: 5.5, symbol: '□', tone: 'Dynamic'},
    {name: 'Trine', angle: 120, orb: 6, symbol: '△', tone: 'Harmonious'},
    {name: 'Opposition', angle: 180, orb: 7, symbol: '☍', tone: 'Dynamic'},
  ];

  const aspects: PlanetaryAspect[] = [];
  for (let i = 0; i < listA.length; i++) {
    const startJ = sameList ? i + 1 : 0;
    for (let j = startJ; j < listB.length; j++) {
      const a = listA[i];
      const b = listB[j];
      let diff = Math.abs(a.longitude - b.longitude);
      if (diff > 180) diff = 360 - diff;

      for (const def of defs) {
        const orb = Math.abs(diff - def.angle);
        if (orb <= def.orb) {
          aspects.push({
            bodyA: a.body,
            bodyB: b.body,
            aspectName: def.name,
            symbol: def.symbol,
            exactAngle: def.angle,
            orb: Number(orb.toFixed(1)),
            tone: def.tone,
          });
          break;
        }
      }
    }
  }
  return aspects.sort((x, y) => x.orb - y.orb);
}

export function birthProfileToUTCDate(birth: BirthProfile): Date {
  const [year, month, day] = (birth.birthDate || '1994-06-15').split('-').map(Number);
  const [hour, minute] = (birth.birthTimeUnknown ? '12:00' : birth.birthTime || '12:00')
    .split(':')
    .map(Number);
  const utcMs =
    Date.UTC(year || 1994, (month || 6) - 1, day || 15, hour || 12, minute || 0) -
    (birth.utcOffsetHours || 0) * 3600 * 1000;
  return new Date(utcMs);
}

export function computeNatalChart(birth: BirthProfile): NatalChartData {
  const utcDate = birthProfileToUTCDate(birth);
  let ascendant: PlanetPlacement | undefined;

  if (!birth.birthTimeUnknown) {
    const ascLon = computeAscendantLongitude(utcDate, birth.latitude, birth.longitude);
    const {sign, degreeInSign} = getSignFromLongitude(ascLon);
    ascendant = {
      body: 'Ascendant',
      glyph: 'ASC',
      longitude: ascLon,
      sign,
      degreeInSign,
      retrograde: false,
      house: 1,
    };
  }

  const ascBaseSignIndex = ascendant ? Math.floor(ascendant.longitude / 30) : undefined;

  const placements: PlanetPlacement[] = PLANETS.map((p) => {
    const lon = getGeocentricEclipticLongitude(p.body, utcDate);
    const {sign, degreeInSign} = getSignFromLongitude(lon);
    const signIndex = Math.floor(lon / 30);
    const house =
      ascBaseSignIndex !== undefined ? ((signIndex - ascBaseSignIndex + 12) % 12) + 1 : undefined;
    return {
      body: p.name,
      glyph: p.glyph,
      longitude: lon,
      sign,
      degreeInSign,
      retrograde: isBodyRetrograde(p.body, utcDate),
      house,
    };
  });

  const sun = placements.find((p) => p.body === 'Sun')!;
  const moon = placements.find((p) => p.body === 'Moon')!;
  const aspects = computeAspectsBetween(placements.slice(0, 7), placements.slice(0, 7), true);

  return {
    utcDate,
    placements,
    ascendant,
    sun,
    moon,
    aspects,
  };
}

function getMoonPhaseName(angle: number): string {
  const a = normalizeDeg(angle);
  if (a < 22.5 || a >= 337.5) return 'New Moon';
  if (a < 67.5) return 'Waxing Crescent';
  if (a < 112.5) return 'First Quarter';
  if (a < 157.5) return 'Waxing Gibbous';
  if (a < 202.5) return 'Full Moon';
  if (a < 247.5) return 'Waning Gibbous';
  if (a < 292.5) return 'Last Quarter';
  return 'Waning Crescent';
}

const QUARTER_NAMES: Record<0 | 1 | 2 | 3, MoonQuarterEvent['name']> = {
  0: 'New Moon',
  1: 'First Quarter',
  2: 'Full Moon',
  3: 'Last Quarter',
};

const QUARTER_GUIDANCE: Record<0 | 1 | 2 | 3, string> = {
  0: 'Set quiet intentions and plant new 30-day goals.',
  1: 'Take decisive action and work through initial friction.',
  2: 'Celebrate clarity, review momentum, and notice what feels complete.',
  3: 'Simplify commitments, declutter tasks, and restore energy.',
};

export function formatISODate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeCurrentSky(now: Date = new Date()): CurrentSkyData {
  const placements: PlanetPlacement[] = PLANETS.map((p) => {
    const lon = getGeocentricEclipticLongitude(p.body, now);
    const {sign, degreeInSign} = getSignFromLongitude(lon);
    return {
      body: p.name,
      glyph: p.glyph,
      longitude: lon,
      sign,
      degreeInSign,
      retrograde: isBodyRetrograde(p.body, now),
    };
  });

  const time = Astronomy.MakeTime(now);
  const moonPhaseAngle = normalizeDeg(Astronomy.MoonPhase(time));
  const illum = Astronomy.Illumination(Astronomy.Body.Moon, time);
  const moonIllumination = Math.round(illum.phase_fraction * 100);
  const moonSign = placements.find((p) => p.body === 'Moon')!.sign;
  const sunSign = placements.find((p) => p.body === 'Sun')!.sign;
  const activeRetrogrades = placements.filter((p) => p.retrograde);

  const upcomingMoonQuarters: MoonQuarterEvent[] = [];
  let mq = Astronomy.SearchMoonQuarter(now);
  for (let i = 0; i < 8; i++) {
    const qDate = mq.time.date;
    const moonLonAtQ = getGeocentricEclipticLongitude(Astronomy.Body.Moon, qDate);
    const {sign} = getSignFromLongitude(moonLonAtQ);
    const q = mq.quarter as 0 | 1 | 2 | 3;
    upcomingMoonQuarters.push({
      quarter: q,
      name: QUARTER_NAMES[q],
      date: qDate,
      dateStr: formatISODate(qDate),
      sign,
      guidance: QUARTER_GUIDANCE[q],
    });
    mq = Astronomy.NextMoonQuarter(mq);
  }

  return {
    date: now,
    placements,
    moonPhaseAngle,
    moonPhaseName: getMoonPhaseName(moonPhaseAngle),
    moonIllumination,
    moonSign,
    sunSign,
    activeRetrogrades,
    upcomingMoonQuarters,
  };
}

export function computeTransitAspects(natal: NatalChartData, sky: CurrentSkyData): PlanetaryAspect[] {
  // Compare transiting Sun..Saturn against natal Sun..Saturn
  return computeAspectsBetween(sky.placements.slice(0, 7), natal.placements.slice(0, 7), false).slice(0, 8);
}

export function computeRetrogradeCalendar(referenceDate: Date = new Date()): RetrogradeWindow[] {
  const tracked: Array<{name: string; body: Astronomy.Body; glyph: string}> = [
    {name: 'Mercury', body: Astronomy.Body.Mercury, glyph: '☿'},
    {name: 'Venus', body: Astronomy.Body.Venus, glyph: '♀'},
    {name: 'Mars', body: Astronomy.Body.Mars, glyph: '♂'},
    {name: 'Jupiter', body: Astronomy.Body.Jupiter, glyph: '♃'},
    {name: 'Saturn', body: Astronomy.Body.Saturn, glyph: '♄'},
  ];

  const windows: RetrogradeWindow[] = [];
  const startMs = referenceDate.getTime() - 14 * 86400000;
  const totalDays = 380;
  const stepDays = 2;

  for (const p of tracked) {
    let inRx = false;
    let rxStart: Date | null = null;
    let rxStartSign = '';

    for (let d = 0; d <= totalDays; d += stepDays) {
      const sample = new Date(startMs + d * 86400000);
      const rx = isBodyRetrograde(p.body, sample);
      if (rx && !inRx) {
        inRx = true;
        rxStart = sample;
        rxStartSign = getSignFromLongitude(getGeocentricEclipticLongitude(p.body, sample)).sign.name;
      } else if (!rx && inRx && rxStart) {
        inRx = false;
        const rxEnd = sample;
        const rxEndSign = getSignFromLongitude(getGeocentricEclipticLongitude(p.body, rxEnd)).sign.name;
        const isCurrent = referenceDate >= rxStart && referenceDate <= rxEnd;
        if (rxEnd >= referenceDate) {
          windows.push({
            body: p.name,
            glyph: p.glyph,
            startDate: formatISODate(rxStart),
            endDate: formatISODate(rxEnd),
            startSign: rxStartSign,
            endSign: rxEndSign,
            isCurrent,
            reflectionTheme: RETROGRADE_THEMES[p.name] || 'Pause and review ongoing commitments.',
          });
        }
        rxStart = null;
      }
    }

    if (inRx && rxStart) {
      const rxEnd = new Date(startMs + totalDays * 86400000);
      const rxEndSign = getSignFromLongitude(getGeocentricEclipticLongitude(p.body, rxEnd)).sign.name;
      windows.push({
        body: p.name,
        glyph: p.glyph,
        startDate: formatISODate(rxStart),
        endDate: formatISODate(rxEnd),
        startSign: rxStartSign,
        endSign: rxEndSign,
        isCurrent: referenceDate >= rxStart,
        reflectionTheme: RETROGRADE_THEMES[p.name] || 'Pause and review ongoing commitments.',
      });
    }
  }

  return windows.sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function formatDegree(deg: number): string {
  const whole = Math.floor(deg);
  const mins = Math.floor((deg - whole) * 60);
  return `${whole}°${String(mins).padStart(2, '0')}′`;
}
