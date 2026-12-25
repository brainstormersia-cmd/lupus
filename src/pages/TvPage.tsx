import { useEffect, useMemo, useState } from 'react';
import {
  Maximize2,
  Minimize2,
  RotateCcw,
  Settings,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { tvAudio } from '../client/audio';
import { useLupusSocket, useServerCountdown } from '../client/ws';
import { AvatarMedallion } from '../components/AvatarMedallion';
import { HostPanel } from '../components/HostPanel';
import { RoleCard } from '../components/RoleCard';
import { getSceneModeForPhase, VillageBackdrop } from '../components/VillageBackdrop';
import { WaxSeal } from '../components/WaxSeal';
import {
  formatRoleCount,
  ROLE_DEFINITIONS,
  ROLE_ORDER,
  UI_HOURGLASS,
  UI_PARCHMENT_FRAME,
  UI_SLATE_BANNER,
  UI_WAX_BANNER,
  UI_WOOD_PLATE,
} from '../shared/roles';
import type { GamePhase, PublicRoomView } from '../shared/types';

function phaseLabel(phase: GamePhase, day: number, announceNightTurns = true): string {
  switch (phase) {
    case 'LOBBY':
      return 'In attesa dei giocatori';
    case 'ASSEGNAZIONE':
      return 'Distribuzione dei ruoli';
    case 'INTRODUZIONE':
      return 'L’inizio della veglia';
    case 'NOTTE_INTRO':
    case 'RISOLUZIONE_NOTTE':
      return `Notte ${day}`;
    case 'NOTTE_CUPIDO':
      return announceNightTurns ? `Notte ${day} · Cupido` : `Notte ${day}`;
    case 'NOTTE_LUPI':
      return announceNightTurns ? `Notte ${day} · Lupi Mannari` : `Notte ${day}`;
    case 'NOTTE_VEGGENTE':
      return announceNightTurns ? `Notte ${day} · Veggente` : `Notte ${day}`;
    case 'NOTTE_GUARDIA':
      return announceNightTurns ? `Notte ${day} · Guardia` : `Notte ${day}`;
    case 'NOTTE_STREGA':
      return announceNightTurns ? `Notte ${day} · Strega` : `Notte ${day}`;
    case 'NOTTE_MEDIUM':
      return announceNightTurns ? `Notte ${day} · Medium` : `Notte ${day}`;
    case 'NOTTE_MITOMANE':
      return announceNightTurns ? `Notte ${day} · Mitomane` : `Notte ${day}`;
    case 'ALBA':
      return `Alba · Giorno ${day}`;
    case 'CACCIATORE':
      return 'L’ultimo colpo';
    case 'DISCUSSIONE':
      return `Discussione · Giorno ${day}`;
    case 'VOTAZIONE':
      return `Votazione · Giorno ${day}`;
    case 'RISULTATO_VOTO':
      return 'Esito della votazione';
    case 'BALLOTTAGGIO':
      return `Ballottaggio · Giorno ${day}`;
    case 'RISULTATO_BALLOTTAGGIO':
      return 'Esito del ballottaggio';
    case 'ELIMINAZIONE':
      return 'Condanna della piazza';
    case 'FINALE':
      return 'Epilogo del villaggio';
  }
}

function phaseActionHint(phase: GamePhase, announceNightTurns = true): string {
  switch (phase) {
    case 'LOBBY':
      return 'Scansionate il QR col telefono, scegliete il nome e premete Pronto.';
    case 'ASSEGNAZIONE':
      return 'Toccate la carta sul telefono per leggere in segreto il vostro ruolo e cosa fa.';
    case 'INTRODUZIONE':
      return 'Di giorno si discute e si vota. Di notte il narratore chiamerà i ruoli uno alla volta sul telefono.';
    case 'NOTTE_INTRO':
    case 'RISOLUZIONE_NOTTE':
      return 'Tutti in silenzio con lo sguardo sul telefono: la notte sta per cominciare.';
    case 'NOTTE_CUPIDO':
      return announceNightTurns
        ? 'Cupido: scegli 2 giocatori da far innamorare e premi Conferma. Gli altri attendano.'
        : 'Restate in silenzio e guardate il telefono: agisce solo chi legge «È il tuo turno».';
    case 'NOTTE_LUPI':
      return announceNightTurns
        ? 'Lupi Mannari: scegliete insieme la vittima di stanotte e confermate. Gli altri attendano.'
        : 'Restate in silenzio e guardate il telefono: agisce solo chi legge «È il tuo turno».';
    case 'NOTTE_VEGGENTE':
      return announceNightTurns
        ? 'Veggente: scegli 1 giocatore per scoprire se è un lupo e conferma. Gli altri attendano.'
        : 'Restate in silenzio e guardate il telefono: agisce solo chi legge «È il tuo turno».';
    case 'NOTTE_GUARDIA':
      return announceNightTurns
        ? 'Guardia: scegli 1 giocatore da proteggere stanotte e conferma. Gli altri attendano.'
        : 'Restate in silenzio e guardate il telefono: agisce solo chi legge «È il tuo turno».';
    case 'NOTTE_STREGA':
      return announceNightTurns
        ? 'Strega: decidi se salvare la vittima dei lupi o usare la pozione letale.'
        : 'Restate in silenzio e guardate il telefono: agisce solo chi legge «È il tuo turno».';
    case 'NOTTE_MEDIUM':
      return announceNightTurns
        ? 'Medium: guarda sul telefono l’esito dell’ultimo giocatore eliminato dal voto.'
        : 'Restate in silenzio e guardate il telefono: agisce solo chi legge «È il tuo turno».';
    case 'NOTTE_MITOMANE':
      return announceNightTurns
        ? 'Mitomane: scegli 1 giocatore da copiare (se è Lupo o Veggente, ne assumi il ruolo).'
        : 'Restate in silenzio e guardate il telefono: agisce solo chi legge «È il tuo turno».';
    case 'ALBA':
      return 'Guardate la TV per scoprire chi è uscito stanotte; gli eliminati diventano spettri.';
    case 'CACCIATORE':
      return 'Il Cacciatore eliminato sta scegliendo sul telefono chi portare con sé.';
    case 'DISCUSSIONE':
      return 'Parlate dal vivo nella stanza per scoprire i lupi prima dello scadere del tempo.';
    case 'VOTAZIONE':
      return 'Aprite il telefono, scegliete un sospetto (o astenetevi) e premete Conferma voto.';
    case 'RISULTATO_VOTO':
      return 'Guardate la pergamena qui sotto per vedere i voti raccolti.';
    case 'BALLOTTAGGIO':
      return 'Scegliete sul telefono uno dei nomi in parità (o astenetevi) e confermate.';
    case 'RISULTATO_BALLOTTAGGIO':
      return 'Guardate il risultato definitivo del ballottaggio.';
    case 'ELIMINAZIONE':
      return 'Preparatevi: tra poco scenderà di nuovo la notte sul villaggio.';
    case 'FINALE':
      return 'Partita conclusa: qui sotto trovate il ruolo segreto di ogni giocatore.';
  }
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return m > 0 ? `${m}:${String(s).padStart(2, '0')}` : `${s}s`;
}

interface TvPageProps {
  code: string;
  initialHostToken?: string | null;
  onExitHome: () => void;
}

export function TvPage({ code, initialHostToken, onExitHome }: TvPageProps) {
  const upperCode = code.toUpperCase();
  const [hostToken, setHostToken] = useState<string | null>(() => {
    if (initialHostToken) return initialHostToken;
    try {
      return sessionStorage.getItem(`lupus_host_${upperCode}`);
    } catch {
      return null;
    }
  });
  const [hostOpen, setHostOpen] = useState(false);
  const [audioUnlocked, setAudioUnlocked] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [closedMsg, setClosedMsg] = useState<string | null>(null);
  const [revealIndex, setRevealIndex] = useState(0);

  useEffect(() => {
    if (initialHostToken) {
      setHostToken(initialHostToken);
      try {
        sessionStorage.setItem(`lupus_host_${upperCode}`, initialHostToken);
      } catch {
        // ignore storage errors
      }
    }
  }, [initialHostToken, upperCode]);

  const auth = useMemo(
    () =>
      hostToken
        ? ({ kind: 'host', code: upperCode, hostToken } as const)
        : ({ kind: 'tv', code: upperCode } as const),
    [upperCode, hostToken]
  );

  // Separate TV-only socket if authenticated as host so host never loses audio cues
  const { publicState, hostState, connected, clockOffsetMs, sendHostCommand, lastError } = useLupusSocket({
    auth,
    onSfx: (cue) => {
      tvAudio.playCue(cue);
    },
    onClosed: (reason) => {
      tvAudio.stopVoice();
      tvAudio.stopHeartbeat();
      setClosedMsg(reason);
    },
  });

  // Also keep a lightweight public TV socket when hostToken is active so TV receives SFX cues
  useLupusSocket({
    auth: hostToken ? { kind: 'tv', code: upperCode } : null,
    onSfx: (cue) => tvAudio.playCue(cue),
  });

  const remaining = useServerCountdown(publicState?.phaseEndsAt, publicState?.paused, clockOffsetMs);

  // Sync TV audio settings & mood
  useEffect(() => {
    if (!publicState) return;
    tvAudio.updateSettings(publicState.settings.audio);
    tvAudio.setMoodForPhase(publicState.phase);
  }, [publicState?.phase, publicState?.settings.audio]);

  // Speak narrator lines on TV only
  useEffect(() => {
    if (!publicState?.narration || !audioUnlocked) return;
    void tvAudio.speakNarration(upperCode, publicState.narration.id, publicState.narration.text);
  }, [publicState?.narration?.id, audioUnlocked, upperCode]);

  // Progressive vote tally reveal animation
  useEffect(() => {
    if (!publicState) return;
    if (publicState.phase === 'RISULTATO_VOTO' || publicState.phase === 'RISULTATO_BALLOTTAGGIO') {
      setRevealIndex(0);
      const count = publicState.lastVoteTally.length;
      if (count === 0) return;
      const timer = window.setInterval(() => {
        setRevealIndex((prev) => {
          if (prev >= count) {
            window.clearInterval(timer);
            return prev;
          }
          return prev + 1;
        });
      }, 650);
      return () => window.clearInterval(timer);
    }
  }, [publicState?.phase, publicState?.lastVoteTally.length]);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => {
      document.removeEventListener('fullscreenchange', onFsChange);
      tvAudio.stopVoice();
      tvAudio.stopHeartbeat();
    };
  }, []);

  const toggleFullscreen = async () => {
    if (document.fullscreenElement) {
      await document.exitFullscreen().catch(() => {});
    } else {
      await document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  const handleUnlockAudio = async () => {
    await tvAudio.unlock();
    if (publicState) {
      tvAudio.setMoodForPhase(publicState.phase);
      if (publicState.narration) {
        void tvAudio.speakNarration(upperCode, publicState.narration.id, publicState.narration.text);
      }
    }
    setAudioUnlocked(true);
  };

  const joinUrl = `${window.location.origin}/join/${upperCode}`;
  const sceneMode = publicState ? getSceneModeForPhase(publicState.phase) : 'night';
  const isNight = publicState ? publicState.phase.startsWith('NOTTE') || publicState.phase === 'RISOLUZIONE_NOTTE' : true;
  const deckSummary = useMemo(() => {
    if (!hostState) return null;
    const parts = ROLE_ORDER.filter((r) => (hostState.settings.composition[r] || 0) > 0).map(
      (r) => formatRoleCount(r, hostState.settings.composition[r])
    );
    return parts.length > 0 ? parts.join(' · ') : null;
  }, [hostState?.settings.composition]);

  if (closedMsg) {
    return (
      <main className="relative min-h-screen flex items-center justify-center p-8 text-center">
        <VillageBackdrop mode="night" scrim="heavy" />
        <div className="relative z-10 panel-iron rounded-2xl p-10 max-w-lg space-y-5">
          <h1 className="font-display text-3xl text-[#e4c373]">Partita conclusa</h1>
          <p className="text-[#d7cab0]">{closedMsg}</p>
          <button type="button" onClick={onExitHome} className="btn-gold py-3 px-7 rounded-xl font-display tracking-wider">
            Torna alla home
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="relative min-h-screen w-full overflow-hidden flex flex-col justify-between">
      <VillageBackdrop
        mode={sceneMode}
        intensity={publicState?.settings.animationIntensity ?? 'alta'}
        scrim={publicState?.phase === 'FINALE' ? 'heavy' : 'medium'}
      />

      {/* Compact World-Matched TV Perimeter Top Bar */}
      <header className="relative z-20 flex items-center justify-between gap-6 px-6 sm:px-10 py-5">
        <div className="flex items-center gap-5 min-w-0">
          <button
            type="button"
            onClick={onExitHome}
            className="font-display text-2xl sm:text-3xl tracking-[0.14em] text-[#f4ead2] hover:text-[#e4c373] transition-colors whitespace-nowrap"
          >
            LUPUS
          </button>
          <span className="h-5 w-px bg-[#c9a24b]/35 hidden sm:block" aria-hidden="true" />
          <div className="hidden sm:flex items-center gap-3 text-sm text-[#d7cab0]">
            <span className="font-display tracking-wider text-[#e4c373]">
              {publicState
                ? phaseLabel(
                    publicState.phase,
                    publicState.dayNumber,
                    publicState.settings.audio.announceNightTurns !== false
                  )
                : 'Connessione...'}
            </span>
            {publicState?.paused && <span className="text-[#f0c078]">· In pausa</span>}
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {publicState && publicState.phase !== 'LOBBY' && publicState.phase !== 'FINALE' && (
            <div className="px-3.5 py-1 rounded-xl bg-black/55 border border-[#c9a24b]/40 font-mono-num text-xl sm:text-2xl text-[#f4ead2] tracking-wider flex items-center gap-2">
              <img
                src={UI_HOURGLASS}
                alt=""
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain shrink-0"
                referrerPolicy="no-referrer"
                aria-hidden="true"
              />
              <span>{formatSeconds(remaining)}</span>
            </div>
          )}

          <button
            type="button"
            onClick={handleUnlockAudio}
            aria-label={audioUnlocked ? 'Audio TV attivo' : 'Attiva audio TV'}
            className={`px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-2 border transition-colors whitespace-nowrap ${
              audioUnlocked
                ? 'bg-[#c9a24b]/20 border-[#c9a24b]/55 text-[#f4ead2]'
                : 'btn-gold'
            }`}
          >
            {audioUnlocked ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            <span>{audioUnlocked ? 'Audio attivo' : 'Attiva audio'}</span>
          </button>

          <button
            type="button"
            onClick={toggleFullscreen}
            aria-label={isFullscreen ? 'Esci da schermo intero' : 'Schermo intero'}
            className="btn-iron p-2.5 rounded-xl"
          >
            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>

          {hostState && (
            <button
              type="button"
              onClick={() => setHostOpen(true)}
              aria-label="Apri pannello host"
              className="btn-iron px-3.5 py-2 rounded-xl text-xs font-medium flex items-center gap-2 whitespace-nowrap"
            >
              <Settings className="w-4 h-4 text-[#e4c373]" />
              Host
            </button>
          )}
        </div>
      </header>

      {/* Main Stage */}
      <div className="relative z-10 flex-1 flex flex-col justify-center px-6 sm:px-10 pb-6 max-w-[1440px] w-full mx-auto">
        {!publicState ? (
          <div className="text-center py-20 space-y-3">
            <p className="font-display text-2xl text-[#e4c373]">
              {lastError ? lastError : connected ? 'Caricamento villaggio...' : 'Connessione al villaggio...'}
            </p>
            {lastError && (
              <button type="button" onClick={onExitHome} className="btn-iron py-2.5 px-6 rounded-xl text-sm mt-4">
                Torna alla home
              </button>
            )}
          </div>
        ) : publicState.phase === 'LOBBY' ? (
          <TvLobbyView
            state={publicState}
            joinUrl={joinUrl}
            hasHost={Boolean(hostState)}
            deckSummary={deckSummary}
            onStart={() => sendHostCommand({ kind: 'start' })}
            canStart={Boolean(hostState?.canStart)}
            startError={hostState?.startError ?? null}
            onOpenHost={() => setHostOpen(true)}
          />
        ) : publicState.phase === 'FINALE' && publicState.finale ? (
          <TvFinaleView
            state={publicState}
            canRestart={Boolean(hostState)}
            onRestart={() => sendHostCommand({ kind: 'restart' })}
          />
        ) : (
          <TvActiveGameView
            state={publicState}
            isNight={isNight}
            remaining={remaining}
            revealIndex={revealIndex}
          />
        )}
      </div>

      {/* Persistent TV Narration Subtitle Bar */}
      {publicState?.narration && publicState.phase !== 'FINALE' && (
        <footer className="relative z-20 px-6 sm:px-12 pb-6">
          <div className="max-w-4xl mx-auto panel-iron rounded-2xl px-6 py-4 text-center">
            <p className="font-body italic text-base sm:text-xl text-[#f4ead2] leading-relaxed text-balance">
              «{publicState.narration.text}»
            </p>
          </div>
        </footer>
      )}

      {/* Host Control Slide-Over Drawer */}
      {hostOpen && hostState && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/72 backdrop-blur-[2px]">
          <button
            type="button"
            aria-label="Chiudi sfondo pannello host"
            className="flex-1 cursor-default"
            onClick={() => setHostOpen(false)}
          />
          <HostPanel
            hostState={hostState}
            onCommand={sendHostCommand}
            onClose={() => setHostOpen(false)}
            joinUrl={joinUrl}
            onTestSfx={async () => {
              await tvAudio.unlock();
              setAudioUnlocked(true);
              tvAudio.playCue('bell');
            }}
            onTestVoice={async () => {
              await tvAudio.unlock();
              const text =
                publicState?.narration?.text ??
                'Benvenuti nel villaggio. La veglia sta per cominciare.';
              const id = publicState?.narration?.id ?? `test-${Date.now()}`;
              void tvAudio.speakNarration(upperCode, id, text, { force: true });
              setAudioUnlocked(true);
            }}
          />
        </div>
      )}
    </main>
  );
}

function TvLobbyView({
  state,
  joinUrl,
  hasHost,
  deckSummary,
  onStart,
  canStart,
  startError,
  onOpenHost,
}: {
  state: PublicRoomView;
  joinUrl: string;
  hasHost: boolean;
  deckSummary: string | null;
  onStart: () => void;
  canStart: boolean;
  startError: string | null;
  onOpenHost: () => void;
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      {/* Left: QR Code Seal & Room Code */}
      <div className="lg:col-span-5 flex flex-col items-center text-center space-y-5">
        <div className="relative w-full max-w-[332px] aspect-[2/3] flex flex-col items-center justify-center">
          <img
            src={UI_PARCHMENT_FRAME}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_24px_48px_rgba(0,0,0,0.68)]"
            aria-hidden="true"
          />
          <div className="relative z-10 flex flex-col items-center gap-3 px-12 py-12 text-center w-full">
            <span className="font-display text-[10px] tracking-[0.14em] text-[#5a401b] leading-tight max-w-[190px]">
              Inquadra con lo smartphone
            </span>
            <img
              src={`/api/rooms/${state.code}/qr`}
              alt={`Codice QR per entrare nella stanza ${state.code}`}
              className="w-40 h-40 rounded-lg border border-[#7a5c28]/45 bg-[#efe5cc] shadow-sm"
            />
            <div className="pt-2 border-t border-[#7a5c28]/35 w-full max-w-[190px]">
              <span className="text-[10px] uppercase tracking-[0.18em] text-[#6d542d] block">
                Codice stanza
              </span>
              <span className="font-mono-num text-3xl sm:text-4xl font-semibold tracking-[0.22em] text-[#1c160f]">
                {state.code}
              </span>
            </div>
          </div>
        </div>

        <p className="text-xs text-[#e2d5bc] bg-[#060e14]/65 px-3.5 py-1.5 rounded-full max-w-sm break-all">
          Oppure apri <span className="text-[#f4ead2] underline">{joinUrl}</span>
        </p>
      </div>

      {/* Right: Connected Players & Launch Action */}
      <div className="lg:col-span-7 panel-iron rounded-2xl p-6 sm:p-8 flex flex-col justify-between min-h-[380px]">
        <div>
          <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-[#c9a24b]/25">
            <h2 className="font-display text-2xl sm:text-3xl tracking-wide text-[#f4ead2]">
              Abitanti riuniti
            </h2>
            <span className="font-mono-num text-sm text-[#e4c373]">
              {state.playerCount}/20 · {state.readyCount} pronti
            </span>
          </div>

          {state.players.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <p className="font-display text-lg text-[#e4c373]">In attesa del primo viaggiatore</p>
              <p className="text-sm text-[#cbbba0]">
                Scansiona il codice QR dal telefono per entrare nel villaggio (minimo 5 giocatori).
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3.5 py-6">
              {state.players.map((p) => (
                <div
                  key={p.id}
                  className={`flex flex-col items-center text-center gap-2 p-3 rounded-xl border transition-colors ${
                    p.ready
                      ? 'bg-[#c9a24b]/14 border-[#e4c373]/60'
                      : 'bg-black/30 border-[#c9a24b]/20'
                  }`}
                >
                  <AvatarMedallion avatarId={p.avatarId} size={56} alive />
                  <span className="font-display text-sm text-[#f4ead2] truncate w-full">{p.name}</span>
                  <span className="text-[11px] text-[#cbbba0]">
                    {!p.connected ? 'Riconnessione...' : p.ready ? 'Pronto' : 'In attesa'}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="pt-4 border-t border-[#c9a24b]/20 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-[#cbbba0] space-y-1">
            {deckSummary && (
              <p className="text-[#f4ead2]">
                <span className="text-[#e4c373] font-display tracking-wide">Mazzo:</span> {deckSummary}
              </p>
            )}
            <p>
              Stile <span className="capitalize text-[#efe5cc]">{state.settings.mode}</span> ·{' '}
              Notte {state.settings.nightActionSeconds}s · Discussione{' '}
              {Math.floor(state.settings.discussionSeconds / 60)}:
              {String(state.settings.discussionSeconds % 60).padStart(2, '0')} · Voto{' '}
              {state.settings.votingSeconds}s
            </p>
          </div>
          {hasHost && (
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={onOpenHost}
                className="btn-iron py-2.5 px-4 rounded-xl text-xs font-medium whitespace-nowrap"
              >
                Configura partita
              </button>
              <button
                type="button"
                disabled={!canStart}
                onClick={onStart}
                className="btn-gold py-2.5 px-6 rounded-xl font-display text-sm font-semibold tracking-wider whitespace-nowrap"
              >
                Avvia partita
              </button>
            </div>
          )}
        </div>
        {hasHost && startError && (
          <p className="text-xs text-[#f0aba3] text-right mt-2">{startError}</p>
        )}
      </div>
    </div>
  );
}

function TvActiveGameView({
  state,
  isNight,
  remaining,
  revealIndex,
}: {
  state: PublicRoomView;
  isNight: boolean;
  remaining: number;
  revealIndex: number;
}) {
  const showVoteResults =
    state.phase === 'RISULTATO_VOTO' || state.phase === 'RISULTATO_BALLOTTAGGIO';
  const showAnnouncements = state.phase === 'ALBA' || state.phase === 'ELIMINAZIONE';

  return (
    <div className="space-y-6">
      {/* Phase Focal Banner with ornate slate ribbon */}
      <div className="flex flex-col items-center text-center gap-1">
        <p className="font-display text-xs sm:text-sm tracking-[0.26em] text-[#e4c373]/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.85)]">
          {state.aliveCount} sopravvissuti su {state.playerCount}
        </p>
        <div className="relative flex items-center justify-center w-full max-w-[920px] h-[176px] sm:h-[220px] -my-9 px-16">
          <img
            src={UI_SLATE_BANNER}
            alt=""
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-contain scale-[1.32] pointer-events-none select-none drop-shadow-[0_12px_28px_rgba(0,0,0,0.72)]"
            aria-hidden="true"
          />
          <h1 className="relative z-10 font-display text-base sm:text-xl font-semibold tracking-[0.07em] text-[#f4ead2] drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)] pt-3 whitespace-nowrap">
            {phaseLabel(state.phase, state.dayNumber, state.settings.audio.announceNightTurns !== false)}
          </h1>
        </div>

        <p className="relative z-10 max-w-2xl px-4 py-1.5 rounded-xl bg-[#071117]/72 border border-[#c9a24b]/25 text-xs sm:text-sm text-[#efe5cc] drop-shadow-[0_2px_6px_rgba(0,0,0,0.85)]">
          <span className="font-display tracking-[0.14em] text-[#e4c373] mr-2">COSA FARE:</span>
          {phaseActionHint(state.phase, state.settings.audio.announceNightTurns !== false)}
        </p>

        {state.phase === 'VOTAZIONE' && remaining <= 10 && remaining > 0 && (
          <p className="text-sm font-display tracking-wider text-[#f0aba3]">
            Ultimi secondi per sigillare il voto
          </p>
        )}
      </div>

      {/* Special Center Reveal: Nailed Parchment ACCUSATI Scroll with Wax Seals */}
      {showVoteResults && (
        <div className="relative scroll-accusati rounded-2xl p-6 sm:p-7 max-w-3xl mx-auto space-y-4">
          {/* Decorative iron corner nails */}
          <span className="absolute top-3 left-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510] shadow-inner" aria-hidden="true" />
          <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510] shadow-inner" aria-hidden="true" />
          <span className="absolute bottom-3 left-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510] shadow-inner" aria-hidden="true" />
          <span className="absolute bottom-3 right-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510] shadow-inner" aria-hidden="true" />

          <div className="text-center border-b border-[#7d5d2d]/35 pb-2.5">
            <h2 className="font-display text-2xl sm:text-3xl tracking-[0.18em] text-[#2a1d11]">
              ACCUSATI
            </h2>
            {state.lastVoteOutcome?.type === 'runoff' && (
              <p className="font-display text-xs tracking-wider text-[#7c1b22] mt-1">
                Ballottaggio necessario
              </p>
            )}
            {state.lastVoteOutcome?.type === 'no_elimination' && (
              <p className="text-xs text-[#5d4628] mt-1">Nessuna eliminazione</p>
            )}
          </div>

          {state.lastVoteTally.length === 0 ? (
            <p className="text-center py-6 text-[#5d4628]">Nessun voto espresso.</p>
          ) : (
            <div className="space-y-3">
              {state.lastVoteTally.map((entry, idx) => {
                const visible = idx < revealIndex;
                const isCondemned =
                  state.lastVoteOutcome?.type === 'eliminated' &&
                  state.lastVoteOutcome.eliminatedId === entry.targetId;
                const sealsToShow = Math.min(entry.count, 8);
                return (
                  <div
                    key={entry.targetId}
                    className={`flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 transition-opacity duration-500 ${
                      visible ? 'opacity-100' : 'opacity-0'
                    }`}
                  >
                    <div className="relative px-7 py-2.5 flex items-center justify-center gap-2 min-w-[205px] h-[68px] shrink-0">
                      <img
                        src={isCondemned ? UI_WAX_BANNER : UI_WOOD_PLATE}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-contain scale-[1.2] pointer-events-none select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                        aria-hidden="true"
                      />
                      <span className="relative z-10 font-display text-sm sm:text-base text-[#f4ead2] tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.92)] whitespace-nowrap">
                        {entry.targetName}
                      </span>
                    </div>

                    <div className="flex-1 flex flex-wrap items-center gap-1.5 min-h-[38px]">
                      {visible &&
                        Array.from({ length: sealsToShow }).map((_, sIdx) => (
                          <WaxSeal
                            key={sIdx}
                            size={34}
                            tilt={(sIdx % 2 === 0 ? -1 : 1) * (4 + (sIdx % 3) * 3)}
                            className="anim-wax"
                          />
                        ))}
                      {visible && entry.count > 8 && (
                        <span className="font-mono-num text-xs font-semibold text-[#5a1a1f]">
                          +{entry.count - 8}
                        </span>
                      )}
                    </div>

                    <span className="font-display text-sm sm:text-base font-semibold text-[#2a1d11] shrink-0 whitespace-nowrap">
                      {entry.count} {entry.count === 1 ? 'voto' : 'voti'}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Dawn / Elimination Announcement */}
      {showAnnouncements && (
        <div className="panel-iron rounded-2xl p-6 sm:p-8 max-w-3xl mx-auto text-center space-y-5">
          {state.lastAnnouncements.length === 0 ? (
            <div className="space-y-2 py-2">
              <h2 className="font-display text-2xl sm:text-3xl text-[#e4c373]">
                Nessuno è caduto stanotte
              </h2>
              <p className="text-[#d7cab0]">Il villaggio si risveglia al completo sotto la luce dell’alba.</p>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-8">
              {state.lastAnnouncements.map((a) => (
                <div key={a.playerId} className="flex flex-col items-center gap-3 anim-wax">
                  <AvatarMedallion avatarId={a.avatarId} size={84} alive={false} />
                  <div>
                    <h3 className="font-display text-2xl text-[#f4ead2]">{a.playerName}</h3>
                    <p className="text-sm text-[#e5a59f] mt-0.5">
                      Eliminato
                      {a.revealedRole ? ` · Era ${ROLE_DEFINITIONS[a.revealedRole].name}` : ''}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Hunter Tension Notice */}
      {state.phase === 'CACCIATORE' && (
        <div className="panel-iron rounded-2xl p-7 max-w-2xl mx-auto text-center space-y-2">
          <h2 className="font-display text-2xl sm:text-3xl text-[#e4c373]">La balestra del Cacciatore</h2>
          <p className="text-[#d7cab0]">
            Il Cacciatore ha diritto a un ultimo tiro prima di lasciare il villaggio.
          </p>
        </div>
      )}

      {/* Villagers Table Grid (Strictly Zero Secret Info!) */}
      <div
        className={`grid gap-3.5 mx-auto ${
          state.players.length === 6
            ? 'grid-cols-2 sm:grid-cols-3 max-w-4xl'
            : state.players.length === 7 || state.players.length === 8
            ? 'grid-cols-2 sm:grid-cols-4 max-w-5xl'
            : 'grid-cols-2 sm:grid-cols-4 md:grid-cols-5 max-w-6xl'
        }`}
      >
        {state.players.map((p) => {
          const isRunoff = state.runoffCandidates.includes(p.id);
          return (
            <div
              key={p.id}
              className={`rounded-2xl p-4 flex flex-col items-center text-center gap-2 border transition-all duration-500 ${
                !p.alive
                  ? 'bg-black/45 border-[#5a666f]/30 ghost-card'
                  : isRunoff
                  ? 'bg-[#7d1f28]/35 border-[#e4c373]/75'
                  : 'bg-[#0b1820]/78 border-[#c9a24b]/28'
              }`}
            >
              <AvatarMedallion avatarId={p.avatarId} size={58} alive={p.alive} />
              <span className="font-display text-sm sm:text-base text-[#f4ead2] truncate w-full">
                {p.name}
              </span>
              <span className="text-[11px] text-[#cbbba0]">
                {!p.alive
                  ? p.revealedRole
                    ? ROLE_DEFINITIONS[p.revealedRole].shortName
                    : 'Spettro'
                  : isRunoff
                  ? 'Ballottaggio'
                  : !p.connected
                  ? 'Disconnesso'
                  : isNight
                  ? 'In veglia'
                  : 'Vivo'}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function TvFinaleView({
  state,
  canRestart,
  onRestart,
}: {
  state: PublicRoomView;
  canRestart: boolean;
  onRestart: () => void;
}) {
  const finale = state.finale!;
  const winnerTitle =
    finale.winner === 'villaggio'
      ? 'Vittoria del Villaggio'
      : finale.winner === 'lupi'
      ? 'Vittoria dei Lupi'
      : 'Vittoria degli Innamorati';

  return (
    <div className="space-y-8 py-2">
      {/* Winner Hero */}
      <div className="text-center space-y-3 anim-logo">
        <p className="font-display text-xs tracking-[0.28em] text-[#e4c373]">La verità viene svelata</p>
        <h1 className="font-display text-4xl sm:text-6xl font-semibold tracking-wider text-[#f4ead2]">
          {winnerTitle}
        </h1>
        <p className="font-body italic text-lg text-[#d7cab0] max-w-2xl mx-auto">
          {finale.epilogueText}
        </p>

        {canRestart && (
          <div className="pt-2">
            <button
              type="button"
              onClick={onRestart}
              className="btn-gold py-3 px-7 rounded-xl font-display text-sm font-semibold tracking-wider inline-flex items-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Nuova partita nella stessa stanza
            </button>
          </div>
        )}
      </div>

      {/* All Revealed Role Cards */}
      <div className="flex flex-wrap justify-center gap-4">
        {finale.players.map((p) => (
          <div key={p.id} className="flex flex-col items-center gap-2">
            <RoleCard roleId={p.role} flipped ghost={!p.alive} size="sm" showDetails={false} />
            <div className="text-center">
              <p className="font-display text-sm text-[#f4ead2]">{p.name}</p>
              <p className="text-[11px] text-[#cbbba0]">
                {ROLE_DEFINITIONS[p.role].shortName} · {p.alive ? 'Sopravvissuto' : 'Eliminato'}
                {p.lover ? ' · Innamorato' : ''}
              </p>
            </div>
          </div>
        ))}
      </div>

      {/* Stats & Night Chronology */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-6xl mx-auto">
        <div className="lg:col-span-4 panel-iron rounded-2xl p-6 space-y-4">
          <h2 className="font-display text-lg text-[#e4c373]">Bilancio della veglia</h2>
          <dl className="space-y-2.5 text-sm">
            <div className="flex justify-between">
              <dt className="text-[#cbbba0]">Protezioni riuscite</dt>
              <dd className="font-mono-num text-[#f4ead2]">{finale.stats.protectionsSaved}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#cbbba0]">Guarigioni della Strega</dt>
              <dd className="font-mono-num text-[#f4ead2]">{finale.stats.healPotionSaved}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#cbbba0]">Veleni letali</dt>
              <dd className="font-mono-num text-[#f4ead2]">{finale.stats.poisonKills}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#cbbba0]">Lupi scoperti dal Veggente</dt>
              <dd className="font-mono-num text-[#f4ead2]">{finale.stats.seerWolvesFound}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-[#cbbba0]">Ballottaggi disputati</dt>
              <dd className="font-mono-num text-[#f4ead2]">{finale.stats.runoffsTriggered}</dd>
            </div>
          </dl>
        </div>

        <div className="lg:col-span-8 panel-iron rounded-2xl p-6 space-y-3 max-h-[300px] overflow-y-auto">
          <h2 className="font-display text-lg text-[#e4c373]">Cronologia segreta degli eventi</h2>
          <div className="space-y-2 text-sm">
            {finale.chronology.map((entry) => (
              <div key={entry.id} className="flex gap-3 py-1.5 border-b border-[#c9a24b]/12 last:border-0">
                <span className="font-mono-num text-xs text-[#e4c373] shrink-0 pt-0.5">
                  N{entry.night}
                </span>
                <span className="text-[#e6dac0]">{entry.text}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
