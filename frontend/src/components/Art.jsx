export function HeroArt() {
  return (
    <svg
      viewBox="0 0 640 560"
      className="hero-plate"
      role="img"
      aria-label="A clay-style plate of freshly rescued food surrounded by fresh leaves"
    >
      <defs>
        <linearGradient id="ha-blob" x1="120" y1="60" x2="520" y2="500" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EEF4E2" />
          <stop offset="1" stopColor="#E2ECCF" />
        </linearGradient>
        <radialGradient id="ha-plate" cx="0.38" cy="0.28" r="0.9">
          <stop stopColor="#FFFFFF" />
          <stop offset="0.7" stopColor="#F6F8F0" />
          <stop offset="1" stopColor="#E4EAD8" />
        </radialGradient>
        <radialGradient id="ha-inner" cx="0.42" cy="0.3" r="0.85">
          <stop stopColor="#FBFCF7" />
          <stop offset="1" stopColor="#EDF2E3" />
        </radialGradient>
        <linearGradient id="ha-rice" x1="230" y1="270" x2="330" y2="400" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF9EA" />
          <stop offset="1" stopColor="#F3E9CB" />
        </linearGradient>
        <linearGradient id="ha-greens" x1="300" y1="250" x2="420" y2="360" gradientUnits="userSpaceOnUse">
          <stop stopColor="#7FA469" />
          <stop offset="1" stopColor="#4F7C44" />
        </linearGradient>
        <linearGradient id="ha-curry" x1="350" y1="290" x2="450" y2="380" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E5A26E" />
          <stop offset="1" stopColor="#C97F4C" />
        </linearGradient>
        <linearGradient id="ha-tomato" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#F08A6B" />
          <stop offset="1" stopColor="#D9604A" />
        </linearGradient>
        <linearGradient id="ha-lemon" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FBEDA6" />
          <stop offset="1" stopColor="#F0D466" />
        </linearGradient>
        <linearGradient id="ha-cup" x1="470" y1="120" x2="560" y2="220" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DCEBC7" />
          <stop offset="1" stopColor="#B9D49A" />
        </linearGradient>
        <filter id="ha-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="18" stdDeviation="16" floodColor="#234C37" floodOpacity="0.18" />
        </filter>
        <filter id="ha-soft" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#234C37" floodOpacity="0.16" />
        </filter>
      </defs>

      <path
        d="M92 274C64 138 208 24 382 38c174 14 244 146 212 286-30 132-168 206-318 182C150 486 116 392 92 274Z"
        fill="url(#ha-blob)"
      />

      <g opacity="0.55" stroke="#FFFFFF" strokeWidth="7" strokeLinecap="round" fill="none">
        <path d="M252 214c-14-22 14-34 0-56" />
        <path d="M312 202c-14-22 14-34 0-56" />
        <path d="M372 214c-14-22 14-34 0-56" />
      </g>

      <ellipse cx="322" cy="474" rx="216" ry="34" fill="#234C37" opacity="0.12" />

      <g filter="url(#ha-shadow)">
        <ellipse cx="322" cy="356" rx="236" ry="150" fill="url(#ha-plate)" />
        <ellipse cx="322" cy="356" rx="236" ry="150" fill="none" stroke="#FFFFFF" strokeWidth="3" opacity="0.7" />
        <ellipse cx="322" cy="352" rx="186" ry="114" fill="url(#ha-inner)" />
        <ellipse cx="322" cy="352" rx="186" ry="114" fill="none" stroke="#DCE4D2" strokeWidth="2" />
      </g>

      <g>
        <path
          d="M232 352c-8-44 26-82 76-86 34-3 54 12 58 34 3 18-8 36-26 44-16 7-24 22-46 24-28 3-56-3-62-16Z"
          fill="url(#ha-rice)"
        />
        <g fill="#E8D9AE" opacity="0.8">
          <circle cx="262" cy="322" r="2.4" />
          <circle cx="298" cy="304" r="2.1" />
          <circle cx="330" cy="316" r="2.4" />
          <circle cx="278" cy="348" r="2.2" />
          <circle cx="312" cy="344" r="2.1" />
          <circle cx="344" cy="336" r="2.4" />
          <circle cx="292" cy="326" r="1.8" />
        </g>
      </g>

      <g filter="url(#ha-soft)">
        <path
          d="M352 372c-14-30 2-58 34-74 26-13 58-10 74 6 18 18 14 48-6 66-22 20-56 20-78 12-10-4-20-4-24-10Z"
          fill="url(#ha-curry)"
        />
        <path
          d="M370 356c6-16 20-28 38-32M392 378c10-14 28-22 46-20"
          stroke="#B96C3C"
          strokeWidth="4"
          strokeLinecap="round"
          fill="none"
          opacity="0.5"
        />
      </g>

      <g filter="url(#ha-soft)">
        <path
          d="M246 304c-20-22-18-48 2-58 22-11 46 6 52 30 4 18-6 34-22 38-14 4-24-2-32-10Z"
          fill="url(#ha-greens)"
        />
        <path
          d="M272 332c-16-16-16-38 0-50 18-13 42-4 50 14 7 16-1 34-16 42-12 6-24 2-34-6Z"
          fill="#5E8C4F"
        />
        <path
          d="M260 292c8-10 22-16 34-14M278 316c6-9 18-14 28-12"
          stroke="#CBDDAA"
          strokeWidth="3.4"
          strokeLinecap="round"
          fill="none"
          opacity="0.75"
        />
      </g>

      <g filter="url(#ha-soft)">
        <g>
          <circle cx="424" cy="300" r="22" fill="url(#ha-tomato)" />
          <circle cx="424" cy="300" r="12" fill="#F5B09B" />
          <g stroke="#FBE3D9" strokeWidth="2.6" strokeLinecap="round">
            <path d="M424 289v22M413 300h22M416 292l16 16M432 292l-16 16" />
          </g>
        </g>
        <g transform="translate(390 268) scale(.8)">
          <circle cx="424" cy="300" r="22" fill="#E57C5F" />
          <circle cx="424" cy="300" r="12" fill="#F5B09B" />
          <g stroke="#FBE3D9" strokeWidth="2.6" strokeLinecap="round">
            <path d="M424 289v22M413 300h22M416 292l16 16M432 292l-16 16" />
          </g>
        </g>
      </g>

      <g filter="url(#ha-soft)">
        <path d="M452 348a30 30 0 0 1 0 0Z" fill="url(#ha-lemon)" />
        <path d="M444 340a26 26 0 0 1 52 0Z" fill="url(#ha-lemon)" />
        <path d="M444 340a26 26 0 0 0 52 0" fill="#F7E9A9" />
        <path d="M452 340a18 18 0 0 0 36 0" fill="none" stroke="#F0D466" strokeWidth="2.4" />
        <path d="M470 322v36M452 340h36M457 327l26 26M483 327l-26 26" stroke="#FBF3C8" strokeWidth="2" opacity="0.9" />
      </g>

      <g stroke="#E8EEDC" strokeWidth="3" strokeLinecap="round" opacity="0.9">
        <path d="M300 388c26 8 58 6 84-4" fill="none" />
      </g>

      <g fill="#57874B">
        <path d="M196 300c-16-16-10-38 10-40 20-2 30 16 24 32-4 12-22 20-34 8Z" opacity="0.9" />
        <path d="M212 314c-2-14 10-24 24-20 12 4 16 18 8 28-8 10-30 6-32-8Z" opacity="0.7" />
      </g>
      <path d="M232 328c-12-20-34-26-52-18" stroke="#4F7C44" strokeWidth="3" fill="none" strokeLinecap="round" opacity="0.55" />

      <g filter="url(#ha-soft)">
        <path
          d="M498 158c0-14 10-24 24-24h10c14 0 24 10 24 24v28c0 22-12 38-29 38s-29-16-29-38v-28Z"
          fill="url(#ha-cup)"
          transform="translate(6 -14)"
        />
        <path
          d="M562 162c14 2 22 12 22 24s-10 22-24 22"
          fill="none"
          stroke="#B9D49A"
          strokeWidth="10"
          strokeLinecap="round"
          transform="translate(6 -14)"
        />
        <g opacity="0.7" stroke="#FFFFFF" strokeWidth="4" strokeLinecap="round" fill="none">
          <path d="M522 112c-8-12 8-18 0-30" />
          <path d="M544 116c-8-12 8-18 0-30" />
        </g>
      </g>

      <g filter="url(#ha-soft)">
        <path d="M150 154c22 16 44 10 52-10 8-22-8-42-30-44-24-2-40 20-38 38 2 10 8 12 16 16Z" fill="#CBDDAA" />
        <path d="M150 140c10-2 20-8 26-18" stroke="#9CBA7E" strokeWidth="3" fill="none" strokeLinecap="round" />
      </g>

      <g opacity="0.8">
        <circle cx="118" cy="352" r="7" fill="#F6DF8C" />
        <circle cx="96" cy="392" r="4" fill="#FFCF9F" />
        <circle cx="540" cy="330" r="5" fill="#DCEBC7" />
        <circle cx="566" cy="382" r="3.4" fill="#DCEBC7" />
      </g>
    </svg>
  );
}

export function DonationBag() {
  return (
    <svg viewBox="0 0 220 210" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="db-body" x1="48" y1="68" x2="174" y2="192" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FCE9A6" />
          <stop offset="1" stopColor="#EDC868" />
        </linearGradient>
        <linearGradient id="db-cuff" x1="44" y1="54" x2="176" y2="92" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFF4CC" />
          <stop offset="1" stopColor="#F5DA82" />
        </linearGradient>
        <linearGradient id="db-heart" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#34B27B" />
          <stop offset="1" stopColor="#14533B" />
        </linearGradient>
        <filter id="db-shadow" x="-30%" y="-30%" width="160%" height="160%">
          <feDropShadow dx="0" dy="12" stdDeviation="10" floodColor="#0D3B29" floodOpacity="0.28" />
        </filter>
      </defs>
      <ellipse cx="110" cy="192" rx="64" ry="9" fill="#0D3B29" opacity="0.26" />
      <g filter="url(#db-shadow)">
        {/* Handle behind cuff */}
        <path
          d="M82 62c0-18 12-30 28-30s28 12 28 30"
          fill="none"
          stroke="#C89F3D"
          strokeWidth="8"
          strokeLinecap="round"
        />
        <path
          d="M82 62c0-18 12-30 28-30s28 12 28 30"
          fill="none"
          stroke="#FBE7A3"
          strokeWidth="2.5"
          strokeLinecap="round"
          opacity="0.55"
        />
        {/* Bag main body */}
        <path
          d="M52 78h116l-8 94c-1 10-8 16-18 16H78c-10 0-17-6-18-16l-8-94Z"
          fill="url(#db-body)"
        />
        {/* Subtle side shading */}
        <path
          d="M150 78h18l-8 94c-1 10-8 16-18 16h-6c8-2 12-8 13-16l1-94Z"
          fill="#DFB54B"
          opacity="0.35"
        />
        {/* Rounded top cuff */}
        <rect x="44" y="56" width="132" height="28" rx="12" fill="url(#db-cuff)" />
        <path d="M56 84h108" stroke="#D7AE47" strokeWidth="2.5" strokeLinecap="round" opacity="0.45" />
        {/* Handle grommets */}
        <circle cx="82" cy="64" r="4" fill="#B98E2D" />
        <circle cx="138" cy="64" r="4" fill="#B98E2D" />
        {/* Centered badge & heart */}
        <circle cx="110" cy="134" r="24" fill="#FFF8DE" opacity="0.72" />
        <g transform="translate(96 121)">
          <path
            d="M14 26C6 20 0 13 0 7 0 2 4-1 8-1c3 0 5 1 6 4 1-3 3-4 6-4 4 0 8 3 8 8 0 6-6 13-14 19Z"
            fill="url(#db-heart)"
          />
        </g>
      </g>
      {/* Subtle botanical sparkle accents */}
      <g fill="#D9F5E3" opacity="0.85">
        <circle cx="34" cy="96" r="3.5" />
        <circle cx="186" cy="118" r="4.5" />
      </g>
      <path d="M178 46l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5 2.5-6Z" fill="#FDE68A" opacity="0.85" />
    </svg>
  );
}

export function BowlArt() {
  return (
    <svg viewBox="0 0 220 200" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="ba-bowl" x1="50" y1="96" x2="176" y2="184" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFD9AF" />
          <stop offset="1" stopColor="#EFA35D" />
        </linearGradient>
        <linearGradient id="ba-rim" x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#FFE7C9" />
          <stop offset="1" stopColor="#F7BE83" />
        </linearGradient>
        <linearGradient id="ba-green" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#8DB277" />
          <stop offset="1" stopColor="#57874B" />
        </linearGradient>
        <filter id="ba-shadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="12" stdDeviation="9" floodColor="#8C5314" floodOpacity="0.3" />
        </filter>
      </defs>
      <ellipse cx="110" cy="186" rx="72" ry="10" fill="#8C5314" opacity="0.2" />
      <g filter="url(#ba-shadow)">
        <path d="M40 104h140c-4 44-32 72-70 72s-66-28-70-72Z" fill="url(#ba-bowl)" />
        <ellipse cx="110" cy="104" rx="70" ry="16" fill="url(#ba-rim)" />
        <ellipse cx="110" cy="104" rx="58" ry="11" fill="#FFF4E0" />
        <g>
          <circle cx="84" cy="96" r="16" fill="url(#ba-green)" />
          <circle cx="104" cy="88" r="19" fill="#6D9A5B" />
          <circle cx="126" cy="94" r="16" fill="url(#ba-green)" />
          <circle cx="140" cy="100" r="11" fill="#57874B" />
          <circle cx="118" cy="102" r="10" fill="#E57C5F" />
          <circle cx="96" cy="104" r="8" fill="#F08A6B" />
          <path d="M70 106c6-4 12-5 18-3" stroke="#F6DF8C" strokeWidth="5" strokeLinecap="round" />
        </g>
        <ellipse cx="110" cy="110" rx="70" ry="14" fill="none" stroke="#FFE7C9" strokeWidth="3" opacity="0.8" />
        <path d="M60 132c8 20 24 32 46 34" stroke="#FBE0BE" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.7" />
      </g>
      <g transform="translate(152 44) rotate(18)">
        <rect x="0" y="0" width="9" height="74" rx="4.5" fill="#D9B98A" />
        <ellipse cx="4.5" cy="-4" rx="9" ry="12" fill="#EAD2A8" />
      </g>
      <g opacity="0.85" stroke="#8C5314" strokeWidth="3" strokeLinecap="round" fill="none">
        <path d="M78 62c-7-10 7-16 0-26" opacity="0.4" />
        <path d="M104 56c-7-10 7-16 0-26" opacity="0.3" />
      </g>
      <g fill="#57874B" opacity="0.7">
        <path d="M30 66c8-12 24-14 32-4 6 9 0 20-12 22-12 2-24-8-20-18Z" />
        <circle cx="184" cy="142" r="5" fill="#F6DF8C" />
      </g>
    </svg>
  );
}

export function ImpactArt({ className = '' }) {
  return (
    <svg viewBox="0 0 240 220" className={className} role="img" aria-hidden="true">
      <defs>
        <linearGradient id="ia-heart" x1="70" y1="60" x2="180" y2="180" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DCEBC7" />
          <stop offset="0.55" stopColor="#A7C98C" />
          <stop offset="1" stopColor="#6D9A5B" />
        </linearGradient>
        <linearGradient id="ia-leaf" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#F6DF8C" />
          <stop offset="1" stopColor="#D8B45C" />
        </linearGradient>
        <filter id="ia-shadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="14" stdDeviation="12" floodColor="#000000" floodOpacity="0.28" />
        </filter>
      </defs>
      <circle cx="120" cy="112" r="96" fill="none" stroke="#F3F8EC" strokeOpacity="0.14" strokeWidth="2" strokeDasharray="3 9" />
      <circle cx="120" cy="112" r="74" fill="none" stroke="#F3F8EC" strokeOpacity="0.1" strokeWidth="2" />
      <g filter="url(#ia-shadow)">
        <path
          d="M120 186c-34-24-64-50-64-84 0-26 18-42 40-42 12 0 20 5 24 14 4-9 12-14 24-14 22 0 40 16 40 42 0 34-30 60-64 84Z"
          fill="url(#ia-heart)"
        />
        <path
          d="M120 168c-26-18-48-38-48-64 0-18 12-30 28-30 9 0 16 4 20 12 4-8 11-12 20-12 16 0 28 12 28 30 0 26-22 46-48 64Z"
          fill="#F3F8EC"
          opacity="0.22"
        />
        <path
          d="M120 138c-4-16 4-30 20-38 12-6 24-4 30 2-2 16-14 28-30 32-8 2-14 4-20 4Z"
          fill="url(#ia-leaf)"
        />
        <path d="M120 150c8-14 20-22 36-24" stroke="#F8FBF3" strokeWidth="3.4" strokeLinecap="round" fill="none" opacity="0.8" />
      </g>
      <g fill="#DCEBC7" opacity="0.85">
        <circle cx="205" cy="62" r="5" />
        <circle cx="34" cy="136" r="4" />
        <circle cx="188" cy="178" r="3.4" />
      </g>
      <g fill="#F6DF8C" opacity="0.75">
        <path d="M42 48l4 10 10 4-10 4-4 10-4-10-10-4 10-4 4-10Z" />
        <path d="M198 120l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" />
      </g>
    </svg>
  );
}

export function AuthArt() {
  return (
    <svg viewBox="0 0 420 460" role="img" aria-hidden="true">
      <defs>
        <linearGradient id="aa-plate" x1="90" y1="230" x2="330" y2="390" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E9EFDD" />
        </linearGradient>
        <linearGradient id="aa-dome" x1="120" y1="160" x2="300" y2="300" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DCEBC7" />
          <stop offset="1" stopColor="#AFCB93" />
        </linearGradient>
        <linearGradient id="aa-card" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#F3F6EE" />
        </linearGradient>
        <filter id="aa-shadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="16" stdDeviation="14" floodColor="#0C1F14" floodOpacity="0.35" />
        </filter>
      </defs>
      <circle cx="230" cy="250" r="170" fill="#F3F8EC" opacity="0.05" />
      <circle cx="230" cy="250" r="126" fill="none" stroke="#F3F8EC" strokeOpacity="0.12" strokeWidth="2" strokeDasharray="3 10" />

      <g filter="url(#aa-shadow)" transform="rotate(-4 210 320)">
        <ellipse cx="210" cy="322" rx="128" ry="76" fill="url(#aa-plate)" />
        <ellipse cx="210" cy="318" rx="102" ry="58" fill="#F8FAF1" />
        <g>
          <circle cx="180" cy="312" r="18" fill="#6D9A5B" />
          <circle cx="206" cy="302" r="21" fill="#7FA469" />
          <circle cx="232" cy="312" r="17" fill="#57874B" />
          <circle cx="246" cy="322" r="11" fill="#E57C5F" />
          <circle cx="210" cy="326" r="12" fill="#F6DF8C" />
        </g>
      </g>

      <g filter="url(#aa-shadow)">
        <path d="M212 282c-36 0-74-14-88-42-6-12 2-22 16-24l144-26c14-2 24 8 20 20-12 42-54 72-92 72Z" fill="url(#aa-dome)" opacity="0.95" />
        <path d="M212 268c-26 0-52-10-64-28" stroke="#F3F8EC" strokeWidth="5" strokeLinecap="round" fill="none" opacity="0.55" />
        <circle cx="282" cy="206" r="12" fill="#F3F8EC" opacity="0.85" />
      </g>

      <g filter="url(#aa-shadow)" transform="rotate(6 300 120)">
        <rect x="236" y="66" width="148" height="94" rx="18" fill="url(#aa-card)" />
        <rect x="254" y="84" width="34" height="34" rx="10" fill="#DCEBC7" />
        <path d="M264 101l6 6 12-14" stroke="#234C37" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        <rect x="300" y="88" width="64" height="8" rx="4" fill="#DDE4D5" />
        <rect x="300" y="104" width="46" height="7" rx="3.5" fill="#E8EDE1" />
        <rect x="254" y="132" width="110" height="9" rx="4.5" fill="#E8EDE1" />
      </g>

      <g filter="url(#aa-shadow)" transform="rotate(-8 120 128)">
        <rect x="42" y="80" width="128" height="86" rx="18" fill="url(#aa-card)" />
        <circle cx="76" cy="116" r="17" fill="#FFCF9F" />
        <path d="M69 116h14M76 109v14" stroke="#8C5314" strokeWidth="3" strokeLinecap="round" />
        <rect x="102" y="102" width="52" height="8" rx="4" fill="#DDE4D5" />
        <rect x="102" y="118" width="38" height="7" rx="3.5" fill="#E8EDE1" />
        <rect x="60" y="144" width="94" height="8" rx="4" fill="#E8EDE1" />
      </g>

      <g fill="#F6DF8C" opacity="0.9">
        <path d="M62 258l4 9 9 4-9 4-4 9-4-9-9-4 9-4 4-9Z" />
        <circle cx="356" cy="330" r="5" fill="#DCEBC7" />
        <circle cx="98" cy="392" r="4" fill="#DCEBC7" opacity="0.7" />
      </g>
      <path d="M330 372c18-12 36-10 46-2" stroke="#9CC383" strokeWidth="4" strokeLinecap="round" fill="none" opacity="0.7" />
    </svg>
  );
}

export function EmptyArt({ size = 110 }) {
  return (
    <svg viewBox="0 0 180 140" width={size} role="img" aria-hidden="true">
      <defs>
        <linearGradient id="ea-bowl" x1="0" y1="0" x2="1" y2="1">
          <stop stopColor="#F3F6EE" />
          <stop offset="1" stopColor="#E2EAD6" />
        </linearGradient>
      </defs>
      <ellipse cx="90" cy="122" rx="56" ry="8" fill="#234C37" opacity="0.08" />
      <path d="M34 72h112c-4 34-26 52-56 52S38 106 34 72Z" fill="url(#ea-bowl)" stroke="#D6DFCB" strokeWidth="2" />
      <ellipse cx="90" cy="72" rx="56" ry="12" fill="#F8FAF3" stroke="#D6DFCB" strokeWidth="2" />
      <ellipse cx="90" cy="72" rx="42" ry="8" fill="#EDF2E3" />
      <g stroke="#B9C7AC" strokeWidth="3" strokeLinecap="round" fill="none" opacity="0.7">
        <path d="M74 44c-5-8 5-12 0-20" />
        <path d="M94 40c-5-8 5-12 0-20" />
      </g>
      <path d="M140 60l16-22" stroke="#CBAF86" strokeWidth="5" strokeLinecap="round" />
      <ellipse cx="157" cy="35" rx="6" ry="8" fill="#E5D2AE" transform="rotate(24 157 35)" />
    </svg>
  );
}

export function SuccessArt({ size = 110 }) {
  return (
    <svg viewBox="0 0 130 130" width={size} role="img" aria-hidden="true">
      <defs>
        <linearGradient id="sa-ring" x1="20" y1="20" x2="110" y2="110" gradientUnits="userSpaceOnUse">
          <stop stopColor="#DCEBC7" />
          <stop offset="1" stopColor="#9CC383" />
        </linearGradient>
        <filter id="sa-shadow" x="-40%" y="-40%" width="180%" height="180%">
          <feDropShadow dx="0" dy="8" stdDeviation="8" floodColor="#234C37" floodOpacity="0.2" />
        </filter>
      </defs>
      <g filter="url(#sa-shadow)">
        <circle cx="65" cy="65" r="46" fill="url(#sa-ring)" />
        <circle cx="65" cy="65" r="36" fill="#FFFFFF" opacity="0.55" />
        <path d="M46 66l13 13 26-28" stroke="#234C37" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      </g>
      <g fill="#F6DF8C">
        <path d="M112 28l3 7 7 3-7 3-3 7-3-7-7-3 7-3 3-7Z" />
        <circle cx="18" cy="42" r="4" />
      </g>
      <g fill="#57874B" opacity="0.6">
        <circle cx="112" cy="100" r="3.6" />
        <circle cx="20" cy="96" r="3" />
      </g>
    </svg>
  );
}
