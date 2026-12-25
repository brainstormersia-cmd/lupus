import { GoogleGenAI } from '@google/genai';
import type { NarrationPayload, RoomState } from '../src/shared/types';

let textAi: GoogleGenAI | null = null;
let audioAi: GoogleGenAI | null = null;

function getApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key || key === 'MY_GEMINI_API_KEY') return null;
  return key;
}

export function isGeminiConfigured(): boolean {
  return Boolean(getApiKey());
}

function getTextClient(): GoogleGenAI | null {
  const key = getApiKey();
  if (!key) return null;
  if (!textAi) {
    textAi = new GoogleGenAI({
      apiKey: key,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return textAi;
}

function getAudioClient(): GoogleGenAI | null {
  const key = getApiKey();
  if (!key) return null;
  if (!audioAi) {
    audioAi = new GoogleGenAI({
      apiKey: key,
      apiVersion: 'v1beta',
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });
  }
  return audioAi;
}

// Track recently generated fallback index to avoid repeating lines back-to-back
let lineCursor = 0;
function pick<T>(items: T[]): T {
  const item = items[lineCursor % items.length];
  lineCursor += 1;
  return item;
}

// Strictly derives ONLY authorized public facts (never roles of living players, never night actions!)
export function buildPublicNarrationSeed(room: RoomState): { text: string; mood: NarrationPayload['mood']; promptFact: string } {
  const day = room.dayNumber;
  switch (room.phase) {
    case 'LOBBY':
      return {
        text: 'Le lanterne del borgo si accendono. Scansionate il codice sulla TV col telefono, scegliete il nome e premete «Pronto».',
        mood: 'mystery',
        promptFact: 'Lobby aperta: invita i giocatori a entrare scansionando il QR sulla TV e a premere Pronto.',
      };
    case 'ASSEGNAZIONE':
      return {
        text: 'I ruoli segreti sono stati distribuiti. Toccate la carta sul vostro telefono per scoprire chi siete, poi copritela.',
        mood: 'mystery',
        promptFact: 'Ruoli distribuiti: invita tutti a girare la propria carta in segreto sul telefono per leggere cosa fa il proprio ruolo e poi coprirla.',
      };
    case 'INTRODUZIONE':
      return {
        text: 'La veglia comincia tra poco. Di giorno si discute e si vota; di notte nessuno chiude gli occhi: guardate il telefono e agite solo se vi dice «È il tuo turno».',
        mood: 'mystery',
        promptFact: `Inizia la partita con ${room.players.length} giocatori. Spiega in 2 frasi chiare: di giorno si discute e si vota; di notte si guarda solo il telefono e agisce solo chi legge È il tuo turno.`,
      };
    case 'NOTTE_INTRO': {
      const announce = room.settings.audio.announceNightTurns !== false;
      const text = announce
        ? `Cala la notte ${day} sul villaggio. Tutti in silenzio e sguardo basso sul telefono: ora chiamerò i ruoli uno alla volta.`
        : `Cala la notte ${day} sul villaggio. Tenete lo sguardo sul telefono: agisce soltanto chi vede comparire «È il tuo turno».`;
      return {
        text,
        mood: 'night',
        promptFact: 'NOTTE_GENERICA',
      };
    }
    case 'NOTTE_CUPIDO':
    case 'NOTTE_LUPI':
    case 'NOTTE_VEGGENTE':
    case 'NOTTE_GUARDIA':
    case 'NOTTE_STREGA':
    case 'NOTTE_MEDIUM':
    case 'NOTTE_MITOMANE': {
      const announce = room.settings.audio.announceNightTurns !== false;
      if (!announce) {
        const ambient = [
          'La notte continua in silenzio. Se il telefono dice «È il tuo turno», scegliete e confermate; altrimenti attendete l’alba.',
          'Nessuno parli ad alta voce. Controllate il vostro schermo: se non vi chiede un’azione, restate fermi fino al mattino.',
          'Le strade del borgo tacciono. Potete anche toccare nomi a caso sullo schermo per non far capire se state agendo.',
          'Una lanterna oscilla piano nel vento. Solo chi legge «È il tuo turno» sul telefono sta compiendo la propria scelta.',
        ];
        return {
          text: pick(ambient),
          mood: 'night',
          promptFact: 'NOTTE_GENERICA',
        };
      }
      const turnLines: Record<string, string> = {
        NOTTE_CUPIDO:
          'Si sveglia Cupido. Scegli sul telefono due giocatori da far innamorare e premi Conferma. Gli altri restino fermi e in silenzio.',
        NOTTE_LUPI:
          'Si svegliano i Lupi Mannari. Scegliete insieme sul telefono la vittima di stanotte e premete Conferma. Il resto del villaggio taccia.',
        NOTTE_VEGGENTE:
          'Si sveglia il Veggente. Scegli un giocatore sul telefono per scoprire se è un lupo e premi Conferma. Gli altri non alzino lo sguardo.',
        NOTTE_GUARDIA:
          'Si sveglia la Guardia del Corpo. Scegli chi proteggere stanotte dall’attacco dei lupi e premi Conferma. Non puoi ripetere lo stesso nome.',
        NOTTE_STREGA:
          'Si sveglia la Strega. Guarda sul telefono la vittima dei lupi e decidi se usare la pozione di guarigione o quella letale.',
        NOTTE_MEDIUM:
          'Si sveglia il Medium. Controlla sul tuo telefono se l’ultimo giocatore eliminato dal voto era un Lupo Mannaro.',
        NOTTE_MITOMANE:
          'Si sveglia il Mitomane. Scegli un giocatore sul telefono: se è un Lupo o il Veggente, ne assumerai il ruolo in segreto.',
      };
      return {
        text: turnLines[room.phase] ?? 'La notte prosegue in silenzio. Controllate il vostro telefono.',
        mood: 'night',
        promptFact: 'NOTTE_GENERICA', // Scripted so turn callouts fire instantly & reuse cached TTS
      };
    }
    case 'ALBA': {
      if (room.lastAnnouncements.length === 0) {
        const lines = [
          'Spunta l’alba: questa notte nessuno è stato eliminato. Guardate la TV, tra poco inizierà la discussione in piazza.',
          'Il sole squarcia la nebbia e siete tutti salvi. Preparatevi a parlare e cercare i lupi tra voi.',
        ];
        return {
          text: pick(lines),
          mood: 'dawn',
          promptFact: `Alba del giorno ${day}. Nessuna eliminazione questa notte. Annuncia che ora si passerà alla discussione.`,
        };
      }
      const names = room.lastAnnouncements.map((a) => a.playerName).join(' e ');
      const fallback =
        room.lastAnnouncements.length === 1
          ? `Le campane suonano all’alba: ${names} è stato eliminato questa notte. Da ora diventa spettro e non può più parlare né votare.`
          : `Un’alba pesante sul borgo: ${names} non rispondono più all’appello. Da ora diventano spettri.`;
      return {
        text: fallback,
        mood: 'elimination',
        promptFact: `Alba del giorno ${day}. Giocatori eliminati pubblicamente: ${names}. Non inventare cause né ruoli. Ricorda che chi è eliminato diventa spettro.`,
      };
    }
    case 'CACCIATORE':
      return {
        text: 'Prima di lasciare il gioco, il Cacciatore ha un ultimo colpo. Se tocca a te, scegli un giocatore vivo sul telefono e premi «Scocca il colpo».',
        mood: 'tension',
        promptFact: 'Il Cacciatore è stato eliminato e ora deve scegliere sul telefono un altro giocatore vivo da eliminare prima di proseguire.',
      };
    case 'DISCUSSIONE': {
      const alive = room.players.filter((p) => p.alive).length;
      const lines = [
        `Inizia la discussione del giorno ${day}. Parlate liberamente tra voi (${alive} vivi) per capire chi sono i lupi: al termine si voterà in segreto.`,
        'La parola torna in piazza. Fatevi domande, difendetevi e decidete chi sospettare prima che scada la clessidra.',
      ];
      return {
        text: pick(lines),
        mood: 'dawn',
        promptFact: `Inizia la discussione del giorno ${day} con ${alive} giocatori vivi. Invita tutti a parlare nella stanza per trovare i lupi prima del voto segreto.`,
      };
    }
    case 'VOTAZIONE':
      return {
        text: 'Tempo scaduto: ora si vota in segreto. Prendete il telefono, scegliete chi accusare (o astenetevi) e premete «Conferma voto».',
        mood: 'tension',
        promptFact: `Si apre la votazione segreta del giorno ${day}. Dì chiaramente di scegliere un sospetto o astenersi sul telefono e premere Conferma voto.`,
      };
    case 'RISULTATO_VOTO': {
      const out = room.lastVoteOutcome;
      if (out?.type === 'runoff') {
        const tiedNames = out.tiedIds
          .map((id) => room.players.find((p) => p.id === id)?.name)
          .filter(Boolean)
          .join(' e ');
        return {
          text: `Parità al voto tra ${tiedNames}! Guardate la TV: si apre subito un ballottaggio per votare solo tra loro.`,
          mood: 'tension',
          promptFact: `Parità al voto tra ${tiedNames}: spiega che ci sarà subito un ballottaggio solo tra questi nomi.`,
        };
      }
      if (out?.type === 'eliminated') {
        const target = room.players.find((p) => p.id === out.eliminatedId);
        return {
          text: `I voti sono stati contati sulla TV. Il villaggio ha scelto di eliminare ${target?.name ?? 'un sospetto'}.`,
          mood: 'elimination',
          promptFact: `Il voto ha eliminato ${target?.name ?? 'un giocatore'}. Annuncia il risultato con chiarezza.`,
        };
      }
      return {
        text: 'I voti non bastano per una decisione. Oggi nessuno viene eliminato e tra poco tornerà la notte.',
        mood: 'mystery',
        promptFact: 'Nessun giocatore eliminato dalla votazione. Tra poco scende la notte.',
      };
    }
    case 'BALLOTTAGGIO':
      return {
        text: 'Ballottaggio aperto! Sul telefono scegliete solo uno dei nomi in parità (o astenetevi) e confermate il voto.',
        mood: 'tension',
        promptFact: 'Si apre il ballottaggio finale. Invita a votare sul telefono tra i nomi in parità e confermare.',
      };
    case 'RISULTATO_BALLOTTAGGIO': {
      const out = room.lastVoteOutcome;
      if (out?.type === 'eliminated') {
        const target = room.players.find((p) => p.id === out.eliminatedId);
        return {
          text: `Il ballottaggio ha deciso: ${target?.name ?? 'il condannato'} viene eliminato dal villaggio.`,
          mood: 'elimination',
          promptFact: `Ballottaggio concluso: eliminato ${target?.name ?? 'un giocatore'}.`,
        };
      }
      return {
        text: 'Nuova parità al ballottaggio: stasera nessuno viene eliminato. Preparatevi per la prossima notte.',
        mood: 'mystery',
        promptFact: 'Seconda parità al ballottaggio: nessuna eliminazione, poi inizia la notte.',
      };
    }
    case 'ELIMINAZIONE': {
      const names = room.lastAnnouncements.map((a) => a.playerName).join(' e ');
      return {
        text: names
          ? `${names} lascia la piazza e diventa spettro. Tra poco scenderà di nuovo la notte sul villaggio.`
          : 'La piazza trattiene il fiato: tra poco scenderà di nuovo la notte.',
        mood: 'elimination',
        promptFact: `Eliminazione pubblica completata: ${names || 'nessuno'}. Annuncia che tra poco cala la notte.`,
      };
    }
    case 'FINALE': {
      if (room.winner === 'villaggio') {
        return {
          text: 'Tutti i lupi sono stati scoperti: il villaggio ha vinto! Guardate la TV per scoprire il ruolo segreto di ogni giocatore.',
          mood: 'victory',
          promptFact: 'Vittoria finale del villaggio. Invita a guardare la TV per il riepilogo di tutti i ruoli.',
        };
      }
      if (room.winner === 'innamorati') {
        return {
          text: 'Solo i due Innamorati restano in vita e vincono la partita! Guardate la TV per scoprire tutti i ruoli.',
          mood: 'victory',
          promptFact: 'Vittoria finale degli Innamorati. Invita a guardare la TV per il riepilogo di tutti i ruoli.',
        };
      }
      return {
        text: 'Il branco ha sopraffatto il borgo: vincono i Lupi Mannari! Guardate la TV per scoprire il ruolo segreto di tutti.',
        mood: 'defeat',
        promptFact: 'Vittoria finale dei Lupi Mannari. Invita a guardare la TV per il riepilogo di tutti i ruoli.',
      };
    }
    default:
      return {
        text: 'La veglia continua nel silenzio. Restate attenti alle indicazioni sul telefono e sulla TV.',
        mood: 'mystery',
        promptFact: 'NOTTE_GENERICA',
      };
  }
}

export async function generateDynamicNarration(
  room: RoomState,
  seedText: string,
  promptFact: string
): Promise<{ text: string; aiGenerated: boolean }> {
  if (!room.settings.audio.aiNarratorEnabled || promptFact === 'NOTTE_GENERICA') {
    return { text: seedText, aiGenerated: false };
  }
  const client = getTextClient();
  if (!client) return { text: seedText, aiGenerated: false };

  try {
    const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), 3500));
    const call = client.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'Sei il narratore di un gioco da tavolo ispirato a Lupus in Tabula, adatto anche alle famiglie. Scrivi in italiano naturale, chiaro e concreto. Usa massimo 2 frasi brevi: nella prima crea un po’ di atmosfera medievale, nella seconda spiega SEMPRE in modo diretto cosa devono fare i giocatori adesso (guardare la TV, girare la carta, votare sul telefono, ecc.). Non usare mai violenza grafica, non inventare morti, ruoli o eventi non presenti nei fatti forniti. Niente virgolette o note.',
      input: `Evento pubblico autorizzato: ${promptFact}`,
      generation_config: { thinking_level: 'minimal' },
      store: false,
    });

    const interaction = await Promise.race([call, timeout]);
    const text = interaction && 'output_text' in interaction ? interaction.output_text?.trim() : '';
    if (text && text.length >= 15 && text.length <= 360) {
      return { text, aiGenerated: true };
    }
  } catch {
    // Graceful fallback to rich scripted Italian narration
  }
  return { text: seedText, aiGenerated: false };
}

// Simple in-memory TTS cache & in-flight deduplication to avoid redundant API calls
const ttsCache = new Map<string, string>();
const inFlightTts = new Map<string, Promise<{ audioBase64: string; mimeType: string } | null>>();

export function isNarrationTtsCached(text: string): boolean {
  const clean = text.trim();
  return ttsCache.has(clean) || inFlightTts.has(clean);
}

export async function synthesizeNarrationWav(text: string): Promise<{ audioBase64: string; mimeType: string } | null> {
  const clean = text.trim();
  if (!clean || clean.length > 420) return null;
  if (ttsCache.has(clean)) {
    return { audioBase64: ttsCache.get(clean)!, mimeType: 'audio/wav' };
  }
  const existing = inFlightTts.get(clean);
  if (existing) return existing;

  const client = getAudioClient();
  if (!client) return null;

  const task = (async (): Promise<{ audioBase64: string; mimeType: string } | null> => {
    try {
      const timeout = new Promise<null>((resolve) =>
        setTimeout(() => {
          console.warn('[TTS] Gemini synthesis timed out after 12s');
          resolve(null);
        }, 12000)
      );
      const call = client.interactions.create({
        model: 'gemini-3.8-flash-lite-tts',
        input: [
          {
            type: 'text',
            text: clean,
            annotations: [
              {
                type: 'speech_metadata',
                style: 'Voce profonda, teatrale, misteriosa e calma di un narratore di fiabe gotiche in italiano',
              },
            ],
          },
        ],
        response_format: { type: 'audio' },
        generation_config: {
          speech_config: [
            {
              language: 'it-IT',
              voice: 'Charon',
            },
          ],
        },
        store: false,
      });

      const interaction = await Promise.race([call, timeout]);
      const data = interaction && 'output_audio' in interaction ? interaction.output_audio?.data : undefined;
      if (data) {
        if (ttsCache.size > 40) {
          const firstKey = ttsCache.keys().next().value;
          if (firstKey) ttsCache.delete(firstKey);
        }
        ttsCache.set(clean, data);
        return { audioBase64: data, mimeType: 'audio/wav' };
      }
      console.warn('[TTS] Gemini returned no audio data');
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn('[TTS] Gemini synthesis failed:', msg);
    }
    return null;
  })();

  inFlightTts.set(clean, task);
  try {
    return await task;
  } finally {
    inFlightTts.delete(clean);
  }
}
