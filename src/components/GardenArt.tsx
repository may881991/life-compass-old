import React from 'react';
import type {FlowerPersonalityId, GardenLandmarkStyle} from '../lib/gardenWorld';

/**
 * Pure vector astronomical zodiac glyphs in antique gold
 */
export const ZodiacGlyphSVG: React.FC<{
  sign: string;
  size?: number;
  className?: string;
}> = ({sign, size = 16, className}) => {
  const paths: Record<string, string> = {
    Aries: 'M6 9C6 5.5 9.5 5 11.5 9C12 10 12 14 12 18M18 9C18 5.5 14.5 5 12.5 9',
    Taurus: 'M6.5 5.5C8 8.5 16 8.5 17.5 5.5M12 14.5m-4.5 0a4.5 4.5 0 1 0 9 0a4.5 4.5 0 1 0 -9 0',
    Gemini: 'M6 6C9.5 7.5 14.5 7.5 18 6M6 18C9.5 16.5 14.5 16.5 18 18M9.5 7V17M14.5 7V17',
    Cancer: 'M7 9.5a2.3 2.3 0 1 0 4.6 0a2.3 2.3 0 1 0 -4.6 0M9.3 7.2C13 6.5 16 8 17.5 10.5M17 14.5a2.3 2.3 0 1 0 -4.6 0a2.3 2.3 0 1 0 4.6 0M14.7 16.8C11 17.5 8 16 6.5 13.5',
    Leo: 'M7.5 14.5a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0 -4.8 0M12 13C11.5 8 15 6 17 8.5C18.5 10.5 15.5 15.5 17.5 17.5',
    Virgo: 'M5.5 7V16M5.5 9C7 7 9.5 7 9.5 9.5V16M9.5 9C11 7 13.5 7 13.5 9.5V16C13.5 17.5 15 18.5 16.5 17.5M13.5 10.5C15.5 8.5 18 9.5 17.5 12.5C17 15 14.5 16.5 12.5 18',
    Libra: 'M5 17H19M5 13.5H8.5C8.5 11.2 10 9.5 12 9.5C14 9.5 15.5 11.2 15.5 13.5H19',
    Scorpio: 'M5 7V16M5 9C6.5 7 9 7 9 9.5V16M9 9C10.5 7 13 7 13 9.5V15.5C13 17.2 14.5 17.8 16.2 16.5L18.5 14.5M16 14.5H18.5V17',
    Sagittarius: 'M6 18L18 6M12.5 6H18V11.5M8.5 11.5L13.5 16.5',
    Capricorn: 'M5.5 7L9 16L12.5 9.5C14 7 17 8 16.5 11C16 13.5 13.5 14 13.5 16C13.5 17.8 16 18.5 17.8 17',
    Aquarius: 'M5 10L7.5 7.5L10 10L12.5 7.5L15 10L17.5 7.5L19 9M5 15.5L7.5 13L10 15.5L12.5 13L15 15.5L17.5 13L19 14.5',
    Pisces: 'M7 5.5C10 9 10 15 7 18.5M17 5.5C14 9 14 15 17 18.5M5.5 12H18.5',
  };

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d={paths[sign] || paths.Libra} />
    </svg>
  );
};

/**
 * Sunlit Home Flower Conservatory — draped in climbing pink & peach roses overlooking the home garden
 */
export const NorthConservatorySVG: React.FC<{
  className?: string;
  imageCount: number;
  selected?: boolean;
}> = ({className = 'w-48 h-32', imageCount, selected}) => (
  <svg viewBox="0 0 220 148" fill="none" className={className} aria-hidden="true">
    <defs>
      <radialGradient id="conservatoryWonderGlow" cx="50%" cy="54%" r="52%">
        <stop offset="0%" stopColor="#FDE2A0" stopOpacity={selected ? '0.82' : '0.52'} />
        <stop offset="60%" stopColor="#F4B2C2" stopOpacity="0.22" />
        <stop offset="100%" stopColor="#E4B062" stopOpacity="0" />
      </radialGradient>
      <linearGradient id="conservatoryPetalGlass" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stopColor="#FFFDF7" stopOpacity="0.92" />
        <stop offset="100%" stopColor="#D7EEDC" stopOpacity="0.64" />
      </linearGradient>
    </defs>

    <ellipse cx="110" cy="80" rx="96" ry="56" fill="url(#conservatoryWonderGlow)" />

    {/* Flanking flowering cherry-blossom trees beside home conservatory */}
    <g>
      <path d="M27 120 V90" stroke="#6E4E37" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="27" cy="80" r="15" fill="#F29EB3" />
      <circle cx="20" cy="85" r="10" fill="#FAC4D1" />
      <circle cx="35" cy="84" r="10" fill="#F7B3C5" />
      <circle cx="27" cy="74" r="6" fill="#FFE6ED" />

      <path d="M193 120 V90" stroke="#6E4E37" strokeWidth="3.5" strokeLinecap="round" />
      <circle cx="193" cy="80" r="15" fill="#B598E5" />
      <circle cx="186" cy="85" r="10" fill="#D2C0F3" />
      <circle cx="201" cy="84" r="10" fill="#C4ADEB" />
      <circle cx="193" cy="74" r="6" fill="#EFE7FF" />
    </g>

    {/* Warm stone terrace & garden steps */}
    <path
      d="M42 118 C42 110, 178 110, 178 118 L186 128 C186 133, 34 133, 34 128 Z"
      fill="#E2D8C4"
      stroke="#625747"
      strokeWidth="1.2"
    />
    <rect x="88" y="124" width="44" height="6" rx="1.5" fill="#F2E9D7" stroke="#6E6350" strokeWidth="1" />
    <rect x="82" y="130" width="56" height="6" rx="1.5" fill="#E8DEC9" stroke="#6E6350" strokeWidth="1" />

    {/* Glass flower wings */}
    <rect
      x="48"
      y="78"
      width="32"
      height="36"
      rx="2"
      fill="url(#conservatoryPetalGlass)"
      stroke="#3D5946"
      strokeWidth="1.4"
    />
    <rect
      x="140"
      y="78"
      width="32"
      height="36"
      rx="2"
      fill="url(#conservatoryPetalGlass)"
      stroke="#3D5946"
      strokeWidth="1.4"
    />
    <path d="M46 78 L64 64 L82 78" fill="#F3EBDA" stroke="#3D5946" strokeWidth="1.4" />
    <path d="M138 78 L156 64 L174 78" fill="#F3EBDA" stroke="#3D5946" strokeWidth="1.4" />

    {/* Blooming plants inside the wings */}
    <circle cx="64" cy="104" r="9" fill="#4D8C5B" fillOpacity="0.65" />
    <circle cx="61" cy="100" r="2.6" fill="#F4A0B5" />
    <circle cx="156" cy="104" r="9" fill="#4D8C5B" fillOpacity="0.65" />
    <circle cx="159" cy="100" r="2.6" fill="#F9CE7B" />

    {/* Central Victorian glass dome */}
    <path
      d="M74 74 C74 38, 146 38, 146 74 Z"
      fill="url(#conservatoryPetalGlass)"
      stroke="#2F4637"
      strokeWidth="1.6"
    />
    {/* Brass North Star Spire */}
    <line x1="110" y1="22" x2="110" y2="46" stroke="#D19546" strokeWidth="2" strokeLinecap="round" />
    <path
      d="M110 10 L112.8 18.6 L121.4 21.4 L112.8 24.2 L110 32.8 L107.2 24.2 L98.6 21.4 L107.2 18.6 Z"
      fill="#FAD47F"
    />

    {/* Central warm cream facade */}
    <rect
      x="74"
      y="74"
      width="72"
      height="40"
      fill="#FFFBF1"
      fillOpacity="0.92"
      stroke="#2F4637"
      strokeWidth="1.5"
    />
    <path
      d="M110 46 V74 M92 51 V74 M128 51 V74 M78 62 H142"
      stroke="#3D5946"
      strokeWidth="1.1"
      strokeOpacity="0.5"
    />

    {/* Glowing arched garden doorway framed by rose garland */}
    <path
      d="M97 114 V90 C97 81, 123 81, 123 90 V114 Z"
      fill="#FBD384"
      fillOpacity="0.9"
      stroke="#8A5E2B"
      strokeWidth="1.4"
    />
    <path d="M110 83 V114 M97 97 H123" stroke="#8A5E2B" strokeWidth="1" strokeOpacity="0.6" />

    {/* Climbing roses framing the arch */}
    <circle cx="96" cy="88" r="3.4" fill="#F28FA6" />
    <circle cx="102" cy="82" r="3" fill="#FAD27C" />
    <circle cx="118" cy="82" r="3" fill="#F28FA6" />
    <circle cx="124" cy="88" r="3.4" fill="#F8B0A0" />

    {/* Lush flowering hedges along front */}
    <circle cx="46" cy="114" r="10.5" fill="#478053" />
    <circle cx="59" cy="117" r="8" fill="#63A06C" />
    <circle cx="174" cy="114" r="10.5" fill="#478053" />
    <circle cx="161" cy="117" r="8" fill="#63A06C" />
    <circle cx="48" cy="110" r="3" fill="#F59FB3" />
    <circle cx="58" cy="114" r="2.8" fill="#FDE19A" />
    <circle cx="171" cy="110" r="3" fill="#FDE19A" />
    <circle cx="160" cy="114" r="2.8" fill="#F59FB3" />

    {Array.from({length: Math.min(Math.max(imageCount, 3), 5)}).map((_, idx) => {
      const gx = 84 + idx * 13;
      const gy = idx % 2 === 0 ? 66 : 60;
      return <circle key={idx} cx={gx} cy={gy} r="2.3" fill="#E8A94E" opacity="0.92" />;
    })}
  </svg>
);

/**
 * Flowering Wonderland Goal Landmarks — Most Goals Bloom as Lush Flowering Trees!
 */
export const GoalLandmarkSVG: React.FC<{
  style: GardenLandmarkStyle;
  stage: 0 | 1 | 2 | 3;
  className?: string;
  selected?: boolean;
}> = ({style, stage, className = 'w-34 h-34', selected}) => {
  const glowOpacity = selected ? 0.68 : stage >= 2 ? 0.42 : 0.24;

  // 1. SAKURA BLOSSOM TREE (Default pink cherry blossom tree)
  if (style === 'tree') {
    return (
      <svg viewBox="0 0 164 164" fill="none" className={className} aria-hidden="true">
        <ellipse cx="82" cy="134" rx="52" ry="12" fill="#182A1E" fillOpacity="0.22" />
        <ellipse cx="82" cy="74" rx="60" ry="52" fill="#FBBCD0" fillOpacity={glowOpacity * 0.52} />

        {/* Flower-rimmed grassy knoll with fallen pink petals */}
        <ellipse cx="82" cy="130" rx="42" ry="10" fill="#6F5136" />
        <ellipse cx="82" cy="128" rx="36" ry="7.5" fill="#508657" />
        <ellipse cx="56" cy="130" rx="3.2" ry="1.8" fill="#F9B8C9" />
        <ellipse cx="106" cy="129" rx="3.2" ry="1.8" fill="#F9B8C9" />
        <circle cx="64" cy="132" r="2.6" fill="#FFE6EE" />
        <circle cx="96" cy="133" r="2.6" fill="#FCE5A8" />

        {stage === 0 ? (
          <g className="garden-sway">
            <path d="M82 128 V104" stroke="#6E4E37" strokeWidth="4" strokeLinecap="round" />
            <path d="M82 110 C70 103, 68 92, 78 93 C82 94, 82 104, 82 110 Z" fill="#63A46B" />
            <path d="M82 108 C94 101, 96 90, 86 91 C82 92, 82 102, 82 108 Z" fill="#82C485" />
            <circle cx="82" cy="94" r="6" fill="#F59FB5" />
            <circle cx="82" cy="94" r="2.4" fill="#FFF3D6" />
          </g>
        ) : stage === 1 ? (
          <g className="garden-sway">
            <path d="M82 128 C82 108, 80 90, 82 74" stroke="#6B4A35" strokeWidth="6.2" strokeLinecap="round" />
            <path d="M82 102 L65 88" stroke="#6B4A35" strokeWidth="3.4" strokeLinecap="round" />
            <path d="M82 98 L98 85" stroke="#6B4A35" strokeWidth="3.4" strokeLinecap="round" />
            <circle cx="82" cy="68" r="26" fill="#EE91AA" />
            <circle cx="63" cy="81" r="18" fill="#F7B3C5" />
            <circle cx="101" cy="79" r="18" fill="#E37C98" />
            <circle cx="77" cy="58" r="13" fill="#FFD9E4" fillOpacity="0.82" />
            <circle cx="64" cy="76" r="3.4" fill="#FFF5E2" />
            <circle cx="96" cy="72" r="3.4" fill="#FFF5E2" />
          </g>
        ) : (
          <g className="garden-sway">
            {/* Graceful dark-cherry trunk & reaching branches */}
            <path
              d="M71 129 C75 108, 75 88, 76 68 L88 68 C89 88, 91 108, 97 129 Z"
              fill="#624130"
            />
            <path d="M79 90 L55 72" stroke="#624130" strokeWidth="5" strokeLinecap="round" />
            <path d="M85 86 L109 70" stroke="#624130" strokeWidth="5" strokeLinecap="round" />
            <path d="M82 76 L82 54" stroke="#624130" strokeWidth="4" strokeLinecap="round" />

            {/* Soft green foliage peek beneath pink blossom clouds */}
            <circle cx="52" cy="82" r="14" fill="#4D8958" opacity="0.7" />
            <circle cx="112" cy="82" r="14" fill="#467E51" opacity="0.7" />

            {/* Lush Multi-Tone Cherry Blossom Cloud Canopy */}
            <circle cx="51" cy="69" r="26" fill="#E7839E" />
            <circle cx="113" cy="69" r="26" fill="#DF7894" />
            <circle cx="82" cy="46" r="33" fill="#F29DB4" />
            <circle cx="64" cy="58" r="23" fill="#F9BACB" />
            <circle cx="101" cy="58" r="22" fill="#F198B0" />
            <circle cx="79" cy="36" r="17" fill="#FFE0EA" fillOpacity="0.88" />
            <circle cx="54" cy="62" r="12" fill="#FFD3E0" fillOpacity="0.75" />

            {/* Crisp 5-petal blossom clusters & golden stamens */}
            {[
              {x: 61, y: 54},
              {x: 94, y: 48},
              {x: 82, y: 38},
              {x: 47, y: 71},
              {x: 112, y: 65},
              {x: 74, y: 66},
            ].map((b, i) => (
              <g key={i}>
                <circle cx={b.x} cy={b.y} r="4.8" fill="#FFF4F7" />
                <circle cx={b.x} cy={b.y} r="2" fill="#F7C76E" />
              </g>
            ))}

            {/* Hanging warm garden lantern */}
            <line x1="104" y1="86" x2="104" y2="98" stroke="#5A402A" strokeWidth="1.3" />
            <circle cx="104" cy="103" r="12" fill="#FAD688" fillOpacity="0.38" className="garden-lantern-pulse" />
            <rect x="100" y="98" width="8" height="10" rx="2.5" fill="#FCD98C" stroke="#7A5226" strokeWidth="1.1" />

            {/* Drifting Sakura Petals right around the tree */}
            <ellipse cx="40" cy="96" rx="3.5" ry="2" fill="#FFC5D6" className="garden-petal-drift" />
            <ellipse
              cx="124"
              cy="92"
              rx="3.5"
              ry="2"
              fill="#FFD9E5"
              className="garden-petal-drift"
              style={{animationDelay: '3.2s'}}
            />
          </g>
        )}
      </svg>
    );
  }

  // 2. LAVENDER WISTERIA FLOWERING TREE
  if (style === 'wisteria') {
    return (
      <svg viewBox="0 0 164 164" fill="none" className={className} aria-hidden="true">
        <ellipse cx="82" cy="134" rx="52" ry="12" fill="#182A1E" fillOpacity="0.22" />
        <ellipse cx="82" cy="76" rx="60" ry="52" fill="#C9B3F2" fillOpacity={glowOpacity * 0.52} />

        <ellipse cx="82" cy="130" rx="40" ry="9.5" fill="#685240" />
        <ellipse cx="82" cy="128" rx="35" ry="7.2" fill="#4E8357" />
        <circle cx="56" cy="129" r="2.6" fill="#D5C3F7" />
        <circle cx="108" cy="129" r="2.6" fill="#FDE19A" />

        <g className="garden-sway">
          {/* Sculpted twisted wisteria trunk */}
          <path
            d="M72 129 C77 109, 73 91, 78 70 L88 70 C86 92, 91 109, 96 129 Z"
            fill="#5F4838"
          />
          <path d="M80 86 L53 68" stroke="#5F4838" strokeWidth="4.6" strokeLinecap="round" />
          <path d="M85 84 L112 68" stroke="#5F4838" strokeWidth="4.6" strokeLinecap="round" />

          {/* Soft sage foliage crown */}
          <circle cx="54" cy="64" r="22" fill="#4C865A" />
          <circle cx="110" cy="64" r="22" fill="#457B53" />
          <circle cx="82" cy="46" r="28" fill="#5D9969" />

          {/* Cascading Lilac & Violet Wisteria Flower Garlands! */}
          <circle cx="54" cy="59" r="22" fill="#9D7DD8" />
          <circle cx="110" cy="59" r="22" fill="#9270CE" />
          <circle cx="82" cy="44" r="29" fill="#B295E6" />
          <circle cx="75" cy="36" r="16" fill="#DCCBF9" fillOpacity="0.82" />

          {/* Hanging Wisteria Racemes */}
          {[
            {x: 42, y: 74, len: stage >= 2 ? 28 : 16},
            {x: 56, y: 78, len: stage >= 2 ? 32 : 18},
            {x: 70, y: 72, len: stage >= 2 ? 26 : 14},
            {x: 94, y: 72, len: stage >= 2 ? 28 : 14},
            {x: 108, y: 78, len: stage >= 2 ? 32 : 18},
            {x: 122, y: 74, len: stage >= 2 ? 24 : 14},
          ].map((g, i) => (
            <g key={i}>
              <ellipse cx={g.x} cy={g.y + g.len * 0.25} rx="5.5" ry="7.5" fill="#A687DF" />
              <ellipse cx={g.x} cy={g.y + g.len * 0.6} rx="4.5" ry="6.5" fill="#C6AFF0" />
              <ellipse cx={g.x} cy={g.y + g.len * 0.92} rx="3.2" ry="4.8" fill="#ECE1FF" />
            </g>
          ))}

          {/* Glowing golden fairy dust specks among wisteria */}
          <circle cx="62" cy="54" r="2.6" fill="#FFF3C8" />
          <circle cx="96" cy="50" r="2.8" fill="#FFF3C8" />
          <circle cx="82" cy="64" r="2.4" fill="#FDE092" />
        </g>
      </svg>
    );
  }

  // 3. GOLDEN MAGNOLIA & SUNLIT BLOSSOM TREE
  if (style === 'magnolia') {
    return (
      <svg viewBox="0 0 164 164" fill="none" className={className} aria-hidden="true">
        <ellipse cx="82" cy="134" rx="52" ry="12" fill="#182A1E" fillOpacity="0.22" />
        <ellipse cx="82" cy="76" rx="60" ry="52" fill="#FBE09B" fillOpacity={glowOpacity * 0.56} />

        <ellipse cx="82" cy="130" rx="40" ry="9.5" fill="#6F5136" />
        <ellipse cx="82" cy="128" rx="35" ry="7.2" fill="#4E8556" />
        <circle cx="58" cy="129" r="2.8" fill="#FCE094" />
        <circle cx="105" cy="129" r="2.8" fill="#F8B09E" />

        <g className="garden-sway">
          <path
            d="M71 129 C75 108, 75 88, 76 68 L88 68 C89 88, 91 108, 97 129 Z"
            fill="#684932"
          />
          <path d="M79 88 L55 72" stroke="#684932" strokeWidth="4.8" strokeLinecap="round" />
          <path d="M85 84 L109 70" stroke="#684932" strokeWidth="4.8" strokeLinecap="round" />

          {/* Sunlit Emerald & Golden-Green Crown */}
          <circle cx="52" cy="70" r="25" fill="#3C7549" />
          <circle cx="112" cy="70" r="25" fill="#356B43" />
          <circle cx="82" cy="48" r="32" fill="#4F8F5B" />
          <circle cx="66" cy="58" r="22" fill="#65A76E" />
          <circle cx="99" cy="58" r="20" fill="#4B8856" />
          <circle cx="78" cy="36" r="16" fill="#99D192" fillOpacity="0.62" />

          {/* Abundant Large Golden-Cream & Apricot Magnolia Blossoms! */}
          {[
            {x: 54, y: 65, c: '#FFF5DA', inner: '#F5B853'},
            {x: 78, y: 40, c: '#FFEAB5', inner: '#EE9B48'},
            {x: 102, y: 56, c: '#FFF5DA', inner: '#F5B853'},
            {x: 68, y: 54, c: '#FCD58E', inner: '#E98F54'},
            {x: 92, y: 68, c: '#FFEAB5', inner: '#F2A94E'},
            {x: 114, y: 72, c: '#FFF5DA', inner: '#F5B853'},
            {x: 45, y: 75, c: '#FCD58E', inner: '#E98F54'},
            {x: 84, y: 56, c: '#FFF8E6', inner: '#F5B853'},
          ].map((fl, i) => (
            <g key={i}>
              <circle cx={fl.x - 3.2} cy={fl.y - 1.5} r="4.2" fill={fl.c} />
              <circle cx={fl.x + 3.2} cy={fl.y - 1.5} r="4.2" fill={fl.c} />
              <circle cx={fl.x} cy={fl.y - 4} r="4.2" fill={fl.c} />
              <circle cx={fl.x} cy={fl.y + 1.5} r="4.2" fill={fl.c} />
              <circle cx={fl.x} cy={fl.y - 1} r="2.6" fill={fl.inner} />
            </g>
          ))}
        </g>
      </svg>
    );
  }

  // 4. ROSE-COVERED GARDEN HOME COTTAGE
  if (style === 'cottage') {
    return (
      <svg viewBox="0 0 164 164" fill="none" className={className} aria-hidden="true">
        <ellipse cx="82" cy="134" rx="52" ry="12" fill="#182A1E" fillOpacity="0.24" />
        <ellipse cx="82" cy="86" rx="56" ry="44" fill="#F9D58F" fillOpacity={glowOpacity * 0.52} />

        <path d="M32 128 H132 L138 135 H26 Z" fill="#CBBFA9" stroke="#5A5041" strokeWidth="1.1" />

        <rect x="102" y="46" width="12" height="26" rx="1.5" fill="#B16D4D" stroke="#5E3926" strokeWidth="1.2" />
        <path
          d="M108 42 C105 34, 114 31, 111 22"
          stroke="#FFF6E5"
          strokeWidth="2.6"
          strokeLinecap="round"
          strokeOpacity="0.74"
        />

        <rect x="42" y="76" width="80" height="52" rx="3" fill="#FFF7E8" stroke="#5C4E3D" strokeWidth="1.5" />
        <path
          d="M32 80 L82 42 L132 80 Z"
          fill="#CA7354"
          stroke="#6A3825"
          strokeWidth="1.6"
          strokeLinejoin="round"
        />
        <path
          d="M72 128 V100 C72 93, 92 93, 92 100 V128 Z"
          fill="#7D5232"
          stroke="#4A2E1A"
          strokeWidth="1.4"
        />
        <rect x="50" y="88" width="14" height="16" rx="2" fill="#FBD586" stroke="#6B4D2B" strokeWidth="1.2" />
        <rect x="100" y="88" width="14" height="16" rx="2" fill="#FBD586" stroke="#6B4D2B" strokeWidth="1.2" />

        {/* Abundant climbing pink & cream roses along roofline and flowerboxes */}
        <circle cx="38" cy="120" r="11" fill="#498354" />
        <circle cx="126" cy="120" r="11" fill="#498354" />
        <circle cx="62" cy="76" r="6" fill="#5A9865" />
        <circle cx="71" cy="74" r="5" fill="#6DAC74" />
        <circle cx="96" cy="76" r="5.5" fill="#5A9865" />
        <circle cx="36" cy="116" r="3.4" fill="#F59AB0" />
        <circle cx="43" cy="120" r="3" fill="#FDE096" />
        <circle cx="124" cy="116" r="3.4" fill="#F59AB0" />
        <circle cx="131" cy="120" r="3" fill="#FDE096" />
        <circle cx="63" cy="75" r="3" fill="#F79CB3" />
        <circle cx="97" cy="75" r="3" fill="#FAD27C" />
        <circle cx="57" cy="105" r="2.8" fill="#F59AB0" />
        <circle cx="107" cy="105" r="2.8" fill="#F59AB0" />
      </svg>
    );
  }

  // 5. FLORAL GREENHOUSE
  return (
    <svg viewBox="0 0 164 164" fill="none" className={className} aria-hidden="true">
      <ellipse cx="82" cy="134" rx="52" ry="12" fill="#182A1E" fillOpacity="0.22" />
      <ellipse cx="82" cy="84" rx="54" ry="44" fill="#B2E4DA" fillOpacity={glowOpacity * 0.5} />
      <rect x="36" y="122" width="92" height="9" rx="2.5" fill="#C9BEA9" stroke="#535147" strokeWidth="1.2" />
      <path
        d="M42 122 V78 L82 48 L122 78 V122 Z"
        fill="#F0FAF6"
        fillOpacity="0.82"
        stroke="#34564B"
        strokeWidth="1.6"
      />
      {/* Colorful blooming orchids & hydrangeas inside */}
      <circle cx="61" cy="110" r="13" fill="#4B8C59" />
      <circle cx="103" cy="109" r="13" fill="#3E7C4E" />
      <circle cx="82" cy="94" r="16" fill="#60A870" />
      <circle cx="74" cy="86" r="4.2" fill="#F6A1B7" />
      <circle cx="90" cy="89" r="4.2" fill="#FBD37E" />
      <circle cx="60" cy="103" r="3.6" fill="#C5A9EE" />
      <circle cx="104" cy="102" r="3.6" fill="#F6A1B7" />
      <path
        d="M62 63 V122 M82 48 V122 M102 63 V122 M42 84 H122 M42 103 H122"
        stroke="#34564B"
        strokeWidth="1.2"
        strokeOpacity="0.6"
      />
      <circle cx="82" cy="43" r="4" fill="#E8B362" />
    </svg>
  );
};

/**
 * Animated Lively Flower Character — Each Flower Has Its Own Species, Expression & Motion!
 */
export const HabitPlantSVG: React.FC<{
  stage: 0 | 1 | 2 | 3;
  wateredToday: boolean;
  justWatered?: boolean;
  personality?: FlowerPersonalityId;
  className?: string;
}> = ({stage, wateredToday, justWatered, personality = 'sunflower', className = 'w-22 h-22'}) => {
  const animClass = justWatered
    ? 'flower-jump-pop'
    : personality === 'daisy'
      ? 'flower-dance'
      : personality === 'sunflower' || personality === 'rose'
        ? 'flower-bob'
        : 'flower-breath';

  // Expressive adorable eyes & smile inside the flower face
  const renderFace = (cx: number, cy: number, ink = '#3B281B') => (
    <g>
      {/* Rosy blush cheeks */}
      <ellipse cx={cx - 6.8} cy={cy + 2.2} rx="2.4" ry="1.3" fill="#F2858E" opacity={wateredToday ? '0.85' : '0.45'} />
      <ellipse cx={cx + 6.8} cy={cy + 2.2} rx="2.4" ry="1.3" fill="#F2858E" opacity={wateredToday ? '0.85' : '0.45'} />

      {wateredToday ? (
        // Super happy joyful curved ^ ^ eyes when watered today!
        <g stroke={ink} strokeWidth="1.65" strokeLinecap="round" fill="none">
          <path d={`M ${cx - 5.5} ${cy - 0.5} Q ${cx - 3.6} ${cy - 3.2}, ${cx - 1.7} ${cy - 0.5}`} />
          <path d={`M ${cx + 1.7} ${cy - 0.5} Q ${cx + 3.6} ${cy - 3.2}, ${cx + 5.5} ${cy - 0.5}`} />
          <path d={`M ${cx - 3.2} ${cy + 2.4} Q ${cx} ${cy + 5.5}, ${cx + 3.2} ${cy + 2.4}`} />
        </g>
      ) : personality === 'bluebell' || personality === 'lotus' ? (
        // Calm sleepy serene eyes
        <g stroke={ink} strokeWidth="1.55" strokeLinecap="round" fill="none">
          <path d={`M ${cx - 5.2} ${cy - 1} Q ${cx - 3.5} ${cy + 0.8}, ${cx - 1.8} ${cy - 1}`} />
          <path d={`M ${cx + 1.8} ${cy - 1} Q ${cx + 3.5} ${cy + 0.8}, ${cx + 5.2} ${cy - 1}`} />
          <path d={`M ${cx - 2.2} ${cy + 2.6} Q ${cx} ${cy + 4.2}, ${cx + 2.2} ${cy + 2.6}`} />
        </g>
      ) : (
        // Bright curious blinking eyes + sweet little smile
        <g>
          <g className="flower-blink">
            <circle cx={cx - 3.8} cy={cy - 1} r="1.65" fill={ink} />
            <circle cx={cx - 3.2} cy={cy - 1.6} r="0.55" fill="#FFFFFF" />
            <circle cx={cx + 3.8} cy={cy - 1} r="1.65" fill={ink} />
            <circle cx={cx + 4.4} cy={cy - 1.6} r="0.55" fill="#FFFFFF" />
          </g>
          <path
            d={`M ${cx - 2.4} ${cy + 2.4} Q ${cx} ${cy + 4.6}, ${cx + 2.4} ${cy + 2.4}`}
            stroke={ink}
            strokeWidth="1.45"
            strokeLinecap="round"
            fill="none"
          />
        </g>
      )}
    </g>
  );

  // Subtle growth scale so even a day-1 flower feels alive and adorable, while streaks make it grand!
  const bloomScale = stage === 0 ? 0.84 : stage === 1 ? 0.92 : stage === 2 ? 1.0 : 1.07;

  return (
    <svg viewBox="0 0 104 104" fill="none" className={className} aria-hidden="true">
      {/* Radiant magic glow behind watered flower */}
      {wateredToday && (
        <circle cx="52" cy="46" r="40" fill="#FBE098" fillOpacity="0.34" />
      )}

      {/* Soft ground shadow */}
      <ellipse cx="52" cy="93" rx="28" ry="5.5" fill="#142319" fillOpacity="0.26" />

      {/* Warm handcrafted terracotta pot with painted cream rim */}
      <path
        d="M26 72 H78 L71 91 C71 93.5, 33 93.5, 33 91 Z"
        fill="#CD7E56"
        stroke="#704028"
        strokeWidth="1.4"
      />
      <rect x="23" y="66" width="58" height="8" rx="3.2" fill="#DE926A" stroke="#704028" strokeWidth="1.3" />
      <path d="M32 79 H72" stroke="#F6DEC5" strokeWidth="1.4" strokeDasharray="3 4" strokeOpacity="0.6" />
      <ellipse cx="52" cy="67" rx="24" ry="4" fill={wateredToday ? '#473021' : '#73533C'} />

      {/* Animated Living Flower Character */}
      <g className={animClass}>
        <g transform={`translate(52, 66) scale(${bloomScale}) translate(-52, -66)`}>
          {/* Leafy green stem */}
          <path d="M52 67 C52 55, 51 45, 52 35" stroke="#428652" strokeWidth="3.8" strokeLinecap="round" />
          <path d="M52 56 C36 52, 34 42, 44 43 C49 44, 52 51, 52 56 Z" fill="#5CA866" />
          <path d="M52 54 C68 50, 70 40, 60 41 C55 42, 52 49, 52 54 Z" fill="#77C47B" />

          {/* SPECIES 1: SUNNY SUNFLOWER */}
          {personality === 'sunflower' && (
            <g>
              {Array.from({length: 12}).map((_, i) => {
                const angle = i * 30;
                return (
                  <ellipse
                    key={i}
                    cx="52"
                    cy="18"
                    rx="4.6"
                    ry="9.5"
                    fill={i % 2 === 0 ? '#F9C449' : '#FDE07D'}
                    stroke="#D18E22"
                    strokeWidth="0.7"
                    transform={`rotate(${angle} 52 33)`}
                  />
                );
              })}
              <circle cx="52" cy="33" r="12.5" fill="#FBE8B6" stroke="#B6762C" strokeWidth="1.5" />
              {renderFace(52, 33, '#513119')}
            </g>
          )}

          {/* SPECIES 2: BLUSH TULIP */}
          {personality === 'tulip' && (
            <g>
              <path
                d="M36 33 C36 18, 46 15, 52 24 C58 15, 68 18, 68 33 C68 44, 60 48, 52 48 C44 48, 36 44, 36 33 Z"
                fill="#F58FA9"
                stroke="#B85571"
                strokeWidth="1.2"
              />
              <path
                d="M44 21 C48 13, 56 13, 60 21 C56 26, 48 26, 44 21 Z"
                fill="#FBB9CA"
              />
              <ellipse cx="52" cy="35" rx="11.5" ry="9.5" fill="#FFD9E3" />
              {renderFace(52, 35, '#5E2B3A')}
            </g>
          )}

          {/* SPECIES 3: BOUNCY STAR DAISY */}
          {personality === 'daisy' && (
            <g>
              {Array.from({length: 10}).map((_, i) => {
                const angle = i * 36;
                return (
                  <ellipse
                    key={i}
                    cx="52"
                    cy="17"
                    rx="4.8"
                    ry="9.2"
                    fill="#FFFDF7"
                    stroke="#D6CEBE"
                    strokeWidth="0.9"
                    transform={`rotate(${angle} 52 33)`}
                  />
                );
              })}
              <circle cx="52" cy="33" r="11.8" fill="#FAD165" stroke="#C58E25" strokeWidth="1.2" />
              {renderFace(52, 33, '#523415')}
            </g>
          )}

          {/* SPECIES 4: STARRY BELLFLOWER */}
          {personality === 'bluebell' && (
            <g>
              {/* Graceful curved fairy stem & hanging luminous bell */}
              <path d="M52 38 C52 22, 65 20, 64 31" stroke="#428652" strokeWidth="3" strokeLinecap="round" fill="none" />
              <path d="M52 40 C52 25, 39 23, 40 32" stroke="#428652" strokeWidth="2.4" strokeLinecap="round" fill="none" />
              {/* Small companion chime bell */}
              <path
                d="M33 36 C33 27, 46 27, 46 36 L48 40 L31 40 Z"
                fill="#A7BAF6"
                stroke="#5F74BA"
                strokeWidth="1"
              />
              {/* Main singing bellflower face */}
              <path
                d="M41 33 C41 18, 66 18, 66 33 L70 43 C62 46, 45 46, 37 43 Z"
                fill="#8EA5F0"
                stroke="#4D61A8"
                strokeWidth="1.2"
              />
              <ellipse cx="53.5" cy="34" rx="11" ry="9" fill="#DCE5FF" />
              {renderFace(53.5, 34, '#2A3563')}
              {/* Tiny musical stardust sparkle */}
              <circle cx="71" cy="24" r="2.2" fill="#FCE69E" />
            </g>
          )}

          {/* SPECIES 5: VELVET ROYAL ROSE */}
          {personality === 'rose' && (
            <g>
              <circle cx="43" cy="28" r="10" fill="#DE5F70" />
              <circle cx="61" cy="28" r="10" fill="#DE5F70" />
              <circle cx="52" cy="22" r="10.5" fill="#E86F7E" />
              <circle cx="45" cy="38" r="9.5" fill="#D45364" />
              <circle cx="59" cy="38" r="9.5" fill="#D45364" />
              <circle cx="52" cy="32" r="12.5" fill="#F9B5BE" stroke="#C44C5C" strokeWidth="1.2" />
              <path d="M44 25 Q52 21, 60 25" stroke="#D96070" strokeWidth="1.4" fill="none" strokeLinecap="round" />
              {renderFace(52, 33, '#571E28')}
            </g>
          )}

          {/* SPECIES 6: SERENE LOTUS */}
          {personality === 'lotus' && (
            <g>
              <ellipse cx="38" cy="38" rx="9" ry="5.5" transform="rotate(-24 38 38)" fill="#F7B7B2" />
              <ellipse cx="66" cy="38" rx="9" ry="5.5" transform="rotate(24 66 38)" fill="#F7B7B2" />
              <ellipse cx="42" cy="30" rx="8" ry="10" transform="rotate(-28 42 30)" fill="#FCD1CA" />
              <ellipse cx="62" cy="30" rx="8" ry="10" transform="rotate(28 62 30)" fill="#FCD1CA" />
              <ellipse cx="52" cy="28" rx="9.5" ry="13" fill="#FFF1EC" stroke="#E19991" strokeWidth="1.1" />
              <circle cx="52" cy="33" r="10.5" fill="#FFF6F2" />
              {renderFace(52, 33, '#5C3434')}
            </g>
          )}

          {/* Crown golden sparkle on thriving streaks */}
          {stage >= 3 && (
            <path
              d="M52 5 L53.5 9.2 L57.7 10.7 L53.5 12.2 L52 16.4 L50.5 12.2 L46.3 10.7 L50.5 9.2 Z"
              fill="#FBE08C"
            />
          )}
        </g>
      </g>

      {/* Sparkling water droplets & heart-petal burst on fresh watering */}
      {justWatered && (
        <g>
          <path
            d="M34 15 C34 15, 30 21, 34 23.5 C38 21, 34 15, 34 15 Z"
            fill="#7AD6EB"
            className="garden-water-drop"
          />
          <path
            d="M52 10 C52 10, 48 16, 52 18.5 C56 16, 52 10, 52 10 Z"
            fill="#A6EEFC"
            className="garden-water-drop"
            style={{animationDelay: '0.12s'}}
          />
          <path
            d="M70 16 C70 16, 66 22, 70 24.5 C74 22, 70 16, 70 16 Z"
            fill="#7AD6EB"
            className="garden-water-drop"
            style={{animationDelay: '0.24s'}}
          />
          <circle
            cx="52"
            cy="52"
            r="20"
            stroke="#FBE098"
            strokeWidth="2.2"
            fill="none"
            className="world-bloom-ripple"
          />
        </g>
      )}
    </svg>
  );
};

/**
 * Interactive Meadow Wonderland Companion Flower (bounces & giggles when tapped!)
 */
export const MeadowCompanionFlowerSVG: React.FC<{
  personality: FlowerPersonalityId;
  popping?: boolean;
  className?: string;
}> = ({personality, popping, className = 'w-12 h-12'}) => {
  const petalColor =
    personality === 'sunflower'
      ? '#FAD062'
      : personality === 'tulip'
        ? '#F69AB3'
        : personality === 'daisy'
          ? '#FFFDF6'
          : personality === 'bluebell'
            ? '#9BB0F4'
            : personality === 'rose'
              ? '#EA7482'
              : '#FBCBC2';

  const centerColor =
    personality === 'daisy' ? '#F9CA56' : personality === 'sunflower' ? '#FFE8B4' : '#FFF7E8';

  const anim = popping
    ? 'flower-jump-pop'
    : personality === 'daisy'
      ? 'flower-dance'
      : personality === 'sunflower'
        ? 'flower-bob'
        : 'flower-breath';

  return (
    <svg viewBox="0 0 60 64" fill="none" className={className} aria-hidden="true">
      <ellipse cx="30" cy="58" rx="14" ry="3.5" fill="#172A1D" fillOpacity="0.22" />
      <g className={anim}>
        <path d="M30 56 V31" stroke="#428550" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M30 46 C20 43, 19 37, 26 38 C29 39, 30 43, 30 46 Z" fill="#63AA6B" />
        <path d="M30 44 C40 41, 41 35, 34 36 C31 37, 30 41, 30 44 Z" fill="#7AC27E" />
        {[0, 60, 120, 180, 240, 300].map((deg) => (
          <ellipse
            key={deg}
            cx="30"
            cy="15"
            rx="4.6"
            ry="7.5"
            fill={petalColor}
            transform={`rotate(${deg} 30 25)`}
          />
        ))}
        <circle cx="30" cy="25" r="8.5" fill={centerColor} stroke="rgba(90,55,35,0.22)" strokeWidth="1" />
        <circle cx="27.4" cy="24.2" r="1.2" fill="#462C1C" />
        <circle cx="32.6" cy="24.2" r="1.2" fill="#462C1C" />
        <path d="M28 26.8 Q30 28.8, 32 26.8" stroke="#462C1C" strokeWidth="1.2" strokeLinecap="round" fill="none" />
        <ellipse cx="25.2" cy="26.2" rx="1.6" ry="0.9" fill="#F28A96" opacity="0.7" />
        <ellipse cx="34.8" cy="26.2" rx="1.6" ry="0.9" fill="#F28A96" opacity="0.7" />
      </g>
    </svg>
  );
};

/**
 * Live Moon Phase Disc rendered inside the Garden Sky
 */
export const GardenMoonDiscSVG: React.FC<{
  phaseAngle: number;
  size?: number;
}> = ({phaseAngle, size = 44}) => {
  const rad = ((phaseAngle % 360) * Math.PI) / 180;
  const rx = Math.abs(Math.cos(rad)) * 18;
  const isWaxing = phaseAngle < 180;
  const sweepInner = Math.cos(rad) >= 0 ? (isWaxing ? 0 : 1) : isWaxing ? 1 : 0;

  return (
    <svg width={size} height={size} viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <circle cx="24" cy="24" r="22" fill="#F8DB9B" fillOpacity="0.22" />
      <circle cx="24" cy="24" r="18" fill="#1F323A" stroke="#ECD094" strokeWidth="1.25" />
      {phaseAngle > 6 && phaseAngle < 354 && (
        <path
          d={
            isWaxing
              ? `M 24 6 A 18 18 0 0 1 24 42 A ${rx} 18 0 0 ${sweepInner} 24 6 Z`
              : `M 24 6 A 18 18 0 0 0 24 42 A ${rx} 18 0 0 ${sweepInner} 24 6 Z`
          }
          fill="#FFF0C8"
        />
      )}
    </svg>
  );
};
