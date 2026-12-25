import { UI_WAX_SEAL } from '../shared/roles';

// Hand-painted crimson howling wolf wax seal sprite (transparent RGBA)
export function WaxSeal({
  size = 34,
  tilt = 0,
  className = '',
}: {
  size?: number;
  tilt?: number;
  className?: string;
}) {
  return (
    <img
      src={UI_WAX_SEAL}
      alt=""
      width={size}
      height={size}
      referrerPolicy="no-referrer"
      className={`shrink-0 object-contain pointer-events-none select-none drop-shadow-[0_4px_8px_rgba(0,0,0,0.55)] ${className}`}
      style={{
        width: size,
        height: size,
        ...(tilt ? { transform: `rotate(${tilt}deg)` } : {}),
      }}
      aria-hidden="true"
    />
  );
}
