import { useState } from 'react';
import { VillageBackdrop } from '../components/VillageBackdrop';
import { LOGO_IMAGE } from '../shared/roles';

interface HomePageProps {
  onCreateGame: () => Promise<void>;
  onJoinClick: () => void;
  resumeSession?: { code: string; name: string } | null;
  onResume?: (code: string) => void;
}

export function HomePage({ onCreateGame, onJoinClick, resumeSession, onResume }: HomePageProps) {
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async () => {
    setError(null);
    setCreating(true);
    try {
      await onCreateGame();
    } catch {
      setError('Impossibile creare la stanza. Riprova tra un istante.');
      setCreating(false);
    }
  };

  return (
    <main className="relative min-h-screen w-full flex flex-col items-center justify-center px-6 py-12 overflow-hidden">
      <VillageBackdrop mode="night" scrim="medium" />

      <div className="relative z-10 flex flex-col items-center text-center max-w-3xl w-full anim-logo">
        {/* Forged-steel & wax-seal title crest feathered seamlessly into the night sky */}
        <h1 className="sr-only">LUPUS — La maledizione del villaggio</h1>
        <div
          className="relative w-full max-w-[540px] sm:max-w-[620px] aspect-[16/9] mb-2 pointer-events-none select-none"
          aria-hidden="true"
        >
          <img
            src={LOGO_IMAGE}
            alt="LUPUS — La maledizione del villaggio"
            referrerPolicy="no-referrer"
            className="w-full h-full object-contain"
            style={{
              filter: 'contrast(1.1) brightness(1.04)',
              WebkitMaskImage:
                'radial-gradient(ellipse 49% 49% at 50% 50%, black 56%, transparent 96%)',
              maskImage:
                'radial-gradient(ellipse 49% 49% at 50% 50%, black 56%, transparent 96%)',
            }}
          />
        </div>

        {/* Strictly TWO primary actions as requested */}
        <div className="mt-12 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-4 w-full max-w-lg">
          <button
            type="button"
            data-start="true"
            onClick={handleCreate}
            disabled={creating}
            className="btn-gold flex-1 py-4 px-7 rounded-xl font-display text-sm sm:text-base font-semibold tracking-[0.14em] whitespace-nowrap"
          >
            {creating ? 'Preparazione...' : 'CREA UNA PARTITA'}
          </button>

          <button
            type="button"
            onClick={onJoinClick}
            className="btn-iron flex-1 py-4 px-7 rounded-xl font-display text-sm sm:text-base font-semibold tracking-[0.14em] whitespace-nowrap"
          >
            UNISCITI A UNA PARTITA
          </button>
        </div>

        {error && (
          <p className="mt-5 text-sm text-[#f0aba3]" role="alert">
            {error}
          </p>
        )}
      </div>

      <p className="relative z-10 mt-14 px-4 py-1.5 rounded-full bg-[#060e14]/65 text-xs tracking-[0.16em] text-[#e6dac0]/90 text-center">
        5–20 giocatori · Televisore e smartphone · Nessun moderatore richiesto
      </p>

      {resumeSession && onResume && (
        <button
          type="button"
          onClick={() => onResume(resumeSession.code)}
          className="relative z-10 mt-3 text-xs text-[#e4c373] underline hover:text-[#f4ead2]"
        >
          Rientra nella stanza {resumeSession.code} ({resumeSession.name})
        </button>
      )}
    </main>
  );
}
