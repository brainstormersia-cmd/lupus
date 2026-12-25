export type RoleId =
  | 'lupo'
  | 'veggente'
  | 'guardia'
  | 'strega'
  | 'cacciatore'
  | 'contadino'
  | 'medium'
  | 'cupido'
  | 'indemoniato'
  | 'mitomane'
  | 'massone';

export type FactionId = 'villaggio' | 'lupi' | 'innamorati';

export type GameMode = 'classica' | 'rapida' | 'personalizzata';

export type AnimationIntensity = 'alta' | 'ridotta';

export type GamePhase =
  | 'LOBBY'
  | 'ASSEGNAZIONE'
  | 'INTRODUZIONE'
  | 'NOTTE_INTRO'
  | 'NOTTE_CUPIDO'
  | 'NOTTE_LUPI'
  | 'NOTTE_VEGGENTE'
  | 'NOTTE_GUARDIA'
  | 'NOTTE_STREGA'
  | 'NOTTE_MEDIUM'
  | 'NOTTE_MITOMANE'
  | 'RISOLUZIONE_NOTTE'
  | 'ALBA'
  | 'CACCIATORE'
  | 'DISCUSSIONE'
  | 'VOTAZIONE'
  | 'RISULTATO_VOTO'
  | 'BALLOTTAGGIO'
  | 'RISULTATO_BALLOTTAGGIO'
  | 'ELIMINAZIONE'
  | 'FINALE';

export type DeathCause = 'lupi' | 'strega' | 'voto' | 'cacciatore' | 'amore';

export type RoleComposition = Record<RoleId, number>;

export interface AudioSettings {
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  voiceVolume: number; // 0..1
  aiNarratorEnabled: boolean;
  announceNightTurns: boolean;
}

export interface RoomSettings {
  mode: GameMode;
  targetPlayers: number;
  composition: RoleComposition;
  nightActionSeconds: number;
  discussionSeconds: number;
  votingSeconds: number;
  hunterSeconds: number;
  revealRoleOnDeath: boolean;
  animationIntensity: AnimationIntensity;
  difficulty: 'facile' | 'normale' | 'esperto';
  audio: AudioSettings;
}

export interface PlayerRecord {
  id: string;
  name: string;
  avatarId: string;
  token: string;
  reconnectPin?: string;
  ready: boolean;
  connected: boolean;
  alive: boolean;
  role: RoleId | null;
  initialRole: RoleId | null;
  deathCause: DeathCause | null;
  deathDay: number | null;
  joinedAt: number;
  lastSeenAt: number;
}

export interface SeerClue {
  day: number;
  targetId: string;
  targetName: string;
  isWolf: boolean;
}

export interface MediumClue {
  day: number;
  targetId: string;
  targetName: string;
  isWolf: boolean;
}

export interface NightActionsState {
  wolfVotes: Record<string, string>; // wolfId -> targetId
  wolfConfirmed: Record<string, boolean>;
  wolfTargetId: string | null;
  seerTargetId: string | null;
  guardTargetId: string | null;
  witchHeal: boolean;
  witchPoisonTargetId: string | null;
  cupidoTargets: string[];
  mitomaneTargetId: string | null;
  mediumInspected: boolean;
}

export interface VoteEntry {
  targetId: string | null; // null = astensione
  confirmed: boolean;
  updatedAt: number;
}

export interface VoteTallyEntry {
  targetId: string;
  targetName: string;
  count: number;
  voters: string[];
}

export interface ChronologyEntry {
  id: string;
  night: number;
  phase: string;
  category: 'lupi' | 'veggente' | 'guardia' | 'strega' | 'cacciatore' | 'voto' | 'cupido' | 'mitomane' | 'medium' | 'sistema';
  text: string;
  publicText?: string;
}

export interface PublicEventLog {
  id: string;
  day: number;
  phase: GamePhase;
  text: string;
  kind: 'info' | 'death' | 'saved' | 'vote' | 'win' | 'runoff';
  timestamp: number;
}

export interface NarrationPayload {
  id: string;
  text: string;
  mood: 'mystery' | 'night' | 'dawn' | 'tension' | 'elimination' | 'victory' | 'defeat';
  phase: GamePhase;
  timestamp: number;
  aiGenerated: boolean;
}

export interface PendingHunter {
  playerId: string;
  reason: DeathCause;
  returnTo: 'POST_ALBA' | 'POST_VOTO';
}

export interface DeathAnnouncement {
  playerId: string;
  playerName: string;
  avatarId: string;
  cause: DeathCause;
  revealedRole: RoleId | null;
}

export interface RoomState {
  code: string;
  hostToken: string;
  createdAt: number;
  updatedAt: number;
  phase: GamePhase;
  paused: boolean;
  pausedRemainingMs: number | null;
  dayNumber: number; // 0 in lobby, 1 on first night/day
  phaseStartedAt: number;
  phaseEndsAt: number;
  settings: RoomSettings;
  players: PlayerRecord[];
  lastGuardTargetId: string | null;
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  lovers: [string, string] | null;
  cupidoDone: boolean;
  mitomaneDone: boolean;
  lastLynchedId: string | null;
  lastLynchedWasWolf: boolean | null;
  nightActions: NightActionsState;
  nightDeathsPending: { playerId: string; cause: DeathCause }[];
  lastAnnouncements: DeathAnnouncement[];
  dayVotes: Record<string, VoteEntry>;
  runoffCandidates: string[];
  runoffRound: number;
  lastVoteTally: VoteTallyEntry[];
  lastVoteOutcome: {
    type: 'eliminated' | 'runoff' | 'no_elimination';
    eliminatedId: string | null;
    tiedIds: string[];
  } | null;
  pendingHunters: PendingHunter[];
  activeHunterId: string | null;
  winner: FactionId | null;
  epilogueText: string | null;
  seerHistory: SeerClue[];
  mediumHistory: MediumClue[];
  chronology: ChronologyEntry[];
  publicLog: PublicEventLog[];
  narration: NarrationPayload | null;
  seed: number;
  stats: {
    protectionsSaved: number;
    healPotionSaved: number;
    poisonKills: number;
    seerWolvesFound: number;
    runoffsTriggered: number;
  };
}

// =========================================================
// STRICT ZERO-LEAK CLIENT PROJECTIONS
// =========================================================

export interface PublicPlayerView {
  id: string;
  name: string;
  avatarId: string;
  ready: boolean;
  connected: boolean;
  alive: boolean;
  deathDay: number | null;
  deathCause: DeathCause | null;
  // Strictly null unless revealRoleOnDeath is enabled for dead players, or phase === 'FINALE'
  revealedRole: RoleId | null;
  // Shown only in FINALE
  initialRole: RoleId | null;
  isLoverFinale: boolean;
}

export interface FinaleSummary {
  winner: FactionId;
  epilogueText: string;
  chronology: ChronologyEntry[];
  stats: RoomState['stats'];
  players: {
    id: string;
    name: string;
    avatarId: string;
    alive: boolean;
    role: RoleId;
    initialRole: RoleId;
    deathCause: DeathCause | null;
    deathDay: number | null;
    lover: boolean;
  }[];
}

export interface PublicRoomView {
  code: string;
  phase: GamePhase;
  paused: boolean;
  dayNumber: number;
  phaseStartedAt: number;
  phaseEndsAt: number;
  serverNow: number;
  playerCount: number;
  aliveCount: number;
  readyCount: number;
  players: PublicPlayerView[];
  settings: {
    mode: GameMode;
    targetPlayers: number;
    nightActionSeconds: number;
    discussionSeconds: number;
    votingSeconds: number;
    revealRoleOnDeath: boolean;
    animationIntensity: AnimationIntensity;
    audio: AudioSettings;
  };
  lastAnnouncements: DeathAnnouncement[];
  runoffCandidates: string[];
  lastVoteTally: VoteTallyEntry[];
  lastVoteOutcome: RoomState['lastVoteOutcome'];
  publicLog: PublicEventLog[];
  narration: NarrationPayload | null;
  winner: FactionId | null;
  // Strictly true only when hunter needs to shoot, without exposing identity if desired—we do announce hunter fired publicly on resolution
  awaitingPublicEvent: boolean;
  finale: FinaleSummary | null;
}

export interface NightActionTarget {
  id: string;
  name: string;
  avatarId: string;
  disabled: boolean;
  hint?: string;
}

export interface NightPromptView {
  // Always identical structure for ALL players during night subphases (anti side-channel!)
  subphaseId: GamePhase;
  isActiveRole: boolean; // only used internally by client to label real vs decoy, SAME layout/luminance/timing
  selectionMode: 'single' | 'double' | 'witch' | 'none';
  promptTitle: string;
  promptSubtitle: string;
  targets: NightActionTarget[];
  selectedTargetIds: string[];
  confirmed: boolean;
  // Only populated for wolf packmates during NOTTE_LUPI
  packVotes: { playerId: string; targetId: string | null }[];
  // Only populated for Witch during NOTTE_STREGA if heal potion unused
  witchInfo: {
    doomedPlayerId: string | null;
    doomedPlayerName: string | null;
    healAvailable: boolean;
    poisonAvailable: boolean;
    healChosen: boolean;
    poisonTargetId: string | null;
  } | null;
  // Only populated for Medium on NOTTE_MEDIUM
  mediumInfo: {
    lastLynchedName: string | null;
    isWolf: boolean | null;
  } | null;
}

export interface PlayerPrivateView {
  playerId: string;
  name: string;
  avatarId: string;
  reconnectPin: string | null;
  ready: boolean;
  alive: boolean;
  role: RoleId | null;
  initialRole: RoleId | null;
  deathCause: DeathCause | null;
  deathDay: number | null;
  // Strictly private knowledge
  wolfPackmates: { id: string; name: string; avatarId: string; alive: boolean }[];
  masonPartners: { id: string; name: string; avatarId: string; alive: boolean }[];
  lover: { id: string; name: string; avatarId: string; alive: boolean } | null;
  seerHistory: SeerClue[];
  mediumHistory: MediumClue[];
  witchHealUsed: boolean;
  witchPoisonUsed: boolean;
  lastGuardTargetId: string | null;
  // Uniform night screen payload
  nightPrompt: NightPromptView | null;
  // Day voting payload
  votePrompt: {
    active: boolean;
    isRunoff: boolean;
    targets: NightActionTarget[];
    selectedTargetId: string | null; // null = astensione / non scelto
    hasSelectedAbstain: boolean;
    confirmed: boolean;
  } | null;
  // Hunter revenge prompt
  hunterPrompt: {
    isMyShot: boolean;
    targets: NightActionTarget[];
    selectedTargetId: string | null;
  } | null;
}

export interface HostControlView {
  code: string;
  phase: GamePhase;
  paused: boolean;
  settings: RoomSettings;
  aiNarratorAvailable: boolean;
  players: {
    id: string;
    name: string;
    avatarId: string;
    ready: boolean;
    connected: boolean;
    alive: boolean;
    reconnectPin?: string;
  }[];
  canStart: boolean;
  startError: string | null;
}

export type ServerMessage =
  | { type: 'state:public'; data: PublicRoomView }
  | { type: 'state:private'; data: PlayerPrivateView }
  | { type: 'state:host'; data: HostControlView }
  | { type: 'error'; message: string }
  | { type: 'ack'; action: string; ok: boolean; message?: string }
  | { type: 'room:closed'; reason: string }
  | { type: 'sfx'; cue: SoundCue };

export type SoundCue =
  | 'join'
  | 'ready'
  | 'night_start'
  | 'wolf_howl'
  | 'bell'
  | 'dawn'
  | 'vote_open'
  | 'vote_lock'
  | 'elimination'
  | 'hunter_shot'
  | 'victory_village'
  | 'victory_wolves'
  | 'card_flip';

export type HostCommand =
  | { kind: 'start' }
  | { kind: 'pause' }
  | { kind: 'resume' }
  | { kind: 'extend'; seconds: number }
  | { kind: 'skip' }
  | { kind: 'restart' }
  | { kind: 'end' }
  | { kind: 'kick'; playerId: string }
  | { kind: 'updateSettings'; patch: Partial<Omit<RoomSettings, 'audio'>> & { audio?: Partial<AudioSettings> } }
  | { kind: 'replayNarration' };
