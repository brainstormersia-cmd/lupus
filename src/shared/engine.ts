import {
  compositionTotal,
  emptyComposition,
  getRecommendedComposition,
  ROLE_DEFINITIONS,
  ROLE_ORDER,
  validateComposition,
} from './roles';
import type {
  DeathAnnouncement,
  DeathCause,
  FactionId,
  FinaleSummary,
  GameMode,
  GamePhase,
  NightActionTarget,
  NightPromptView,
  PlayerPrivateView,
  PlayerRecord,
  PublicPlayerView,
  PublicRoomView,
  RoleComposition,
  RoleId,
  RoomSettings,
  RoomState,
  SoundCue,
  VoteTallyEntry,
} from './types';

// Deterministic PRNG (Mulberry32) so tests and server tie-breaks are reproducible
export function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleWithRng<T>(items: T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function createEmptyNightActions() {
  return {
    wolfVotes: {},
    wolfConfirmed: {},
    wolfTargetId: null,
    seerTargetId: null,
    guardTargetId: null,
    witchHeal: false,
    witchPoisonTargetId: null,
    cupidoTargets: [],
    mitomaneTargetId: null,
    mediumInspected: false,
  };
}

export function createDefaultSettings(mode: GameMode = 'classica', targetPlayers = 8): RoomSettings {
  const isFast = mode === 'rapida';
  return {
    mode,
    targetPlayers,
    composition: getRecommendedComposition(targetPlayers),
    nightActionSeconds: isFast ? 15 : 25,
    discussionSeconds: isFast ? 90 : 180,
    votingSeconds: isFast ? 20 : 30,
    hunterSeconds: isFast ? 18 : 25,
    revealRoleOnDeath: true,
    animationIntensity: 'alta',
    difficulty: 'normale',
    audio: {
      musicVolume: 0.45,
      sfxVolume: 0.75,
      voiceVolume: 0.9,
      aiNarratorEnabled: true,
      announceNightTurns: true,
    },
  };
}

export function createInitialRoomState(code: string, hostToken: string, now = Date.now(), seed = Math.floor(now % 2147483647)): RoomState {
  return {
    code,
    hostToken,
    createdAt: now,
    updatedAt: now,
    phase: 'LOBBY',
    paused: false,
    pausedRemainingMs: null,
    dayNumber: 0,
    phaseStartedAt: now,
    phaseEndsAt: now,
    settings: createDefaultSettings('classica', 6),
    players: [],
    lastGuardTargetId: null,
    witchHealUsed: false,
    witchPoisonUsed: false,
    lovers: null,
    cupidoDone: false,
    mitomaneDone: false,
    lastLynchedId: null,
    lastLynchedWasWolf: null,
    nightActions: createEmptyNightActions(),
    nightDeathsPending: [],
    lastAnnouncements: [],
    dayVotes: {},
    runoffCandidates: [],
    runoffRound: 0,
    lastVoteTally: [],
    lastVoteOutcome: null,
    pendingHunters: [],
    activeHunterId: null,
    winner: null,
    epilogueText: null,
    seerHistory: [],
    mediumHistory: [],
    chronology: [],
    publicLog: [],
    narration: null,
    seed,
    stats: {
      protectionsSaved: 0,
      healPotionSaved: 0,
      poisonKills: 0,
      seerWolvesFound: 0,
      runoffsTriggered: 0,
    },
  };
}

export function applyPresetMode(settings: RoomSettings, mode: GameMode, playerCount: number): RoomSettings {
  const base = createDefaultSettings(mode, Math.max(5, Math.min(20, playerCount)));
  if (mode === 'personalizzata') {
    return {
      ...settings,
      mode: 'personalizzata',
      targetPlayers: Math.max(5, Math.min(20, playerCount)),
    };
  }
  return {
    ...base,
    revealRoleOnDeath: settings.revealRoleOnDeath,
    animationIntensity: settings.animationIntensity,
    difficulty: settings.difficulty,
    audio: { ...settings.audio },
    composition: getRecommendedComposition(Math.max(5, Math.min(20, playerCount))),
  };
}

export function buildCompositionForStart(settings: RoomSettings, playerCount: number): RoleComposition {
  if (settings.mode === 'personalizzata') {
    return { ...settings.composition };
  }
  if (compositionTotal(settings.composition) === playerCount) {
    return { ...settings.composition };
  }
  return getRecommendedComposition(playerCount);
}

export function assignRolesToPlayers(players: PlayerRecord[], composition: RoleComposition, rng: () => number): PlayerRecord[] {
  const deck: RoleId[] = [];
  for (const roleId of ROLE_ORDER) {
    const count = Math.max(0, Math.floor(composition[roleId] || 0));
    for (let i = 0; i < count; i++) deck.push(roleId);
  }
  const shuffled = shuffleWithRng(deck, rng);
  return players.map((p, idx) => {
    const role = shuffled[idx] ?? 'contadino';
    return {
      ...p,
      alive: true,
      role,
      initialRole: role,
      deathCause: null,
      deathDay: null,
    };
  });
}

export function getPhaseDurationMs(phase: GamePhase, settings: RoomSettings): number {
  switch (phase) {
    case 'LOBBY':
      return 0;
    case 'ASSEGNAZIONE':
      return 9000;
    case 'INTRODUZIONE':
      return 10000;
    case 'NOTTE_INTRO':
      return 6000;
    case 'NOTTE_CUPIDO':
    case 'NOTTE_LUPI':
    case 'NOTTE_VEGGENTE':
    case 'NOTTE_GUARDIA':
    case 'NOTTE_STREGA':
    case 'NOTTE_MEDIUM':
    case 'NOTTE_MITOMANE':
      // FIXED duration regardless of whether role is alive, dead, or already used!
      return settings.nightActionSeconds * 1000;
    case 'RISOLUZIONE_NOTTE':
      return 2500;
    case 'ALBA':
      return 9000;
    case 'CACCIATORE':
      return settings.hunterSeconds * 1000;
    case 'DISCUSSIONE':
      return settings.discussionSeconds * 1000;
    case 'VOTAZIONE':
      return settings.votingSeconds * 1000;
    case 'RISULTATO_VOTO':
      return 8000;
    case 'BALLOTTAGGIO':
      return Math.max(15, Math.round(settings.votingSeconds * 0.8)) * 1000;
    case 'RISULTATO_BALLOTTAGGIO':
      return 8000;
    case 'ELIMINAZIONE':
      return 8000;
    case 'FINALE':
      return 0;
  }
}

export function isNightSubphase(phase: GamePhase): boolean {
  return (
    phase === 'NOTTE_CUPIDO' ||
    phase === 'NOTTE_LUPI' ||
    phase === 'NOTTE_VEGGENTE' ||
    phase === 'NOTTE_GUARDIA' ||
    phase === 'NOTTE_STREGA' ||
    phase === 'NOTTE_MEDIUM' ||
    phase === 'NOTTE_MITOMANE'
  );
}

// Which night subphases exist in the current match (based on INITIAL composition so alive/dead never leaks!)
export function getActiveNightSequence(room: RoomState): GamePhase[] {
  const present = (role: RoleId) => room.players.some((p) => p.initialRole === role);
  const seq: GamePhase[] = [];

  if (present('cupido') && room.dayNumber === 1) {
    seq.push('NOTTE_CUPIDO');
  }
  // Werewolves always have a subphase
  seq.push('NOTTE_LUPI');

  if (present('veggente')) seq.push('NOTTE_VEGGENTE');
  if (present('guardia')) seq.push('NOTTE_GUARDIA');
  if (present('strega')) seq.push('NOTTE_STREGA');
  if (present('medium') && room.dayNumber >= 2) seq.push('NOTTE_MEDIUM');
  if (present('mitomane') && room.dayNumber === 2) seq.push('NOTTE_MITOMANE');

  return seq;
}

export function resolveWolfMajority(
  room: RoomState,
  rng: () => number
): string | null {
  const livingWolves = room.players.filter((p) => p.alive && p.role === 'lupo');
  if (livingWolves.length === 0) return null;

  const counts = new Map<string, number>();
  for (const w of livingWolves) {
    const targetId = room.nightActions.wolfVotes[w.id];
    if (!targetId) continue;
    const target = room.players.find((p) => p.id === targetId && p.alive && p.role !== 'lupo');
    if (!target) continue;
    counts.set(targetId, (counts.get(targetId) ?? 0) + 1);
  }

  if (counts.size === 0) return null;

  let maxVotes = 0;
  let tied: string[] = [];
  for (const [targetId, count] of counts.entries()) {
    if (count > maxVotes) {
      maxVotes = count;
      tied = [targetId];
    } else if (count === maxVotes) {
      tied.push(targetId);
    }
  }

  if (tied.length === 1) return tied[0];
  // Deterministic server-side draw among tied targets
  const sorted = [...tied].sort();
  return sorted[Math.floor(rng() * sorted.length)];
}

export function getPlayerById(room: RoomState, id: string | null | undefined): PlayerRecord | undefined {
  if (!id) return undefined;
  return room.players.find((p) => p.id === id);
}

export function startGame(room: RoomState, now = Date.now(), rng: () => number = createRng(room.seed)): { ok: boolean; error?: string; cue?: SoundCue } {
  if (room.phase !== 'LOBBY') {
    return { ok: false, error: 'La partita è già iniziata.' };
  }
  const comp = buildCompositionForStart(room.settings, room.players.length);
  const validation = validateComposition(comp, room.players.length);
  if (!validation.valid) {
    return { ok: false, error: validation.error ?? 'Configurazione ruoli non valida.' };
  }

  room.settings.composition = comp;
  room.players = assignRolesToPlayers(room.players, comp, rng);
  room.dayNumber = 1;
  room.lastGuardTargetId = null;
  room.witchHealUsed = false;
  room.witchPoisonUsed = false;
  room.lovers = null;
  room.cupidoDone = false;
  room.mitomaneDone = false;
  room.lastLynchedId = null;
  room.lastLynchedWasWolf = null;
  room.nightActions = createEmptyNightActions();
  room.nightDeathsPending = [];
  room.lastAnnouncements = [];
  room.dayVotes = {};
  room.runoffCandidates = [];
  room.runoffRound = 0;
  room.lastVoteTally = [];
  room.lastVoteOutcome = null;
  room.pendingHunters = [];
  room.activeHunterId = null;
  room.winner = null;
  room.epilogueText = null;
  room.seerHistory = [];
  room.mediumHistory = [];
  room.chronology = [];
  room.publicLog = [];
  room.stats = {
    protectionsSaved: 0,
    healPotionSaved: 0,
    poisonKills: 0,
    seerWolvesFound: 0,
    runoffsTriggered: 0,
  };
  setPhase(room, 'ASSEGNAZIONE', now);
  addPublicLog(room, 'I ruoli segreti sono stati distribuiti nell’ombra.', 'info', now);
  return { ok: true, cue: 'card_flip' };
}

export function restartSameRoom(room: RoomState, now = Date.now()): void {
  room.phase = 'LOBBY';
  room.paused = false;
  room.pausedRemainingMs = null;
  room.dayNumber = 0;
  room.phaseStartedAt = now;
  room.phaseEndsAt = now;
  room.lastGuardTargetId = null;
  room.witchHealUsed = false;
  room.witchPoisonUsed = false;
  room.lovers = null;
  room.cupidoDone = false;
  room.mitomaneDone = false;
  room.lastLynchedId = null;
  room.lastLynchedWasWolf = null;
  room.nightActions = createEmptyNightActions();
  room.nightDeathsPending = [];
  room.lastAnnouncements = [];
  room.dayVotes = {};
  room.runoffCandidates = [];
  room.runoffRound = 0;
  room.lastVoteTally = [];
  room.lastVoteOutcome = null;
  room.pendingHunters = [];
  room.activeHunterId = null;
  room.winner = null;
  room.epilogueText = null;
  room.seerHistory = [];
  room.mediumHistory = [];
  room.chronology = [];
  room.publicLog = [];
  room.seed = (room.seed + Math.floor(now % 100000) + 17) >>> 0;
  room.players = room.players.map((p) => ({
    ...p,
    ready: false,
    alive: true,
    role: null,
    initialRole: null,
    deathCause: null,
    deathDay: null,
  }));
  room.settings.composition = getRecommendedComposition(Math.max(5, room.players.length));
  room.updatedAt = now;
}

export function setPhase(room: RoomState, phase: GamePhase, now = Date.now()): void {
  room.phase = phase;
  room.phaseStartedAt = now;
  const dur = getPhaseDurationMs(phase, room.settings);
  room.phaseEndsAt = dur > 0 ? now + dur : now;
  room.paused = false;
  room.pausedRemainingMs = null;
  room.updatedAt = now;
}

export function addPublicLog(
  room: RoomState,
  text: string,
  kind: RoomState['publicLog'][number]['kind'],
  now = Date.now()
): void {
  room.publicLog.unshift({
    id: `ev-${now}-${Math.random().toString(36).slice(2, 7)}`,
    day: room.dayNumber,
    phase: room.phase,
    text,
    kind,
    timestamp: now,
  });
  if (room.publicLog.length > 40) room.publicLog.length = 40;
}

export function addChronology(
  room: RoomState,
  category: RoomState['chronology'][number]['category'],
  text: string
): void {
  room.chronology.push({
    id: `ch-${room.dayNumber}-${room.chronology.length + 1}`,
    night: room.dayNumber,
    phase: room.phase,
    category,
    text,
  });
}

// =========================================================
// PLAYER ACTIONS (STRICT VALIDATION)
// =========================================================

export function submitNightAction(
  room: RoomState,
  playerId: string,
  payload: {
    targetIds?: string[];
    witchHeal?: boolean;
    witchPoisonTargetId?: string | null;
    confirm?: boolean;
    decoy?: boolean;
  }
): { ok: boolean; error?: string } {
  if (room.paused) return { ok: false, error: 'La partita è in pausa.' };
  if (!isNightSubphase(room.phase)) {
    return { ok: false, error: 'Azione non consentita in questa fase.' };
  }
  const actor = getPlayerById(room, playerId);
  if (!actor) return { ok: false, error: 'Giocatore non trovato.' };

  // Decoy / neutral interactions from non-active or eliminated players are accepted silently with zero effect
  if (payload.decoy) {
    return { ok: true };
  }
  if (!actor.alive) {
    return { ok: false, error: 'I giocatori eliminati non possono usare abilità.' };
  }

  const targetIds = Array.isArray(payload.targetIds) ? payload.targetIds.filter((x) => typeof x === 'string') : [];

  switch (room.phase) {
    case 'NOTTE_CUPIDO': {
      if (actor.role !== 'cupido' || room.dayNumber !== 1 || room.cupidoDone) {
        return { ok: true }; // Ignore neutrally
      }
      const unique = [...new Set(targetIds)];
      if (unique.length !== 2) return { ok: false, error: 'Scegli due giocatori distinti.' };
      if (!unique.every((id) => room.players.some((p) => p.id === id && p.alive))) {
        return { ok: false, error: 'Bersagli non validi.' };
      }
      room.nightActions.cupidoTargets = unique;
      return { ok: true };
    }
    case 'NOTTE_LUPI': {
      if (actor.role !== 'lupo') return { ok: false, error: 'Azione non autorizzata per il tuo ruolo.' };
      const targetId = targetIds[0];
      const target = getPlayerById(room, targetId);
      if (!target || !target.alive || target.role === 'lupo') {
        return { ok: false, error: 'Bersaglio non valido per il branco.' };
      }
      room.nightActions.wolfVotes[actor.id] = target.id;
      if (payload.confirm) room.nightActions.wolfConfirmed[actor.id] = true;
      return { ok: true };
    }
    case 'NOTTE_VEGGENTE': {
      if (actor.role !== 'veggente') return { ok: false, error: 'Azione non autorizzata per il tuo ruolo.' };
      const targetId = targetIds[0];
      const target = getPlayerById(room, targetId);
      if (!target || !target.alive || target.id === actor.id) {
        return { ok: false, error: 'Scegli un altro giocatore vivo da investigare.' };
      }
      room.nightActions.seerTargetId = target.id;
      return { ok: true };
    }
    case 'NOTTE_GUARDIA': {
      if (actor.role !== 'guardia') return { ok: false, error: 'Azione non autorizzata per il tuo ruolo.' };
      const targetId = targetIds[0];
      const target = getPlayerById(room, targetId);
      if (!target || !target.alive) {
        return { ok: false, error: 'Bersaglio non valido.' };
      }
      if (room.lastGuardTargetId && target.id === room.lastGuardTargetId) {
        return { ok: false, error: 'Non puoi proteggere lo stesso giocatore per due notti consecutive.' };
      }
      room.nightActions.guardTargetId = target.id;
      return { ok: true };
    }
    case 'NOTTE_STREGA': {
      if (actor.role !== 'strega') return { ok: false, error: 'Azione non autorizzata per il tuo ruolo.' };
      if (typeof payload.witchHeal === 'boolean') {
        if (payload.witchHeal && room.witchHealUsed) {
          return { ok: false, error: 'La pozione di guarigione è già stata usata.' };
        }
        room.nightActions.witchHeal = payload.witchHeal && Boolean(room.nightActions.wolfTargetId);
      }
      if (payload.witchPoisonTargetId !== undefined) {
        if (payload.witchPoisonTargetId === null) {
          room.nightActions.witchPoisonTargetId = null;
        } else {
          if (room.witchPoisonUsed) {
            return { ok: false, error: 'La pozione letale è già stata usata.' };
          }
          const target = getPlayerById(room, payload.witchPoisonTargetId);
          if (!target || !target.alive || target.id === actor.id) {
            return { ok: false, error: 'Bersaglio non valido per il veleno.' };
          }
          room.nightActions.witchPoisonTargetId = target.id;
        }
      }
      return { ok: true };
    }
    case 'NOTTE_MEDIUM': {
      if (actor.role !== 'medium') return { ok: false, error: 'Azione non autorizzata per il tuo ruolo.' };
      room.nightActions.mediumInspected = true;
      return { ok: true };
    }
    case 'NOTTE_MITOMANE': {
      if (actor.role !== 'mitomane' || room.mitomaneDone || room.dayNumber !== 2) {
        return { ok: false, error: 'Azione non disponibile.' };
      }
      const targetId = targetIds[0];
      const target = getPlayerById(room, targetId);
      if (!target || !target.alive || target.id === actor.id) {
        return { ok: false, error: 'Scegli un altro giocatore vivo.' };
      }
      room.nightActions.mitomaneTargetId = target.id;
      return { ok: true };
    }
    default:
      return { ok: false, error: 'Fase notturna non valida.' };
  }
}

export function submitDayVote(
  room: RoomState,
  playerId: string,
  targetId: string | null,
  confirm: boolean,
  now = Date.now()
): { ok: boolean; error?: string } {
  if (room.paused) return { ok: false, error: 'La partita è in pausa.' };
  if (room.phase !== 'VOTAZIONE' && room.phase !== 'BALLOTTAGGIO') {
    return { ok: false, error: 'Non è il momento di votare.' };
  }
  const actor = getPlayerById(room, playerId);
  if (!actor || !actor.alive) {
    return { ok: false, error: 'Solo i giocatori vivi possono votare.' };
  }
  const existing = room.dayVotes[playerId];
  if (existing?.confirmed) {
    return { ok: false, error: 'Hai già confermato il tuo voto.' };
  }

  if (targetId !== null) {
    const target = getPlayerById(room, targetId);
    if (!target || !target.alive) {
      return { ok: false, error: 'Bersaglio non valido.' };
    }
    if (target.id === actor.id) {
      return { ok: false, error: 'Non puoi votare te stesso.' };
    }
    if (room.phase === 'BALLOTTAGGIO' && !room.runoffCandidates.includes(target.id)) {
      return { ok: false, error: 'Puoi votare soltanto uno dei giocatori al ballottaggio.' };
    }
  }

  room.dayVotes[playerId] = {
    targetId,
    confirmed: Boolean(confirm),
    updatedAt: now,
  };
  return { ok: true };
}

export function submitHunterShot(
  room: RoomState,
  playerId: string,
  targetId: string,
  now = Date.now()
): { ok: boolean; error?: string; cue?: SoundCue } {
  if (room.paused) return { ok: false, error: 'La partita è in pausa.' };
  if (room.phase !== 'CACCIATORE') {
    return { ok: false, error: 'Non è la fase del Cacciatore.' };
  }
  if (room.activeHunterId !== playerId) {
    return { ok: false, error: 'Non sei autorizzato a eseguire questo colpo.' };
  }
  const target = getPlayerById(room, targetId);
  if (!target || !target.alive || target.id === playerId) {
    return { ok: false, error: 'Scegli un giocatore vivo diverso da te.' };
  }

  const hunter = getPlayerById(room, playerId);
  const currentPending = room.pendingHunters.shift();
  const returnTo = currentPending?.returnTo ?? 'POST_VOTO';

  const fallen = eliminatePlayerWithChain(room, target.id, 'cacciatore', now);
  addChronology(
    room,
    'cacciatore',
    `${hunter?.name ?? 'Il Cacciatore'} ha colpito ${target.name} prima di cadere.`
  );

  for (const d of fallen) {
    const p = getPlayerById(room, d.playerId);
    if (!p) continue;
    const ann: DeathAnnouncement = {
      playerId: p.id,
      playerName: p.name,
      avatarId: p.avatarId,
      cause: d.cause,
      revealedRole: room.settings.revealRoleOnDeath ? p.role : null,
    };
    room.lastAnnouncements.push(ann);
    addPublicLog(
      room,
      d.cause === 'cacciatore'
        ? `Il Cacciatore ha scagliato il suo ultimo dardo contro ${p.name}!`
        : `${p.name} non ha retto al dolore per il suo legame.`,
      'death',
      now
    );
    if (p.role === 'cacciatore' && p.id !== playerId) {
      room.pendingHunters.push({ playerId: p.id, reason: d.cause, returnTo });
    }
  }

  if (room.pendingHunters.length > 0) {
    room.activeHunterId = room.pendingHunters[0].playerId;
    setPhase(room, 'CACCIATORE', now);
    return { ok: true, cue: 'hunter_shot' };
  }

  room.activeHunterId = null;
  // NOW verify victory conditions after all mandatory hunter shots!
  const winner = checkWinCondition(room);
  if (winner) {
    finishGame(room, winner, now);
    return { ok: true, cue: winner === 'villaggio' ? 'victory_village' : 'victory_wolves' };
  }

  if (returnTo === 'POST_ALBA') {
    setPhase(room, 'DISCUSSIONE', now);
  } else {
    beginNextNight(room, now);
  }
  return { ok: true, cue: 'hunter_shot' };
}

// =========================================================
// RESOLUTION ENGINE
// =========================================================

export function eliminatePlayerWithChain(
  room: RoomState,
  targetId: string,
  cause: DeathCause,
  _now: number
): { playerId: string; cause: DeathCause }[] {
  const fallen: { playerId: string; cause: DeathCause }[] = [];
  const queue: { id: string; cause: DeathCause }[] = [{ id: targetId, cause }];

  while (queue.length > 0) {
    const item = queue.shift()!;
    const p = getPlayerById(room, item.id);
    if (!p || !p.alive) continue;
    p.alive = false;
    p.deathCause = item.cause;
    p.deathDay = room.dayNumber;
    fallen.push({ playerId: p.id, cause: item.cause });

    if (room.lovers && (room.lovers[0] === p.id || room.lovers[1] === p.id)) {
      const otherId = room.lovers[0] === p.id ? room.lovers[1] : room.lovers[0];
      const other = getPlayerById(room, otherId);
      if (other && other.alive) {
        addChronology(room, 'cupido', `${other.name} cade insieme a ${p.name} per il legame di Cupido.`);
        queue.push({ id: otherId, cause: 'amore' });
      }
    }
  }
  return fallen;
}

export function resolveNightPhase(room: RoomState, now = Date.now(), rng: () => number = createRng(room.seed + room.dayNumber * 97)): void {
  // Commit Cupido if Night 1
  if (room.dayNumber === 1 && !room.cupidoDone && room.nightActions.cupidoTargets.length === 2) {
    room.lovers = [room.nightActions.cupidoTargets[0], room.nightActions.cupidoTargets[1]];
    room.cupidoDone = true;
    const a = getPlayerById(room, room.lovers[0]);
    const b = getPlayerById(room, room.lovers[1]);
    if (a && b) addChronology(room, 'cupido', `Cupido ha legato ${a.name} e ${b.name}.`);
  }

  // Resolve wolf target if not already resolved right after NOTTE_LUPI
  const wolfTargetId = room.nightActions.wolfTargetId ?? resolveWolfMajority(room, rng);
  room.nightActions.wolfTargetId = wolfTargetId;

  // Record Seer clue
  if (room.nightActions.seerTargetId) {
    const target = getPlayerById(room, room.nightActions.seerTargetId);
    if (target) {
      const isWolf = target.role === 'lupo';
      room.seerHistory.push({
        day: room.dayNumber,
        targetId: target.id,
        targetName: target.name,
        isWolf,
      });
      if (isWolf) room.stats.seerWolvesFound += 1;
      addChronology(
        room,
        'veggente',
        `Il Veggente ha investigato ${target.name}: ${isWolf ? 'LUPO' : 'innocente'}.`
      );
    }
  }

  // Record Medium clue
  if (room.dayNumber >= 2 && room.lastLynchedId && room.players.some((p) => p.alive && p.role === 'medium')) {
    const lynched = getPlayerById(room, room.lastLynchedId);
    if (lynched && !room.mediumHistory.some((m) => m.day === room.dayNumber)) {
      const isWolf = room.lastLynchedWasWolf ?? (lynched.role === 'lupo');
      room.mediumHistory.push({
        day: room.dayNumber,
        targetId: lynched.id,
        targetName: lynched.name,
        isWolf,
      });
      addChronology(
        room,
        'medium',
        `Il Medium ha interrogato lo spirito di ${lynched.name}: ${isWolf ? 'LUPO' : 'non lupo'}.`
      );
    }
  }

  // Mitomane transformation (Night 2)
  if (room.dayNumber === 2 && !room.mitomaneDone && room.nightActions.mitomaneTargetId) {
    const mito = room.players.find((p) => p.alive && p.role === 'mitomane');
    const target = getPlayerById(room, room.nightActions.mitomaneTargetId);
    if (mito && target && target.role) {
      room.mitomaneDone = true;
      if (target.role === 'lupo') {
        mito.role = 'lupo';
        addChronology(room, 'mitomane', `${mito.name} (Mitomane) ha imitato ${target.name} ed è diventato un Lupo!`);
      } else if (target.role === 'veggente') {
        mito.role = 'veggente';
        addChronology(room, 'mitomane', `${mito.name} (Mitomane) ha imitato ${target.name} ed è diventato Veggente!`);
      } else {
        mito.role = 'contadino';
        addChronology(room, 'mitomane', `${mito.name} (Mitomane) ha imitato ${target.name} ed è rimasto Contadino.`);
      }
    }
  }

  // Guard protection tracking
  const guardTargetId = room.nightActions.guardTargetId;
  room.lastGuardTargetId = guardTargetId;
  if (guardTargetId) {
    const gp = getPlayerById(room, guardTargetId);
    if (gp) addChronology(room, 'guardia', `La Guardia ha vegliato su ${gp.name}.`);
  }

  // Determine deaths
  const plannedDeaths: { id: string; cause: DeathCause }[] = [];

  if (wolfTargetId) {
    const victim = getPlayerById(room, wolfTargetId);
    const protectedByGuard = guardTargetId === wolfTargetId;
    const healedByWitch = room.nightActions.witchHeal && !room.witchHealUsed;

    if (healedByWitch) {
      room.witchHealUsed = true;
      room.stats.healPotionSaved += 1;
      addChronology(room, 'strega', `La Strega ha usato la pozione di guarigione per salvare ${victim?.name ?? 'la vittima'}.`);
    } else if (protectedByGuard) {
      room.stats.protectionsSaved += 1;
      addChronology(room, 'guardia', `La protezione della Guardia ha respinto l’attacco dei lupi contro ${victim?.name ?? 'la vittima'}!`);
    } else if (victim && victim.alive) {
      plannedDeaths.push({ id: victim.id, cause: 'lupi' });
      addChronology(room, 'lupi', `Il branco ha colpito ${victim.name}.`);
    }
  } else {
    addChronology(room, 'lupi', `Il branco non ha scelto alcuna vittima.`);
  }

  if (room.nightActions.witchPoisonTargetId && !room.witchPoisonUsed) {
    const poisonTarget = getPlayerById(room, room.nightActions.witchPoisonTargetId);
    if (poisonTarget && poisonTarget.alive) {
      room.witchPoisonUsed = true;
      room.stats.poisonKills += 1;
      if (!plannedDeaths.some((d) => d.id === poisonTarget.id)) {
        plannedDeaths.push({ id: poisonTarget.id, cause: 'strega' });
      }
      addChronology(room, 'strega', `La Strega ha usato la pozione letale su ${poisonTarget.name}.`);
    }
  }

  // Apply deaths with lovers chain
  const allFallen: { playerId: string; cause: DeathCause }[] = [];
  for (const pd of plannedDeaths) {
    const res = eliminatePlayerWithChain(room, pd.id, pd.cause, now);
    allFallen.push(...res);
  }

  room.lastAnnouncements = allFallen.map((d) => {
    const p = getPlayerById(room, d.playerId)!;
    return {
      playerId: p.id,
      playerName: p.name,
      avatarId: p.avatarId,
      cause: d.cause,
      revealedRole: room.settings.revealRoleOnDeath ? p.role : null,
    };
  });

  if (room.lastAnnouncements.length === 0) {
    addPublicLog(room, `L’alba sorge sul villaggio: nessuno è caduto questa notte.`, 'saved', now);
  } else {
    for (const a of room.lastAnnouncements) {
      addPublicLog(room, `All’alba il villaggio scopre che ${a.playerName} è stato eliminato.`, 'death', now);
    }
  }

  room.pendingHunters = allFallen
    .filter((d) => getPlayerById(room, d.playerId)?.role === 'cacciatore')
    .map((d) => ({ playerId: d.playerId, reason: d.cause, returnTo: 'POST_ALBA' as const }));

  room.nightActions = createEmptyNightActions();
}

export function resolveDayVotes(room: RoomState, now = Date.now()): void {
  const tallyMap = new Map<string, { count: number; voters: string[] }>();

  for (const [voterId, entry] of Object.entries(room.dayVotes)) {
    const voter = getPlayerById(room, voterId);
    if (!voter || !voter.alive) continue;
    if (!entry.targetId) continue;
    const target = getPlayerById(room, entry.targetId);
    if (!target || !target.alive) continue;
    if (room.phase === 'BALLOTTAGGIO' && !room.runoffCandidates.includes(target.id)) continue;

    const existing = tallyMap.get(target.id) ?? { count: 0, voters: [] };
    existing.count += 1;
    existing.voters.push(voter.name);
    tallyMap.set(target.id, existing);
  }

  const tally: VoteTallyEntry[] = [];
  for (const [targetId, data] of tallyMap.entries()) {
    const p = getPlayerById(room, targetId);
    if (!p) continue;
    tally.push({
      targetId,
      targetName: p.name,
      count: data.count,
      voters: data.voters,
    });
  }
  tally.sort((a, b) => b.count - a.count || a.targetName.localeCompare(b.targetName));
  room.lastVoteTally = tally;

  if (tally.length === 0) {
    room.lastVoteOutcome = { type: 'no_elimination', eliminatedId: null, tiedIds: [] };
    addPublicLog(room, 'Nessun voto espresso: il villaggio non elimina nessuno.', 'vote', now);
    addChronology(room, 'voto', 'Nessuna eliminazione per astensione totale.');
    return;
  }

  const topCount = tally[0].count;
  const tied = tally.filter((t) => t.count === topCount).map((t) => t.targetId);

  if (tied.length === 1) {
    const eliminatedId = tied[0];
    const target = getPlayerById(room, eliminatedId)!;
    room.lastVoteOutcome = { type: 'eliminated', eliminatedId, tiedIds: [] };
    room.lastLynchedId = target.id;
    room.lastLynchedWasWolf = target.role === 'lupo';

    const fallen = eliminatePlayerWithChain(room, eliminatedId, 'voto', now);
    room.lastAnnouncements = fallen.map((d) => {
      const p = getPlayerById(room, d.playerId)!;
      return {
        playerId: p.id,
        playerName: p.name,
        avatarId: p.avatarId,
        cause: d.cause,
        revealedRole: room.settings.revealRoleOnDeath ? p.role : null,
      };
    });
    room.pendingHunters = fallen
      .filter((d) => getPlayerById(room, d.playerId)?.role === 'cacciatore')
      .map((d) => ({ playerId: d.playerId, reason: d.cause, returnTo: 'POST_VOTO' as const }));

    addPublicLog(room, `Il villaggio ha condannato ${target.name} (${topCount} voti).`, 'vote', now);
    addChronology(room, 'voto', `Il villaggio ha eliminato ${target.name} con ${topCount} voti.`);
    return;
  }

  // Tie!
  if (room.phase === 'VOTAZIONE' && room.runoffRound === 0) {
    room.runoffCandidates = tied;
    room.runoffRound = 1;
    room.stats.runoffsTriggered += 1;
    room.lastVoteOutcome = { type: 'runoff', eliminatedId: null, tiedIds: tied };
    const names = tied.map((id) => getPlayerById(room, id)?.name ?? '').filter(Boolean).join(', ');
    addPublicLog(room, `Parità tra ${names}: si apre il ballottaggio!`, 'runoff', now);
    addChronology(room, 'voto', `Parità a ${topCount} voti tra ${names}: ballottaggio.`);
  } else {
    room.lastVoteOutcome = { type: 'no_elimination', eliminatedId: null, tiedIds: tied };
    addPublicLog(room, 'Nuova parità al ballottaggio: nessuno viene eliminato oggi.', 'vote', now);
    addChronology(room, 'voto', 'Seconda parità al ballottaggio: nessuna eliminazione.');
  }
}

export function checkWinCondition(room: RoomState): FactionId | null {
  const living = room.players.filter((p) => p.alive);
  const livingWolves = living.filter((p) => p.role === 'lupo');
  const livingOthers = living.filter((p) => p.role !== 'lupo');

  // Special lovers win: if Cupido linked a wolf + villager and they are the only 2 alive
  if (room.lovers && living.length === 2) {
    const [a, b] = room.lovers;
    if (living.every((p) => p.id === a || p.id === b)) {
      const pA = getPlayerById(room, a);
      const pB = getPlayerById(room, b);
      if (pA && pB && ((pA.role === 'lupo') !== (pB.role === 'lupo'))) {
        return 'innamorati';
      }
    }
  }

  if (livingWolves.length === 0) {
    return 'villaggio';
  }
  if (livingWolves.length >= livingOthers.length) {
    return 'lupi';
  }
  return null;
}

export function finishGame(room: RoomState, winner: FactionId, now = Date.now()): void {
  room.winner = winner;
  const title =
    winner === 'villaggio'
      ? 'Il villaggio ha sconfitto la maledizione dei lupi!'
      : winner === 'lupi'
      ? 'Il branco ha reclamato il villaggio nell’ombra!'
      : 'Gli Innamorati hanno sfidato l’oscurità e trionfato insieme!';
  room.epilogueText = title;
  addPublicLog(room, title, 'win', now);
  setPhase(room, 'FINALE', now);
}

export function beginNextNight(room: RoomState, now = Date.now()): void {
  room.dayNumber += 1;
  room.nightActions = createEmptyNightActions();
  room.dayVotes = {};
  room.runoffCandidates = [];
  room.runoffRound = 0;
  room.lastVoteTally = [];
  room.lastVoteOutcome = null;
  room.lastAnnouncements = [];
  room.activeHunterId = null;
  setPhase(room, 'NOTTE_INTRO', now);
}

export function advancePhase(room: RoomState, now = Date.now()): SoundCue | null {
  if (room.phase === 'LOBBY' || room.phase === 'FINALE') return null;

  const rng = createRng(room.seed + room.dayNumber * 131 + Math.floor(now % 997));

  if (room.phase === 'ASSEGNAZIONE') {
    setPhase(room, 'INTRODUZIONE', now);
    return 'bell';
  }
  if (room.phase === 'INTRODUZIONE') {
    setPhase(room, 'NOTTE_INTRO', now);
    return 'night_start';
  }
  if (room.phase === 'NOTTE_INTRO') {
    const seq = getActiveNightSequence(room);
    const first = seq[0] ?? 'RISOLUZIONE_NOTTE';
    setPhase(room, first, now);
    return first === 'NOTTE_LUPI' ? 'wolf_howl' : null;
  }

  if (isNightSubphase(room.phase)) {
    // Lock werewolf choice immediately when leaving NOTTE_LUPI so Witch can inspect it
    if (room.phase === 'NOTTE_LUPI') {
      room.nightActions.wolfTargetId = resolveWolfMajority(room, rng);
    }

    const seq = getActiveNightSequence(room);
    const idx = seq.indexOf(room.phase);
    if (idx >= 0 && idx + 1 < seq.length) {
      const next = seq[idx + 1];
      setPhase(room, next, now);
      return next === 'NOTTE_LUPI' ? 'wolf_howl' : null;
    }

    resolveNightPhase(room, now, rng);
    setPhase(room, 'ALBA', now);
    return 'dawn';
  }

  if (room.phase === 'RISOLUZIONE_NOTTE') {
    resolveNightPhase(room, now, rng);
    setPhase(room, 'ALBA', now);
    return 'dawn';
  }

  if (room.phase === 'ALBA') {
    if (room.pendingHunters.length > 0) {
      room.activeHunterId = room.pendingHunters[0].playerId;
      setPhase(room, 'CACCIATORE', now);
      return 'bell';
    }
    const winner = checkWinCondition(room);
    if (winner) {
      finishGame(room, winner, now);
      return winner === 'villaggio' ? 'victory_village' : 'victory_wolves';
    }
    setPhase(room, 'DISCUSSIONE', now);
    return null;
  }

  if (room.phase === 'CACCIATORE') {
    // Timeout: hunter did not shoot in time -> cancel active shot and continue
    const current = room.pendingHunters.shift();
    const returnTo = current?.returnTo ?? 'POST_VOTO';
    if (current) {
      const h = getPlayerById(room, current.playerId);
      addPublicLog(room, `${h?.name ?? 'Il Cacciatore'} non ha avuto la forza di scoccare l’ultimo colpo.`, 'info', now);
    }
    if (room.pendingHunters.length > 0) {
      room.activeHunterId = room.pendingHunters[0].playerId;
      setPhase(room, 'CACCIATORE', now);
      return 'bell';
    }
    room.activeHunterId = null;
    const winner = checkWinCondition(room);
    if (winner) {
      finishGame(room, winner, now);
      return winner === 'villaggio' ? 'victory_village' : 'victory_wolves';
    }
    if (returnTo === 'POST_ALBA') {
      setPhase(room, 'DISCUSSIONE', now);
    } else {
      beginNextNight(room, now);
      return 'night_start';
    }
    return null;
  }

  if (room.phase === 'DISCUSSIONE') {
    room.dayVotes = {};
    room.runoffCandidates = [];
    room.runoffRound = 0;
    room.lastVoteTally = [];
    room.lastVoteOutcome = null;
    setPhase(room, 'VOTAZIONE', now);
    return 'vote_open';
  }

  if (room.phase === 'VOTAZIONE') {
    resolveDayVotes(room, now);
    setPhase(room, 'RISULTATO_VOTO', now);
    return 'bell';
  }

  if (room.phase === 'RISULTATO_VOTO') {
    if (room.lastVoteOutcome?.type === 'runoff') {
      room.dayVotes = {};
      setPhase(room, 'BALLOTTAGGIO', now);
      return 'vote_open';
    }
    if (room.lastVoteOutcome?.type === 'eliminated') {
      setPhase(room, 'ELIMINAZIONE', now);
      return 'elimination';
    }
    beginNextNight(room, now);
    return 'night_start';
  }

  if (room.phase === 'BALLOTTAGGIO') {
    resolveDayVotes(room, now);
    setPhase(room, 'RISULTATO_BALLOTTAGGIO', now);
    return 'bell';
  }

  if (room.phase === 'RISULTATO_BALLOTTAGGIO') {
    if (room.lastVoteOutcome?.type === 'eliminated') {
      setPhase(room, 'ELIMINAZIONE', now);
      return 'elimination';
    }
    beginNextNight(room, now);
    return 'night_start';
  }

  if (room.phase === 'ELIMINAZIONE') {
    if (room.pendingHunters.length > 0) {
      room.activeHunterId = room.pendingHunters[0].playerId;
      setPhase(room, 'CACCIATORE', now);
      return 'bell';
    }
    const winner = checkWinCondition(room);
    if (winner) {
      finishGame(room, winner, now);
      return winner === 'villaggio' ? 'victory_village' : 'victory_wolves';
    }
    beginNextNight(room, now);
    return 'night_start';
  }

  return null;
}

// =========================================================
// STRICT ZERO-LEAK PROJECTIONS
// =========================================================

export function projectPublicState(room: RoomState, now = Date.now()): PublicRoomView {
  const isFinale = room.phase === 'FINALE';
  const revealOnDeath = room.settings.revealRoleOnDeath;

  const players: PublicPlayerView[] = room.players.map((p) => ({
    id: p.id,
    name: p.name,
    avatarId: p.avatarId,
    ready: p.ready,
    connected: p.connected,
    alive: p.alive,
    deathDay: p.alive ? null : p.deathDay,
    deathCause: p.alive ? null : p.deathCause,
    revealedRole: isFinale || (!p.alive && revealOnDeath) ? p.role : null,
    initialRole: isFinale ? p.initialRole : null,
    isLoverFinale: isFinale && Boolean(room.lovers && room.lovers.includes(p.id)),
  }));

  const finale: FinaleSummary | null = isFinale && room.winner
    ? {
        winner: room.winner,
        epilogueText: room.epilogueText ?? '',
        chronology: room.chronology,
        stats: { ...room.stats },
        players: room.players.map((p) => ({
          id: p.id,
          name: p.name,
          avatarId: p.avatarId,
          alive: p.alive,
          role: p.role ?? 'contadino',
          initialRole: p.initialRole ?? p.role ?? 'contadino',
          deathCause: p.deathCause,
          deathDay: p.deathDay,
          lover: Boolean(room.lovers && room.lovers.includes(p.id)),
        })),
      }
    : null;

  return {
    code: room.code,
    phase: room.phase,
    paused: room.paused,
    dayNumber: room.dayNumber,
    phaseStartedAt: room.phaseStartedAt,
    phaseEndsAt: room.phaseEndsAt,
    serverNow: now,
    playerCount: room.players.length,
    aliveCount: room.players.filter((p) => p.alive).length,
    readyCount: room.players.filter((p) => p.ready).length,
    players,
    settings: {
      mode: room.settings.mode,
      targetPlayers: room.settings.targetPlayers,
      nightActionSeconds: room.settings.nightActionSeconds,
      discussionSeconds: room.settings.discussionSeconds,
      votingSeconds: room.settings.votingSeconds,
      revealRoleOnDeath: room.settings.revealRoleOnDeath,
      animationIntensity: room.settings.animationIntensity,
      audio: { ...room.settings.audio },
    },
    lastAnnouncements: isFinale
      ? room.lastAnnouncements
      : room.lastAnnouncements.map((a) => ({
          ...a,
          revealedRole: revealOnDeath ? a.revealedRole : null,
        })),
    runoffCandidates: room.phase === 'BALLOTTAGGIO' || room.phase === 'RISULTATO_VOTO' || room.phase === 'RISULTATO_BALLOTTAGGIO' ? [...room.runoffCandidates] : [],
    lastVoteTally: room.phase === 'RISULTATO_VOTO' || room.phase === 'RISULTATO_BALLOTTAGGIO' || room.phase === 'ELIMINAZIONE' ? room.lastVoteTally : [],
    lastVoteOutcome: room.phase === 'RISULTATO_VOTO' || room.phase === 'RISULTATO_BALLOTTAGGIO' || room.phase === 'ELIMINAZIONE' ? room.lastVoteOutcome : null,
    publicLog: room.publicLog.slice(0, 12),
    narration: room.narration,
    winner: room.winner,
    awaitingPublicEvent: room.phase === 'CACCIATORE',
    finale,
  };
}

function buildUniformNightTargets(room: RoomState, viewer: PlayerRecord, disableSelf: boolean, disableWolves: boolean, disableLastGuard: boolean): NightActionTarget[] {
  return room.players
    .filter((p) => p.alive)
    .map((p) => {
      let disabled = false;
      let hint: string | undefined;
      if (disableSelf && p.id === viewer.id) disabled = true;
      if (disableWolves && p.role === 'lupo') {
        disabled = true;
        hint = 'Branco';
      }
      if (disableLastGuard && room.lastGuardTargetId === p.id) {
        disabled = true;
        hint = 'Notte scorsa';
      }
      return {
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        disabled,
        hint,
      };
    });
}

function buildNightPrompt(room: RoomState, player: PlayerRecord): NightPromptView | null {
  if (!isNightSubphase(room.phase)) return null;

  // All players receive the EXACT SAME outer structure, neutral title cadence, and target list shape!
  const phaseTitle = 'La notte nel villaggio';
  const neutralTargets = buildUniformNightTargets(room, player, true, false, false);

  const decoyBase: NightPromptView = {
    subphaseId: room.phase,
    isActiveRole: false,
    selectionMode: 'single',
    promptTitle: phaseTitle,
    promptSubtitle:
      'Non è il tuo turno di agire. Attendi l’alba — puoi toccare un nome per finta così nessuno capisce il tuo ruolo.',
    targets: neutralTargets,
    selectedTargetIds: [],
    confirmed: false,
    packVotes: [],
    witchInfo: null,
    mediumInfo: null,
  };

  if (!player.alive) {
    return {
      ...decoyBase,
      promptSubtitle: 'Sei uno spettro: osserva la notte in silenzio fino all’alba.',
      selectionMode: 'none',
    };
  }

  switch (room.phase) {
    case 'NOTTE_LUPI': {
      if (player.role !== 'lupo') return decoyBase;
      const wolves = room.players.filter((p) => p.alive && p.role === 'lupo');
      const myVote = room.nightActions.wolfVotes[player.id];
      return {
        subphaseId: room.phase,
        isActiveRole: true,
        selectionMode: 'single',
        promptTitle: phaseTitle,
        promptSubtitle: 'È il tuo turno (Lupo): scegli la vittima con il branco, poi premi Conferma.',
        targets: buildUniformNightTargets(room, player, true, true, false),
        selectedTargetIds: myVote ? [myVote] : [],
        confirmed: Boolean(room.nightActions.wolfConfirmed[player.id]),
        packVotes: wolves.map((w) => ({
          playerId: w.id,
          targetId: room.nightActions.wolfVotes[w.id] ?? null,
        })),
        witchInfo: null,
        mediumInfo: null,
      };
    }
    case 'NOTTE_VEGGENTE': {
      if (player.role !== 'veggente') return decoyBase;
      return {
        subphaseId: room.phase,
        isActiveRole: true,
        selectionMode: 'single',
        promptTitle: phaseTitle,
        promptSubtitle: 'È il tuo turno (Veggente): scegli chi scrutare, poi premi Conferma.',
        targets: buildUniformNightTargets(room, player, true, false, false),
        selectedTargetIds: room.nightActions.seerTargetId ? [room.nightActions.seerTargetId] : [],
        confirmed: Boolean(room.nightActions.seerTargetId),
        packVotes: [],
        witchInfo: null,
        mediumInfo: null,
      };
    }
    case 'NOTTE_GUARDIA': {
      if (player.role !== 'guardia') return decoyBase;
      return {
        subphaseId: room.phase,
        isActiveRole: true,
        selectionMode: 'single',
        promptTitle: phaseTitle,
        promptSubtitle: 'È il tuo turno (Guardia): scegli chi proteggere stanotte, poi premi Conferma.',
        targets: buildUniformNightTargets(room, player, false, false, true),
        selectedTargetIds: room.nightActions.guardTargetId ? [room.nightActions.guardTargetId] : [],
        confirmed: Boolean(room.nightActions.guardTargetId),
        packVotes: [],
        witchInfo: null,
        mediumInfo: null,
      };
    }
    case 'NOTTE_STREGA': {
      if (player.role !== 'strega') return decoyBase;
      const healAvailable = !room.witchHealUsed;
      const poisonAvailable = !room.witchPoisonUsed;
      const doomedId = healAvailable ? room.nightActions.wolfTargetId : null;
      const doomedPlayer = getPlayerById(room, doomedId);
      return {
        subphaseId: room.phase,
        isActiveRole: true,
        selectionMode: 'witch',
        promptTitle: phaseTitle,
        promptSubtitle: 'È il tuo turno (Strega): decidi se usare una pozione.',
        targets: buildUniformNightTargets(room, player, true, false, false),
        selectedTargetIds: room.nightActions.witchPoisonTargetId ? [room.nightActions.witchPoisonTargetId] : [],
        confirmed: false,
        packVotes: [],
        witchInfo: {
          doomedPlayerId: doomedPlayer?.id ?? null,
          doomedPlayerName: doomedPlayer?.name ?? null,
          healAvailable,
          poisonAvailable,
          healChosen: room.nightActions.witchHeal,
          poisonTargetId: room.nightActions.witchPoisonTargetId,
        },
        mediumInfo: null,
      };
    }
    case 'NOTTE_CUPIDO': {
      if (player.role !== 'cupido' || room.cupidoDone) return decoyBase;
      return {
        subphaseId: room.phase,
        isActiveRole: true,
        selectionMode: 'double',
        promptTitle: phaseTitle,
        promptSubtitle: 'È il tuo turno (Cupido): scegli 2 giocatori da innamorare, poi premi Conferma.',
        targets: buildUniformNightTargets(room, player, false, false, false),
        selectedTargetIds: [...room.nightActions.cupidoTargets],
        confirmed: room.nightActions.cupidoTargets.length === 2,
        packVotes: [],
        witchInfo: null,
        mediumInfo: null,
      };
    }
    case 'NOTTE_MEDIUM': {
      if (player.role !== 'medium') return decoyBase;
      const lynched = getPlayerById(room, room.lastLynchedId);
      return {
        subphaseId: room.phase,
        isActiveRole: true,
        selectionMode: 'none',
        promptTitle: phaseTitle,
        promptSubtitle: lynched
          ? `È il tuo turno (Medium): lo spirito di ${lynched.name} ti sussurra la verità.`
          : 'È il tuo turno (Medium): nessuno è stato eliminato dal voto ieri.',
        targets: neutralTargets,
        selectedTargetIds: [],
        confirmed: true,
        packVotes: [],
        witchInfo: null,
        mediumInfo: {
          lastLynchedName: lynched?.name ?? null,
          isWolf: lynched ? (room.lastLynchedWasWolf ?? lynched.role === 'lupo') : null,
        },
      };
    }
    case 'NOTTE_MITOMANE': {
      if (player.role !== 'mitomane' || room.mitomaneDone) return decoyBase;
      return {
        subphaseId: room.phase,
        isActiveRole: true,
        selectionMode: 'single',
        promptTitle: phaseTitle,
        promptSubtitle: 'È il tuo turno (Mitomane): scegli chi imitare, poi premi Conferma.',
        targets: buildUniformNightTargets(room, player, true, false, false),
        selectedTargetIds: room.nightActions.mitomaneTargetId ? [room.nightActions.mitomaneTargetId] : [],
        confirmed: Boolean(room.nightActions.mitomaneTargetId),
        packVotes: [],
        witchInfo: null,
        mediumInfo: null,
      };
    }
    default:
      return decoyBase;
  }
}

export function projectPlayerPrivateState(room: RoomState, playerId: string): PlayerPrivateView | null {
  const player = getPlayerById(room, playerId);
  if (!player) return null;

  const isWolf = player.role === 'lupo';
  const isMason = player.role === 'massone';
  const isSeer = player.role === 'veggente';
  const isMedium = player.role === 'medium';
  const isWitch = player.role === 'strega';
  const isGuard = player.role === 'guardia';

  const wolfPackmates = isWolf
    ? room.players
        .filter((p) => p.id !== player.id && p.role === 'lupo')
        .map((p) => ({ id: p.id, name: p.name, avatarId: p.avatarId, alive: p.alive }))
    : [];

  const masonPartners = isMason
    ? room.players
        .filter((p) => p.id !== player.id && p.role === 'massone')
        .map((p) => ({ id: p.id, name: p.name, avatarId: p.avatarId, alive: p.alive }))
    : [];

  let lover: PlayerPrivateView['lover'] = null;
  if (room.lovers && room.lovers.includes(player.id)) {
    const otherId = room.lovers[0] === player.id ? room.lovers[1] : room.lovers[0];
    const other = getPlayerById(room, otherId);
    if (other) {
      lover = { id: other.id, name: other.name, avatarId: other.avatarId, alive: other.alive };
    }
  }

  const isVotingPhase = room.phase === 'VOTAZIONE' || room.phase === 'BALLOTTAGGIO';
  let votePrompt: PlayerPrivateView['votePrompt'] = null;
  if (isVotingPhase) {
    const entry = room.dayVotes[player.id];
    const validTargets = room.players
      .filter((p) => {
        if (!p.alive || p.id === player.id) return false;
        if (room.phase === 'BALLOTTAGGIO') return room.runoffCandidates.includes(p.id);
        return true;
      })
      .map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        disabled: !player.alive,
      }));
    votePrompt = {
      active: player.alive,
      isRunoff: room.phase === 'BALLOTTAGGIO',
      targets: validTargets,
      selectedTargetId: entry ? entry.targetId : null,
      hasSelectedAbstain: Boolean(entry && entry.targetId === null),
      confirmed: Boolean(entry?.confirmed),
    };
  }

  const hunterPrompt: PlayerPrivateView['hunterPrompt'] =
    room.phase === 'CACCIATORE'
      ? {
          isMyShot: room.activeHunterId === player.id,
          targets:
            room.activeHunterId === player.id
              ? room.players
                  .filter((p) => p.alive && p.id !== player.id)
                  .map((p) => ({ id: p.id, name: p.name, avatarId: p.avatarId, disabled: false }))
              : [],
          selectedTargetId: null,
        }
      : null;

  return {
    playerId: player.id,
    name: player.name,
    avatarId: player.avatarId,
    reconnectPin: player.reconnectPin ?? null,
    ready: player.ready,
    alive: player.alive,
    role: player.role,
    initialRole: player.initialRole,
    deathCause: player.deathCause,
    deathDay: player.deathDay,
    wolfPackmates,
    masonPartners,
    lover,
    seerHistory: isSeer ? [...room.seerHistory] : [],
    mediumHistory: isMedium ? [...room.mediumHistory] : [],
    witchHealUsed: isWitch ? room.witchHealUsed : false,
    witchPoisonUsed: isWitch ? room.witchPoisonUsed : false,
    lastGuardTargetId: isGuard ? room.lastGuardTargetId : null,
    nightPrompt: buildNightPrompt(room, player),
    votePrompt,
    hunterPrompt,
  };
}

export function getRoleName(roleId: RoleId | null): string {
  if (!roleId) return 'Ignoto';
  return ROLE_DEFINITIONS[roleId]?.name ?? roleId;
}

export function defaultEmptyComp(): RoleComposition {
  return emptyComposition();
}
