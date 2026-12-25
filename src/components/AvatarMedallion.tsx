import { AVATAR_OPTIONS, UI_RING_FRAME } from '../shared/roles';

interface AvatarMedallionProps {
  avatarId: string;
  size?: number;
  alive?: boolean;
  className?: string;
}

function renderMotif(motif: string, stroke: string) {
  switch (motif) {
    case 'lantern':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M9 5h6M10 5V3.5a2 2 0 0 1 4 0V5M8.5 8h7l1 10h-9l1-10ZM10 21h4" />
          <circle cx="12" cy="13" r="2" fill={stroke} fillOpacity="0.65" />
        </g>
      );
    case 'raven':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M5 17c2-5 6-8 10-8l4 1-2.5 2c.5 3-1.5 6-5 7H5Z" />
          <circle cx="14.5" cy="11" r="0.9" fill={stroke} />
          <path d="M9 13l-4 6" />
        </g>
      );
    case 'owl':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 9l2-3 3 2 3-2 2 3v4a5 5 0 0 1-10 0V9Z" />
          <circle cx="9.8" cy="11.5" r="1.4" />
          <circle cx="14.2" cy="11.5" r="1.4" />
          <path d="M12 13l-1 1.5h2L12 13Z" fill={stroke} />
        </g>
      );
    case 'chalice':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 5h10v4a5 5 0 0 1-10 0V5ZM12 14v5M8.5 19h7" />
          <path d="M8 8h8" strokeOpacity="0.6" />
        </g>
      );
    case 'shield':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3.5l7 2.8v5.5c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6.3l7-2.8Z" />
          <path d="M12 6.5v11M8.5 11h7" strokeOpacity="0.7" />
        </g>
      );
    case 'dagger':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3.5l2.2 11.5H9.8L12 3.5ZM7.5 15h9M12 15v5.5" />
        </g>
      );
    case 'key':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="8.5" cy="12" r="3.5" />
          <path d="M12 12h8M17 12v3M19.5 12v2.2" />
        </g>
      );
    case 'candle':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4c1.6 2 2 3.4 0 5-2-1.6-1.6-3 0-5Z" fill={stroke} fillOpacity="0.65" />
          <rect x="9.5" y="10.5" width="5" height="9.5" rx="1" />
          <path d="M7.5 20h9" />
        </g>
      );
    case 'moon':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M15.5 5.2a7 7 0 1 0 3.3 10.6A5.6 5.6 0 0 1 15.5 5.2Z" />
          <circle cx="16.5" cy="7.5" r="0.8" fill={stroke} />
        </g>
      );
    case 'oak':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 4c3 0 5 2 5 4.8 1.5.7 2.2 2 1.7 3.5-.6 1.7-2.2 2.4-4 2.2-.8.9-1.7 1.3-2.7 1.3s-1.9-.4-2.7-1.3c-1.8.2-3.4-.5-4-2.2-.5-1.5.2-2.8 1.7-3.5C7 6 9 4 12 4ZM12 15.8V20" />
        </g>
      );
    case 'crown':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M4.5 16.5L6 8l4 4 2-5 2 5 4-4 1.5 8.5h-15ZM6 19.2h12" />
        </g>
      );
    case 'scroll':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 6.5h10a2 2 0 0 1 0 4H9a2 2 0 0 0 0 4h8a2 2 0 0 1 0 4H7" />
          <circle cx="7" cy="8.5" r="2" />
          <circle cx="17" cy="16.5" r="2" />
        </g>
      );
    case 'compass':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="7.5" />
          <path d="M14.5 9.5l-1.5 4.5-4.5 1.5 1.5-4.5 4.5-1.5Z" />
        </g>
      );
    case 'bell':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M6.5 16.5h11l-1.4-2.8V10a4.1 4.1 0 0 0-8.2 0v3.7l-1.4 2.8ZM10.5 19a1.5 1.5 0 0 0 3 0" />
        </g>
      );
    case 'feather':
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M18.5 5.5c-5 .5-9.5 3.5-11 9.5l-2 4.5 4.5-2c6-1.5 9-6 9.5-11l-1-1ZM8 16l6-6" />
        </g>
      );
    default:
      return (
        <g stroke={stroke} strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 19V11M12 12c-3 0-4.5-2-4.5-4.5C9.5 7 11 8 12 9.5c1-1.5 2.5-2.5 4.5-2 0 2.5-1.5 4.5-4.5 4.5ZM9.5 15.5c1.5-.8 2.5-.8 2.5 0M14.5 16c-1.5-.8-2.5-.8-2.5 0" />
        </g>
      );
  }
}

export function AvatarMedallion({ avatarId, size = 48, alive = true, className = '' }: AvatarMedallionProps) {
  const option = AVATAR_OPTIONS.find((a) => a.id === avatarId) ?? AVATAR_OPTIONS[0];
  return (
    <div
      className={`relative inline-flex items-center justify-center shrink-0 ${alive ? '' : 'grayscale opacity-55'} ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {/* Inner tinted medallion disc aligned inside the forged ring opening */}
      <div
        className="w-[70%] h-[70%] rounded-full flex items-center justify-center shadow-[inset_0_0_12px_rgba(0,0,0,0.75)]"
        style={{
          background: `radial-gradient(circle at 32% 28%, ${option.color}, #0b1116 86%)`,
        }}
      >
        <svg viewBox="0 0 24 24" width={size * 0.42} height={size * 0.42}>
          {renderMotif(option.motif, alive ? option.ring : '#9aa4aa')}
        </svg>
      </div>
      {/* Real transparent forged-iron & gold ring sprite */}
      <img
        src={UI_RING_FRAME}
        alt=""
        referrerPolicy="no-referrer"
        className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
      />
    </div>
  );
}
