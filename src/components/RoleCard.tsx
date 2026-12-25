import { CARD_BACK_IMAGE, ROLE_DEFINITIONS } from '../shared/roles';
import type { RoleId } from '../shared/types';
import { RoleArt } from './RoleArt';

interface RoleCardProps {
  roleId: RoleId;
  flipped: boolean;
  onToggleFlip?: () => void;
  ghost?: boolean;
  size?: 'sm' | 'md' | 'lg';
  showDetails?: boolean;
  className?: string;
}

export function RoleCard({
  roleId,
  flipped,
  onToggleFlip,
  ghost = false,
  size = 'md',
  showDetails = true,
  className = '',
}: RoleCardProps) {
  const def = ROLE_DEFINITIONS[roleId];
  const dims =
    size === 'sm'
      ? 'w-[152px] h-[214px]'
      : size === 'lg'
      ? 'w-[280px] h-[396px] sm:w-[300px] sm:h-[424px]'
      : 'w-[238px] h-[338px]';

  const interactive = Boolean(onToggleFlip);
  const WrapperTag = interactive ? 'button' : 'div';

  return (
    <WrapperTag
      type={interactive ? 'button' : undefined}
      onClick={onToggleFlip}
      aria-label={interactive ? (flipped ? 'Nascondi carta segreta' : 'Rivela carta segreta') : def.name}
      className={`card-perspective relative block select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#e4c373] rounded-[14px] ${dims} ${ghost ? 'ghost-card' : ''} ${className}`}
    >
      <div className={`card-inner ${flipped ? 'is-flipped' : ''}`}>
        {/* BACK FACE — Universal dark fantasy card back */}
        <div className="card-face overflow-hidden rounded-[14px] border border-[#c9a24b]/60 bg-[#0b171f] shadow-[0_20px_50px_rgba(0,0,0,0.65)]">
          <img
            src={CARD_BACK_IMAGE}
            alt="Retro carta Lupus"
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover object-center"
          />
          <div className="absolute inset-0 rounded-[14px] ring-1 ring-inset ring-[#e4c373]/40 pointer-events-none" />
        </div>

        {/* FRONT FACE — Ornate illustrated role card */}
        <div className="card-face card-face-front overflow-hidden rounded-[14px] border border-[#c9a24b]/75 bg-[#0b151c] shadow-[0_24px_60px_rgba(0,0,0,0.7)] flex flex-col">
          <div className="relative flex-1 min-h-0 overflow-hidden">
            <RoleArt roleId={roleId} />
            {/* Measured gradient scrim for crisp serif legibility */}
            <div className="absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-[#060e14] via-[#060e14]/88 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#060e14]/85 via-[#060e14]/45 to-transparent pointer-events-none" />

            {/* Centered top faction line clear of corner filigree */}
            <div className="absolute top-3.5 inset-x-4 flex items-center justify-center gap-2 text-[11px] font-display tracking-[0.18em] text-[#e4c373]">
              <span>{def.faction === 'lupi' ? 'Fazione Lupi' : 'Villaggio'}</span>
              {def.advanced && <span className="text-[#cbbba0]/85">· Avanzato</span>}
            </div>

            {/* Title & details anchored cleanly at bottom */}
            <div className="absolute inset-x-0 bottom-0 px-4 pb-4 pt-2 text-center">
              <h3 className="font-display text-base sm:text-lg font-semibold tracking-wide text-[#f4ead2] drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] leading-tight">
                {def.name}
              </h3>
              {showDetails && size !== 'sm' && (
                <p className="mt-1 text-xs leading-snug text-[#d7cab0] line-clamp-2">
                  {def.summary}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </WrapperTag>
  );
}
