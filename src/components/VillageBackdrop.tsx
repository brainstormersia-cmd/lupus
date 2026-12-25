import { VILLAGE_DAY_IMAGE, VILLAGE_NIGHT_IMAGE, VILLAGE_SQUARE_IMAGE } from '../shared/roles';
import type { AnimationIntensity, GamePhase } from '../shared/types';

export type SceneMode = 'night' | 'day' | 'square';

export function getSceneModeForPhase(phase: GamePhase): SceneMode {
  if (phase === 'ALBA' || phase === 'DISCUSSIONE') return 'day';
  if (
    phase === 'VOTAZIONE' ||
    phase === 'RISULTATO_VOTO' ||
    phase === 'BALLOTTAGGIO' ||
    phase === 'RISULTATO_BALLOTTAGGIO' ||
    phase === 'ELIMINAZIONE' ||
    phase === 'CACCIATORE'
  ) {
    return 'square';
  }
  return 'night';
}

const EMBERS = [
  { left: '16%', delay: '0s', dur: '7s', size: 3 },
  { left: '34%', delay: '2.1s', dur: '9s', size: 4 },
  { left: '48%', delay: '0.8s', dur: '6.5s', size: 3 },
  { left: '54%', delay: '3.4s', dur: '8.2s', size: 4 },
  { left: '62%', delay: '1.6s', dur: '7.4s', size: 2.5 },
  { left: '78%', delay: '4.1s', dur: '8.8s', size: 3 },
  { left: '24%', delay: '5.2s', dur: '9.5s', size: 2.5 },
  { left: '45%', delay: '2.7s', dur: '6.9s', size: 3.5 },
];

interface VillageBackdropProps {
  mode: SceneMode;
  intensity?: AnimationIntensity;
  scrim?: 'light' | 'medium' | 'heavy';
}

export function VillageBackdrop({ mode, intensity = 'alta', scrim = 'medium' }: VillageBackdropProps) {
  const reduced = intensity === 'ridotta';

  return (
    <div
      className={`fixed inset-0 overflow-hidden pointer-events-none select-none z-0 ${reduced ? 'reduced-motion' : ''}`}
      aria-hidden="true"
    >
      {/* Night village layer */}
      <img
        src={VILLAGE_NIGHT_IMAGE}
        alt=""
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-[1800ms] ease-out ${
          mode === 'night' ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'
        }`}
      />

      {/* Day village layer */}
      <img
        src={VILLAGE_DAY_IMAGE}
        alt=""
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-[1800ms] ease-out ${
          mode === 'day' ? 'opacity-100 scale-100' : 'opacity-0 scale-[1.03]'
        }`}
      />

      {/* Dusk bonfire square layer (slight scale to crop painted canvas border) */}
      <img
        src={VILLAGE_SQUARE_IMAGE}
        alt=""
        referrerPolicy="no-referrer"
        className={`absolute inset-0 w-full h-full object-cover object-center transition-opacity duration-[1800ms] ease-out ${
          mode === 'square' ? 'opacity-100 scale-[1.08]' : 'opacity-0 scale-[1.11]'
        }`}
      />

      {/* Atmospheric drifting mist */}
      <div
        className="anim-mist absolute inset-x-[-15%] bottom-[-10%] h-[52%]"
        style={{
          background:
            mode === 'day'
              ? 'radial-gradient(ellipse at 50% 80%, rgba(242,226,192,0.22), transparent 72%)'
              : 'radial-gradient(ellipse at 50% 80%, rgba(164,194,209,0.26), transparent 70%)',
        }}
      />
      <div
        className="anim-mist-slow absolute inset-x-[-12%] top-[24%] h-[36%]"
        style={{
          background:
            mode === 'day'
              ? 'radial-gradient(ellipse at 60% 50%, rgba(255,235,190,0.14), transparent 68%)'
              : 'radial-gradient(ellipse at 40% 50%, rgba(112,146,164,0.18), transparent 68%)',
        }}
      />

      {/* Subtle passing wolf shadow on night scenes */}
      {mode === 'night' && !reduced && (
        <svg
          className="anim-wolf-shadow absolute bottom-[10%] left-0 w-56 h-28 text-[#040a0e]"
          viewBox="0 0 220 110"
          fill="currentColor"
        >
          <path d="M18 96 L38 66 L54 58 L64 42 L74 52 L92 48 L128 54 L152 40 L170 46 L186 28 L194 40 L206 46 L192 58 L178 66 L182 96 L168 96 L160 72 L134 72 L124 96 L110 96 L114 70 L76 72 L68 96 L52 96 L56 72 L36 96 Z" />
        </svg>
      )}

      {/* Drifting embers for square / night ambiance */}
      {mode !== 'day' && !reduced && (
        <div className="absolute inset-0 overflow-hidden">
          {EMBERS.map((e, i) => (
            <span
              key={i}
              className="ember-particle absolute bottom-[18%] rounded-full bg-[#e8a454]"
              style={{
                left: e.left,
                width: e.size,
                height: e.size,
                boxShadow: '0 0 8px rgba(232,164,84,0.85)',
                animation: `emberRise ${e.dur} ease-in-out ${e.delay} infinite`,
              }}
            />
          ))}
        </div>
      )}

      {/* Measured contrast scrim for guaranteed WCAG legibility */}
      <div
        className="absolute inset-0 transition-opacity duration-1000"
        style={{
          background:
            scrim === 'heavy'
              ? 'linear-gradient(180deg, rgba(6,13,18,0.78) 0%, rgba(6,13,18,0.62) 45%, rgba(6,13,18,0.88) 100%)'
              : scrim === 'light'
              ? 'linear-gradient(180deg, rgba(6,13,18,0.52) 0%, rgba(6,13,18,0.28) 50%, rgba(6,13,18,0.76) 100%)'
              : mode === 'day'
              ? 'linear-gradient(180deg, rgba(16,12,8,0.62) 0%, rgba(20,16,10,0.38) 48%, rgba(10,12,14,0.8) 100%)'
              : 'linear-gradient(180deg, rgba(6,13,18,0.66) 0%, rgba(6,13,18,0.36) 48%, rgba(6,13,18,0.84) 100%)',
        }}
      />

      {/* Soft cinematic vignette */}
      <div
        className="absolute inset-0"
        style={{
          background: 'radial-gradient(ellipse at center, transparent 48%, rgba(4,9,13,0.72) 100%)',
        }}
      />
    </div>
  );
}
