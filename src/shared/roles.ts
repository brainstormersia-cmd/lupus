import type { FactionId, RoleComposition, RoleId } from './types';

export interface RoleDefinition {
  id: RoleId;
  name: string;
  shortName: string;
  faction: FactionId;
  advanced: boolean;
  summary: string;
  whenActs: string;
  ability: string;
  winCondition: string;
  accentHex: string;
  imageUrl?: string;
}

export const ROLE_ORDER: RoleId[] = [
  'lupo',
  'veggente',
  'guardia',
  'strega',
  'cacciatore',
  'contadino',
  'medium',
  'cupido',
  'indemoniato',
  'mitomane',
  'massone',
];

export const CORE_ROLES: RoleId[] = [
  'lupo',
  'veggente',
  'guardia',
  'strega',
  'cacciatore',
  'contadino',
];

export const ADVANCED_ROLES: RoleId[] = [
  'medium',
  'cupido',
  'indemoniato',
  'mitomane',
  'massone',
];

export const ROLE_DEFINITIONS: Record<RoleId, RoleDefinition> = {
  lupo: {
    id: 'lupo',
    name: 'Lupo Mannaro',
    shortName: 'Lupo',
    faction: 'lupi',
    advanced: false,
    summary: 'Predatore nascosto tra le case del villaggio.',
    whenActs: 'Ogni notte (insieme agli altri lupi)',
    ability: 'Sceglie in segreto insieme al branco una vittima da eliminare. Vede i compagni lupi negli appunti segreti.',
    winCondition: 'Raggiungere o superare il numero degli altri giocatori vivi.',
    accentHex: '#9d2c36',
    imageUrl: '/assets/lupus/role-lupo.webp',
  },
  veggente: {
    id: 'veggente',
    name: 'Veggente',
    shortName: 'Veggente',
    faction: 'villaggio',
    advanced: false,
    summary: 'Custode degli astri e degli sguardi nascosti.',
    whenActs: 'Ogni notte (1 giocatore vivo)',
    ability: 'Scruta un giocatore vivo diverso da sé e scopre in segreto se è un Lupo Mannaro. L’esito resta negli appunti segreti.',
    winCondition: 'Eliminare tutti i lupi mannari dal villaggio.',
    accentHex: '#4f9fd6',
    imageUrl: '/assets/lupus/role-veggente.webp',
  },
  guardia: {
    id: 'guardia',
    name: 'Guardia del Corpo',
    shortName: 'Guardia',
    faction: 'villaggio',
    advanced: false,
    summary: 'Scudo vigile tra la piazza e il bosco oscuro.',
    whenActs: 'Ogni notte (1 giocatore vivo)',
    ability: 'Protegge un giocatore dall’attacco dei lupi. Non può scegliere lo stesso nome per due notti consecutive.',
    winCondition: 'Eliminare tutti i lupi mannari dal villaggio.',
    accentHex: '#c9a24b',
    imageUrl: '/assets/lupus/role-guardia.webp',
  },
  strega: {
    id: 'strega',
    name: 'Strega',
    shortName: 'Strega',
    faction: 'villaggio',
    advanced: false,
    summary: 'Alchimista delle erbe, arbitro di vita e rovina.',
    whenActs: 'Ogni notte, finché ha pozioni',
    ability: 'Ha una pozione di guarigione (salva la vittima dei lupi) e una letale (elimina un altro giocatore), ciascuna utilizzabile una sola volta.',
    winCondition: 'Eliminare tutti i lupi mannari dal villaggio.',
    accentHex: '#63a86b',
    imageUrl: '/assets/lupus/role-strega.webp',
  },
  cacciatore: {
    id: 'cacciatore',
    name: 'Cacciatore',
    shortName: 'Cacciatore',
    faction: 'villaggio',
    advanced: false,
    summary: 'Balestra pronta, ultima giustizia prima del silenzio.',
    whenActs: 'Solo quando vieni eliminato',
    ability: 'Quando viene eliminato di notte o dal voto di giorno, sceglie sul telefono un altro giocatore vivo da portare via con sé.',
    winCondition: 'Eliminare tutti i lupi mannari dal villaggio.',
    accentHex: '#b37444',
    imageUrl: '/assets/lupus/role-cacciatore.webp',
  },
  contadino: {
    id: 'contadino',
    name: 'Contadino',
    shortName: 'Contadino',
    faction: 'villaggio',
    advanced: false,
    summary: 'Voce e coraggio del borgo sotto assedio.',
    whenActs: 'Solo di giorno (discussione e voto)',
    ability: 'Nessun potere notturno. Di notte attendi l’alba; di giorno osserva, discuti in piazza e smaschera i lupi attraverso il voto.',
    winCondition: 'Eliminare tutti i lupi mannari dal villaggio.',
    accentHex: '#a59a84',
    imageUrl: '/assets/lupus/role-contadino.webp',
  },
  medium: {
    id: 'medium',
    name: 'Medium',
    shortName: 'Medium',
    faction: 'villaggio',
    advanced: true,
    summary: 'Ascolta l’eco dei caduti nella nebbia.',
    whenActs: 'Dalla seconda notte',
    ability: 'Scopre in segreto se l’ultimo giocatore eliminato dal voto della piazza era un Lupo Mannaro.',
    winCondition: 'Eliminare tutti i lupi mannari dal villaggio.',
    accentHex: '#8d82c6',
    imageUrl: '/assets/lupus/role-medium.webp',
  },
  cupido: {
    id: 'cupido',
    name: 'Cupido',
    shortName: 'Cupido',
    faction: 'villaggio',
    advanced: true,
    summary: 'Lega due destini con un filo indissolubile.',
    whenActs: 'Solo la prima notte',
    ability: 'Sceglie due giocatori che diventano Innamorati. Se uno dei due cade, anche l’altro lo segue.',
    winCondition: 'Eliminare i lupi (oppure sopravvivere insieme se gli innamorati restano gli ultimi due).',
    accentHex: '#c86478',
    imageUrl: '/assets/lupus/role-cupido.webp',
  },
  indemoniato: {
    id: 'indemoniato',
    name: 'Indemoniato',
    shortName: 'Indemoniato',
    faction: 'lupi',
    advanced: true,
    summary: 'Umano devoto al branco nell’ombra.',
    whenActs: 'Solo di giorno (gioca per i lupi)',
    ability: 'Nessun potere notturno: appare innocente al Veggente, ma trama di giorno per confondere il villaggio e aiutare il branco.',
    winCondition: 'Vince esclusivamente con la fazione dei lupi mannari.',
    accentHex: '#8f3f4a',
    imageUrl: '/assets/lupus/role-indemoniato.webp',
  },
  mitomane: {
    id: 'mitomane',
    name: 'Mitomane',
    shortName: 'Mitomane',
    faction: 'villaggio',
    advanced: true,
    summary: 'Specchio inquieto delle altrui nature.',
    whenActs: 'Solo la seconda notte',
    ability: 'Sceglie un giocatore: se è Lupo Mannaro o Veggente, ne copia segretamente il ruolo per il resto della partita.',
    winCondition: 'Secondo la fazione del ruolo assunto.',
    accentHex: '#7d9ab0',
    imageUrl: '/assets/lupus/role-mitomane.webp',
  },
  massone: {
    id: 'massone',
    name: 'Massone',
    shortName: 'Massone',
    faction: 'villaggio',
    advanced: true,
    summary: 'Fratello giurato della loggia segreta.',
    whenActs: 'Nessuna azione notturna',
    ability: 'Conosce fin dall’inizio l’identità dell’altro Massone negli appunti segreti, così potete fidarvi l’uno dell’altro.',
    winCondition: 'Eliminare tutti i lupi mannari dal villaggio.',
    accentHex: '#9c8b5e',
    imageUrl: '/assets/lupus/role-massone.webp',
  },
};

export const LOGO_IMAGE = '/assets/lupus/logo.webp';
export const CARD_BACK_IMAGE = '/assets/lupus/card-back.webp';
export const VILLAGE_NIGHT_IMAGE = '/assets/lupus/village-night.webp';
export const VILLAGE_DAY_IMAGE = '/assets/lupus/village-day.webp';
export const VILLAGE_SQUARE_IMAGE = '/assets/lupus/village-square.webp';

// Transparent RGBA medieval UI sprite kit
export const UI_WOOD_PLATE = '/assets/lupus/ui-wood-plate.webp';
export const UI_SLATE_BANNER = '/assets/lupus/ui-slate-banner.webp';
export const UI_PARCHMENT_FRAME = '/assets/lupus/ui-parchment-frame.webp';
export const UI_RING_FRAME = '/assets/lupus/ui-ring-frame.webp';
export const UI_WAX_SEAL = '/assets/lupus/ui-wax-seal.webp';
export const UI_HOURGLASS = '/assets/lupus/ui-hourglass.webp';
export const UI_RUNE_BURST = '/assets/lupus/ui-rune-burst.webp';
export const UI_WAX_BANNER = '/assets/lupus/ui-wax-banner.webp';

export interface AvatarOption {
  id: string;
  label: string;
  color: string;
  ring: string;
  motif:
    | 'lantern'
    | 'raven'
    | 'owl'
    | 'chalice'
    | 'shield'
    | 'dagger'
    | 'key'
    | 'candle'
    | 'moon'
    | 'oak'
    | 'crown'
    | 'scroll'
    | 'compass'
    | 'bell'
    | 'feather'
    | 'rose';
}

export const AVATAR_OPTIONS: AvatarOption[] = [
  { id: 'lanterna', label: 'Lanterna', color: '#2b2418', ring: '#d8a54a', motif: 'lantern' },
  { id: 'corvo', label: 'Corvo', color: '#17212b', ring: '#8ca3b5', motif: 'raven' },
  { id: 'civetta', label: 'Civetta', color: '#241e2e', ring: '#b89f78', motif: 'owl' },
  { id: 'calice', label: 'Calice', color: '#2d181e', ring: '#c66872', motif: 'chalice' },
  { id: 'scudo', label: 'Scudo', color: '#1b2628', ring: '#80b0a5', motif: 'shield' },
  { id: 'pugnale', label: 'Pugnale', color: '#242020', ring: '#b8bec2', motif: 'dagger' },
  { id: 'chiave', label: 'Chiave', color: '#2b2316', ring: '#c9a24b', motif: 'key' },
  { id: 'candela', label: 'Candela', color: '#2f2014', ring: '#e09d55', motif: 'candle' },
  { id: 'luna', label: 'Luna', color: '#111f2b', ring: '#b7c9db', motif: 'moon' },
  { id: 'quercia', label: 'Quercia', color: '#1c261d', ring: '#7fa176', motif: 'oak' },
  { id: 'corona', label: 'Corona', color: '#292115', ring: '#e0be72', motif: 'crown' },
  { id: 'pergamena', label: 'Pergamena', color: '#29231b', ring: '#d5c199', motif: 'scroll' },
  { id: 'bussola', label: 'Bussola', color: '#1a242c', ring: '#7ea2bf', motif: 'compass' },
  { id: 'campana', label: 'Campana', color: '#272019', ring: '#c9935a', motif: 'bell' },
  { id: 'piuma', label: 'Piuma', color: '#202029', ring: '#b0a6cf', motif: 'feather' },
  { id: 'rosa', label: 'Rosa', color: '#2c171b', ring: '#c45b68', motif: 'rose' },
];

export function emptyComposition(): RoleComposition {
  return {
    lupo: 0,
    veggente: 0,
    guardia: 0,
    strega: 0,
    cacciatore: 0,
    contadino: 0,
    medium: 0,
    cupido: 0,
    indemoniato: 0,
    mitomane: 0,
    massone: 0,
  };
}

export function getRecommendedComposition(playerCount: number): RoleComposition {
  const n = Math.max(5, Math.min(20, Math.floor(playerCount)));
  const comp = emptyComposition();

  if (n === 5) {
    comp.lupo = 1;
    comp.veggente = 1;
    comp.contadino = 3;
    return comp;
  }
  if (n === 6) {
    comp.lupo = 1;
    comp.veggente = 1;
    comp.guardia = 1;
    comp.contadino = 3;
    return comp;
  }
  if (n === 7) {
    comp.lupo = 2;
    comp.veggente = 1;
    comp.contadino = 4;
    return comp;
  }
  if (n === 8) {
    comp.lupo = 2;
    comp.veggente = 1;
    comp.guardia = 1;
    comp.contadino = 4;
    return comp;
  }
  if (n === 9) {
    comp.lupo = 2;
    comp.veggente = 1;
    comp.guardia = 1;
    comp.cacciatore = 1;
    comp.contadino = 4;
    return comp;
  }
  if (n === 10) {
    comp.lupo = 2;
    comp.veggente = 1;
    comp.guardia = 1;
    comp.strega = 1;
    comp.cacciatore = 1;
    comp.contadino = 4;
    return comp;
  }

  // 11..20 progressive balanced presets
  const wolves = n >= 18 ? 4 : n >= 13 ? 3 : 2;
  comp.lupo = wolves;
  comp.veggente = 1;
  comp.guardia = 1;
  comp.strega = 1;
  comp.cacciatore = 1;
  if (n >= 12) comp.medium = 1;
  if (n >= 14) comp.indemoniato = 1;
  if (n >= 16) comp.massone = 2;
  if (n >= 19) comp.cupido = 1;

  const assigned = Object.values(comp).reduce((a, b) => a + b, 0);
  comp.contadino = Math.max(0, n - assigned);
  return comp;
}

export function compositionTotal(comp: RoleComposition): number {
  return Object.values(comp).reduce((sum, count) => sum + Math.max(0, Math.floor(count || 0)), 0);
}

const ROLE_PLURALS: Record<RoleId, string> = {
  lupo: 'Lupi',
  veggente: 'Veggenti',
  guardia: 'Guardie',
  strega: 'Streghe',
  cacciatore: 'Cacciatori',
  contadino: 'Contadini',
  medium: 'Medium',
  cupido: 'Cupidi',
  indemoniato: 'Indemoniati',
  mitomane: 'Mitomani',
  massone: 'Massoni',
};

export function formatRoleCount(roleId: RoleId, count: number): string {
  const label = count === 1 ? ROLE_DEFINITIONS[roleId].shortName : ROLE_PLURALS[roleId];
  return `${count} ${label}`;
}

export function validateComposition(comp: RoleComposition, playerCount: number): { valid: boolean; error: string | null } {
  if (playerCount < 5) {
    return { valid: false, error: 'Servono almeno 5 giocatori per iniziare la partita.' };
  }
  if (playerCount > 20) {
    return { valid: false, error: 'Il numero massimo è 20 giocatori.' };
  }
  const total = compositionTotal(comp);
  if (total !== playerCount) {
    return { valid: false, error: `I ruoli assegnati (${total}) devono corrispondere ai giocatori (${playerCount}).` };
  }
  if (comp.lupo < 1) {
    return { valid: false, error: 'Deve esserci almeno un Lupo Mannaro.' };
  }
  const nonWolves = total - comp.lupo;
  if (comp.lupo >= nonWolves) {
    return { valid: false, error: 'I lupi devono essere in inferiorità numerica all’inizio.' };
  }
  if (comp.massone === 1) {
    return { valid: false, error: 'I Massoni vanno attivati in coppia (0 o 2).' };
  }
  return { valid: true, error: null };
}
