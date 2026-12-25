import test from 'node:test';
import assert from 'node:assert/strict';
import {
  advancePhase,
  checkWinCondition,
  createInitialRoomState,
  createRng,
  projectPlayerPrivateState,
  projectPublicState,
  resolveDayVotes,
  resolveNightPhase,
  resolveWolfMajority,
  restartSameRoom,
  setPhase,
  startGame,
  submitDayVote,
  submitHunterShot,
  submitNightAction,
} from './engine';
import { getRecommendedComposition, validateComposition } from './roles';
import type { PlayerRecord, RoleId } from './types';

function makeRoomWithRoles(roles: RoleId[], now = 1000) {
  const room = createInitialRoomState('TEST', 'host-secret', now, 42);
  room.players = roles.map((role, idx): PlayerRecord => ({
    id: `p${idx + 1}`,
    name: `Giocatore ${idx + 1}`,
    avatarId: `av${idx + 1}`,
    token: `tok-${idx + 1}`,
    ready: true,
    connected: true,
    alive: true,
    role,
    initialRole: role,
    deathCause: null,
    deathDay: null,
    joinedAt: now,
    lastSeenAt: now,
  }));
  room.dayNumber = 1;
  return room;
}

test('balanced presets match specification for 5 to 10 players', () => {
  assert.deepEqual(getRecommendedComposition(5), {
    lupo: 1, veggente: 1, guardia: 0, strega: 0, cacciatore: 0, contadino: 3,
    medium: 0, cupido: 0, indemoniato: 0, mitomane: 0, massone: 0,
  });
  assert.equal(validateComposition(getRecommendedComposition(6), 6).valid, true);
  assert.equal(getRecommendedComposition(7).lupo, 2);
  assert.equal(getRecommendedComposition(8).guardia, 1);
  assert.equal(getRecommendedComposition(9).cacciatore, 1);
  const c10 = getRecommendedComposition(10);
  assert.equal(c10.lupo, 2);
  assert.equal(c10.veggente, 1);
  assert.equal(c10.guardia, 1);
  assert.equal(c10.strega, 1);
  assert.equal(c10.cacciatore, 1);
  assert.equal(c10.contadino, 4);
  for (let n = 5; n <= 20; n++) {
    assert.equal(validateComposition(getRecommendedComposition(n), n).valid, true, `preset invalid for ${n}`);
  }
});

test('startGame assigns secret roles and never leaks them in public view', () => {
  const room = createInitialRoomState('ABCD', 'host-tok', 1000, 99);
  for (let i = 1; i <= 6; i++) {
    room.players.push({
      id: `p${i}`,
      name: `Amico ${i}`,
      avatarId: 'lanterna',
      token: `tok-${i}`,
      ready: true,
      connected: true,
      alive: true,
      role: null,
      initialRole: null,
      deathCause: null,
      deathDay: null,
      joinedAt: 1000,
      lastSeenAt: 1000,
    });
  }
  const res = startGame(room, 2000, createRng(99));
  assert.equal(res.ok, true);
  assert.equal(room.phase, 'ASSEGNAZIONE');
  assert.equal(room.players.filter((p) => p.role === 'lupo').length, 1);
  assert.equal(room.players.filter((p) => p.role === 'veggente').length, 1);
  assert.equal(room.players.filter((p) => p.role === 'guardia').length, 1);
  assert.equal(room.players.filter((p) => p.role === 'contadino').length, 3);

  const pub = projectPublicState(room, 2000);
  assert.ok(pub.players.every((p) => p.revealedRole === null));
  assert.ok(pub.players.every((p) => p.initialRole === null));
  assert.equal(pub.finale, null);

  // Another player cannot see someone else's role
  const wolf = room.players.find((p) => p.role === 'lupo')!;
  const villager = room.players.find((p) => p.role === 'contadino')!;
  const vPriv = projectPlayerPrivateState(room, villager.id)!;
  assert.equal(vPriv.role, 'contadino');
  assert.deepEqual(vPriv.wolfPackmates, []);
  assert.notEqual(vPriv.playerId, wolf.id);
});

test('werewolf majority and deterministic tie-break', () => {
  const room = makeRoomWithRoles(['lupo', 'lupo', 'lupo', 'contadino', 'contadino', 'veggente']);
  setPhase(room, 'NOTTE_LUPI', 1000);
  assert.equal(submitNightAction(room, 'p1', { targetIds: ['p4'] }).ok, true);
  assert.equal(submitNightAction(room, 'p2', { targetIds: ['p4'] }).ok, true);
  assert.equal(submitNightAction(room, 'p3', { targetIds: ['p5'] }).ok, true);
  assert.equal(resolveWolfMajority(room, createRng(1)), 'p4');

  // Unauthorized villager cannot vote as wolf
  assert.equal(submitNightAction(room, 'p4', { targetIds: ['p5'] }).ok, false);

  // Tie between p4 and p5 resolves deterministically to one of them
  room.nightActions.wolfVotes = { p1: 'p4', p2: 'p5' };
  const chosen = resolveWolfMajority(room, createRng(7));
  assert.ok(chosen === 'p4' || chosen === 'p5');
});

test('night secrecy: uniform night prompt structure across roles', () => {
  const room = makeRoomWithRoles(['lupo', 'veggente', 'guardia', 'strega', 'cacciatore', 'contadino']);
  setPhase(room, 'NOTTE_VEGGENTE', 1000);
  const seerPrompt = projectPlayerPrivateState(room, 'p2')!.nightPrompt!;
  const farmerPrompt = projectPlayerPrivateState(room, 'p6')!.nightPrompt!;
  assert.equal(seerPrompt.promptTitle, farmerPrompt.promptTitle);
  assert.equal(seerPrompt.targets.length, farmerPrompt.targets.length);
  assert.equal(seerPrompt.selectionMode, farmerPrompt.selectionMode);
  assert.equal(farmerPrompt.isActiveRole, false);
  assert.equal(seerPrompt.isActiveRole, true);
  // Decoy click succeeds silently with zero effect
  assert.equal(submitNightAction(room, 'p6', { targetIds: ['p1'], decoy: true }).ok, true);
  assert.equal(room.nightActions.seerTargetId, null);
});

test('guard protection blocks wolf kill and disallows two consecutive nights', () => {
  const room = makeRoomWithRoles(['lupo', 'veggente', 'guardia', 'contadino', 'contadino', 'contadino']);
  setPhase(room, 'NOTTE_LUPI', 1000);
  submitNightAction(room, 'p1', { targetIds: ['p4'] });
  room.nightActions.wolfTargetId = 'p4';

  setPhase(room, 'NOTTE_GUARDIA', 2000);
  assert.equal(submitNightAction(room, 'p3', { targetIds: ['p4'] }).ok, true);

  resolveNightPhase(room, 3000, createRng(1));
  assert.equal(room.players[3].alive, true);
  assert.equal(room.stats.protectionsSaved, 1);
  assert.equal(room.lastAnnouncements.length, 0);

  // Next night: cannot protect p4 again
  room.dayNumber = 2;
  setPhase(room, 'NOTTE_GUARDIA', 4000);
  assert.equal(submitNightAction(room, 'p3', { targetIds: ['p4'] }).ok, false);
  assert.equal(submitNightAction(room, 'p3', { targetIds: ['p5'] }).ok, true);
});

test('seer discovers werewolf accurately and only privately', () => {
  const room = makeRoomWithRoles(['lupo', 'veggente', 'guardia', 'contadino', 'contadino', 'contadino']);
  setPhase(room, 'NOTTE_VEGGENTE', 1000);
  assert.equal(submitNightAction(room, 'p2', { targetIds: ['p1'] }).ok, true);
  resolveNightPhase(room, 2000, createRng(1));
  assert.equal(projectPlayerPrivateState(room, 'p2')!.seerHistory.length, 1);
  assert.equal(projectPlayerPrivateState(room, 'p2')!.seerHistory[0].isWolf, true);
  assert.equal(projectPlayerPrivateState(room, 'p4')!.seerHistory.length, 0);
});

test('witch heal saves wolf victim and poison kills ignoring guard', () => {
  const room = makeRoomWithRoles(['lupo', 'veggente', 'guardia', 'strega', 'contadino', 'contadino']);
  setPhase(room, 'NOTTE_LUPI', 1000);
  submitNightAction(room, 'p1', { targetIds: ['p5'] });
  room.nightActions.wolfTargetId = 'p5';

  setPhase(room, 'NOTTE_GUARDIA', 1500);
  submitNightAction(room, 'p3', { targetIds: ['p6'] });

  setPhase(room, 'NOTTE_STREGA', 2000);
  const wPrompt = projectPlayerPrivateState(room, 'p4')!.nightPrompt!;
  assert.equal(wPrompt.witchInfo?.doomedPlayerId, 'p5');
  assert.equal(submitNightAction(room, 'p4', { witchHeal: true, witchPoisonTargetId: 'p6' }).ok, true);

  resolveNightPhase(room, 3000, createRng(1));
  assert.equal(room.players[4].alive, true); // p5 saved by witch
  assert.equal(room.players[5].alive, false); // p6 killed by poison despite guard
  assert.equal(room.witchHealUsed, true);
  assert.equal(room.witchPoisonUsed, true);
});

test('day voting tie triggers runoff, second tie eliminates nobody', () => {
  const room = makeRoomWithRoles(['lupo', 'veggente', 'guardia', 'contadino', 'contadino', 'contadino']);
  setPhase(room, 'VOTAZIONE', 1000);
  assert.equal(submitDayVote(room, 'p1', 'p2', true).ok, true);
  assert.equal(submitDayVote(room, 'p3', 'p2', true).ok, true);
  assert.equal(submitDayVote(room, 'p4', 'p1', true).ok, true);
  assert.equal(submitDayVote(room, 'p5', 'p1', true).ok, true);
  // Confirmed vote cannot be overwritten
  assert.equal(submitDayVote(room, 'p1', 'p5', true).ok, false);

  resolveDayVotes(room, 2000);
  assert.equal(room.lastVoteOutcome?.type, 'runoff');
  assert.deepEqual(room.runoffCandidates.sort(), ['p1', 'p2']);

  // Transition into runoff
  setPhase(room, 'RISULTATO_VOTO', 2000);
  advancePhase(room, 3000);
  assert.equal(room.phase, 'BALLOTTAGGIO');
  // Voting someone outside runoff is blocked
  assert.equal(submitDayVote(room, 'p4', 'p5', true).ok, false);
  // Tie again
  assert.equal(submitDayVote(room, 'p4', 'p1', true).ok, true);
  assert.equal(submitDayVote(room, 'p5', 'p2', true).ok, true);
  resolveDayVotes(room, 4000);
  assert.equal(room.lastVoteOutcome?.type, 'no_elimination');
  assert.ok(room.players.every((p) => p.alive));
});

test('hunter revenge shot runs BEFORE checking victory condition', () => {
  // 1 wolf, 1 hunter, 1 villager: if wolf kills villager -> wolves win; if hunter is voted out -> hunter shoots wolf -> village wins!
  const room = makeRoomWithRoles(['lupo', 'cacciatore', 'contadino', 'contadino', 'contadino']);
  room.players[3].alive = false;
  room.players[4].alive = false;
  // Remaining: p1 (lupo), p2 (cacciatore), p3 (contadino) -> 1 wolf vs 2 villagers
  setPhase(room, 'VOTAZIONE', 1000);
  submitDayVote(room, 'p1', 'p2', true);
  submitDayVote(room, 'p3', 'p2', true);
  resolveDayVotes(room, 2000);
  assert.equal(room.players[1].alive, false); // hunter eliminated
  assert.equal(room.pendingHunters.length, 1);

  // Moving through RISULTATO_VOTO -> ELIMINAZIONE -> CACCIATORE (NOT wolf victory yet!)
  setPhase(room, 'RISULTATO_VOTO', 2000);
  advancePhase(room, 2500);
  assert.equal(room.phase, 'ELIMINAZIONE');
  advancePhase(room, 3000);
  assert.equal(room.phase, 'CACCIATORE');
  assert.equal(room.activeHunterId, 'p2');

  // Non-hunter cannot shoot
  assert.equal(submitHunterShot(room, 'p3', 'p1').ok, false);
  // Hunter shoots the last wolf -> Village wins!
  const shot = submitHunterShot(room, 'p2', 'p1', 3500);
  assert.equal(shot.ok, true);
  assert.equal(room.phase, 'FINALE');
  assert.equal(room.winner, 'villaggio');
});

test('win condition for wolves and village, and restart preserves players', () => {
  const room = makeRoomWithRoles(['lupo', 'contadino', 'contadino', 'veggente', 'guardia']);
  assert.equal(checkWinCondition(room), null);
  room.players[1].alive = false;
  room.players[2].alive = false;
  room.players[3].alive = false;
  // Remaining: 1 wolf, 1 guard -> wolves win!
  assert.equal(checkWinCondition(room), 'lupi');

  // Village win check
  room.players[1].alive = true;
  room.players[0].alive = false;
  assert.equal(checkWinCondition(room), 'villaggio');

  // Rematch preserves players & clears roles
  restartSameRoom(room, 5000);
  assert.equal(room.phase, 'LOBBY');
  assert.equal(room.players.length, 5);
  assert.ok(room.players.every((p) => p.alive && p.role === null && !p.ready));
});
