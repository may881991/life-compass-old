import React, {useEffect, useMemo, useState} from 'react';
import {AlertCircle, RefreshCw, Sparkles} from 'lucide-react';
import type {BirthProfile, UserWorkspace} from '../types/compass';
import {
  INTERNATIONAL_CITIES,
  MYANMAR_CITIES,
  WORLD_CITIES,
  ZODIAC_SIGNS,
  computeCurrentSky,
  computeNatalChart,
  computeRetrogradeCalendar,
  computeTransitAspects,
  formatDegree,
  formatISODate,
  formatUtcOffset,
  type NatalChartData,
  type PlanetPlacement,
} from '../lib/astrology';

interface AstrologyModuleProps {
  workspace: UserWorkspace;
  onUpdateWorkspace: (updater: (prev: UserWorkspace) => UserWorkspace) => void;
}

type AstroTab = 'chart' | 'moon' | 'retrogrades' | 'profile';

const LunarPhaseVisual: React.FC<{phaseAngle: number; size?: number}> = ({
  phaseAngle,
  size = 84,
}) => {
  const r = size / 2 - 4;
  const cx = size / 2;
  const cy = size / 2;
  const norm = ((phaseAngle % 360) + 360) % 360;
  const waxing = norm <= 180;
  const cos = Math.cos((norm * Math.PI) / 180);
  const rx = Math.abs(cos) * r;
  const sweepInner = norm <= 90 || (norm > 180 && norm <= 270) ? 0 : 1;

  const path = waxing
    ? `M ${cx} ${cy - r} A ${r} ${r} 0 0 1 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweepInner} ${cx} ${cy - r} Z`
    : `M ${cx} ${cy - r} A ${r} ${r} 0 0 0 ${cx} ${cy + r} A ${rx} ${r} 0 0 ${sweepInner ? 0 : 1} ${cx} ${cy - r} Z`;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
      <circle cx={cx} cy={cy} r={r + 3} fill="none" stroke="#D59E5E" strokeOpacity="0.25" strokeDasharray="2 3" />
      <circle cx={cx} cy={cy} r={r} fill="#18231C" stroke="#D59E5E" strokeOpacity="0.5" strokeWidth="1" />
      <path d={path} fill="#E6B87A" fillOpacity="0.92" />
    </svg>
  );
};

const NatalWheelSVG: React.FC<{
  natal: NatalChartData | null;
  transits: PlanetPlacement[];
  selectedBody: string | null;
  onSelectBody: (body: string) => void;
}> = ({natal, transits, selectedBody, onSelectBody}) => {
  const size = 420;
  const cx = 210;
  const cy = 210;
  const ascOffset = natal?.ascendant ? natal.ascendant.longitude : 0;

  // Map ecliptic longitude to SVG angle (Ascendant placed at 9 o'clock = 180 deg, zodiac counter-clockwise)
  const lonToXY = (lon: number, radius: number) => {
    const rel = ((lon - ascOffset) % 360 + 360) % 360;
    const rad = ((180 - rel) * Math.PI) / 180;
    return {
      x: cx + radius * Math.cos(rad),
      y: cy + radius * Math.sin(rad),
    };
  };

  // Fine 5-degree ecliptic graduation ticks
  const degreeTicks = useMemo(() => {
    const ticks: Array<{x1: number; y1: number; x2: number; y2: number; major: boolean}> = [];
    for (let deg = 0; deg < 360; deg += 5) {
      const major = deg % 30 === 0;
      const p1 = lonToXY(deg, major ? 190 : 194);
      const p2 = lonToXY(deg, 200);
      ticks.push({x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y, major});
    }
    return ticks;
  }, [ascOffset]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      className="w-full max-w-[420px] mx-auto select-none"
      role="img"
      aria-label="Western tropical zodiac natal chart and current transit wheel"
    >
      {/* Background Deep Olive-Pine Celestial Disk */}
      <circle cx={cx} cy={cy} r={200} fill="#18231C" stroke="#D59E5E" strokeOpacity="0.4" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={164} fill="none" stroke="#F2EDE4" strokeOpacity="0.14" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={130} fill="#213026" fillOpacity="0.7" stroke="#D59E5E" strokeOpacity="0.32" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={78} fill="#18231C" stroke="#F2EDE4" strokeOpacity="0.14" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={24} fill="none" stroke="#D59E5E" strokeOpacity="0.2" strokeDasharray="2 3" />

      {/* Fine Ecliptic Graduation Ticks */}
      {degreeTicks.map((t, i) => (
        <line
          key={i}
          x1={t.x1}
          y1={t.y1}
          x2={t.x2}
          y2={t.y2}
          stroke={t.major ? '#D59E5E' : '#F2EDE4'}
          strokeOpacity={t.major ? 0.55 : 0.16}
          strokeWidth={t.major ? 1 : 0.7}
        />
      ))}

      {/* 12 Zodiac Divisions & Symbols */}
      {ZODIAC_SIGNS.map((sign, i) => {
        const startLon = i * 30;
        const midLon = i * 30 + 15;
        const pOuter = lonToXY(startLon, 200);
        const pInner = lonToXY(startLon, 130);
        const labelPos = lonToXY(midLon, 181);
        return (
          <g key={sign.name}>
            <line
              x1={pInner.x}
              y1={pInner.y}
              x2={pOuter.x}
              y2={pOuter.y}
              stroke="#F2EDE4"
              strokeOpacity="0.14"
              strokeWidth="1"
            />
            <text
              x={labelPos.x}
              y={labelPos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill="#E6B87A"
              fontSize="13.5"
              opacity="0.92"
            >
              {sign.symbol}
            </text>
          </g>
        );
      })}

      {/* Natal Aspect Chords */}
      {natal &&
        natal.aspects.slice(0, 12).map((asp, idx) => {
          const pA = natal.placements.find((p) => p.body === asp.bodyA);
          const pB = natal.placements.find((p) => p.body === asp.bodyB);
          if (!pA || !pB) return null;
          const posA = lonToXY(pA.longitude, 78);
          const posB = lonToXY(pB.longitude, 78);
          const stroke =
            asp.tone === 'Harmonious'
              ? '#95AD95'
              : asp.tone === 'Dynamic'
              ? '#C98773'
              : '#E6B87A';
          return (
            <line
              key={`${asp.bodyA}-${asp.bodyB}-${idx}`}
              x1={posA.x}
              y1={posA.y}
              x2={posB.x}
              y2={posB.y}
              stroke={stroke}
              strokeOpacity="0.4"
              strokeWidth="1"
            />
          );
        })}

      {/* Ascendant Horizontal Axis */}
      {natal?.ascendant && (
        <g>
          <line x1={10} y1={cy} x2={78} y2={cy} stroke="#E6B87A" strokeWidth="1.2" strokeOpacity="0.85" />
          <text x={24} y={cy - 8} fill="#E6B87A" fontSize="9" fontFamily="JetBrains Mono, monospace">
            ASC
          </text>
        </g>
      )}

      {/* Outer Ring: Live Current Transits */}
      {transits.slice(0, 7).map((p) => {
        const pos = lonToXY(p.longitude, 147);
        const active = selectedBody === `transit-${p.body}`;
        return (
          <g
            key={`transit-${p.body}`}
            onClick={() => onSelectBody(`transit-${p.body}`)}
            className="cursor-pointer"
          >
            <circle
              cx={pos.x}
              cy={pos.y}
              r={active ? 10.5 : 8.5}
              fill={active ? '#95AD95' : '#213026'}
              stroke="#95AD95"
              strokeWidth="1.1"
            />
            <text
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={active ? '#18231C' : '#95AD95'}
              fontSize="10"
            >
              {p.glyph}
            </text>
          </g>
        );
      })}

      {/* Inner Ring: Natal Placements */}
      {natal?.placements.map((p) => {
        const pos = lonToXY(p.longitude, 105);
        const active = selectedBody === `natal-${p.body}`;
        return (
          <g
            key={`natal-${p.body}`}
            onClick={() => onSelectBody(`natal-${p.body}`)}
            className="cursor-pointer"
          >
            <circle
              cx={pos.x}
              cy={pos.y}
              r={active ? 12.5 : 10}
              fill={active ? '#E6B87A' : '#18231C'}
              stroke="#E6B87A"
              strokeWidth="1.25"
            />
            <text
              x={pos.x}
              y={pos.y}
              textAnchor="middle"
              dominantBaseline="central"
              fill={active ? '#18231C' : '#F2EDE4'}
              fontSize="11"
            >
              {p.glyph}
            </text>
          </g>
        );
      })}

      {/* Center Brass Compass Star */}
      <path
        d={`M ${cx} ${cy - 9} L ${cx + 2.4} ${cy - 2.4} L ${cx + 9} ${cy} L ${cx + 2.4} ${cy + 2.4} L ${cx} ${cy + 9} L ${cx - 2.4} ${cy + 2.4} L ${cx - 9} ${cy} L ${cx - 2.4} ${cy - 2.4} Z`}
        fill="#D59E5E"
        fillOpacity="0.85"
      />
    </svg>
  );
};

export const AstrologyModule: React.FC<AstrologyModuleProps> = ({
  workspace,
  onUpdateWorkspace,
}) => {
  const [tab, setTab] = useState<AstroTab>('chart');
  const [selectedBodyKey, setSelectedBodyKey] = useState<string | null>('natal-Sun');
  const [insightLoading, setInsightLoading] = useState(false);
  const [insightError, setInsightError] = useState('');

  // Editable Birth Profile form state
  const [birthDate, setBirthDate] = useState(workspace.birthProfile.birthDate || '1991-08-08');
  const [birthTime, setBirthTime] = useState(workspace.birthProfile.birthTime || '09:30');
  const [birthTimeUnknown, setBirthTimeUnknown] = useState(
    workspace.birthProfile.birthTimeUnknown
  );
  const [cityName, setCityName] = useState(workspace.birthProfile.city || 'Yangon');
  const [locationQuery, setLocationQuery] = useState('');
  const [useCustomPlace, setUseCustomPlace] = useState(
    Boolean(
      workspace.birthProfile.city &&
        !WORLD_CITIES.some((c) => c.city === workspace.birthProfile.city)
    )
  );
  const [customCity, setCustomCity] = useState(workspace.birthProfile.city || '');
  const [customCountry, setCustomCountry] = useState(workspace.birthProfile.country || 'Myanmar');
  const [customLat, setCustomLat] = useState(String(workspace.birthProfile.latitude ?? 16.8661));
  const [customLon, setCustomLon] = useState(String(workspace.birthProfile.longitude ?? 96.1951));
  const [customUtcOffset, setCustomUtcOffset] = useState(
    String(workspace.birthProfile.utcOffsetHours ?? 6.5)
  );
  const [savedNotice, setSavedNotice] = useState('');

  useEffect(() => {
    setBirthDate(workspace.birthProfile.birthDate || '1991-08-08');
    setBirthTime(workspace.birthProfile.birthTime || '09:30');
    setBirthTimeUnknown(workspace.birthProfile.birthTimeUnknown);
    setCityName(workspace.birthProfile.city || 'Yangon');
  }, [workspace.birthProfile]);

  const todayISO = formatISODate(new Date());
  const sky = useMemo(() => computeCurrentSky(new Date()), [todayISO]);
  const natal = useMemo(
    () => (workspace.birthProfile.enabled ? computeNatalChart(workspace.birthProfile) : null),
    [workspace.birthProfile]
  );
  const transitAspects = useMemo(
    () => (natal ? computeTransitAspects(natal, sky) : []),
    [natal, sky]
  );
  const retrogrades = useMemo(() => computeRetrogradeCalendar(new Date()), [todayISO]);

  // Elemental balance from actual natal placements
  const elementBalance = useMemo(() => {
    if (!natal) return null;
    const counts: Record<'Fire' | 'Earth' | 'Air' | 'Water', number> = {
      Fire: 0,
      Earth: 0,
      Air: 0,
      Water: 0,
    };
    natal.placements.forEach((p) => {
      const el = p.sign.element as 'Fire' | 'Earth' | 'Air' | 'Water';
      if (el in counts) counts[el] += 1;
    });
    const total = natal.placements.length || 1;
    return [
      {name: 'Fire', count: counts.Fire, pct: Math.round((counts.Fire / total) * 100), color: '#C28447'},
      {name: 'Earth', count: counts.Earth, pct: Math.round((counts.Earth / total) * 100), color: '#6D826E'},
      {name: 'Air', count: counts.Air, pct: Math.round((counts.Air / total) * 100), color: '#8A9A9B'},
      {name: 'Water', count: counts.Water, pct: Math.round((counts.Water / total) * 100), color: '#A96B59'},
    ];
  }, [natal]);

  const inspectedPlacement = useMemo(() => {
    if (!selectedBodyKey) return null;
    if (selectedBodyKey.startsWith('natal-') && natal) {
      const name = selectedBodyKey.replace('natal-', '');
      const found = natal.placements.find((p) => p.body === name);
      return found ? {placement: found, layer: 'Natal Placement'} : null;
    }
    if (selectedBodyKey.startsWith('transit-')) {
      const name = selectedBodyKey.replace('transit-', '');
      const found = sky.placements.find((p) => p.body === name);
      return found ? {placement: found, layer: 'Current Sky Transit'} : null;
    }
    return null;
  }, [selectedBodyKey, natal, sky]);

  const handleSaveBirthProfile = (e: React.FormEvent) => {
    e.preventDefault();
    let nextBirth: BirthProfile;

    if (useCustomPlace) {
      const lat = Number(customLat);
      const lon = Number(customLon);
      const utc = Number(customUtcOffset);
      nextBirth = {
        enabled: true,
        birthDate,
        birthTime,
        birthTimeUnknown,
        city: customCity.trim() || 'Yangon',
        country: customCountry.trim() || 'Myanmar',
        latitude: Number.isFinite(lat) ? lat : 16.8661,
        longitude: Number.isFinite(lon) ? lon : 96.1951,
        utcOffsetHours: Number.isFinite(utc) ? utc : 6.5,
      };
    } else {
      const cityObj = WORLD_CITIES.find((c) => c.city === cityName) || WORLD_CITIES[0];
      nextBirth = {
        enabled: true,
        birthDate,
        birthTime,
        birthTimeUnknown,
        city: cityObj.city,
        country: cityObj.country,
        latitude: cityObj.latitude,
        longitude: cityObj.longitude,
        utcOffsetHours: cityObj.utcOffsetHours,
      };
    }

    onUpdateWorkspace((prev) => ({
      ...prev,
      birthProfile: nextBirth,
      cachedAstrologyInsight: undefined,
    }));
    setSavedNotice(
      `Birth profile updated for ${nextBirth.birthDate} · ${nextBirth.city}, ${nextBirth.country} and natal chart recalculated.`
    );
    setTimeout(() => setSavedNotice(''), 3500);
    setTab('chart');
  };

  const handleDisableAstrology = () => {
    onUpdateWorkspace((prev) => ({
      ...prev,
      birthProfile: {...prev.birthProfile, enabled: false},
      cachedAstrologyInsight: undefined,
    }));
    setSavedNotice('Personal birth chart cleared. Universal moon & sky calendar remain available.');
    setTimeout(() => setSavedNotice(''), 3500);
  };

  const handleGenerateReflection = async () => {
    setInsightLoading(true);
    setInsightError('');
    try {
      const res = await fetch('/api/coach/astrology-insight', {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({
          sunSign: natal?.sun.sign.name || sky.sunSign.name,
          moonSign: natal?.moon.sign.name || sky.moonSign.name,
          risingSign: natal?.ascendant?.sign.name || 'Not specified',
          moonPhase: sky.moonPhaseName,
          illumination: sky.moonIllumination,
          activeRetrogrades: sky.activeRetrogrades.map((r) => `${r.body} in ${r.sign.name}`),
          transitHighlights: transitAspects
            .slice(0, 3)
            .map((a) => `Transit ${a.bodyA} ${a.aspectName} Natal ${a.bodyB}`),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not load reflection.');
      }
      onUpdateWorkspace((prev) => ({
        ...prev,
        cachedAstrologyInsight: {
          dateKey: todayISO,
          dailyTheme: data.dailyTheme || 'Quiet Alignment',
          dailyReflection: data.dailyReflection || '',
          monthlyOverview: data.monthlyOverview || '',
          journalQuestion: data.journalQuestion || '',
        },
      }));
    } catch (err) {
      setInsightError(err instanceof Error ? err.message : 'Unable to generate reflection.');
    } finally {
      setInsightLoading(false);
    }
  };

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-[#1F241E]/12 dark:border-[#F2EDE4]/12">
        <div>
          <p className="text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E]">
            Western Tropical Ephemeris · Interpretive Reflection
          </p>
          <h1 className="mt-1 font-sans text-3xl sm:text-4xl font-bold tracking-tight">My Astrology</h1>
          <p className="mt-1.5 text-sm text-[#1F241E]/65 dark:text-[#F2EDE4]/65 max-w-2xl">
            Astronomical planetary calculations offered as a calm mirror for personal themes and timing—never deterministic prediction.
          </p>
        </div>

        {/* Segmented Controls */}
        <div className="inline-flex items-center p-1 rounded-xl bg-[#1F241E]/6 dark:bg-[#1F1D19] border border-[#1F241E]/8 dark:border-[#F2EDE4]/10 self-start md:self-auto">
          {(
            [
              ['chart', 'Natal & Transits'],
              ['moon', 'Moon Calendar'],
              ['retrogrades', 'Retrogrades'],
              ['profile', 'Birth Profile'],
            ] as Array<[AstroTab, string]>
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={`px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                tab === key
                  ? 'bg-[#FCFBF8] dark:bg-[#213026] text-[#1F241E] dark:text-[#E6B87A] shadow-xs'
                  : 'text-[#1F241E]/68 dark:text-[#F2EDE4]/68 hover:text-[#1F241E] dark:hover:text-[#F2EDE4]'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {savedNotice && (
        <div className="p-3.5 rounded-xl bg-[#6D826E]/15 border border-[#6D826E]/35 text-xs text-[#1F241E] dark:text-[#F2EDE4]">
          {savedNotice}
        </div>
      )}

      {tab === 'chart' && (
        <div className="space-y-8">
          {/* Interpretive Daily & Monthly Reflection Card */}
          <div className="rounded-2xl bg-[#213026] text-[#F2EDE4] border border-[#D59E5E]/25 p-6 sm:p-8 way-surface-glow">
            <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-[#F2EDE4]/12">
              <div>
                <p className="text-xs text-[#E6B87A] font-medium">
                  Daily & Monthly Contemplative Overview
                </p>
                <h2 className="font-sans text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
                  {workspace.cachedAstrologyInsight?.dailyTheme ||
                    `${sky.moonPhaseName} in ${sky.moonSign.name}`}
                </h2>
              </div>
              <button
                type="button"
                onClick={handleGenerateReflection}
                disabled={insightLoading}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg bg-[#D59E5E] text-[#18231C] hover:bg-[#c89151] disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {insightLoading ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                {insightLoading ? 'Synthesizing...' : 'Generate AI Reflection'}
              </button>
            </div>

            {insightError && (
              <div className="mt-4 p-3 rounded-lg bg-red-500/15 border border-red-400/30 text-xs text-red-200 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{insightError}</span>
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <p className="text-xs text-[#F2EDE4]/55 mb-1.5">Today’s Reflection</p>
                <p className="text-sm text-[#F2EDE4]/88 leading-relaxed">
                  {workspace.cachedAstrologyInsight?.dailyReflection ||
                    `With the Moon moving through ${sky.moonSign.name} (${sky.moonIllumination}% illuminated) and the Sun in ${sky.sunSign.name}, today favors ${sky.moonSign.theme.toLowerCase()}. ${sky.moonSign.growthInvitation}.`}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#F2EDE4]/55 mb-1.5">Monthly Seasonal Arc</p>
                <p className="text-sm text-[#F2EDE4]/88 leading-relaxed">
                  {workspace.cachedAstrologyInsight?.monthlyOverview ||
                    `Solar season in ${sky.sunSign.name} invites focus on ${sky.sunSign.reflectionStrength.toLowerCase()}. ${
                      sky.activeRetrogrades.length > 0
                        ? `Current retrograde cycles (${sky.activeRetrogrades.map((r) => r.body).join(', ')}) encourage thoughtful review.`
                        : 'With major inner planets moving direct, steady forward execution feels clean.'
                    }`}
                </p>
              </div>
            </div>
            {workspace.cachedAstrologyInsight?.journalQuestion && (
              <p className="mt-4 pt-4 border-t border-[#F2EDE4]/12 text-sm italic font-serif text-[#95AD95]">
                Journaling prompt: “{workspace.cachedAstrologyInsight.journalQuestion}”
              </p>
            )}
          </div>

          {/* Interactive Natal Wheel + Selected Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-6 rounded-2xl bg-[#18231C] text-[#F2EDE4] p-6 border border-[#D59E5E]/18">
              <div className="flex items-center justify-between text-xs text-[#F2EDE4]/65 mb-4">
                <span>
                  {natal
                    ? `Natal Wheel · ${workspace.birthProfile.birthDate} · ${workspace.birthProfile.city}`
                    : 'Live Sky Wheel (Add birth profile for inner natal ring)'}
                </span>
                <span className="font-mono text-[#95AD95]">Outer: Today</span>
              </div>

              <NatalWheelSVG
                natal={natal}
                transits={sky.placements}
                selectedBody={selectedBodyKey}
                onSelectBody={setSelectedBodyKey}
              />

              {inspectedPlacement && (
                <div className="mt-5 pt-4 border-t border-[#F2EDE4]/12">
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-sans text-lg sm:text-xl font-bold tracking-tight text-[#E6B87A]">
                      {inspectedPlacement.placement.glyph} {inspectedPlacement.placement.body} in{' '}
                      {inspectedPlacement.placement.sign.name}
                      {inspectedPlacement.placement.retrograde ? ' (Retrograde)' : ''}
                    </p>
                    <span className="font-mono text-xs text-[#F2EDE4]/70 tabular-nums">
                      {formatDegree(inspectedPlacement.placement.degreeInSign)} ·{' '}
                      {inspectedPlacement.layer}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[#F2EDE4]/78 leading-relaxed">
                    {inspectedPlacement.placement.sign.element} ·{' '}
                    {inspectedPlacement.placement.sign.modality} —{' '}
                    {inspectedPlacement.placement.sign.reflectionStrength}. Growth cue:{' '}
                    {inspectedPlacement.placement.sign.growthInvitation}.
                  </p>
                </div>
              )}
            </div>

            <div className="lg:col-span-6 space-y-6">
              {/* Big Three Summary + Elemental Balance */}
              {natal ? (
                <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
                  <div className="flex items-baseline justify-between pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                    <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Core Natal Signature</h2>
                    <button
                      type="button"
                      onClick={() => setTab('profile')}
                      className="text-xs text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
                    >
                      Edit Birth Info
                    </button>
                  </div>
                  <div className="mt-3 divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8">
                    {[
                      {role: 'Sun · Core Direction', p: natal.sun},
                      {role: 'Moon · Emotional Rhythm', p: natal.moon},
                      ...(natal.ascendant
                        ? [{role: 'Ascendant · Outward Approach', p: natal.ascendant}]
                        : []),
                    ].map(({role, p}) => (
                      <div key={role} className="py-3.5">
                        <div className="flex items-baseline justify-between">
                          <span className="text-xs text-[#1F241E]/58 dark:text-[#F2EDE4]/58">
                            {role}
                          </span>
                          <span className="font-mono text-xs tabular-nums text-[#213026] dark:text-[#E6B87A]">
                            {p.sign.symbol} {p.sign.name} {formatDegree(p.degreeInSign)}
                          </span>
                        </div>
                        <p className="mt-1 text-sm text-[#1F241E]/80 dark:text-[#F2EDE4]/80">
                          {p.sign.reflectionStrength}.
                        </p>
                      </div>
                    ))}
                  </div>

                  {/* Elemental Balance Strip */}
                  {elementBalance && (
                    <div className="mt-4 pt-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                      <p className="text-xs font-medium text-[#1F241E]/60 dark:text-[#F2EDE4]/60 mb-3">
                        Natal Elemental Balance
                      </p>
                      <div className="grid grid-cols-4 gap-3">
                        {elementBalance.map((el) => (
                          <div key={el.name}>
                            <div className="flex items-baseline justify-between text-xs mb-1">
                              <span>{el.name}</span>
                              <span className="font-mono tabular-nums text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
                                {el.count}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#1F241E]/10 dark:bg-[#F2EDE4]/10 overflow-hidden">
                              <div
                                className="h-full rounded-full transition-all"
                                style={{width: `${Math.max(8, el.pct)}%`, backgroundColor: el.color}}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
                  <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Birth Profile Not Set</h2>
                  <p className="mt-2 text-sm text-[#1F241E]/70 dark:text-[#F2EDE4]/70 leading-relaxed">
                    You can use every planning, goal, habit, and journaling tool without astrology. Whenever you are curious, enter your birth date, time, and city to compute your personal natal chart and live transit aspects.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('profile')}
                    className="mt-4 px-4 py-2 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
                  >
                    Configure Birth Profile
                  </button>
                </div>
              )}

              {/* Active Transits or Planetary Table */}
              <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
                <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                  {natal ? 'Active Sky-to-Natal Transits' : 'Today’s Planetary Positions'}
                </h2>
                {natal && transitAspects.length > 0 ? (
                  <ul className="mt-3 divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8 text-sm">
                    {transitAspects.map((a, idx) => (
                      <li key={idx} className="py-2.5 flex items-center justify-between gap-4">
                        <span>
                          Transit <strong>{a.bodyA}</strong> {a.symbol} {a.aspectName} Natal{' '}
                          <strong>{a.bodyB}</strong>
                        </span>
                        <span className="font-mono text-xs text-[#1F241E]/60 dark:text-[#F2EDE4]/65 tabular-nums shrink-0">
                          {a.tone} · orb {a.orb}°
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead>
                        <tr className="text-[#1F241E]/55 dark:text-[#F2EDE4]/55 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                          <th className="py-2 font-medium">Body</th>
                          <th className="py-2 font-medium">Sign</th>
                          <th className="py-2 font-medium text-right">Degree</th>
                          <th className="py-2 font-medium text-right">Motion</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8">
                        {sky.placements.map((p) => (
                          <tr key={p.body}>
                            <td className="py-2 font-medium">
                              {p.glyph} {p.body}
                            </td>
                            <td className="py-2">
                              {p.sign.symbol} {p.sign.name}
                            </td>
                            <td className="py-2 text-right font-mono tabular-nums">
                              {formatDegree(p.degreeInSign)}
                            </td>
                            <td className="py-2 text-right text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
                              {p.retrograde ? 'Retrograde' : 'Direct'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Complete Natal Ephemeris Table */}
          {natal && (
            <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
              <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight pb-3 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                Full Natal Ephemeris Table
              </h2>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
                      <th className="py-2.5 font-medium">Planet</th>
                      <th className="py-2.5 font-medium">Zodiac Sign</th>
                      <th className="py-2.5 font-medium">Degree</th>
                      <th className="py-2.5 font-medium">Element</th>
                      {natal.ascendant && <th className="py-2.5 font-medium">Whole-Sign House</th>}
                      <th className="py-2.5 font-medium">Theme</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1F241E]/8 dark:divide-[#F2EDE4]/8">
                    {natal.placements.map((p) => (
                      <tr
                        key={p.body}
                        onClick={() => setSelectedBodyKey(`natal-${p.body}`)}
                        className="hover:bg-[#F5F1E9]/80 dark:hover:bg-[#F2EDE4]/[0.04] cursor-pointer transition-colors"
                      >
                        <td className="py-3 font-medium">
                          {p.glyph} {p.body} {p.retrograde ? 'Rx' : ''}
                        </td>
                        <td className="py-3">
                          {p.sign.symbol} {p.sign.name}
                        </td>
                        <td className="py-3 font-mono text-xs tabular-nums">
                          {formatDegree(p.degreeInSign)}
                        </td>
                        <td className="py-3 text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70">
                          {p.sign.element} · {p.sign.modality}
                        </td>
                        {natal.ascendant && (
                          <td className="py-3 font-mono text-xs tabular-nums">House {p.house}</td>
                        )}
                        <td className="py-3 text-xs text-[#1F241E]/75 dark:text-[#F2EDE4]/75">
                          {p.sign.theme}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'moon' && (
        <div className="space-y-6">
          <div className="rounded-2xl bg-[#213026] text-[#F2EDE4] p-6 sm:p-8 border border-[#D59E5E]/25 flex flex-col sm:flex-row sm:items-center justify-between gap-6 way-surface-glow">
            <div>
              <p className="text-xs text-[#E6B87A]">Current Lunar Phase</p>
              <h2 className="mt-1 font-sans text-2xl sm:text-3xl font-bold tracking-tight">
                {sky.moonPhaseName} in {sky.moonSign.name} {sky.moonSign.symbol}
              </h2>
              <p className="mt-2 text-sm text-[#F2EDE4]/78 max-w-xl leading-relaxed">
                Illumination is currently {sky.moonIllumination}% (elongation {Math.round(sky.moonPhaseAngle)}°). Use lunar quarters as gentle check-in checkpoints for setting intentions, building momentum, and simplifying commitments.
              </p>
            </div>
            <div className="shrink-0">
              <LunarPhaseVisual phaseAngle={sky.moonPhaseAngle} size={84} />
            </div>
          </div>

          <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
            <h3 className="font-sans text-xl sm:text-2xl font-bold tracking-tight pb-4 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
              Upcoming Astronomical Moon Phases
            </h3>
            <div className="mt-4 divide-y divide-[#1F241E]/10 dark:divide-[#F2EDE4]/10">
              {sky.upcomingMoonQuarters.map((ev, i) => (
                <div
                  key={`${ev.dateStr}-${i}`}
                  className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div>
                    <p className="font-medium text-sm">
                      {ev.name} in {ev.sign.name} {ev.sign.symbol}
                    </p>
                    <p className="text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 mt-0.5">
                      {ev.guidance}
                    </p>
                  </div>
                  <span className="font-mono text-xs text-[#B87B3E] dark:text-[#D59E5E] tabular-nums shrink-0">
                    {ev.date.toLocaleDateString(undefined, {
                      weekday: 'short',
                      month: 'short',
                      day: 'numeric',
                      year: 'numeric',
                    })}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === 'retrogrades' && (
        <div className="rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6">
          <div className="pb-4 border-b border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
            <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">12-Month Retrograde Calendar</h2>
            <p className="mt-1 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65">
              Calculated from apparent geocentric ecliptic motion. Treat retrograde windows as structured opportunities to review, edit, and consolidate.
            </p>
          </div>
          <div className="mt-4 divide-y divide-[#1F241E]/10 dark:divide-[#F2EDE4]/10">
            {retrogrades.map((rx, idx) => (
              <div
                key={`${rx.body}-${rx.startDate}-${idx}`}
                className="py-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-medium text-sm">
                      {rx.glyph} {rx.body} Retrograde
                    </span>
                    <span className="text-xs text-[#1F241E]/55 dark:text-[#F2EDE4]/55">
                      · {rx.startSign} → {rx.endSign}
                    </span>
                    {rx.isCurrent && (
                      <span className="text-xs font-semibold text-[#B87B3E] dark:text-[#D59E5E]">
                        · Active Now
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70">
                    {rx.reflectionTheme}
                  </p>
                </div>
                <span className="font-mono text-xs text-[#1F241E]/75 dark:text-[#F2EDE4]/75 tabular-nums shrink-0">
                  {rx.startDate} to {rx.endDate}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'profile' && (
        <div className="max-w-2xl rounded-2xl bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/10 dark:border-[#F2EDE4]/10 p-6 sm:p-8">
          <h2 className="font-sans text-xl sm:text-2xl font-bold tracking-tight">Birth Profile Settings</h2>
          <p className="mt-1 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 leading-relaxed">
            Stored strictly in your private workspace. Used solely for astronomical tropical chart computation.
          </p>

          <form onSubmit={handleSaveBirthProfile} className="mt-6 space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1.5">Birth Date</label>
                <input
                  type="date"
                  value={birthDate}
                  onChange={(e) => setBirthDate(e.target.value)}
                  required
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium">Birth Time</label>
                  <label className="inline-flex items-center gap-1.5 text-xs text-[#1F241E]/65 dark:text-[#F2EDE4]/65 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={birthTimeUnknown}
                      onChange={(e) => setBirthTimeUnknown(e.target.checked)}
                    />
                    Time unknown
                  </label>
                </div>
                <input
                  type="time"
                  value={birthTime}
                  disabled={birthTimeUnknown}
                  onChange={(e) => setBirthTime(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15 disabled:opacity-45"
                />
              </div>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-medium">Birth Location</label>
                <button
                  type="button"
                  onClick={() => setUseCustomPlace((v) => !v)}
                  className="text-xs font-medium text-[#B87B3E] dark:text-[#D59E5E] hover:underline cursor-pointer"
                >
                  {useCustomPlace ? 'Choose from city list' : 'Enter custom town / coordinates'}
                </button>
              </div>

              {!useCustomPlace ? (
                <div className="space-y-2.5">
                  <input
                    type="text"
                    value={locationQuery}
                    onChange={(e) => {
                      const val = e.target.value;
                      setLocationQuery(val);
                      const q = val.trim().toLowerCase();
                      if (q) {
                        const matches = WORLD_CITIES.filter(
                          (c) =>
                            c.city.toLowerCase().includes(q) ||
                            c.country.toLowerCase().includes(q)
                        );
                        if (matches.length > 0 && !matches.some((c) => c.city === cityName)) {
                          setCityName(matches[0].city);
                        }
                      }
                    }}
                    placeholder="Filter cities (e.g., Yangon, Mandalay, Taunggyi, Myanmar)..."
                    className="w-full px-3.5 py-2 text-xs rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12 focus:outline-none focus:border-[#B87B3E]"
                  />
                  {(() => {
                    const q = locationQuery.trim().toLowerCase();
                    const filteredMyanmar = MYANMAR_CITIES.filter(
                      (c) =>
                        !q ||
                        c.city.toLowerCase().includes(q) ||
                        c.country.toLowerCase().includes(q)
                    );
                    const filteredIntl = INTERNATIONAL_CITIES.filter(
                      (c) =>
                        !q ||
                        c.city.toLowerCase().includes(q) ||
                        c.country.toLowerCase().includes(q)
                    );
                    return (
                      <select
                        value={cityName}
                        onChange={(e) => setCityName(e.target.value)}
                        className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                      >
                        {filteredMyanmar.length > 0 && (
                          <optgroup label="Myanmar (MMT · UTC+6:30)">
                            {filteredMyanmar.map((c) => (
                              <option key={`${c.city}-${c.country}`} value={c.city}>
                                {c.city}, {c.country} ({formatUtcOffset(c.utcOffsetHours)})
                              </option>
                            ))}
                          </optgroup>
                        )}
                        {filteredIntl.length > 0 && (
                          <optgroup label="International Cities">
                            {filteredIntl.map((c) => (
                              <option key={`${c.city}-${c.country}`} value={c.city}>
                                {c.city}, {c.country} ({formatUtcOffset(c.utcOffsetHours)})
                              </option>
                            ))}
                          </optgroup>
                        )}
                      </select>
                    );
                  })()}
                </div>
              ) : (
                <div className="space-y-3 p-4 rounded-xl bg-[#F5F1E9] dark:bg-[#151412] border border-[#1F241E]/12 dark:border-[#F2EDE4]/12">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70 mb-1">
                        City / Township
                      </label>
                      <input
                        type="text"
                        value={customCity}
                        onChange={(e) => setCustomCity(e.target.value)}
                        placeholder="e.g., Pyinmana"
                        required
                        className="w-full px-3 py-2 text-sm rounded-lg bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70 mb-1">
                        Country
                      </label>
                      <input
                        type="text"
                        value={customCountry}
                        onChange={(e) => setCustomCountry(e.target.value)}
                        placeholder="Myanmar"
                        required
                        className="w-full px-3 py-2 text-sm rounded-lg bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70 mb-1">
                        Latitude (°N)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min={-90}
                        max={90}
                        value={customLat}
                        onChange={(e) => setCustomLat(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70 mb-1">
                        Longitude (°E)
                      </label>
                      <input
                        type="number"
                        step="0.0001"
                        min={-180}
                        max={180}
                        value={customLon}
                        onChange={(e) => setCustomLon(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                      />
                    </div>
                    <div>
                      <label className="block text-xs text-[#1F241E]/70 dark:text-[#F2EDE4]/70 mb-1">
                        UTC Offset (hrs)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min={-12}
                        max={14}
                        value={customUtcOffset}
                        onChange={(e) => setCustomUtcOffset(e.target.value)}
                        required
                        className="w-full px-3 py-2 text-xs font-mono rounded-lg bg-[#FCFBF8] dark:bg-[#1F1D19] border border-[#1F241E]/15 dark:border-[#F2EDE4]/15"
                      />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#1F241E]/10 dark:border-[#F2EDE4]/10">
              <button
                type="submit"
                className="px-5 py-2.5 text-xs font-semibold rounded-lg bg-[#213026] text-[#F2EDE4] dark:bg-[#D59E5E] dark:text-[#18231C] cursor-pointer"
              >
                Save & Compute Natal Chart
              </button>
              {workspace.birthProfile.enabled && (
                <button
                  type="button"
                  onClick={handleDisableAstrology}
                  className="text-xs text-red-700 dark:text-red-300 hover:underline cursor-pointer"
                >
                  Clear Birth Profile
                </button>
              )}
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
