import { useEffect, useMemo, useState } from 'react';
import { Check, Eye, EyeOff, RotateCcw } from 'lucide-react';
import { useLupusSocket, useServerCountdown } from '../client/ws';
import { AvatarMedallion } from '../components/AvatarMedallion';
import { RoleCard } from '../components/RoleCard';
import { WaxSeal } from '../components/WaxSeal';
import {
  AVATAR_OPTIONS,
  ROLE_DEFINITIONS,
  UI_HOURGLASS,
  UI_RUNE_BURST,
  UI_WAX_BANNER,
} from '../shared/roles';
import type { PlayerPrivateView, PublicRoomView } from '../shared/types';

interface StoredSession {
  code: string;
  playerId: string;
  playerToken: string;
  reconnectPin?: string;
  name: string;
  avatarId: string;
}

const LAST_SESSION_KEY = 'lupus_last_session';

function loadSession(code: string): StoredSession | null {
  try {
    const raw = localStorage.getItem(`lupus_player_${code.toUpperCase()}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredSession;
    if (parsed && parsed.playerId && parsed.playerToken) return parsed;
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveSession(session: StoredSession): void {
  try {
    const serialized = JSON.stringify(session);
    localStorage.setItem(`lupus_player_${session.code.toUpperCase()}`, serialized);
    localStorage.setItem(LAST_SESSION_KEY, serialized);
  } catch {
    // ignore storage errors
  }
}

function clearSession(code: string): void {
  try {
    localStorage.removeItem(`lupus_player_${code.toUpperCase()}`);
    const lastRaw = localStorage.getItem(LAST_SESSION_KEY);
    if (lastRaw) {
      const parsed = JSON.parse(lastRaw) as StoredSession;
      if (parsed?.code?.toUpperCase() === code.toUpperCase()) {
        localStorage.removeItem(LAST_SESSION_KEY);
      }
    }
  } catch {
    // ignore storage errors
  }
}

interface PlayerPageProps {
  initialCode?: string;
  onExitHome: () => void;
}

export function PlayerPage({ initialCode, onExitHome }: PlayerPageProps) {
  const [roomCode, setRoomCode] = useState((initialCode || '').toUpperCase());
  const [session, setSession] = useState<StoredSession | null>(() =>
    initialCode ? loadSession(initialCode) : null
  );
  const [nameInput, setNameInput] = useState('');
  const [avatarId, setAvatarId] = useState(AVATAR_OPTIONS[0].id);
  const [takenAvatars, setTakenAvatars] = useState<string[]>([]);
  const [lobbyError, setLobbyError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);
  const [joinMode, setJoinMode] = useState<'join' | 'rejoin'>('join');
  const [pinInput, setPinInput] = useState('');

  // Strict privacy: card defaults face-down so neighboring eyes never peek!
  const [cardFlipped, setCardFlipped] = useState(false);
  const [intelOpen, setIntelOpen] = useState(false);
  // Neutral decoy state for identical UX across ALL roles at night
  const [decoySelectedIds, setDecoySelectedIds] = useState<string[]>([]);
  const [decoyConfirmed, setDecoyConfirmed] = useState(false);
  const [hunterSelectedId, setHunterSelectedId] = useState<string | null>(null);

  // Fetch room metadata to show taken avatars (or switch smoothly to rejoin when game started)
  useEffect(() => {
    if (session || roomCode.trim().length !== 4) return;
    let cancelled = false;
    fetch(`/api/rooms/${roomCode.toUpperCase()}/info`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setTakenAvatars(data.takenAvatars ?? []);
        const firstFree = AVATAR_OPTIONS.find((a) => !(data.takenAvatars ?? []).includes(a.id));
        if (firstFree) setAvatarId(firstFree.id);
        if (!data.allowJoin) {
          setJoinMode('rejoin');
          setLobbyError('Partita già iniziata: inserisci il tuo nome e il PIN di 4 cifre per rientrare.');
        } else {
          setLobbyError(null);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [roomCode, session]);

  const auth = useMemo(
    () =>
      session
        ? ({
            kind: 'player',
            code: session.code,
            playerId: session.playerId,
            playerToken: session.playerToken,
          } as const)
        : null,
    [session]
  );

  const {
    connected,
    publicState,
    privateState,
    lastError,
    clearError,
    reconnectNow,
    clockOffsetMs,
    setReady,
    sendNightAction,
    sendVote,
    sendHunterShot,
  } = useLupusSocket({
    auth,
    onClosed: (reason) => {
      if (session) clearSession(session.code);
      setSession(null);
      setLobbyError(reason);
    },
  });

  const remaining = useServerCountdown(publicState?.phaseEndsAt, publicState?.paused, clockOffsetMs);

  // Reset local night decoy whenever subphase changes
  useEffect(() => {
    setDecoySelectedIds([]);
    setDecoyConfirmed(false);
  }, [publicState?.phase, publicState?.dayNumber]);

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = roomCode.trim().toUpperCase();
    const cleanName = nameInput.trim();
    if (cleanCode.length < 4) {
      setLobbyError('Inserisci il codice stanza di 4 caratteri.');
      return;
    }
    if (cleanName.length < 2) {
      setLobbyError('Inserisci il tuo nome (almeno 2 caratteri).');
      return;
    }
    if (joinMode === 'rejoin' && pinInput.replace(/\D/g, '').length !== 4) {
      setLobbyError('Inserisci il tuo codice rientro (PIN) di 4 cifre.');
      return;
    }
    setJoining(true);
    setLobbyError(null);
    try {
      const endpoint =
        joinMode === 'rejoin' ? `/api/rooms/${cleanCode}/rejoin` : `/api/rooms/${cleanCode}/join`;
      const payload =
        joinMode === 'rejoin'
          ? { name: cleanName, pin: pinInput.replace(/\D/g, '').slice(0, 4) }
          : { name: cleanName, avatarId };
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        setLobbyError(data.error || 'Accesso non riuscito.');
        setJoining(false);
        return;
      }
      const nextSession: StoredSession = {
        code: cleanCode,
        playerId: data.playerId,
        playerToken: data.playerToken,
        reconnectPin: data.reconnectPin,
        name: data.name,
        avatarId: data.avatarId,
      };
      saveSession(nextSession);
      if (window.location.pathname !== `/join/${cleanCode}`) {
        window.history.replaceState({}, '', `/join/${cleanCode}`);
      }
      setSession(nextSession);
    } catch {
      setLobbyError('Errore di rete. Riprova.');
    } finally {
      setJoining(false);
    }
  };

  // Strict zero-luminance-change uniform dark surface for smartphone secrecy
  if (!session) {
    return (
      <main className="min-h-screen bg-[#08131a] text-[#efe5cc] flex flex-col justify-between px-5 py-8 max-w-md mx-auto">
        <div className="space-y-6">
          <div className="text-center space-y-1">
            <button
              type="button"
              onClick={onExitHome}
              className="font-display text-3xl tracking-[0.16em] text-[#f4ead2]"
            >
              LUPUS
            </button>
            <p className="text-xs tracking-[0.18em] text-[#cbbba0]">Entra nel villaggio</p>
          </div>

          <form onSubmit={handleJoin} className="panel-iron rounded-2xl p-5 space-y-5">
            <div>
              <label htmlFor="room-code" className="block text-xs font-display tracking-wider text-[#e4c373] mb-1.5">
                Codice stanza
              </label>
              <input
                id="room-code"
                type="text"
                inputMode="text"
                autoCapitalize="characters"
                maxLength={4}
                placeholder="ABCD"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))}
                className="w-full rounded-xl bg-black/45 border border-[#c9a24b]/40 px-4 py-3 text-center font-mono-num text-2xl tracking-[0.3em] text-[#f4ead2] focus:outline-none focus:border-[#e4c373]"
              />
            </div>

            <div>
              <label htmlFor="player-name" className="block text-xs font-display tracking-wider text-[#e4c373] mb-1.5">
                Il tuo nome
              </label>
              <input
                id="player-name"
                type="text"
                maxLength={22}
                placeholder="Es. Marco"
                value={nameInput}
                onChange={(e) => setNameInput(e.target.value)}
                className="w-full rounded-xl bg-black/45 border border-[#c9a24b]/40 px-4 py-3 text-base text-[#f4ead2] focus:outline-none focus:border-[#e4c373]"
              />
            </div>

            {joinMode === 'rejoin' ? (
              <div>
                <label htmlFor="reconnect-pin" className="block text-xs font-display tracking-wider text-[#e4c373] mb-1.5">
                  Codice rientro (PIN)
                </label>
                <input
                  id="reconnect-pin"
                  type="text"
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="0000"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  className="w-full rounded-xl bg-black/45 border border-[#c9a24b]/40 px-4 py-3 text-center font-mono-num text-2xl tracking-[0.35em] text-[#f4ead2] focus:outline-none focus:border-[#e4c373]"
                />
                <p className="text-[11px] text-[#cbbba0] mt-1.5 text-center">
                  Se lo hai perso, chiedi all’organizzatore di leggerlo nel pannello Host.
                </p>
              </div>
            ) : (
              <div>
                <span className="block text-xs font-display tracking-wider text-[#e4c373] mb-2">
                  Scegli il tuo emblema
                </span>
                <div className="grid grid-cols-4 gap-2.5">
                  {AVATAR_OPTIONS.map((a) => {
                    const taken = takenAvatars.includes(a.id);
                    const selected = avatarId === a.id;
                    return (
                      <button
                        key={a.id}
                        type="button"
                        disabled={taken}
                        aria-label={a.label}
                        onClick={() => setAvatarId(a.id)}
                        className={`p-2 rounded-xl flex flex-col items-center gap-1 border transition-colors ${
                          selected
                            ? 'bg-[#c9a24b]/20 border-[#e4c373]'
                            : taken
                            ? 'opacity-30 border-transparent cursor-not-allowed'
                            : 'bg-black/25 border-[#c9a24b]/15 hover:border-[#c9a24b]/45'
                        }`}
                      >
                        <AvatarMedallion avatarId={a.id} size={38} alive />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {lobbyError && (
              <p className="text-xs text-[#f0aba3] text-center" role="alert">
                {lobbyError}
              </p>
            )}

            <button
              type="submit"
              disabled={joining}
              className="btn-gold w-full py-3.5 rounded-xl font-display text-sm font-semibold tracking-[0.14em]"
            >
              {joining
                ? 'Accesso in corso...'
                : joinMode === 'rejoin'
                ? 'RIENTRA IN PARTITA'
                : 'ENTRA NELLA STANZA'}
            </button>

            <button
              type="button"
              onClick={() => {
                setLobbyError(null);
                setJoinMode((m) => (m === 'join' ? 'rejoin' : 'join'));
              }}
              className="w-full text-xs text-[#cbbba0] underline hover:text-[#e4c373]"
            >
              {joinMode === 'join'
                ? 'Eri già dentro e hai chiuso la pagina? Rientra con PIN'
                : 'Vuoi entrare come nuovo giocatore? Torna indietro'}
            </button>
          </form>
        </div>

        <p className="text-center text-[11px] text-[#cbbba0]/70 mt-6">
          Nessun audio o vibrazione verrà mai riprodotto su questo telefono.
        </p>
      </main>
    );
  }

  // Uniform Night Screen — IDENTICAL background, brightness, layout, and controls for EVERY player!
  const isUniformNight = Boolean(privateState?.nightPrompt);

  return (
    <main className="min-h-screen bg-[#08131a] text-[#efe5cc] flex flex-col justify-between px-4 py-5 max-w-md mx-auto">
      {/* Compact Header (uniform across all roles at night!) */}
      <header className="flex items-center justify-between pb-3 border-b border-[#c9a24b]/20">
        <div className="flex items-center gap-2.5 min-w-0">
          <AvatarMedallion
            avatarId={privateState?.avatarId ?? session.avatarId}
            size={36}
            alive={privateState ? privateState.alive : true}
          />
          <div className="min-w-0">
            <p className="font-display text-sm text-[#f4ead2] truncate">{privateState?.name ?? session.name}</p>
            <p className="text-[11px] text-[#cbbba0]">
              Stanza <span className="font-mono-num">{session.code}</span>
              {!connected ? ' · Riconnessione...' : privateState && !privateState.alive ? ' · Spettro' : ''}
            </p>
          </div>
        </div>
        {publicState && publicState.phase !== 'LOBBY' && publicState.phase !== 'FINALE' && (
          <span className="font-mono-num text-sm px-2.5 py-1 rounded-lg bg-[#0e1c25] border border-[#c9a24b]/25 text-[#d7cab0] flex items-center gap-1.5">
            <img
              src={UI_HOURGLASS}
              alt=""
              className="w-5 h-5 object-contain shrink-0"
              referrerPolicy="no-referrer"
              aria-hidden="true"
            />
            <span>{remaining}s</span>
          </span>
        )}
      </header>

      {!connected && (
        <div className="mt-3 rounded-xl bg-[#241c12] border border-[#c9a24b]/40 px-3.5 py-2 text-xs text-[#f4ead2] flex items-center justify-between gap-2">
          <span>Connessione persa, riconnessione in corso...</span>
          <button type="button" onClick={reconnectNow} className="underline text-[#e4c373] shrink-0">
            Riprova ora
          </button>
        </div>
      )}

      {lastError && (
        <div className="mt-3 rounded-xl bg-[#40161c] border border-[#a32c37]/60 px-3.5 py-2 text-xs text-[#f4d4d0] flex items-center justify-between gap-2">
          <span>{lastError}</span>
          <button type="button" onClick={clearError} className="underline shrink-0">
            Ok
          </button>
        </div>
      )}

      {/* Main Mobile Controller Content */}
      <div className="flex-1 py-5 flex flex-col justify-center">
        {!publicState || !privateState ? (
          <div className="text-center space-y-3 py-12">
            <p className="font-display text-lg text-[#e4c373]">Connessione alla partita...</p>
            <div className="flex items-center justify-center gap-4 pt-1">
              <button
                type="button"
                onClick={reconnectNow}
                className="btn-iron px-4 py-2 rounded-xl text-xs"
              >
                Riprova ora
              </button>
              <button
                type="button"
                onClick={() => {
                  clearSession(session.code);
                  setSession(null);
                }}
                className="text-xs text-[#cbbba0] underline"
              >
                Cambia stanza
              </button>
            </div>
          </div>
        ) : publicState.phase === 'LOBBY' ? (
          <div className="text-center space-y-6 py-4">
            <AvatarMedallion avatarId={privateState.avatarId} size={92} alive />
            <div className="space-y-1">
              <h1 className="font-display text-2xl text-[#f4ead2]">Sei nel villaggio</h1>
              <p className="text-sm text-[#cbbba0]">
                Guarda lo schermo TV mentre gli altri giocatori si uniscono ({publicState.playerCount}/20).
              </p>
            </div>
            {(privateState.reconnectPin || session.reconnectPin) && (
              <div className="rounded-xl bg-black/30 border border-[#c9a24b]/25 px-4 py-2.5 inline-block mx-auto">
                <p className="text-[11px] text-[#cbbba0]">
                  Codice rientro se chiudi la pagina
                </p>
                <p className="font-mono-num text-xl tracking-[0.28em] text-[#e4c373]">
                  {privateState.reconnectPin || session.reconnectPin}
                </p>
              </div>
            )}
            <button
              type="button"
              onClick={() => setReady(!privateState.ready)}
              className={`w-full py-4 rounded-xl font-display text-sm font-semibold tracking-wider flex items-center justify-center gap-2 ${
                privateState.ready ? 'btn-iron border-[#e4c373]' : 'btn-gold'
              }`}
            >
              {privateState.ready && <Check className="w-4 h-4 text-[#e4c373]" />}
              {privateState.ready ? 'Pronto · Attendi l’avvio' : 'Conferma di essere pronto'}
            </button>
          </div>
        ) : isUniformNight && privateState.nightPrompt ? (
          <UniformNightController
            privateState={privateState}
            decoySelectedIds={decoySelectedIds}
            decoyConfirmed={decoyConfirmed}
            onSelectDecoy={(ids) => setDecoySelectedIds(ids)}
            onConfirmDecoy={() => {
              setDecoyConfirmed(true);
              sendNightAction({ targetIds: decoySelectedIds, decoy: true });
            }}
            onRealAction={sendNightAction}
            onOpenIntel={() => setIntelOpen(true)}
          />
        ) : publicState.phase === 'VOTAZIONE' || publicState.phase === 'BALLOTTAGGIO' ? (
          <DayVotingController
            privateState={privateState}
            onVote={sendVote}
            onOpenIntel={() => setIntelOpen(true)}
          />
        ) : publicState.phase === 'CACCIATORE' && privateState.hunterPrompt?.isMyShot ? (
          <div className="panel-iron rounded-2xl p-5 space-y-4">
            <div className="text-center space-y-1">
              <h2 className="font-display text-xl text-[#e4c373]">Ultimo colpo del Cacciatore</h2>
              <p className="text-xs text-[#cbbba0]">
                Scegli un giocatore vivo da eliminare prima di proseguire.
              </p>
            </div>
            <div className="space-y-2 max-h-[300px] overflow-y-auto">
              {privateState.hunterPrompt.targets.map((t) => {
                const selected = hunterSelectedId === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setHunterSelectedId(t.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                      selected
                        ? 'bg-[#7d1f28]/45 border-[#e4c373]'
                        : 'bg-[#0b171f] border-[#c9a24b]/22'
                    }`}
                  >
                    <AvatarMedallion avatarId={t.avatarId} size={34} alive />
                    <span className="font-display text-sm text-[#f4ead2]">{t.name}</span>
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              disabled={!hunterSelectedId}
              onClick={() => {
                if (hunterSelectedId) sendHunterShot(hunterSelectedId);
              }}
              className="btn-wax w-full py-3.5 rounded-xl font-display text-sm tracking-wider"
            >
              Scocca il colpo
            </button>
          </div>
        ) : publicState.phase === 'FINALE' && publicState.finale ? (
          <div className="text-center space-y-5 py-4">
            <h1 className="font-display text-2xl text-[#e4c373]">
              {publicState.finale.winner === 'villaggio'
                ? 'Vittoria del Villaggio'
                : publicState.finale.winner === 'lupi'
                ? 'Vittoria dei Lupi'
                : 'Vittoria degli Innamorati'}
            </h1>
            {privateState.role && (
              <div className="flex justify-center">
                <RoleCard roleId={privateState.role} flipped ghost={!privateState.alive} size="md" />
              </div>
            )}
            <p className="text-sm text-[#d7cab0]">{publicState.finale.epilogueText}</p>
            <p className="text-xs text-[#cbbba0]">Guarda il riepilogo completo sulla TV.</p>
          </div>
        ) : (
          /* ASSEGNAZIONE, INTRODUZIONE, ALBA, DISCUSSIONE, RISULTATO_VOTO, ELIMINAZIONE */
          <div className="flex flex-col items-center space-y-4">
            <div className="w-full rounded-xl bg-[#0d1921]/90 border border-[#c9a24b]/25 px-3.5 py-2.5 text-center space-y-0.5">
              <p className="font-display text-[11px] tracking-[0.16em] text-[#e4c373]">
                {publicState.phase === 'ASSEGNAZIONE'
                  ? 'DISTRIBUZIONE RUOLI'
                  : publicState.phase === 'INTRODUZIONE'
                  ? 'INIZIO DELLA PARTITA'
                  : publicState.phase === 'ALBA'
                  ? `ALBA · GIORNO ${publicState.dayNumber}`
                  : publicState.phase === 'DISCUSSIONE'
                  ? `DISCUSSIONE · GIORNO ${publicState.dayNumber}`
                  : publicState.phase === 'CACCIATORE'
                  ? 'ULTIMO COLPO DEL CACCIATORE'
                  : publicState.phase === 'RISULTATO_VOTO' || publicState.phase === 'RISULTATO_BALLOTTAGGIO'
                  ? 'ESITO DEL VOTO'
                  : publicState.phase === 'ELIMINAZIONE'
                  ? 'ELIMINAZIONE'
                  : `NOTTE ${publicState.dayNumber}`}
              </p>
              <p className="text-xs text-[#d7cab0] leading-snug">
                {publicState.phase === 'ASSEGNAZIONE'
                  ? 'Tocca la carta per scoprire il tuo ruolo e leggerlo qui sotto, poi coprila.'
                  : publicState.phase === 'INTRODUZIONE'
                  ? 'Di giorno si discute e si vota. Di notte agisce solo chi legge «È il tuo turno».'
                  : publicState.phase === 'ALBA'
                  ? 'Guarda la TV per scoprire chi è uscito stanotte, poi preparati a discutere.'
                  : publicState.phase === 'DISCUSSIONE'
                  ? privateState.alive
                    ? 'Parla dal vivo nella stanza per trovare i lupi. Al termine voterai sul telefono.'
                    : 'Sei uno spettro: segui la discussione in silenzio senza parlare.'
                  : publicState.phase === 'CACCIATORE'
                  ? 'Attendi che il Cacciatore scelga l’ultimo bersaglio sul suo telefono.'
                  : publicState.phase === 'RISULTATO_VOTO' || publicState.phase === 'RISULTATO_BALLOTTAGGIO'
                  ? 'Guarda la pergamena sulla TV per vedere i voti raccolti.'
                  : publicState.phase === 'ELIMINAZIONE'
                  ? 'Guarda la TV: tra poco scenderà di nuovo la notte.'
                  : 'Attendi in silenzio la prossima fase sul telefono.'}
              </p>
            </div>

            {privateState.role && (
              <>
                <RoleCard
                  roleId={privateState.role}
                  flipped={cardFlipped}
                  ghost={!privateState.alive}
                  size="lg"
                  onToggleFlip={() => setCardFlipped((v) => !v)}
                />
                <button
                  type="button"
                  onClick={() => setCardFlipped((v) => !v)}
                  className="btn-iron px-5 py-2.5 rounded-xl text-xs font-medium inline-flex items-center gap-2"
                >
                  {cardFlipped ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  {cardFlipped ? 'Nascondi la carta' : 'Tocca per rivelare la carta'}
                </button>

                {cardFlipped && (() => {
                  const def = ROLE_DEFINITIONS[privateState.role];
                  return (
                    <div className="panel-iron rounded-xl p-3.5 w-full space-y-1.5 text-xs text-[#d7cab0]">
                      <div className="flex items-center justify-between gap-2 pb-1 border-b border-[#c9a24b]/20">
                        <span className="font-display text-sm text-[#f4ead2]">{def.name}</span>
                        <span className="text-[10px] font-display tracking-[0.14em] text-[#e4c373]">
                          {def.faction === 'lupi' ? 'FAZIONE LUPI' : 'VILLAGGIO'}
                        </span>
                      </div>
                      <p>
                        <strong className="text-[#f4ead2]">Quando agisce:</strong> {def.whenActs}
                      </p>
                      <p>
                        <strong className="text-[#f4ead2]">Cosa fa:</strong> {def.ability}
                      </p>
                      <p>
                        <strong className="text-[#f4ead2]">Come vinci:</strong> {def.winCondition}
                      </p>
                    </div>
                  );
                })()}
              </>
            )}

            {!privateState.alive && (
              <div className="panel-iron rounded-xl px-4 py-3 text-center text-xs text-[#cbbba0] w-full">
                Sei uno spettro. Puoi seguire gli eventi pubblici ma non votare né agire.
              </div>
            )}
          </div>
        )}
      </div>

      {/* Discrete Footer Toggle for Private Intel & Card Inspection */}
      {privateState && publicState && publicState.phase !== 'LOBBY' && publicState.phase !== 'FINALE' && (
        <footer className="pt-3 border-t border-[#c9a24b]/20 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => setIntelOpen(true)}
            className="text-xs text-[#cbbba0] underline hover:text-[#e4c373] py-2"
          >
            Consulta carta e appunti segreti
          </button>
          <span className="text-[11px] text-[#8fa0a8]">Schermo discreto</span>
        </footer>
      )}

      {/* Private Intel Drawer (tap-only so nothing ever flashes unprompted) */}
      {intelOpen && privateState && privateState.role && (
        <PrivateIntelModal
          privateState={privateState}
          publicState={publicState}
          onClose={() => setIntelOpen(false)}
        />
      )}
    </main>
  );
}

// ============================================================
// STRICTLY UNIFORM NIGHT SCREEN (ZERO SIDE-CHANNELS)
// ============================================================
function UniformNightController({
  privateState,
  decoySelectedIds,
  decoyConfirmed,
  onSelectDecoy,
  onConfirmDecoy,
  onRealAction,
  onOpenIntel,
}: {
  privateState: PlayerPrivateView;
  decoySelectedIds: string[];
  decoyConfirmed: boolean;
  onSelectDecoy: (ids: string[]) => void;
  onConfirmDecoy: () => void;
  onRealAction: (p: { targetIds?: string[]; witchHeal?: boolean; witchPoisonTargetId?: string | null; confirm?: boolean }) => void;
  onOpenIntel: () => void;
}) {
  const prompt = privateState.nightPrompt!;
  const isReal = prompt.isActiveRole;

  const selectedIds = isReal ? prompt.selectedTargetIds : decoySelectedIds;
  const confirmed = isReal ? prompt.confirmed : decoyConfirmed;

  const handleTapTarget = (id: string) => {
    if (prompt.selectionMode === 'none') return;
    if (!isReal) {
      onSelectDecoy([id]);
      return;
    }
    if (prompt.selectionMode === 'double') {
      const next = selectedIds.includes(id)
        ? selectedIds.filter((x) => x !== id)
        : [...selectedIds.slice(-1), id];
      onRealAction({ targetIds: next });
    } else if (prompt.selectionMode === 'witch') {
      const nextPoison = prompt.witchInfo?.poisonTargetId === id ? null : id;
      onRealAction({ witchPoisonTargetId: nextPoison });
    } else {
      onRealAction({ targetIds: [id], confirm: false });
    }
  };

  const handleConfirm = () => {
    if (!isReal) {
      onConfirmDecoy();
      return;
    }
    if (prompt.selectionMode === 'single' && selectedIds.length > 0) {
      onRealAction({ targetIds: selectedIds, confirm: true });
    } else if (prompt.selectionMode === 'double' && selectedIds.length === 2) {
      onRealAction({ targetIds: selectedIds, confirm: true });
    }
  };

  // Identical dark neutral panel styling for EVERY player on EVERY night subphase
  return (
    <div className="rounded-2xl bg-[#0d1921] border border-[#324652] p-4 space-y-4">
      <div className="text-center space-y-1.5">
        <h2 className="font-display text-lg text-[#e8dec6]">{prompt.promptTitle}</h2>
        <p className="text-xs text-[#a5b5be] leading-snug min-h-[32px]">{prompt.promptSubtitle}</p>
        <p className="text-[11px] text-[#7f929c] leading-snug border-t border-[#293a44]/80 pt-1.5">
          Se sopra leggi «È il tuo turno», scegli e premi Conferma. Altrimenti attendi l’alba.
        </p>
      </div>

      {/* Witch discrete controls (only visible on witch's own phone inside the same dark container) */}
      {isReal && prompt.witchInfo && (
        <div className="rounded-xl bg-[#091218] border border-[#324652] p-3 space-y-2 text-xs">
          {prompt.witchInfo.healAvailable ? (
            prompt.witchInfo.doomedPlayerName ? (
              <button
                type="button"
                onClick={() => onRealAction({ witchHeal: !prompt.witchInfo!.healChosen })}
                className={`w-full py-2 px-3 rounded-lg border text-left transition-colors ${
                  prompt.witchInfo.healChosen
                    ? 'bg-[#213329] border-[#6a8f74] text-[#e8dec6]'
                    : 'bg-[#0d1921] border-[#324652] text-[#c7d3d9]'
                }`}
              >
                {prompt.witchInfo.healChosen
                  ? `Salva ${prompt.witchInfo.doomedPlayerName} (attivo)`
                  : `Usa pozione di guarigione su ${prompt.witchInfo.doomedPlayerName}`}
              </button>
            ) : (
              <p className="text-[#9cb0ba]">Nessuna vittima designata stanotte.</p>
            )
          ) : (
            <p className="text-[#7f929c]">Pozione di guarigione già usata.</p>
          )}
          <p className="text-[#9cb0ba]">
            {prompt.witchInfo.poisonAvailable
              ? 'Pozione letale: seleziona un nome qui sotto per usarla.'
              : 'Pozione letale già usata.'}
          </p>
        </div>
      )}

      {/* Medium reading (only on medium's own phone) */}
      {isReal && prompt.mediumInfo && prompt.mediumInfo.lastLynchedName && (
        <div className="rounded-xl bg-[#091218] border border-[#324652] p-3 text-center text-xs text-[#e8dec6]">
          {prompt.mediumInfo.lastLynchedName}:{' '}
          {prompt.mediumInfo.isWolf ? 'Appartenente al branco' : 'Non appartiene ai lupi'}
        </div>
      )}

      {/* Identical vertical player name list for EVERYONE */}
      <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
        {prompt.targets.map((t) => {
          const isSelected = selectedIds.includes(t.id);
          const packVotesHere =
            isReal && prompt.packVotes.length > 0
              ? prompt.packVotes.filter((v) => v.targetId === t.id).length
              : 0;
          return (
            <button
              key={t.id}
              type="button"
              disabled={t.disabled || prompt.selectionMode === 'none'}
              onClick={() => handleTapTarget(t.id)}
              className={`w-full flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                isSelected
                  ? 'bg-[#1c2e3a] border-[#8c9fa8] text-[#f4ead2]'
                  : t.disabled
                  ? 'bg-[#091218] border-[#1c2b34] text-[#6d7d87] cursor-not-allowed'
                  : 'bg-[#091218] border-[#293a44] text-[#dce4e8]'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <AvatarMedallion avatarId={t.avatarId} size={30} alive={!t.disabled} />
                <span className="font-display text-sm truncate">{t.name}</span>
              </div>
              <span className="text-[11px] text-[#9cb0ba] shrink-0">
                {packVotesHere > 0
                  ? `${packVotesHere} scelt.`
                  : t.hint
                  ? t.hint
                  : isSelected
                  ? 'Selezionato'
                  : ''}
              </span>
            </button>
          );
        })}
      </div>

      {/* Identical footer button for all roles */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={handleConfirm}
          disabled={prompt.selectionMode === 'none' || selectedIds.length === 0}
          className="flex-1 py-3 rounded-xl bg-[#182934] border border-[#4a6270] text-[#e8dec6] font-display text-xs tracking-wider disabled:opacity-45"
        >
          {confirmed ? 'Scelta registrata' : 'Conferma'}
        </button>
        <button
          type="button"
          onClick={onOpenIntel}
          className="px-3.5 py-3 rounded-xl bg-[#091218] border border-[#293a44] text-[#a5b5be] text-xs whitespace-nowrap"
        >
          Il mio ruolo
        </button>
      </div>
    </div>
  );
}

function DayVotingController({
  privateState,
  onVote,
  onOpenIntel,
}: {
  privateState: PlayerPrivateView;
  onVote: (targetId: string | null, confirm: boolean) => void;
  onOpenIntel: () => void;
}) {
  const vp = privateState.votePrompt!;

  if (!vp.active) {
    return (
      <div className="panel-iron rounded-2xl p-6 text-center space-y-3">
        <h2 className="font-display text-xl text-[#cbbba0]">Sei uno spettro</h2>
        <p className="text-sm text-[#9cb0ba]">Osserva la votazione della piazza in silenzio.</p>
        <button type="button" onClick={onOpenIntel} className="btn-iron py-2 px-4 rounded-xl text-xs">
          Vedi la tua carta
        </button>
      </div>
    );
  }

  return (
    <div className="panel-iron rounded-2xl p-4 space-y-4">
      <div className="text-center space-y-1">
        <h2 className="font-display text-xl text-[#e4c373]">
          {vp.isRunoff ? 'Ballottaggio segreto' : 'Votazione della piazza'}
        </h2>
        <p className="text-xs text-[#cbbba0]">
          {vp.confirmed
            ? 'Il tuo voto è stato sigillato. Guarda la TV per il risultato.'
            : 'Tocca il nome di chi sospetti (o astieniti), poi premi Conferma voto.'}
        </p>
      </div>

      {vp.confirmed ? (
        <div className="py-8 flex flex-col items-center gap-4 anim-wax">
          <WaxSeal size={96} tilt={-4} />
          <p className="font-display text-sm text-[#f4ead2] tracking-wider">Voto sigillato</p>
          <p className="text-xs text-[#cbbba0]">Attendi il termine del timer sulla TV.</p>
        </div>
      ) : (
        <>
          <div className="space-y-2 max-h-[290px] overflow-y-auto pr-1">
            {vp.targets.map((t) => {
              const selected = vp.selectedTargetId === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onVote(t.id, false)}
                  className={`w-full flex items-center justify-between gap-3 px-3.5 py-3 rounded-xl text-left transition-all ${
                    selected
                      ? 'plate-riveted-selected text-[#f4ead2]'
                      : 'plate-riveted text-[#e6dac0] hover:border-[#c9a24b]/60'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <AvatarMedallion avatarId={t.avatarId} size={32} alive />
                    <span className="font-display text-sm truncate tracking-wide">{t.name}</span>
                  </div>
                  {selected && <WaxSeal size={26} tilt={6} />}
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => onVote(null, false)}
              className={`w-full py-2.5 px-3.5 rounded-xl border text-xs font-medium text-center transition-colors ${
                vp.hasSelectedAbstain
                  ? 'bg-[#c9a24b]/20 border-[#e4c373] text-[#f4ead2]'
                  : 'bg-black/25 border-[#c9a24b]/18 text-[#cbbba0]'
              }`}
            >
              Astieniti dal voto
            </button>
          </div>

          <button
            type="button"
            disabled={vp.selectedTargetId === null && !vp.hasSelectedAbstain}
            onClick={() => onVote(vp.selectedTargetId, true)}
            className="relative w-full h-[96px] -my-3 flex items-center justify-center disabled:opacity-45 disabled:cursor-not-allowed transition-transform active:scale-[0.98]"
          >
            <img
              src={UI_WAX_BANNER}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain scale-[1.35] pointer-events-none select-none drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
              aria-hidden="true"
            />
            <span className="relative z-10 font-display text-xs sm:text-sm font-semibold tracking-[0.12em] text-[#f4ead2] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] whitespace-nowrap">
              CONFERMA VOTO
            </span>
          </button>
        </>
      )}
    </div>
  );
}

function PrivateIntelModal({
  privateState,
  publicState,
  onClose,
}: {
  privateState: PlayerPrivateView;
  publicState: PublicRoomView | null;
  onClose: () => void;
}) {
  const roleDef = ROLE_DEFINITIONS[privateState.role!];
  const [flipped, setFlipped] = useState(true);

  return (
    <div className="fixed inset-0 z-50 bg-black/82 flex items-center justify-center p-4">
      <div className="panel-iron rounded-2xl p-5 max-w-sm w-full max-h-[90vh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between border-b border-[#c9a24b]/25 pb-3">
          <h3 className="font-display text-lg text-[#e4c373]">Appunti segreti</h3>
          <button type="button" onClick={onClose} className="text-xs text-[#cbbba0] underline">
            Chiudi
          </button>
        </div>

        <div className="relative flex justify-center py-2">
          {flipped && (
            <img
              src={UI_RUNE_BURST}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[420px] h-[420px] max-w-none object-contain opacity-85 pointer-events-none select-none"
              aria-hidden="true"
            />
          )}
          <div className="relative z-10">
            <RoleCard
              roleId={privateState.role!}
              flipped={flipped}
              ghost={!privateState.alive}
              size="md"
              onToggleFlip={() => setFlipped((f) => !f)}
            />
          </div>
        </div>

        <div className="space-y-2 text-xs text-[#d7cab0]">
          <p><strong className="text-[#f4ead2]">Quando agisce:</strong> {roleDef.whenActs}</p>
          <p><strong className="text-[#f4ead2]">Cosa fa:</strong> {roleDef.ability}</p>
          <p><strong className="text-[#f4ead2]">Come vinci:</strong> {roleDef.winCondition}</p>
        </div>

        {privateState.wolfPackmates.length > 0 && (
          <div className="pt-2 border-t border-[#c9a24b]/20 text-xs space-y-1">
            <p className="font-display text-[#e4c373]">Compagni del branco</p>
            <p className="text-[#f4ead2]">
              {privateState.wolfPackmates.map((w) => `${w.name}${w.alive ? '' : ' (caduto)'}`).join(', ')}
            </p>
          </div>
        )}

        {privateState.masonPartners.length > 0 && (
          <div className="pt-2 border-t border-[#c9a24b]/20 text-xs space-y-1">
            <p className="font-display text-[#e4c373]">Fratello Massone</p>
            <p className="text-[#f4ead2]">{privateState.masonPartners.map((m) => m.name).join(', ')}</p>
          </div>
        )}

        {privateState.lover && (
          <div className="pt-2 border-t border-[#c9a24b]/20 text-xs space-y-1">
            <p className="font-display text-[#e4c373]">Legame di Cupido</p>
            <p className="text-[#f4ead2]">Sei legato a {privateState.lover.name}.</p>
          </div>
        )}

        {privateState.seerHistory.length > 0 && (
          <div className="pt-2 border-t border-[#c9a24b]/20 text-xs space-y-1">
            <p className="font-display text-[#e4c373]">Visioni del Veggente</p>
            {privateState.seerHistory.map((c, idx) => (
              <p key={idx} className="text-[#f4ead2]">
                Notte {c.day} · {c.targetName}: {c.isWolf ? 'Lupo Mannaro' : 'Innocente'}
              </p>
            ))}
          </div>
        )}

        {privateState.mediumHistory.length > 0 && (
          <div className="pt-2 border-t border-[#c9a24b]/20 text-xs space-y-1">
            <p className="font-display text-[#e4c373]">Voci del Medium</p>
            {privateState.mediumHistory.map((c, idx) => (
              <p key={idx} className="text-[#f4ead2]">
                Notte {c.day} · {c.targetName}: {c.isWolf ? 'Lupo Mannaro' : 'Non lupo'}
              </p>
            ))}
          </div>
        )}

        {publicState && publicState.publicLog.length > 0 && (
          <div className="pt-2 border-t border-[#c9a24b]/20 text-xs space-y-1">
            <p className="font-display text-[#e4c373]">Cronaca pubblica</p>
            {publicState.publicLog.slice(0, 5).map((ev) => (
              <p key={ev.id} className="text-[#cbbba0]">{ev.text}</p>
            ))}
          </div>
        )}

        {privateState.reconnectPin && (
          <div className="pt-2 border-t border-[#c9a24b]/20 text-xs flex items-center justify-between">
            <span className="text-[#cbbba0]">Codice rientro personale</span>
            <span className="font-mono-num tracking-[0.2em] text-[#e4c373]">
              {privateState.reconnectPin}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => setFlipped((f) => !f)}
          className="btn-iron w-full py-2.5 rounded-xl text-xs flex items-center justify-center gap-2"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          {flipped ? 'Copri la carta' : 'Mostra la carta'}
        </button>
      </div>
    </div>
  );
}
