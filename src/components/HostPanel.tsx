import {
  CheckCircle2,
  Pause,
  Play,
  RotateCcw,
  SkipForward,
  Sparkles,
  Timer,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import {
  ADVANCED_ROLES,
  compositionTotal,
  CORE_ROLES,
  formatRoleCount,
  getRecommendedComposition,
  ROLE_DEFINITIONS,
  ROLE_ORDER,
} from '../shared/roles';
import type { GameMode, HostCommand, HostControlView, RoleId } from '../shared/types';
import { AvatarMedallion } from './AvatarMedallion';

const SHORT_ROLE_HINT: Record<RoleId, string> = {
  lupo: 'Elimina una vittima ogni notte col branco',
  veggente: 'Scopre ogni notte se qualcuno è un lupo',
  guardia: 'Protegge una persona dall’attacco dei lupi',
  strega: '1 pozione salvavita e 1 veleno per tutta la partita',
  cacciatore: 'Quando cade porta via con sé un altro giocatore',
  contadino: 'Nessun potere: osserva, discuti e vota',
  medium: 'Scopre se l’ultimo eliminato dal voto era un lupo',
  cupido: 'La prima notte lega due innamorati',
  indemoniato: 'Sembra innocente ma vince coi lupi',
  mitomane: 'Nella 2ª notte copia il ruolo di un giocatore',
  massone: 'Conosce l’altro massone fin dall’inizio (in coppia)',
};

const NIGHT_OPTIONS = [15, 25, 40];
const DISCUSSION_OPTIONS = [
  { sec: 90, label: '1:30' },
  { sec: 180, label: '3:00' },
  { sec: 300, label: '5:00' },
];
const VOTING_OPTIONS = [20, 30, 45];

const MODE_CARDS: { id: GameMode; title: string; subtitle: string }[] = [
  { id: 'rapida', title: 'Rapida', subtitle: 'Ritmo veloce · ~10 min' },
  { id: 'classica', title: 'Classica', subtitle: 'Consigliata · ~20 min' },
  { id: 'personalizzata', title: 'Libera', subtitle: 'Scegli ruoli e tempi' },
];

interface HostPanelProps {
  hostState: HostControlView;
  onCommand: (cmd: HostCommand) => void;
  onClose?: () => void;
  joinUrl?: string;
  standalone?: boolean;
  onTestSfx?: () => void;
  onTestVoice?: () => void;
}

export function HostPanel({
  hostState,
  onCommand,
  onClose,
  joinUrl,
  standalone = false,
  onTestSfx,
  onTestVoice,
}: HostPanelProps) {
  const { settings, players, phase, paused, canStart, startError, aiNarratorAvailable } = hostState;
  const inLobby = phase === 'LOBBY';
  const totalRoles = compositionTotal(settings.composition);
  const diff = players.length - totalRoles;

  const activeSummary = ROLE_ORDER.filter((r) => (settings.composition[r] || 0) > 0)
    .map((r) => formatRoleCount(r, settings.composition[r]))
    .join(' · ');

  const adjustRole = (roleId: RoleId, delta: number) => {
    const nextVal = Math.max(0, Math.min(20, (settings.composition[roleId] || 0) + delta));
    onCommand({
      kind: 'updateSettings',
      patch: {
        mode: 'personalizzata',
        composition: { ...settings.composition, [roleId]: nextVal },
      },
    });
  };

  const setMode = (mode: GameMode) => {
    const count = Math.max(5, Math.min(20, players.length || settings.targetPlayers));
    onCommand({
      kind: 'updateSettings',
      patch: {
        mode,
        targetPlayers: count,
        ...(mode !== 'personalizzata' ? { composition: getRecommendedComposition(count) } : {}),
      },
    });
  };

  const handleAutoBalance = () => {
    onCommand({
      kind: 'updateSettings',
      patch: {
        composition: getRecommendedComposition(Math.max(5, players.length)),
        mode: settings.mode === 'rapida' ? 'rapida' : 'classica',
      },
    });
  };

  return (
    <div
      className={`panel-iron-solid text-[#efe5cc] flex flex-col ${
        standalone
          ? 'min-h-screen max-w-2xl mx-auto rounded-none border-y-0 p-5 sm:p-8'
          : 'h-full w-full max-w-lg rounded-l-2xl border-r-0 p-5 overflow-y-auto'
      }`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-[#c9a24b]/25">
        <div>
          <h2 className="font-display text-xl tracking-wide text-[#e4c373]">Configura partita</h2>
          <p className="text-xs text-[#cbbba0] mt-0.5">
            Stanza <span className="font-mono-num text-[#efe5cc]">{hostState.code}</span> · I ruoli restano segreti anche per te
          </p>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Chiudi pannello host"
            className="p-2 rounded-lg text-[#cbbba0] hover:text-[#efe5cc] hover:bg-white/5 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <div className="flex-1 overflow-y-auto py-5 space-y-6 pr-1">
        {/* Step 1 / Quick Live Summary & Launch */}
        <section className="space-y-3">
          {inLobby && (
            <div className="rounded-xl bg-black/35 border border-[#c9a24b]/25 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-display tracking-wider text-[#e4c373]">Riepilogo del mazzo</span>
                <span className="font-mono-num text-[#d7cab0]">
                  {players.length} giocatori
                </span>
              </div>
              <p className="text-sm text-[#f4ead2] leading-snug">
                {activeSummary || 'Nessun ruolo selezionato'}
              </p>
              <p className="text-[11px] text-[#cbbba0]">
                Notte {settings.nightActionSeconds}s · Discussione{' '}
                {Math.floor(settings.discussionSeconds / 60)}:
                {String(settings.discussionSeconds % 60).padStart(2, '0')} · Voto{' '}
                {settings.votingSeconds}s
              </p>
            </div>
          )}

          {inLobby ? (
            <div className="space-y-2.5">
              <button
                type="button"
                disabled={!canStart}
                onClick={() => onCommand({ kind: 'start' })}
                className="btn-gold w-full py-3.5 px-5 rounded-xl font-display text-sm font-semibold tracking-wider flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <Play className="w-4 h-4" />
                Avvia partita
              </button>
              {startError && <p className="text-xs text-[#f0aba3] text-center">{startError}</p>}
              {joinUrl && (
                <a
                  href={joinUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="btn-iron w-full py-2.5 px-4 rounded-xl text-sm flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  Partecipa anche tu dal telefono
                </a>
              )}
            </div>
          ) : phase === 'FINALE' ? (
            <button
              type="button"
              onClick={() => onCommand({ kind: 'restart' })}
              className="btn-gold w-full py-3 px-4 rounded-xl font-display text-sm font-semibold tracking-wider flex items-center justify-center gap-2"
            >
              <RotateCcw className="w-4 h-4" />
              Nuova partita nella stessa stanza
            </button>
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onCommand({ kind: paused ? 'resume' : 'pause' })}
                className="btn-gold py-2.5 px-3 rounded-xl text-sm font-medium flex items-center justify-center gap-2 whitespace-nowrap"
              >
                {paused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                {paused ? 'Riprendi' : 'Pausa'}
              </button>
              <button
                type="button"
                onClick={() => onCommand({ kind: 'extend', seconds: 15 })}
                className="btn-iron py-2.5 px-3 rounded-xl text-sm flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Timer className="w-4 h-4" />
                +15 secondi
              </button>
              <button
                type="button"
                onClick={() => onCommand({ kind: 'skip' })}
                className="btn-iron py-2.5 px-3 rounded-xl text-sm flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <SkipForward className="w-4 h-4" />
                Prossima fase
              </button>
              <button
                type="button"
                onClick={() => onCommand({ kind: 'replayNarration' })}
                className="btn-iron py-2.5 px-3 rounded-xl text-sm flex items-center justify-center gap-1.5 whitespace-nowrap"
              >
                <Volume2 className="w-4 h-4" />
                Ripeti voce
              </button>
            </div>
          )}
        </section>

        {/* Lobby Configuration */}
        {inLobby && (
          <>
            {/* Step 1: Game Mode */}
            <section className="space-y-3 pt-4 border-t border-[#c9a24b]/20">
              <h3 className="font-display text-sm tracking-wider text-[#e4c373]">
                1. Scegli lo stile di partita
              </h3>
              <div className="grid grid-cols-3 gap-2">
                {MODE_CARDS.map((m) => {
                  const active = settings.mode === m.id;
                  return (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setMode(m.id)}
                      className={`p-2.5 rounded-xl text-left border transition-colors ${
                        active
                          ? 'bg-[#c9a24b]/20 border-[#e4c373] text-[#f4ead2]'
                          : 'bg-black/30 border-[#c9a24b]/20 text-[#cbbba0] hover:border-[#c9a24b]/50'
                      }`}
                    >
                      <span className="font-display text-sm block text-[#f4ead2]">{m.title}</span>
                      <span className="text-[11px] leading-tight block mt-0.5">{m.subtitle}</span>
                    </button>
                  );
                })}
              </div>

              {/* Quick tap timer buttons instead of typing numbers */}
              <div className="space-y-2.5 pt-2">
                <TimerChoiceRow
                  label="Azioni notturne"
                  value={settings.nightActionSeconds}
                  options={NIGHT_OPTIONS.map((sec) => ({ sec, label: `${sec}s` }))}
                  onPick={(sec) =>
                    onCommand({ kind: 'updateSettings', patch: { nightActionSeconds: sec } })
                  }
                />
                <TimerChoiceRow
                  label="Discussione in piazza"
                  value={settings.discussionSeconds}
                  options={DISCUSSION_OPTIONS}
                  onPick={(sec) =>
                    onCommand({ kind: 'updateSettings', patch: { discussionSeconds: sec } })
                  }
                />
                <TimerChoiceRow
                  label="Tempo per votare"
                  value={settings.votingSeconds}
                  options={VOTING_OPTIONS.map((sec) => ({ sec, label: `${sec}s` }))}
                  onPick={(sec) =>
                    onCommand({ kind: 'updateSettings', patch: { votingSeconds: sec } })
                  }
                />
              </div>
            </section>

            {/* Step 2: Roles with plain-language balance feedback */}
            <section className="space-y-3 pt-4 border-t border-[#c9a24b]/20">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-sm tracking-wider text-[#e4c373]">
                  2. Scegli i ruoli
                </h3>
                <button
                  type="button"
                  onClick={handleAutoBalance}
                  className="text-xs text-[#e4c373] hover:text-[#f4ead2] inline-flex items-center gap-1 underline underline-offset-2"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Bilancia automaticamente
                </button>
              </div>

              {/* Clear instant balance feedback banner */}
              <div
                className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2 border ${
                  players.length < 5
                    ? 'bg-black/30 border-[#c9a24b]/25 text-[#d7cab0]'
                    : diff === 0
                    ? 'bg-[#1a2f22] border-[#6ca074]/55 text-[#d5edd8]'
                    : 'bg-[#361b1e] border-[#c45b68]/55 text-[#f3cbc6]'
                }`}
              >
                <span className="flex items-center gap-2">
                  {players.length >= 5 && diff === 0 && (
                    <CheckCircle2 className="w-4 h-4 text-[#7ec489] shrink-0" />
                  )}
                  {players.length < 5
                    ? `In attesa: mancano ${5 - players.length} giocatori per il minimo (5).`
                    : diff === 0
                    ? `Perfetto! ${totalRoles} ruoli pronti per ${players.length} giocatori.`
                    : diff > 0
                    ? `Aggiungi ancora ${diff} ${diff === 1 ? 'ruolo' : 'ruoli'} per arrivare a ${players.length}.`
                    : `Rimuovi ${Math.abs(diff)} ${Math.abs(diff) === 1 ? 'ruolo' : 'ruoli'} (massimo ${players.length}).`}
                </span>
                <span className="font-mono-num shrink-0">
                  {totalRoles}/{Math.max(5, players.length)}
                </span>
              </div>

              <div className="space-y-1.5">
                {CORE_ROLES.map((r) => (
                  <RoleCountRow
                    key={r}
                    roleId={r}
                    count={settings.composition[r] || 0}
                    onChange={(d) => adjustRole(r, d)}
                  />
                ))}
              </div>

              <details className="pt-1">
                <summary className="text-xs font-display tracking-wider text-[#cbbba0] cursor-pointer hover:text-[#e4c373] py-1">
                  Mostra ruoli avanzati opzionali (per esperti)
                </summary>
                <div className="space-y-1.5 mt-2">
                  {ADVANCED_ROLES.map((r) => (
                    <RoleCountRow
                      key={r}
                      roleId={r}
                      count={settings.composition[r] || 0}
                      onChange={(d) => adjustRole(r, d)}
                    />
                  ))}
                </div>
              </details>
            </section>

            {/* Step 3: Simple Game Rules Toggles */}
            <section className="space-y-2.5 pt-4 border-t border-[#c9a24b]/20">
              <h3 className="font-display text-sm tracking-wider text-[#e4c373]">
                3. Preferenze semplici
              </h3>
              <ToggleRow
                label="Rivela il ruolo di chi viene eliminato"
                description="Se disattivo, tutti i ruoli restano segreti fino alla fine."
                checked={settings.revealRoleOnDeath}
                onChange={(val) =>
                  onCommand({ kind: 'updateSettings', patch: { revealRoleOnDeath: val } })
                }
              />
              <ToggleRow
                label="Animazioni leggere"
                description="Riduce nebbia e scintille per schermi o TV più lenti."
                checked={settings.animationIntensity === 'ridotta'}
                onChange={(val) =>
                  onCommand({
                    kind: 'updateSettings',
                    patch: { animationIntensity: val ? 'ridotta' : 'alta' },
                  })
                }
              />
            </section>
          </>
        )}

        {/* Audio & Narrator Controls (Live) */}
        <section className="space-y-3 pt-4 border-t border-[#c9a24b]/20">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-sm tracking-wider text-[#e4c373]">
              Audio TV e Narratore
            </h3>
            <div className="flex items-center gap-2">
              {onTestSfx && (
                <button
                  type="button"
                  onClick={onTestSfx}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-black/35 border border-[#c9a24b]/30 text-[#e4c373] hover:border-[#e4c373]"
                >
                  Prova campana
                </button>
              )}
              {onTestVoice && (
                <button
                  type="button"
                  onClick={onTestVoice}
                  className="text-[11px] px-2.5 py-1 rounded-lg bg-black/35 border border-[#c9a24b]/30 text-[#e4c373] hover:border-[#e4c373]"
                >
                  Prova voce
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3 text-xs">
            <label className="block space-y-1">
              <div className="flex justify-between text-[#cbbba0]">
                <span>Atmosfera e vento</span>
                <span className="font-mono-num">{Math.round(settings.audio.musicVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audio.musicVolume}
                onChange={(e) =>
                  onCommand({
                    kind: 'updateSettings',
                    patch: { audio: { musicVolume: Number(e.target.value) } },
                  })
                }
                className="lupus-slider"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-[#cbbba0]">
                <span>Effetti (campane, ululati, battito)</span>
                <span className="font-mono-num">{Math.round(settings.audio.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audio.sfxVolume}
                onChange={(e) =>
                  onCommand({
                    kind: 'updateSettings',
                    patch: { audio: { sfxVolume: Number(e.target.value) } },
                  })
                }
                className="lupus-slider"
              />
            </label>
            <label className="block space-y-1">
              <div className="flex justify-between text-[#cbbba0]">
                <span>Voce narratore</span>
                <span className="font-mono-num">{Math.round(settings.audio.voiceVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.audio.voiceVolume}
                onChange={(e) =>
                  onCommand({
                    kind: 'updateSettings',
                    patch: { audio: { voiceVolume: Number(e.target.value) } },
                  })
                }
                className="lupus-slider"
              />
            </label>
            <ToggleRow
              label="Voce narrante AI"
              description={
                aiNarratorAvailable
                  ? 'Attiva con voce teatrale dal server. Se assente restano effetti e sottotitoli.'
                  : 'Non disponibile al momento: restano attivi solo effetti sonori e sottotitoli.'
              }
              checked={settings.audio.aiNarratorEnabled}
              onChange={(val) =>
                onCommand({ kind: 'updateSettings', patch: { audio: { aiNarratorEnabled: val } } })
              }
            />
            <ToggleRow
              label="Annuncia i turni di notte"
              description="Se attivo, il narratore e la TV chiamano ogni ruolo (Lupi, Veggente, Strega…). Disattiva per la modalità silenziosa."
              checked={settings.audio.announceNightTurns !== false}
              onChange={(val) =>
                onCommand({ kind: 'updateSettings', patch: { audio: { announceNightTurns: val } } })
              }
            />
          </div>
        </section>

        {/* Players List */}
        <section className="space-y-2.5 pt-4 border-t border-[#c9a24b]/20">
          <h3 className="font-display text-sm tracking-wider text-[#e4c373]">
            Giocatori connessi ({players.length}/20)
          </h3>
          {players.length === 0 ? (
            <p className="text-xs text-[#cbbba0]">
              Fai inquadrare il codice QR sulla TV agli amici per farli entrare.
            </p>
          ) : (
            <div className="space-y-1.5">
              {players.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-2 py-1.5 px-2.5 rounded-lg bg-black/25 border border-[#c9a24b]/15"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <AvatarMedallion avatarId={p.avatarId} size={30} alive={p.alive} />
                    <div className="min-w-0">
                      <span className="text-sm text-[#efe5cc] truncate block">{p.name}</span>
                      <span className="text-[11px] text-[#cbbba0] flex flex-wrap items-center gap-x-2">
                        <span>
                          {!p.connected
                            ? 'Disconnesso'
                            : !p.alive
                            ? 'Eliminato'
                            : inLobby && p.ready
                            ? 'Pronto'
                            : 'Connesso'}
                        </span>
                        {p.reconnectPin && (
                          <span className="font-mono-num text-[#e4c373]/90">
                            · PIN {p.reconnectPin}
                          </span>
                        )}
                      </span>
                    </div>
                  </div>
                  {inLobby && (
                    <button
                      type="button"
                      onClick={() => onCommand({ kind: 'kick', playerId: p.id })}
                      aria-label={`Rimuovi ${p.name}`}
                      className="p-1.5 rounded text-[#cbbba0] hover:text-[#e59a92] hover:bg-white/5"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Footer Danger Actions */}
      <div className="pt-4 border-t border-[#c9a24b]/25 flex gap-2.5">
        {!inLobby && (
          <button
            type="button"
            onClick={() => onCommand({ kind: 'restart' })}
            className="btn-iron flex-1 py-2.5 px-3 rounded-xl text-xs font-medium"
          >
            Riavvia partita
          </button>
        )}
        <button
          type="button"
          onClick={() => onCommand({ kind: 'end' })}
          className="btn-wax flex-1 py-2.5 px-3 rounded-xl text-xs font-medium"
        >
          Chiudi stanza
        </button>
      </div>
    </div>
  );
}

function TimerChoiceRow({
  label,
  value,
  options,
  onPick,
}: {
  label: string;
  value: number;
  options: { sec: number; label: string }[];
  onPick: (sec: number) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 text-xs">
      <span className="text-[#d7cab0]">{label}</span>
      <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/40 border border-[#c9a24b]/20 shrink-0">
        {options.map((opt) => (
          <button
            key={opt.sec}
            type="button"
            onClick={() => onPick(opt.sec)}
            className={`px-2.5 py-1 rounded-md font-mono-num transition-colors ${
              value === opt.sec
                ? 'bg-[#c9a24b] text-[#14100a] font-semibold'
                : 'text-[#cbbba0] hover:text-[#f4ead2]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (val: boolean) => void;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 py-2 px-3 rounded-xl bg-black/25 border border-[#c9a24b]/15 text-left hover:border-[#c9a24b]/40 transition-colors"
    >
      <div className="min-w-0">
        <span className="text-sm text-[#efe5cc] block">{label}</span>
        <span className="text-[11px] text-[#cbbba0] leading-snug block">{description}</span>
      </div>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors ${
          checked
            ? 'bg-[#c9a24b] border-[#e4c373]'
            : 'bg-[#101c24] border-[#4b5d68]'
        }`}
      >
        <span
          className={`inline-block h-4 w-4 rounded-full bg-[#f4ead2] transition-transform mt-[3px] ${
            checked ? 'translate-x-5' : 'translate-x-1'
          }`}
        />
      </span>
    </button>
  );
}

function RoleCountRow({
  roleId,
  count,
  onChange,
}: {
  roleId: RoleId;
  count: number;
  onChange: (delta: number) => void;
}) {
  const def = ROLE_DEFINITIONS[roleId];
  const isWolf = def.faction === 'lupi';
  return (
    <div
      className={`flex items-center justify-between gap-3 py-2 px-3 rounded-xl border transition-colors ${
        count > 0
          ? isWolf
            ? 'bg-[#36161a]/65 border-[#a33b46]/45'
            : 'bg-[#112029]/80 border-[#c9a24b]/35'
          : 'bg-black/25 border-[#c9a24b]/12 opacity-75'
      }`}
    >
      <div className="min-w-0">
        <div className="flex items-baseline gap-2">
          <span className="text-sm font-medium text-[#f4ead2]">{def.name}</span>
          <span className={`text-[10px] ${isWolf ? 'text-[#e89ea6]' : 'text-[#cbbba0]'}`}>
            {isWolf ? 'Lupi' : 'Villaggio'}
          </span>
        </div>
        <span className="text-[11px] text-[#cbbba0] leading-snug block mt-0.5">
          {SHORT_ROLE_HINT[roleId]}
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          aria-label={`Riduci ${def.name}`}
          onClick={() => onChange(-1)}
          disabled={count <= 0}
          className="w-8 h-8 rounded-lg bg-white/5 border border-[#c9a24b]/30 text-[#efe5cc] text-base disabled:opacity-30 hover:bg-white/10"
        >
          −
        </button>
        <span className="font-mono-num text-sm font-semibold w-5 text-center">{count}</span>
        <button
          type="button"
          aria-label={`Aumenta ${def.name}`}
          onClick={() => onChange(1)}
          className="w-8 h-8 rounded-lg bg-white/5 border border-[#c9a24b]/30 text-[#efe5cc] text-base hover:bg-white/10"
        >
          +
        </button>
      </div>
    </div>
  );
}
