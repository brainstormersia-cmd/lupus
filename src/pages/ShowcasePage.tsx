import { useState } from 'react';
import { ArrowLeft, Eye, EyeOff, Ghost, RotateCcw, Sparkles } from 'lucide-react';
import { AvatarMedallion } from '../components/AvatarMedallion';
import { RoleCard } from '../components/RoleCard';
import { type SceneMode, VillageBackdrop } from '../components/VillageBackdrop';
import { WaxSeal } from '../components/WaxSeal';
import {
  AVATAR_OPTIONS,
  ROLE_DEFINITIONS,
  ROLE_ORDER,
  UI_PARCHMENT_FRAME,
  UI_RUNE_BURST,
  UI_SLATE_BANNER,
  UI_WAX_BANNER,
  UI_WOOD_PLATE,
} from '../shared/roles';
import type { AnimationIntensity, RoleId } from '../shared/types';

type TabId = 'ambientazioni' | 'carte' | 'tv' | 'smartphone' | 'avatar';

type TvDemoId =
  | 'assegnazione'
  | 'notte'
  | 'alba'
  | 'votazione'
  | 'risultato'
  | 'eliminazione'
  | 'finale';

type PhoneDemoId = 'ingresso' | 'carta' | 'notte' | 'voto' | 'spettro';

const TV_DEMOS: {
  id: TvDemoId;
  label: string;
  scene: SceneMode;
  title: string;
  eyebrow: string;
  subtitle: string;
}[] = [
  {
    id: 'assegnazione',
    label: 'Assegnazione',
    scene: 'night',
    eyebrow: '6 sopravvissuti su 6',
    title: 'Distribuzione dei ruoli',
    subtitle: 'Il sigillo di ceralacca si spezza in silenzio. Guardate il vostro schermo e scoprite in segreto chi siete stanotte.',
  },
  {
    id: 'notte',
    label: 'Notte',
    scene: 'night',
    eyebrow: '6 sopravvissuti su 6',
    title: 'Notte 1',
    subtitle: 'La luna si nasconde dietro le nuvole. Le porte del villaggio si chiudono. Qualcosa si muove nel bosco.',
  },
  {
    id: 'alba',
    label: 'Alba',
    scene: 'day',
    eyebrow: '5 sopravvissuti su 6',
    title: 'Alba · Giorno 2',
    subtitle: 'Le campane suonano grevi all’alba. Davanti al pozzo si scopre che Elena non risponde più alla chiamata.',
  },
  {
    id: 'votazione',
    label: 'Votazione',
    scene: 'square',
    eyebrow: '5 sopravvissuti su 6',
    title: 'Votazione · Giorno 2',
    subtitle: 'Il tempo della discussione è scaduto. Avvicinatevi al falò e sigillate in segreto il vostro voto sul telefono.',
  },
  {
    id: 'risultato',
    label: 'Risultato voto',
    scene: 'square',
    eyebrow: '5 sopravvissuti su 6',
    title: 'Esito della votazione',
    subtitle: 'I sigilli di ceralacca si aprono uno dopo l’altro. Il villaggio ha indicato Luca.',
  },
  {
    id: 'eliminazione',
    label: 'Eliminazione',
    scene: 'square',
    eyebrow: '4 sopravvissuti su 6',
    title: 'Condanna della piazza',
    subtitle: 'Luca lascia la piazza mentre le braci del falò si affievoliscono.',
  },
  {
    id: 'finale',
    label: 'Finale',
    scene: 'night',
    eyebrow: 'La verità viene svelata',
    title: 'Vittoria del Villaggio',
    subtitle: 'Le campane del mattino suonano a festa. La nebbia si dirada sul fiume: il villaggio ha sconfitto la maledizione!',
  },
];

const DEMO_VOTE_BARS = [
  { name: 'Marco', votes: 4, condemned: true },
  { name: 'Elena', votes: 3, condemned: false },
  { name: 'Giovanni', votes: 2, condemned: false },
  { name: 'Sofia', votes: 1, condemned: false },
];

const DEMO_PLAYERS = [
  { name: 'Marco', avatarId: 'lanterna', alive: true },
  { name: 'Giulia', avatarId: 'corvo', alive: true },
  { name: 'Luca', avatarId: 'calice', alive: true },
  { name: 'Elena', avatarId: 'civetta', alive: false },
  { name: 'Sofia', avatarId: 'scudo', alive: true },
  { name: 'Matteo', avatarId: 'pugnale', alive: true },
];

interface ShowcasePageProps {
  onExitHome: () => void;
}

export function ShowcasePage({ onExitHome }: ShowcasePageProps) {
  const [tab, setTab] = useState<TabId>('carte');
  const [scene, setScene] = useState<SceneMode>('night');
  const [intensity, setIntensity] = useState<AnimationIntensity>('alta');
  const [hideOverlay, setHideOverlay] = useState(false);

  // Cards state
  const [flippedMap, setFlippedMap] = useState<Partial<Record<RoleId, boolean>>>(() => {
    const init: Partial<Record<RoleId, boolean>> = {};
    ROLE_ORDER.forEach((r) => {
      init[r] = true;
    });
    return init;
  });
  const [ghostCards, setGhostCards] = useState(false);
  const [focusedRole, setFocusedRole] = useState<RoleId | null>(null);

  // TV demo state
  const [tvDemo, setTvDemo] = useState<TvDemoId>('notte');
  const [tvAnimKey, setTvAnimKey] = useState(0);

  // Phone demo state
  const [phoneDemo, setPhoneDemo] = useState<PhoneDemoId>('carta');
  const [phoneCardFlipped, setPhoneCardFlipped] = useState(false);
  const [phoneVotePick, setPhoneVotePick] = useState<string>('Luca');

  // Avatar state
  const [avatarAlive, setAvatarAlive] = useState(true);

  const activeTvDemo = TV_DEMOS.find((d) => d.id === tvDemo) ?? TV_DEMOS[0];
  const backdropMode: SceneMode =
    tab === 'tv' ? activeTvDemo.scene : tab === 'ambientazioni' ? scene : 'night';

  const setAllFlipped = (val: boolean) => {
    const next: Partial<Record<RoleId, boolean>> = {};
    ROLE_ORDER.forEach((r) => {
      next[r] = val;
    });
    setFlippedMap(next);
  };

  const toggleCard = (id: RoleId) => {
    setFlippedMap((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <main className="relative min-h-screen w-full overflow-x-hidden flex flex-col">
      <VillageBackdrop
        mode={backdropMode}
        intensity={intensity}
        scrim={tab === 'ambientazioni' && hideOverlay ? 'light' : 'medium'}
      />

      {/* Top Bar */}
      <header className="relative z-20 flex flex-wrap items-center justify-between gap-4 px-5 sm:px-8 py-4 border-b border-[#c9a24b]/20 bg-[#060e14]/70 backdrop-blur-sm">
        <div className="flex items-center gap-4">
          <button
            type="button"
            onClick={onExitHome}
            className="btn-iron px-3 py-2 rounded-xl text-xs flex items-center gap-1.5 whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Home
          </button>
          <div>
            <h1 className="font-display text-lg sm:text-xl tracking-[0.12em] text-[#e4c373]">
              Galleria di anteprima
            </h1>
            <p className="text-[11px] text-[#cbbba0]">
              Esplora ambientazioni, carte illustrate, animazioni e schermate
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-1.5" aria-label="Sezioni anteprima">
          {(
            [
              { id: 'ambientazioni', label: 'Ambientazioni' },
              { id: 'carte', label: 'Carte (11)' },
              { id: 'tv', label: 'Fasi TV' },
              { id: 'smartphone', label: 'Smartphone' },
              { id: 'avatar', label: 'Avatar (16)' },
            ] as { id: TabId; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setHideOverlay(false);
              }}
              className={`px-3.5 py-2 rounded-xl text-xs font-display tracking-wider transition-colors whitespace-nowrap ${
                tab === item.id
                  ? 'bg-[#c9a24b] text-[#14100a] font-semibold'
                  : 'bg-black/40 border border-[#c9a24b]/25 text-[#d7cab0] hover:border-[#e4c373]/60'
              }`}
            >
              {item.label}
            </button>
          ))}
        </nav>
      </header>

      {/* Main Content */}
      <div className="relative z-10 flex-1 flex flex-col justify-between p-5 sm:p-8 max-w-[1440px] w-full mx-auto">
        {/* TAB 1: AMBIENTAZIONI */}
        {tab === 'ambientazioni' && (
          <div className="flex-1 flex flex-col justify-between min-h-[70vh]">
            {!hideOverlay ? (
              <div className="panel-iron rounded-2xl p-5 max-w-xl space-y-3">
                <h2 className="font-display text-2xl text-[#f4ead2]">
                  {scene === 'night'
                    ? 'Villaggio di Notte'
                    : scene === 'day'
                    ? 'Villaggio di Giorno'
                    : 'Piazza del Falò'}
                </h2>
                <p className="text-sm text-[#d7cab0] leading-relaxed">
                  {scene === 'night'
                    ? 'Nebbia in movimento, scintille leggere, luce lunare e l’ombra del lupo che attraversa lentamente la valle.'
                    : scene === 'day'
                    ? 'Transizione luminosa d’ambra e ocra con foschia calda sul fiume e sullo stesso villaggio.'
                    : 'Atmosfera serale del processo intorno al falò con braci crescenti e luce drammatica.'}
                </p>
              </div>
            ) : (
              <div />
            )}

            <div className="flex flex-wrap items-center justify-center gap-3 pb-4">
              <div className="panel-iron-solid rounded-2xl p-2 flex flex-wrap items-center justify-center gap-2">
                {(
                  [
                    { id: 'night', label: 'Notte' },
                    { id: 'day', label: 'Giorno' },
                    { id: 'square', label: 'Piazza / Falò' },
                  ] as { id: SceneMode; label: string }[]
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setScene(m.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-display tracking-wider transition-colors ${
                      scene === m.id
                        ? 'bg-[#c9a24b] text-[#14100a] font-semibold'
                        : 'text-[#d7cab0] hover:text-[#f4ead2] hover:bg-white/5'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
                <span className="h-5 w-px bg-[#c9a24b]/25 mx-1 hidden sm:block" />
                <button
                  type="button"
                  onClick={() => setIntensity((i) => (i === 'alta' ? 'ridotta' : 'alta'))}
                  className="btn-iron px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#e4c373]" />
                  Animazioni: {intensity === 'alta' ? 'Alte' : 'Ridotte'}
                </button>
                <button
                  type="button"
                  onClick={() => setHideOverlay((v) => !v)}
                  className="btn-iron px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5"
                >
                  {hideOverlay ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  {hideOverlay ? 'Mostra testo' : 'Sfondo pulito'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: CARTE (11) */}
        {tab === 'carte' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl text-[#f4ead2]">
                  Carte dei ruoli (clicca per girare in 3D)
                </h2>
                <p className="text-sm text-[#cbbba0]">
                  6 ruoli base e 5 ruoli avanzati, tutti con retro universale illustrato.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setAllFlipped(true)}
                  className="btn-gold px-3.5 py-2 rounded-xl text-xs font-display tracking-wider"
                >
                  Rivela tutte
                </button>
                <button
                  type="button"
                  onClick={() => setAllFlipped(false)}
                  className="btn-iron px-3.5 py-2 rounded-xl text-xs font-display tracking-wider"
                >
                  Mostra retro
                </button>
                <button
                  type="button"
                  onClick={() => setGhostCards((g) => !g)}
                  className={`px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 border transition-colors ${
                    ghostCards
                      ? 'bg-[#c9a24b]/20 border-[#e4c373] text-[#f4ead2]'
                      : 'btn-iron'
                  }`}
                >
                  <Ghost className="w-3.5 h-3.5" />
                  Effetto spettro
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-6 justify-items-center">
              {ROLE_ORDER.map((roleId) => {
                const def = ROLE_DEFINITIONS[roleId];
                return (
                  <div key={roleId} className="flex flex-col items-center gap-2.5">
                    <RoleCard
                      roleId={roleId}
                      flipped={Boolean(flippedMap[roleId])}
                      onToggleFlip={() => toggleCard(roleId)}
                      ghost={ghostCards}
                      size="md"
                    />
                    <button
                      type="button"
                      onClick={() => setFocusedRole(roleId)}
                      className="text-xs text-[#e4c373] hover:text-[#f4ead2] underline underline-offset-4"
                    >
                      Leggi abilità di {def.shortName}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 3: FASI TV */}
        {tab === 'tv' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {TV_DEMOS.map((d) => (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setTvDemo(d.id);
                    setTvAnimKey((k) => k + 1);
                  }}
                  className={`px-3.5 py-2 rounded-xl text-xs font-display tracking-wider transition-colors ${
                    tvDemo === d.id
                      ? 'bg-[#c9a24b] text-[#14100a] font-semibold'
                      : 'bg-black/45 border border-[#c9a24b]/25 text-[#d7cab0] hover:border-[#e4c373]/60'
                  }`}
                >
                  {d.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setTvAnimKey((k) => k + 1)}
                className="btn-iron px-3 py-2 rounded-xl text-xs flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Ripeti animazione
              </button>
            </div>

            <div key={tvAnimKey} className="space-y-6 py-2">
              <div className="flex flex-col items-center text-center gap-1 anim-logo">
                <p className="font-display text-xs sm:text-sm tracking-[0.26em] text-[#e4c373]/95">
                  {activeTvDemo.eyebrow}
                </p>
                <div className="relative flex items-center justify-center w-full max-w-[920px] h-[176px] sm:h-[220px] -my-9 px-16">
                  <img
                    src={UI_SLATE_BANNER}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="absolute inset-0 w-full h-full object-contain scale-[1.32] pointer-events-none select-none drop-shadow-[0_12px_28px_rgba(0,0,0,0.72)]"
                    aria-hidden="true"
                  />
                  <h2 className="relative z-10 font-display text-base sm:text-xl font-semibold tracking-[0.07em] text-[#f4ead2] drop-shadow-[0_3px_10px_rgba(0,0,0,0.95)] pt-3 whitespace-nowrap">
                    {activeTvDemo.title}
                  </h2>
                </div>
              </div>

              {tvDemo === 'risultato' && (
                <div className="relative scroll-accusati rounded-2xl p-6 sm:p-7 max-w-2xl mx-auto space-y-4">
                  <span className="absolute top-3 left-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510]" aria-hidden="true" />
                  <span className="absolute top-3 right-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510]" aria-hidden="true" />
                  <span className="absolute bottom-3 left-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510]" aria-hidden="true" />
                  <span className="absolute bottom-3 right-3 w-2.5 h-2.5 rounded-full bg-[#3f3830] border border-[#1a1510]" aria-hidden="true" />

                  <div className="text-center border-b border-[#7d5d2d]/35 pb-2.5">
                    <h3 className="font-display text-2xl sm:text-3xl tracking-[0.18em] text-[#2a1d11]">
                      ACCUSATI
                    </h3>
                  </div>
                  <div className="space-y-3">
                    {DEMO_VOTE_BARS.map((entry) => (
                      <div key={entry.name} className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 anim-wax">
                        <div className="relative px-7 py-2 flex items-center justify-center min-w-[195px] h-[64px] shrink-0">
                          <img
                            src={entry.condemned ? UI_WAX_BANNER : UI_WOOD_PLATE}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="absolute inset-0 w-full h-full object-contain scale-[1.2] pointer-events-none select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.45)]"
                            aria-hidden="true"
                          />
                          <span className="relative z-10 font-display text-sm sm:text-base text-[#f4ead2] drop-shadow-[0_2px_4px_rgba(0,0,0,0.92)] whitespace-nowrap">
                            {entry.name}
                          </span>
                        </div>
                        <div className="flex-1 flex flex-wrap items-center gap-1.5">
                          {Array.from({ length: entry.votes }).map((_, sIdx) => (
                            <WaxSeal
                              key={sIdx}
                              size={32}
                              tilt={(sIdx % 2 === 0 ? -1 : 1) * (4 + (sIdx % 3) * 3)}
                            />
                          ))}
                        </div>
                        <span className="font-display text-sm font-semibold text-[#2a1d11] shrink-0 whitespace-nowrap">
                          {entry.votes} {entry.votes === 1 ? 'voto' : 'voti'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {(tvDemo === 'alba' || tvDemo === 'eliminazione') && (
                <div className="panel-iron rounded-2xl p-7 max-w-md mx-auto text-center space-y-3 anim-wax">
                  <AvatarMedallion
                    avatarId={tvDemo === 'alba' ? 'civetta' : 'calice'}
                    size={84}
                    alive={false}
                  />
                  <h3 className="font-display text-2xl text-[#f4ead2]">
                    {tvDemo === 'alba' ? 'Elena' : 'Luca'}
                  </h3>
                  <p className="text-sm text-[#e5a59f]">
                    {tvDemo === 'alba' ? 'Eliminata · Era Veggente' : 'Eliminato · Era Lupo Mannaro'}
                  </p>
                </div>
              )}

              {tvDemo === 'finale' ? (
                <div className="flex flex-wrap justify-center gap-4">
                  {(['lupo', 'veggente', 'guardia', 'strega', 'cacciatore', 'contadino'] as RoleId[]).map(
                    (role, idx) => (
                      <div key={role} className="flex flex-col items-center gap-2 anim-wax">
                        <RoleCard
                          roleId={role}
                          flipped
                          ghost={idx === 0 || idx === 3}
                          size="sm"
                          showDetails={false}
                        />
                        <span className="font-display text-xs text-[#f4ead2]">
                          {ROLE_DEFINITIONS[role].shortName}
                        </span>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5 max-w-4xl mx-auto">
                  {DEMO_PLAYERS.map((p) => (
                    <div
                      key={p.name}
                      className={`rounded-2xl p-4 flex flex-col items-center gap-2 border ${
                        p.alive
                          ? 'bg-[#0b1820]/78 border-[#c9a24b]/28'
                          : 'bg-black/45 border-[#5a666f]/30 ghost-card'
                      }`}
                    >
                      <AvatarMedallion avatarId={p.avatarId} size={56} alive={p.alive} />
                      <span className="font-display text-sm text-[#f4ead2]">{p.name}</span>
                      <span className="text-[11px] text-[#cbbba0]">
                        {!p.alive ? 'Spettro' : tvDemo === 'notte' ? 'In veglia' : 'Vivo'}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="max-w-3xl mx-auto panel-iron rounded-2xl px-6 py-4 text-center">
                <p className="font-body italic text-base sm:text-lg text-[#f4ead2]">
                  «{activeTvDemo.subtitle}»
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: SMARTPHONE */}
        {tab === 'smartphone' && (
          <div className="flex flex-col items-center gap-6 py-2">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {(
                [
                  { id: 'ingresso', label: 'Ingresso' },
                  { id: 'carta', label: 'Carta segreta' },
                  { id: 'notte', label: 'Notte uniforme' },
                  { id: 'voto', label: 'Votazione' },
                  { id: 'spettro', label: 'Spettro' },
                ] as { id: PhoneDemoId; label: string }[]
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setPhoneDemo(p.id)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-display tracking-wider transition-colors ${
                    phoneDemo === p.id
                      ? 'bg-[#c9a24b] text-[#14100a] font-semibold'
                      : 'bg-black/45 border border-[#c9a24b]/25 text-[#d7cab0] hover:border-[#e4c373]/60'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Vertical Mobile Viewport Frame */}
            <div className="w-[340px] min-h-[620px] rounded-[34px] border-2 border-[#c9a24b]/45 bg-[#071219] shadow-[0_28px_80px_rgba(0,0,0,0.8)] p-5 flex flex-col justify-between overflow-hidden">
              <div className="flex items-center justify-between text-[11px] text-[#cbbba0] pb-3 border-b border-[#c9a24b]/20">
                <span className="font-display tracking-widest text-[#e4c373]">LUPUS</span>
                <span className="font-mono-num">Stanza DEMO</span>
              </div>

              <div className="flex-1 flex flex-col items-center justify-center py-5 text-center gap-4">
                {phoneDemo === 'ingresso' && (
                  <div className="w-full space-y-4">
                    <h3 className="font-display text-2xl text-[#f4ead2]">Entra nel villaggio</h3>
                    <div className="panel-iron rounded-xl p-3 text-left text-sm text-[#e4c373]">
                      Marco
                    </div>
                    <div className="grid grid-cols-4 gap-2 justify-items-center">
                      {AVATAR_OPTIONS.slice(0, 8).map((av, idx) => (
                        <div
                          key={av.id}
                          className={`p-1 rounded-xl border ${
                            idx === 0 ? 'border-[#e4c373] bg-[#c9a24b]/15' : 'border-transparent'
                          }`}
                        >
                          <AvatarMedallion avatarId={av.id} size={44} alive />
                        </div>
                      ))}
                    </div>
                    <button type="button" className="btn-gold w-full py-3 rounded-xl font-display text-sm font-semibold">
                      Entra nella partita
                    </button>
                  </div>
                )}

                {phoneDemo === 'carta' && (
                  <div className="flex flex-col items-center gap-3">
                    <p className="text-xs text-[#cbbba0]">
                      Tocca la carta per {phoneCardFlipped ? 'coprirla' : 'rivelarla'}
                    </p>
                    <div className="relative flex items-center justify-center">
                      {phoneCardFlipped && (
                        <img
                          src={UI_RUNE_BURST}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[450px] h-[450px] max-w-none object-contain opacity-90 pointer-events-none select-none"
                          aria-hidden="true"
                        />
                      )}
                      <div className="relative z-10">
                        <RoleCard
                          roleId="veggente"
                          flipped={phoneCardFlipped}
                          onToggleFlip={() => setPhoneCardFlipped((v) => !v)}
                          size="md"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {phoneDemo === 'notte' && (
                  <div className="space-y-4 px-2">
                    <h3 className="font-display text-2xl text-[#f4ead2]">È notte</h3>
                    <p className="text-sm text-[#cbbba0] leading-relaxed">
                      Resta rivolto al tuo telefono con serenità. Nessuna vibrazione, luce o suono rivela chi sta agendo.
                    </p>
                    <div className="panel-iron rounded-2xl p-5 text-xs text-[#d7cab0]">
                      Ogni telefono mostra esattamente lo stesso sfondo notturno uniforme.
                    </div>
                  </div>
                )}

                {phoneDemo === 'voto' && (
                  <div className="w-full space-y-3">
                    <h3 className="font-display text-xl text-[#f4ead2]">Esprimi il tuo voto</h3>
                    <div className="space-y-2">
                      {['Marco', 'Giulia', 'Luca', 'Sofia'].map((name) => (
                        <button
                          key={name}
                          type="button"
                          onClick={() => setPhoneVotePick(name)}
                          className={`w-full py-2.5 px-4 rounded-xl text-left text-sm flex items-center justify-between transition-all ${
                            phoneVotePick === name
                              ? 'plate-riveted-selected text-[#f4ead2]'
                              : 'plate-riveted text-[#d7cab0]'
                          }`}
                        >
                          <span className="font-display tracking-wide">{name}</span>
                          {phoneVotePick === name && <WaxSeal size={24} tilt={6} />}
                        </button>
                      ))}
                    </div>
                    <button type="button" className="relative w-full h-[96px] -my-3 flex items-center justify-center transition-transform active:scale-[0.98]">
                      <img
                        src={UI_WAX_BANNER}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="absolute inset-0 w-full h-full object-contain scale-[1.35] pointer-events-none select-none drop-shadow-[0_8px_18px_rgba(0,0,0,0.65)]"
                        aria-hidden="true"
                      />
                      <span className="relative z-10 font-display text-xs sm:text-sm font-semibold tracking-[0.12em] text-[#f4ead2] drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)] whitespace-nowrap">
                        SIGILLA IL VOTO
                      </span>
                    </button>
                  </div>
                )}

                {phoneDemo === 'spettro' && (
                  <div className="space-y-3 ghost-card">
                    <AvatarMedallion avatarId="civetta" size={76} alive={false} />
                    <h3 className="font-display text-2xl text-[#d7cab0]">Sei diventato uno spettro</h3>
                    <p className="text-xs text-[#cbbba0] max-w-[240px]">
                      Mantieni il silenzio assoluto e osserva l’epilogo sulla TV.
                    </p>
                  </div>
                )}
              </div>

              <div className="text-center text-[11px] text-[#cbbba0]/80 pt-3 border-t border-[#c9a24b]/20">
                Anteprima interfaccia mobile
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: AVATAR (16) */}
        {tab === 'avatar' && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-2xl sm:text-3xl text-[#f4ead2]">
                  I 16 medaglioni del villaggio
                </h2>
                <p className="text-sm text-[#cbbba0]">
                  Ogni giocatore sceglie un emblema personale dal proprio smartphone.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAvatarAlive((v) => !v)}
                className="btn-iron px-4 py-2 rounded-xl text-xs"
              >
                Mostra stato: {avatarAlive ? 'Vivi' : 'Eliminati'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-4">
              {AVATAR_OPTIONS.map((av) => (
                <div
                  key={av.id}
                  className={`panel-iron rounded-2xl p-4 flex flex-col items-center gap-2.5 text-center ${
                    avatarAlive ? '' : 'ghost-card'
                  }`}
                >
                  <AvatarMedallion avatarId={av.id} size={60} alive={avatarAlive} />
                  <span className="font-display text-xs text-[#f4ead2]">{av.label}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Focused Role Details Modal framed inside ornate parchment scroll */}
      {focusedRole && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/78 backdrop-blur-[2px]">
          <div className="relative w-full max-w-[380px] aspect-[2/3] flex flex-col items-center justify-center">
            <img
              src={UI_PARCHMENT_FRAME}
              alt=""
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none drop-shadow-[0_24px_60px_rgba(0,0,0,0.85)]"
              aria-hidden="true"
            />
            <div className="relative z-10 flex flex-col items-center text-center gap-3 px-11 py-14 text-[#241910]">
              <RoleCard roleId={focusedRole} flipped size="sm" showDetails={false} />
              <div>
                <span className="text-[10px] font-display tracking-[0.2em] text-[#7c1b22]">
                  {ROLE_DEFINITIONS[focusedRole].faction === 'lupi' ? 'Fazione Lupi' : 'Villaggio'}
                </span>
                <h3 className="font-display text-xl font-semibold text-[#1f150c]">
                  {ROLE_DEFINITIONS[focusedRole].name}
                </h3>
              </div>
              <p className="text-[11px] font-medium text-[#5c3e1e]">
                <strong>Quando agisce:</strong> {ROLE_DEFINITIONS[focusedRole].whenActs}
              </p>
              <p className="text-xs leading-relaxed text-[#3a2a1a]">
                {ROLE_DEFINITIONS[focusedRole].ability}
              </p>
              <p className="text-[11px] text-[#4c3823]">
                <strong>Obiettivo:</strong> {ROLE_DEFINITIONS[focusedRole].winCondition}
              </p>
              <button
                type="button"
                onClick={() => setFocusedRole(null)}
                className="btn-gold px-5 py-2 rounded-xl text-xs font-display tracking-wider mt-1"
              >
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
