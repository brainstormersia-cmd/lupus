import { ROLE_DEFINITIONS } from '../shared/roles';
import type { RoleId } from '../shared/types';

// Bespoke hand-crafted gothic tarot SVG artwork for roles beyond the raster generate_image batch
export function RoleArt({ roleId, className = '' }: { roleId: RoleId; className?: string }) {
  const def = ROLE_DEFINITIONS[roleId];

  if (def.imageUrl) {
    return (
      <img
        src={def.imageUrl}
        alt={def.name}
        referrerPolicy="no-referrer"
        className={`w-full h-full object-cover object-center ${className}`}
      />
    );
  }

  return (
    <div
      className={`relative w-full h-full flex items-center justify-center overflow-hidden ${className}`}
      style={{
        background:
          roleId === 'strega'
            ? 'radial-gradient(circle at 50% 42%, #244530 0%, #0e1d17 55%, #070d0c 100%)'
            : roleId === 'guardia'
            ? 'radial-gradient(circle at 50% 38%, #3c331b 0%, #152128 55%, #070f15 100%)'
            : roleId === 'cacciatore'
            ? 'radial-gradient(circle at 50% 36%, #3f281a 0%, #1c1614 55%, #090808 100%)'
            : roleId === 'cupido'
            ? 'radial-gradient(circle at 50% 40%, #441d28 0%, #1a1119 58%, #09080d 100%)'
            : roleId === 'medium'
            ? 'radial-gradient(circle at 50% 40%, #2a2446 0%, #121524 58%, #070910 100%)'
            : roleId === 'indemoniato'
            ? 'radial-gradient(circle at 50% 38%, #47161e 0%, #1a0d12 58%, #080507 100%)'
            : 'radial-gradient(circle at 50% 38%, #2e291f 0%, #131d21 58%, #080d11 100%)',
      }}
    >
      {/* Ornate gothic SVG filigree border matching the painted tarot cards */}
      <svg viewBox="0 0 300 400" className="w-full h-full" aria-label={def.name}>
        <defs>
          <radialGradient id={`glow-${roleId}`} cx="50%" cy="46%" r="36%">
            <stop offset="0%" stopColor={def.accentHex} stopOpacity="0.45" />
            <stop offset="100%" stopColor={def.accentHex} stopOpacity="0" />
          </radialGradient>
        </defs>

        <rect x="0" y="0" width="300" height="400" fill={`url(#glow-${roleId})`} />

        {/* Subtle gothic arch frame leaving clean header/footer safe space */}
        <path
          d="M36 286 V136 C36 74 86 42 150 42 C214 42 264 74 264 136 V286"
          fill="rgba(7, 13, 18, 0.35)"
          stroke="#c9a24b"
          strokeWidth="1.5"
          strokeOpacity="0.6"
        />
        <line x1="36" y1="286" x2="264" y2="286" stroke="#c9a24b" strokeWidth="1" strokeOpacity="0.35" />

        {/* Celestial halo behind emblem */}
        <circle cx="150" cy="166" r="76" fill="none" stroke="#e4c373" strokeWidth="0.9" strokeOpacity="0.32" strokeDasharray="4 6" />
        <circle cx="150" cy="166" r="62" fill="none" stroke={def.accentHex} strokeWidth="1.4" strokeOpacity="0.55" />

        {/* Bespoke role emblem illustration */}
        {roleId === 'guardia' && (
          <g transform="translate(150,166) scale(0.9)">
            <path
              d="M0 -72 L56 -48 V8 C56 46 32 72 0 88 C-32 72 -56 46 -56 8 V-48 Z"
              fill="#1c272e"
              stroke="#e4c373"
              strokeWidth="4"
            />
            <path
              d="M0 -56 L42 -38 V6 C42 36 24 56 0 70 C-24 56 -42 36 -42 6 V-38 Z"
              fill="none"
              stroke="#c9a24b"
              strokeWidth="1.6"
            />
            <path d="M0 -42 V54 M-32 0 H32" stroke="#e4c373" strokeWidth="3.2" strokeLinecap="round" />
            <circle cx="0" cy="0" r="14" fill="#c9a24b" stroke="#0d1419" strokeWidth="2.5" />
            <path d="M-86 -10 Q0 -96 86 -10" fill="none" stroke="#e4c373" strokeWidth="1.2" strokeOpacity="0.45" />
          </g>
        )}

        {roleId === 'strega' && (
          <g transform="translate(150,174) scale(0.88)">
            {/* Bubbling cauldron */}
            <path
              d="M-56 12 H56 C62 48 42 78 0 78 C-42 78 -62 48 -56 12 Z"
              fill="#141a18"
              stroke="#c9a24b"
              strokeWidth="3.5"
            />
            <ellipse cx="0" cy="12" rx="56" ry="12" fill="#2f6e3f" stroke="#c9a24b" strokeWidth="2.5" />
            {/* Glowing potion bubbles & wisps */}
            <circle cx="-22" cy="-16" r="10" fill="#74c87b" fillOpacity="0.5" stroke="#a6e6ab" strokeWidth="1.5" />
            <circle cx="14" cy="-34" r="14" fill="#63a86b" fillOpacity="0.45" stroke="#a6e6ab" strokeWidth="1.5" />
            <circle cx="28" cy="-8" r="7" fill="#74c87b" fillOpacity="0.6" />
            {/* Potion bottle above */}
            <path d="M-12 -88 H12 V-72 L24 -52 C28 -44 20 -36 0 -36 C-20 -36 -28 -44 -24 -52 L-12 -72 Z" fill="#1b3a24" stroke="#e4c373" strokeWidth="2.2" />
            <rect x="-8" y="-96" width="16" height="8" rx="2" fill="#c9a24b" />
            <path d="M-20 80 L-28 96 M20 80 L28 96" stroke="#c9a24b" strokeWidth="3.5" strokeLinecap="round" />
          </g>
        )}

        {roleId === 'cacciatore' && (
          <g transform="translate(150,170) scale(0.9)">
            {/* Crossbow */}
            <path d="M-74 -16 Q0 -70 74 -16" fill="none" stroke="#c9a24b" strokeWidth="6" strokeLinecap="round" />
            <path d="M-72 -14 L0 36 L72 -14" fill="none" stroke="#e8dcc0" strokeWidth="1.6" strokeOpacity="0.7" />
            <rect x="-7" y="-56" width="14" height="128" rx="4" fill="#4f3322" stroke="#c9a24b" strokeWidth="2.5" />
            {/* Bolt tip */}
            <path d="M0 -88 L-12 -58 H12 Z" fill="#dfe5e8" stroke="#18120e" strokeWidth="1.5" />
            <circle cx="0" cy="-6" r="10" fill="#7d1f28" stroke="#e4c373" strokeWidth="2" />
            <path d="M-18 66 L0 48 L18 66" fill="none" stroke="#c9a24b" strokeWidth="2.2" />
          </g>
        )}

        {roleId === 'contadino' && (
          <g transform="translate(150,174) scale(0.9)">
            {/* Warm wrought-iron lantern */}
            <path d="M-22 -64 C-22 -84 22 -84 22 -64" fill="none" stroke="#c9a24b" strokeWidth="3" />
            <path d="M-36 -56 H36 L26 -38 H-26 Z" fill="#231c15" stroke="#c9a24b" strokeWidth="2.6" />
            <path d="M-28 -38 H28 L38 42 H-38 Z" fill="#2a2013" stroke="#c9a24b" strokeWidth="3" />
            <rect x="-18" y="-26" width="36" height="58" rx="6" fill="#d89a42" fillOpacity="0.55" />
            <path d="M0 -18 C10 -2 12 12 0 24 C-12 12 -10 -2 0 -18 Z" fill="#ffe19e" />
            <path d="M0 -38 V42 M-32 4 H32" stroke="#1c150f" strokeWidth="2.5" />
            <rect x="-46" y="42" width="92" height="12" rx="4" fill="#231c15" stroke="#c9a24b" strokeWidth="2.5" />
          </g>
        )}

        {roleId === 'medium' && (
          <g transform="translate(150,168) scale(0.88)">
            <ellipse cx="0" cy="0" rx="54" ry="70" fill="#171429" stroke="#c9a24b" strokeWidth="3" />
            <path d="M0 -42 C24 -42 36 -18 28 8 C22 26 24 44 0 50 C-24 44 -22 26 -28 8 C-36 -18 -24 -42 0 -42 Z" fill="#8d82c6" fillOpacity="0.5" stroke="#d5cef2" strokeWidth="1.8" />
            <circle cx="-12" cy="-6" r="5" fill="#efe5cc" />
            <circle cx="12" cy="-6" r="5" fill="#efe5cc" />
            <path d="M-40 78 Q0 58 40 78" fill="none" stroke="#c9a24b" strokeWidth="2.4" />
          </g>
        )}

        {roleId === 'cupido' && (
          <g transform="translate(150,168) scale(0.9)">
            <path d="M0 54 C-48 22 -64 -18 -38 -42 C-20 -58 -4 -44 0 -30 C4 -44 20 -58 38 -42 C64 -18 48 22 0 54 Z" fill="#7d1f28" stroke="#e4c373" strokeWidth="3" />
            <path d="M-68 48 L68 -48" stroke="#e4c373" strokeWidth="3.2" strokeLinecap="round" />
            <path d="M72 -52 L48 -46 L60 -30 Z" fill="#efe5cc" />
            <path d="M-68 48 L-52 54 M-68 48 L-62 32" stroke="#efe5cc" strokeWidth="2.2" />
          </g>
        )}

        {roleId === 'indemoniato' && (
          <g transform="translate(150,168) scale(0.9)">
            <path d="M-48 -24 C-62 -56 -36 -82 -14 -56 L0 -42 L14 -56 C36 -82 62 -56 48 -24 C56 18 32 62 0 74 C-32 62 -56 18 -48 -24 Z" fill="#240c12" stroke="#c9a24b" strokeWidth="3" />
            <path d="M-24 -6 L-6 2 L-24 10 Z M24 -6 L6 2 L24 10 Z" fill="#d94e5a" />
            <path d="M-22 36 Q0 24 22 36" fill="none" stroke="#c9a24b" strokeWidth="2.4" />
          </g>
        )}

        {roleId === 'mitomane' && (
          <g transform="translate(150,168) scale(0.9)">
            <path d="M-54 -44 H-4 V16 C-4 46 -26 66 -54 74 C-62 38 -62 -10 -54 -44 Z" fill="#1b2a34" stroke="#e4c373" strokeWidth="2.6" />
            <path d="M4 -44 H54 C62 -10 62 38 54 74 C26 66 4 46 4 16 Z" fill="#3a2024" stroke="#e4c373" strokeWidth="2.6" />
            <path d="M-36 -8 Q-24 -16 -14 -8 M14 -8 Q24 -16 36 -8" fill="none" stroke="#efe5cc" strokeWidth="2.2" />
            <line x1="0" y1="-64" x2="0" y2="82" stroke="#c9a24b" strokeWidth="2" strokeDasharray="4 4" />
          </g>
        )}

        {roleId === 'massone' && (
          <g transform="translate(150,170) scale(0.9)">
            <path d="M0 -64 L-52 46 H52 Z" fill="none" stroke="#e4c373" strokeWidth="4" strokeLinejoin="round" />
            <path d="M-52 -16 L0 56 L52 -16" fill="none" stroke="#c9a24b" strokeWidth="3.2" strokeLinejoin="round" />
            <circle cx="0" cy="-4" r="14" fill="none" stroke="#e4c373" strokeWidth="2.4" />
            <circle cx="0" cy="-4" r="4" fill="#e4c373" />
          </g>
        )}
      </svg>
    </div>
  );
}
