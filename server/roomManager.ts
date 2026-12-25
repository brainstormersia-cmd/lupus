import crypto from 'crypto';
import type WebSocket from 'ws';
import {
  advancePhase,
  applyPresetMode,
  createInitialRoomState,
  getPhaseDurationMs,
  projectPlayerPrivateState,
  projectPublicState,
  restartSameRoom,
  startGame,
  submitDayVote,
  submitHunterShot,
  submitNightAction,
} from '../src/shared/engine';
import { AVATAR_OPTIONS, getRecommendedComposition, ROLE_ORDER, validateComposition } from '../src/shared/roles';
import type {
  HostCommand,
  HostControlView,
  PlayerRecord,
  RoleComposition,
  RoomSettings,
  RoomState,
  ServerMessage,
  SoundCue,
} from '../src/shared/types';
import {
  buildPublicNarrationSeed,
  generateDynamicNarration,
  isGeminiConfigured,
} from './narrator';
import { loadRoomsFromDisk, saveRoomsToDisk } from './store';

interface ClientSocket {
  ws: WebSocket;
  roomCode: string;
  kind: 'tv' | 'host' | 'player';
  playerId?: string;
}

const ROOM_CODE_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

function generateRoomCode(existing: Map<string, RoomState>): string {
  for (let attempt = 0; attempt < 100; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(4);
    for (let i = 0; i < 4; i++) {
      code += ROOM_CODE_CHARS[bytes[i] % ROOM_CODE_CHARS.length];
    }
    if (!existing.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase();
}

function generateToken(bytes = 24): string {
  return crypto.randomBytes(bytes).toString('hex');
}

function normalizeName(raw: string): string {
  return raw.replace(/\s+/g, ' ').trim().slice(0, 22);
}

export class RoomManager {
  private rooms: Map<string, RoomState>;
  private sockets = new Set<ClientSocket>();
  private persistTimer: NodeJS.Timeout | null = null;
  private tickTimer: NodeJS.Timeout | null = null;
  private recentPublicNarrations = new Map<string, Set<string>>();

  constructor() {
    this.rooms = loadRoomsFromDisk();
    this.tickTimer = setInterval(() => this.tick(), 250);
  }

  public dispose(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.persistTimer) clearTimeout(this.persistTimer);
    saveRoomsToDisk(this.rooms);
  }

  private schedulePersist(): void {
    if (this.persistTimer) return;
    this.persistTimer = setTimeout(() => {
      this.persistTimer = null;
      saveRoomsToDisk(this.rooms);
    }, 350);
  }

  private recordPublicNarration(code: string, text: string): void {
    let set = this.recentPublicNarrations.get(code);
    if (!set) {
      set = new Set();
      this.recentPublicNarrations.set(code, set);
    }
    set.add(text.trim());
    if (set.size > 16) {
      const oldest = set.values().next().value;
      if (oldest) set.delete(oldest);
    }
  }

  public isAllowedNarrationText(code: string, text: string): boolean {
    const room = this.rooms.get(code.toUpperCase());
    if (!room) return false;
    const clean = text.trim();
    if (room.narration?.text.trim() === clean) return true;
    return this.recentPublicNarrations.get(code.toUpperCase())?.has(clean) ?? false;
  }

  public createRoom(): { code: string; hostToken: string } {
    const code = generateRoomCode(this.rooms);
    const hostToken = generateToken(24);
    const room = createInitialRoomState(code, hostToken, Date.now());
    this.rooms.set(code, room);
    this.triggerNarration(room, false);
    this.schedulePersist();
    return { code, hostToken };
  }

  public getRoom(code: string): RoomState | undefined {
    return this.rooms.get(code.toUpperCase());
  }

  public verifyHostToken(code: string, token: string | undefined | null): boolean {
    if (!token) return false;
    const room = this.getRoom(code);
    if (!room) return false;
    const a = Buffer.from(room.hostToken);
    const b = Buffer.from(token);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }

  public getPublicLobbyInfo(code: string) {
    const room = this.getRoom(code);
    if (!room) return null;
    return {
      code: room.code,
      phase: room.phase,
      playerCount: room.players.length,
      maxPlayers: 20,
      allowJoin: room.phase === 'LOBBY' && room.players.length < 20,
      takenAvatars: room.players.map((p) => p.avatarId),
      takenNames: room.players.map((p) => p.name),
    };
  }

  public joinPlayer(code: string, rawName: string, rawAvatarId: string): {
    ok: boolean;
    error?: string;
    playerId?: string;
    playerToken?: string;
    reconnectPin?: string;
    name?: string;
    avatarId?: string;
  } {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: 'Stanza non trovata. Controlla il codice.' };
    if (room.phase !== 'LOBBY') {
      return {
        ok: false,
        error: 'La partita è già iniziata. Usa «Rientra con codice» per recuperare il tuo posto.',
      };
    }
    if (room.players.length >= 20) {
      return { ok: false, error: 'La stanza ha raggiunto il limite massimo di 20 giocatori.' };
    }

    const name = normalizeName(rawName);
    if (name.length < 2) {
      return { ok: false, error: 'Inserisci un nome di almeno 2 caratteri.' };
    }

    const duplicate = room.players.some((p) => p.name.toLocaleLowerCase('it-IT') === name.toLocaleLowerCase('it-IT'));
    if (duplicate) {
      return {
        ok: false,
        error: 'Questo nome è già nella stanza. Se sei uscito per sbaglio, usa «Rientra con codice».',
      };
    }

    const validAvatar = AVATAR_OPTIONS.some((a) => a.id === rawAvatarId);
    const takenAvatars = new Set(room.players.map((p) => p.avatarId));
    let avatarId = validAvatar ? rawAvatarId : AVATAR_OPTIONS[0].id;
    if (takenAvatars.has(avatarId)) {
      const free = AVATAR_OPTIONS.find((a) => !takenAvatars.has(a.id));
      if (free) avatarId = free.id;
    }

    const usedPins = new Set(room.players.map((p) => p.reconnectPin).filter(Boolean));
    let reconnectPin = String(crypto.randomInt(1000, 10000));
    while (usedPins.has(reconnectPin)) {
      reconnectPin = String(crypto.randomInt(1000, 10000));
    }

    const now = Date.now();
    const player: PlayerRecord = {
      id: `p_${crypto.randomBytes(6).toString('hex')}`,
      name,
      avatarId,
      token: generateToken(20),
      reconnectPin,
      ready: false,
      connected: true,
      alive: true,
      role: null,
      initialRole: null,
      deathCause: null,
      deathDay: null,
      joinedAt: now,
      lastSeenAt: now,
    };

    room.players.push(player);
    // Keep auto-balanced composition synced when in classica/rapida
    if (room.settings.mode !== 'personalizzata') {
      room.settings.targetPlayers = Math.max(5, Math.min(20, room.players.length));
      room.settings.composition = getRecommendedComposition(room.settings.targetPlayers);
    }
    room.updatedAt = now;
    this.broadcastRoom(room, 'join');
    this.schedulePersist();
    return {
      ok: true,
      playerId: player.id,
      playerToken: player.token,
      reconnectPin: player.reconnectPin,
      name: player.name,
      avatarId: player.avatarId,
    };
  }

  public rejoinPlayer(code: string, rawName: string, rawPin: string): {
    ok: boolean;
    error?: string;
    playerId?: string;
    playerToken?: string;
    reconnectPin?: string;
    name?: string;
    avatarId?: string;
  } {
    const room = this.getRoom(code);
    if (!room) return { ok: false, error: 'Stanza non trovata. Controlla il codice.' };
    const name = normalizeName(rawName);
    const pin = rawPin.replace(/\D/g, '').slice(0, 4);
    if (name.length < 2 || pin.length !== 4) {
      return { ok: false, error: 'Inserisci il tuo nome e il codice rientro di 4 cifre.' };
    }
    const player = room.players.find(
      (p) => p.name.toLocaleLowerCase('it-IT') === name.toLocaleLowerCase('it-IT')
    );
    if (!player) {
      return { ok: false, error: 'Nessun giocatore con questo nome nella stanza.' };
    }
    if (!player.reconnectPin) {
      player.reconnectPin = String(crypto.randomInt(1000, 10000));
      this.schedulePersist();
      return {
        ok: false,
        error: 'Codice rientro rigenerato: chiedi le 4 cifre all’organizzatore (pannello Host).',
      };
    }
    const a = Buffer.from(player.reconnectPin);
    const b = Buffer.from(pin);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return { ok: false, error: 'Codice rientro errato. Puoi leggerlo dal pannello Host sulla TV.' };
    }
    player.connected = true;
    player.lastSeenAt = Date.now();
    room.updatedAt = Date.now();
    this.broadcastRoom(room);
    this.schedulePersist();
    return {
      ok: true,
      playerId: player.id,
      playerToken: player.token,
      reconnectPin: player.reconnectPin,
      name: player.name,
      avatarId: player.avatarId,
    };
  }

  public registerSocket(ws: WebSocket, code: string, kind: 'tv' | 'host' | 'player', token?: string, playerId?: string): ClientSocket | null {
    const room = this.getRoom(code);
    if (!room) {
      this.send(ws, { type: 'error', message: 'Stanza non trovata.' });
      return null;
    }

    if (kind === 'host') {
      if (!this.verifyHostToken(code, token)) {
        this.send(ws, { type: 'error', message: 'Accesso host non autorizzato.' });
        return null;
      }
      const client: ClientSocket = { ws, roomCode: room.code, kind: 'host' };
      this.sockets.add(client);
      this.sendClientState(client, room);
      return client;
    }

    if (kind === 'player') {
      const player = room.players.find((p) => p.id === playerId);
      if (!player || !token) {
        this.send(ws, { type: 'error', message: 'Sessione giocatore non valida.' });
        return null;
      }
      const a = Buffer.from(player.token);
      const b = Buffer.from(token);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        this.send(ws, { type: 'error', message: 'Credenziali giocatore non valide.' });
        return null;
      }
      player.connected = true;
      player.lastSeenAt = Date.now();
      room.updatedAt = Date.now();
      const client: ClientSocket = { ws, roomCode: room.code, kind: 'player', playerId: player.id };
      this.sockets.add(client);
      this.broadcastRoom(room);
      this.schedulePersist();
      return client;
    }

    // TV view: strictly public only!
    const client: ClientSocket = { ws, roomCode: room.code, kind: 'tv' };
    this.sockets.add(client);
    this.sendClientState(client, room);
    return client;
  }

  public unregisterSocket(client: ClientSocket | null): void {
    if (!client) return;
    this.sockets.delete(client);
    if (client.kind === 'player' && client.playerId) {
      const room = this.rooms.get(client.roomCode);
      if (!room) return;
      const stillConnected = [...this.sockets].some(
        (s) => s.roomCode === client.roomCode && s.kind === 'player' && s.playerId === client.playerId
      );
      if (!stillConnected) {
        const p = room.players.find((pl) => pl.id === client.playerId);
        if (p) {
          p.connected = false;
          p.lastSeenAt = Date.now();
          room.updatedAt = Date.now();
          this.broadcastRoom(room);
          this.schedulePersist();
        }
      }
    }
  }

  public handlePlayerReady(client: ClientSocket, ready: boolean): void {
    if (client.kind !== 'player' || !client.playerId) return;
    const room = this.rooms.get(client.roomCode);
    if (!room || room.phase !== 'LOBBY') return;
    const player = room.players.find((p) => p.id === client.playerId);
    if (!player) return;
    player.ready = Boolean(ready);
    player.lastSeenAt = Date.now();
    room.updatedAt = Date.now();
    this.broadcastRoom(room, ready ? 'ready' : undefined);
    this.schedulePersist();
  }

  public handleNightAction(
    client: ClientSocket,
    payload: { targetIds?: string[]; witchHeal?: boolean; witchPoisonTargetId?: string | null; confirm?: boolean; decoy?: boolean }
  ): void {
    if (client.kind !== 'player' || !client.playerId) return;
    const room = this.rooms.get(client.roomCode);
    if (!room) return;
    const res = submitNightAction(room, client.playerId, payload);
    this.send(client.ws, { type: 'ack', action: 'player:action', ok: res.ok, message: res.error });
    if (res.ok && !payload.decoy) {
      room.updatedAt = Date.now();
      // Do NOT broadcast night actions to TV or other roles — only resend to authorized actor & wolf packmates!
      this.sendPrivateUpdatesForNight(room);
      this.schedulePersist();
    }
  }

  public handleDayVote(client: ClientSocket, targetId: string | null, confirm: boolean): void {
    if (client.kind !== 'player' || !client.playerId) return;
    const room = this.rooms.get(client.roomCode);
    if (!room) return;
    const res = submitDayVote(room, client.playerId, targetId, confirm, Date.now());
    this.send(client.ws, { type: 'ack', action: 'player:vote', ok: res.ok, message: res.error });
    if (res.ok) {
      room.updatedAt = Date.now();
      // Only update the voting player (never reveal partial votes publicly!)
      this.sendClientState(client, room);
      this.schedulePersist();
    }
  }

  public handleHunterShot(client: ClientSocket, targetId: string): void {
    if (client.kind !== 'player' || !client.playerId) return;
    const room = this.rooms.get(client.roomCode);
    if (!room) return;
    const prevPhase = room.phase;
    const res = submitHunterShot(room, client.playerId, targetId, Date.now());
    this.send(client.ws, { type: 'ack', action: 'player:hunter', ok: res.ok, message: res.error });
    if (res.ok) {
      if (room.phase !== prevPhase) {
        this.triggerNarration(room, true);
      }
      this.broadcastRoom(room, res.cue);
      this.schedulePersist();
    }
  }

  public handleHostCommand(client: ClientSocket, cmd: HostCommand): void {
    if (client.kind !== 'host') {
      this.send(client.ws, { type: 'error', message: 'Comando riservato all’host.' });
      return;
    }
    const room = this.rooms.get(client.roomCode);
    if (!room) return;
    const now = Date.now();

    switch (cmd.kind) {
      case 'updateSettings': {
        if (room.phase === 'LOBBY') {
          if (cmd.patch.mode && cmd.patch.mode !== room.settings.mode) {
            const targetCount = Math.max(5, Math.min(20, cmd.patch.targetPlayers ?? Math.max(5, room.players.length)));
            room.settings = applyPresetMode(room.settings, cmd.patch.mode, targetCount);
          }
          if (cmd.patch.composition) {
            const nextComp: RoleComposition = { ...room.settings.composition };
            for (const r of ROLE_ORDER) {
              if (typeof cmd.patch.composition[r] === 'number') {
                nextComp[r] = Math.max(0, Math.min(20, Math.floor(cmd.patch.composition[r])));
              }
            }
            room.settings.composition = nextComp;
            room.settings.mode = 'personalizzata';
          }
          if (typeof cmd.patch.nightActionSeconds === 'number') {
            room.settings.nightActionSeconds = Math.max(10, Math.min(60, Math.round(cmd.patch.nightActionSeconds)));
          }
          if (typeof cmd.patch.discussionSeconds === 'number') {
            room.settings.discussionSeconds = Math.max(30, Math.min(600, Math.round(cmd.patch.discussionSeconds)));
          }
          if (typeof cmd.patch.votingSeconds === 'number') {
            room.settings.votingSeconds = Math.max(15, Math.min(120, Math.round(cmd.patch.votingSeconds)));
          }
          if (typeof cmd.patch.revealRoleOnDeath === 'boolean') {
            room.settings.revealRoleOnDeath = cmd.patch.revealRoleOnDeath;
          }
          if (cmd.patch.difficulty) {
            room.settings.difficulty = cmd.patch.difficulty;
          }
        }
        // Animation and audio controls are editable live during game!
        if (cmd.patch.animationIntensity === 'alta' || cmd.patch.animationIntensity === 'ridotta') {
          room.settings.animationIntensity = cmd.patch.animationIntensity;
        }
        if (cmd.patch.audio) {
          room.settings.audio = {
            musicVolume: clamp01(cmd.patch.audio.musicVolume, room.settings.audio.musicVolume),
            sfxVolume: clamp01(cmd.patch.audio.sfxVolume, room.settings.audio.sfxVolume),
            voiceVolume: clamp01(cmd.patch.audio.voiceVolume, room.settings.audio.voiceVolume),
            aiNarratorEnabled:
              typeof cmd.patch.audio.aiNarratorEnabled === 'boolean'
                ? cmd.patch.audio.aiNarratorEnabled
                : room.settings.audio.aiNarratorEnabled,
            announceNightTurns:
              typeof cmd.patch.audio.announceNightTurns === 'boolean'
                ? cmd.patch.audio.announceNightTurns
                : (room.settings.audio.announceNightTurns ?? true),
          };
        }
        room.updatedAt = now;
        this.broadcastRoom(room);
        this.schedulePersist();
        return;
      }
      case 'start': {
        const res = startGame(room, now);
        if (!res.ok) {
          this.send(client.ws, { type: 'ack', action: 'host:start', ok: false, message: res.error });
          return;
        }
        this.triggerNarration(room, true);
        this.broadcastRoom(room, res.cue);
        this.schedulePersist();
        return;
      }
      case 'pause': {
        if (room.phase === 'LOBBY' || room.phase === 'FINALE' || room.paused) return;
        room.paused = true;
        room.pausedRemainingMs = Math.max(1000, room.phaseEndsAt - now);
        room.updatedAt = now;
        this.broadcastRoom(room);
        this.schedulePersist();
        return;
      }
      case 'resume': {
        if (!room.paused) return;
        room.paused = false;
        room.phaseEndsAt = now + Math.max(1000, room.pausedRemainingMs ?? getPhaseDurationMs(room.phase, room.settings));
        room.pausedRemainingMs = null;
        room.updatedAt = now;
        this.broadcastRoom(room);
        this.schedulePersist();
        return;
      }
      case 'extend': {
        if (room.phase === 'LOBBY' || room.phase === 'FINALE') return;
        const addMs = Math.max(5, Math.min(120, Math.round(cmd.seconds || 15))) * 1000;
        if (room.paused) {
          room.pausedRemainingMs = (room.pausedRemainingMs ?? 0) + addMs;
        } else {
          room.phaseEndsAt += addMs;
        }
        room.updatedAt = now;
        this.broadcastRoom(room);
        this.schedulePersist();
        return;
      }
      case 'skip': {
        if (room.phase === 'LOBBY' || room.phase === 'FINALE') return;
        const cue = advancePhase(room, now);
        this.triggerNarration(room, true);
        this.broadcastRoom(room, cue ?? undefined);
        this.schedulePersist();
        return;
      }
      case 'kick': {
        if (room.phase !== 'LOBBY') return;
        const idx = room.players.findIndex((p) => p.id === cmd.playerId);
        if (idx === -1) return;
        const [removed] = room.players.splice(idx, 1);
        for (const s of [...this.sockets]) {
          if (s.roomCode === room.code && s.kind === 'player' && s.playerId === removed.id) {
            this.send(s.ws, { type: 'room:closed', reason: 'Sei stato rimosso dalla lobby dall’organizzatore.' });
            this.sockets.delete(s);
          }
        }
        if (room.settings.mode !== 'personalizzata' && room.players.length >= 5) {
          room.settings.targetPlayers = room.players.length;
          room.settings.composition = getRecommendedComposition(room.players.length);
        }
        room.updatedAt = now;
        this.broadcastRoom(room);
        this.schedulePersist();
        return;
      }
      case 'restart': {
        restartSameRoom(room, now);
        this.triggerNarration(room, false);
        this.broadcastRoom(room);
        this.schedulePersist();
        return;
      }
      case 'end': {
        for (const s of [...this.sockets]) {
          if (s.roomCode === room.code) {
            this.send(s.ws, { type: 'room:closed', reason: 'La partita è stata terminata dall’organizzatore.' });
            this.sockets.delete(s);
          }
        }
        this.rooms.delete(room.code);
        this.schedulePersist();
        return;
      }
      case 'replayNarration': {
        if (room.narration) {
          room.narration = { ...room.narration, id: `rep-${now}`, timestamp: now };
          this.broadcastRoom(room);
        }
        return;
      }
    }
  }

  private tick(): void {
    const now = Date.now();
    for (const room of this.rooms.values()) {
      if (room.paused || room.phase === 'LOBBY' || room.phase === 'FINALE') continue;
      if (room.phaseEndsAt > 0 && now >= room.phaseEndsAt) {
        const cue = advancePhase(room, now);
        this.triggerNarration(room, true);
        this.broadcastRoom(room, cue ?? undefined);
        this.schedulePersist();
      }
    }
  }

  private triggerNarration(room: RoomState, allowAi: boolean): void {
    const seed = buildPublicNarrationSeed(room);
    const id = `nar-${room.phase}-${room.dayNumber}-${Date.now()}`;
    room.narration = {
      id,
      text: seed.text,
      mood: seed.mood,
      phase: room.phase,
      timestamp: Date.now(),
      aiGenerated: false,
    };
    this.recordPublicNarration(room.code, seed.text);

    if (!allowAi || seed.promptFact === 'NOTTE_GENERICA' || !room.settings.audio.aiNarratorEnabled || !isGeminiConfigured()) {
      return;
    }

    const expectedPhase = room.phase;
    const expectedDay = room.dayNumber;
    void generateDynamicNarration(room, seed.text, seed.promptFact).then((result) => {
      if (!result.aiGenerated) return;
      if (room.phase !== expectedPhase || room.dayNumber !== expectedDay) return;
      room.narration = {
        id: `${id}-ai`,
        text: result.text,
        mood: seed.mood,
        phase: room.phase,
        timestamp: Date.now(),
        aiGenerated: true,
      };
      this.recordPublicNarration(room.code, result.text);
      this.broadcastPublicOnly(room);
    });
  }

  private buildHostView(room: RoomState): HostControlView {
    const comp =
      room.settings.mode === 'personalizzata'
        ? room.settings.composition
        : getRecommendedComposition(Math.max(5, room.players.length));
    const check = validateComposition(comp, room.players.length);
    return {
      code: room.code,
      phase: room.phase,
      paused: room.paused,
      settings: {
        ...room.settings,
        composition: { ...room.settings.composition },
        audio: { ...room.settings.audio },
      },
      aiNarratorAvailable: isGeminiConfigured(),
      // STRICT: NEVER includes player roles in host control view!
      players: room.players.map((p) => ({
        id: p.id,
        name: p.name,
        avatarId: p.avatarId,
        ready: p.ready,
        connected: p.connected,
        alive: p.alive,
        reconnectPin: p.reconnectPin,
      })),
      canStart: room.phase === 'LOBBY' && check.valid,
      startError: room.phase === 'LOBBY' ? check.error : null,
    };
  }

  private sendPrivateUpdatesForNight(room: RoomState): void {
    for (const s of this.sockets) {
      if (s.roomCode !== room.code || s.kind !== 'player' || !s.playerId) continue;
      const p = room.players.find((pl) => pl.id === s.playerId);
      if (!p) continue;
      const shouldNotify =
        (room.phase === 'NOTTE_LUPI' && p.role === 'lupo') ||
        (room.phase === 'NOTTE_VEGGENTE' && p.role === 'veggente') ||
        (room.phase === 'NOTTE_GUARDIA' && p.role === 'guardia') ||
        (room.phase === 'NOTTE_STREGA' && p.role === 'strega') ||
        (room.phase === 'NOTTE_CUPIDO' && p.role === 'cupido') ||
        (room.phase === 'NOTTE_MEDIUM' && p.role === 'medium') ||
        (room.phase === 'NOTTE_MITOMANE' && p.role === 'mitomane');
      if (shouldNotify) {
        const priv = projectPlayerPrivateState(room, s.playerId);
        if (priv) this.send(s.ws, { type: 'state:private', data: priv });
      }
    }
  }

  private broadcastPublicOnly(room: RoomState): void {
    const pub = projectPublicState(room, Date.now());
    for (const s of this.sockets) {
      if (s.roomCode !== room.code) continue;
      this.send(s.ws, { type: 'state:public', data: pub });
    }
  }

  private sendClientState(client: ClientSocket, room: RoomState): void {
    const pub = projectPublicState(room, Date.now());
    this.send(client.ws, { type: 'state:public', data: pub });
    if (client.kind === 'host') {
      this.send(client.ws, { type: 'state:host', data: this.buildHostView(room) });
    } else if (client.kind === 'player' && client.playerId) {
      const priv = projectPlayerPrivateState(room, client.playerId);
      if (priv) this.send(client.ws, { type: 'state:private', data: priv });
    }
  }

  private broadcastRoom(room: RoomState, cue?: SoundCue): void {
    const pub = projectPublicState(room, Date.now());
    const hostView = this.buildHostView(room);
    for (const s of this.sockets) {
      if (s.roomCode !== room.code) continue;
      this.send(s.ws, { type: 'state:public', data: pub });
      if (s.kind === 'host') {
        this.send(s.ws, { type: 'state:host', data: hostView });
      } else if (s.kind === 'player' && s.playerId) {
        const priv = projectPlayerPrivateState(room, s.playerId);
        if (priv) this.send(s.ws, { type: 'state:private', data: priv });
      }
      // Audio cues play EXCLUSIVELY on the TV screen (strict secrecy on phones!)
      if (cue && s.kind === 'tv') {
        this.send(s.ws, { type: 'sfx', cue });
      }
    }
  }

  private send(ws: WebSocket, msg: ServerMessage): void {
    if (ws.readyState === ws.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }
}

function clamp01(val: number | undefined, fallback: number): number {
  if (typeof val !== 'number' || Number.isNaN(val)) return fallback;
  return Math.max(0, Math.min(1, val));
}

export type { RoomSettings };
