import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import QRCode from 'qrcode';
import { WebSocketServer } from 'ws';
import { RoomManager } from './server/roomManager';
import { isGeminiConfigured, isNarrationTtsCached, synthesizeNarrationWav } from './server/narrator';
import type { HostCommand } from './src/shared/types';

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === 'production';

function resolveBaseUrl(req: express.Request): string {
  const configured = process.env.APP_URL?.trim();
  if (configured && configured.startsWith('http') && !configured.includes('MY_APP_URL')) {
    return configured.replace(/\/+$/, '');
  }
  const forwardedProto = (req.headers['x-forwarded-proto'] as string | undefined)?.split(',')[0]?.trim();
  const proto = forwardedProto || req.protocol || 'http';
  const host = (req.headers['x-forwarded-host'] as string | undefined)?.split(',')[0]?.trim() || req.get('host') || `localhost:${PORT}`;
  return `${proto}://${host}`;
}

async function main() {
  const app = express();
  app.set('trust proxy', true);
  app.use(express.json({ limit: '128kb' }));

  const rooms = new RoomManager();

  // Health & narrator status (never exposes keys)
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/narrator/status', (_req, res) => {
    res.json({ aiConfigured: isGeminiConfigured() });
  });

  // Create a new game room
  app.post('/api/rooms', (req, res) => {
    const { code, hostToken } = rooms.createRoom();
    const baseUrl = resolveBaseUrl(req);
    res.status(201).json({
      code,
      hostToken,
      joinUrl: `${baseUrl}/join/${code}`,
      tvUrl: `${baseUrl}/tv/${code}`,
    });
  });

  // Safe public lobby metadata for joining players
  app.get('/api/rooms/:code/info', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().slice(0, 8);
    const info = rooms.getPublicLobbyInfo(code);
    if (!info) {
      res.status(404).json({ error: 'Stanza non trovata.' });
      return;
    }
    res.json(info);
  });

  // Real scannable QR code PNG for joining a room from any phone
  app.get('/api/rooms/:code/qr', async (req, res) => {
    const code = String(req.params.code || '').toUpperCase().slice(0, 8);
    const room = rooms.getRoom(code);
    if (!room) {
      res.status(404).json({ error: 'Stanza non trovata.' });
      return;
    }
    const baseUrl = resolveBaseUrl(req);
    const joinUrl = `${baseUrl}/join/${code}`;
    try {
      const png = await QRCode.toBuffer(joinUrl, {
        type: 'png',
        width: 360,
        margin: 2,
        color: {
          dark: '#14191d',
          light: '#efe5cc',
        },
        errorCorrectionLevel: 'M',
      });
      res.setHeader('Content-Type', 'image/png');
      res.setHeader('Cache-Control', 'no-store');
      res.send(png);
    } catch {
      res.status(500).json({ error: 'Impossibile generare il codice QR.' });
    }
  });

  // Join a room with unique name & avatar
  app.post('/api/rooms/:code/join', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().slice(0, 8);
    const { name, avatarId } = req.body ?? {};
    if (typeof name !== 'string') {
      res.status(400).json({ error: 'Nome non valido.' });
      return;
    }
    const result = rooms.joinPlayer(code, name, typeof avatarId === 'string' ? avatarId : 'lanterna');
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.status(201).json(result);
  });

  // Rejoin an existing seat after closing the tab or switching phone browser using 4-digit PIN
  const rejoinRate = new Map<string, { count: number; resetAt: number }>();
  app.post('/api/rooms/:code/rejoin', (req, res) => {
    const code = String(req.params.code || '').toUpperCase().slice(0, 8);
    const key = `${req.ip || 'ip'}:${code}`;
    const now = Date.now();
    const bucket = rejoinRate.get(key);
    if (bucket && now < bucket.resetAt && bucket.count >= 10) {
      res.status(429).json({ error: 'Troppi tentativi ravvicinati. Attendi qualche secondo.' });
      return;
    }
    if (!bucket || now >= bucket.resetAt) {
      rejoinRate.set(key, { count: 1, resetAt: now + 30_000 });
    } else {
      bucket.count += 1;
    }

    const { name, pin } = req.body ?? {};
    if (typeof name !== 'string' || typeof pin !== 'string') {
      res.status(400).json({ error: 'Dati di rientro non validi.' });
      return;
    }
    const result = rooms.rejoinPlayer(code, name, pin);
    if (!result.ok) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  });

  // Server-side optional TTS for public narration text only
  const ttsRate = new Map<string, number>();
  app.post('/api/narrator/tts', async (req, res) => {
    const { code, text } = req.body ?? {};
    if (typeof code !== 'string' || typeof text !== 'string') {
      res.status(400).json({ error: 'Parametri non validi.' });
      return;
    }
    const upper = code.toUpperCase();
    if (!rooms.isAllowedNarrationText(upper, text)) {
      res.status(403).json({ error: 'Testo non autorizzato per la sintesi vocale.' });
      return;
    }
    if (!isGeminiConfigured()) {
      res.json({ available: false });
      return;
    }
    if (!isNarrationTtsCached(text)) {
      const now = Date.now();
      const last = ttsRate.get(upper) ?? 0;
      if (now - last < 450) {
        res.status(429).json({ error: 'Troppi richieste vocali ravvicinate.' });
        return;
      }
      ttsRate.set(upper, now);
    }

    const wav = await synthesizeNarrationWav(text);
    if (!wav) {
      res.json({ available: false });
      return;
    }
    res.json({ available: true, audioBase64: wav.audioBase64, mimeType: wav.mimeType });
  });

  const server = http.createServer(app);

  // Authoritative WebSocket Server on the same port 3000
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    let client: ReturnType<RoomManager['registerSocket']> = null;
    let alive = true;

    ws.on('pong', () => {
      alive = true;
    });

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        const type = msg.type;

        if (type === 'ping') {
          if (ws.readyState === ws.OPEN) ws.send(JSON.stringify({ type: 'pong', serverNow: Date.now() }));
          return;
        }

        if (type === 'auth:tv' && typeof msg.code === 'string') {
          rooms.unregisterSocket(client);
          client = rooms.registerSocket(ws, msg.code.toUpperCase(), 'tv');
          return;
        }

        if (type === 'auth:host' && typeof msg.code === 'string' && typeof msg.hostToken === 'string') {
          rooms.unregisterSocket(client);
          client = rooms.registerSocket(ws, msg.code.toUpperCase(), 'host', msg.hostToken);
          return;
        }

        if (
          type === 'auth:player' &&
          typeof msg.code === 'string' &&
          typeof msg.playerId === 'string' &&
          typeof msg.playerToken === 'string'
        ) {
          rooms.unregisterSocket(client);
          client = rooms.registerSocket(ws, msg.code.toUpperCase(), 'player', msg.playerToken, msg.playerId);
          return;
        }

        if (!client) {
          if (ws.readyState === ws.OPEN) {
            ws.send(JSON.stringify({ type: 'error', message: 'Connessione non autenticata.' }));
          }
          return;
        }

        if (type === 'player:ready') {
          rooms.handlePlayerReady(client, Boolean(msg.ready));
        } else if (type === 'player:action') {
          rooms.handleNightAction(client, {
            targetIds: Array.isArray(msg.targetIds) ? (msg.targetIds as string[]) : undefined,
            witchHeal: typeof msg.witchHeal === 'boolean' ? msg.witchHeal : undefined,
            witchPoisonTargetId:
              msg.witchPoisonTargetId === null || typeof msg.witchPoisonTargetId === 'string'
                ? msg.witchPoisonTargetId
                : undefined,
            confirm: Boolean(msg.confirm),
            decoy: Boolean(msg.decoy),
          });
        } else if (type === 'player:vote') {
          const targetId = msg.targetId === null || typeof msg.targetId === 'string' ? msg.targetId : null;
          rooms.handleDayVote(client, targetId, Boolean(msg.confirm));
        } else if (type === 'player:hunter' && typeof msg.targetId === 'string') {
          rooms.handleHunterShot(client, msg.targetId);
        } else if (type === 'host:command' && msg.command && typeof msg.command === 'object') {
          rooms.handleHostCommand(client, msg.command as HostCommand);
        }
      } catch {
        // Ignore malformed packets safely
      }
    });

    const heartbeat = setInterval(() => {
      if (!alive) {
        ws.terminate();
        return;
      }
      alive = false;
      ws.ping();
    }, 25000);

    ws.on('close', () => {
      clearInterval(heartbeat);
      rooms.unregisterSocket(client);
      client = null;
    });

    ws.on('error', () => {
      clearInterval(heartbeat);
      rooms.unregisterSocket(client);
      client = null;
    });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('App non compilata.');
      }
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Lupus server listening on http://localhost:${PORT}`);
  });

  process.on('SIGINT', () => {
    rooms.dispose();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    rooms.dispose();
    process.exit(0);
  });
}

main().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
