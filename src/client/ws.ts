import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  HostCommand,
  HostControlView,
  PlayerPrivateView,
  PublicRoomView,
  ServerMessage,
  SoundCue,
} from '../shared/types';

export interface SocketAuth {
  kind: 'tv' | 'host' | 'player';
  code: string;
  hostToken?: string;
  playerId?: string;
  playerToken?: string;
}

export interface UseLupusSocketOptions {
  auth: SocketAuth | null;
  onSfx?: (cue: SoundCue) => void;
  onClosed?: (reason: string) => void;
}

export function useLupusSocket({ auth, onSfx, onClosed }: UseLupusSocketOptions) {
  const [connected, setConnected] = useState(false);
  const [publicState, setPublicState] = useState<PublicRoomView | null>(null);
  const [privateState, setPrivateState] = useState<PlayerPrivateView | null>(null);
  const [hostState, setHostState] = useState<HostControlView | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [clockOffsetMs, setClockOffsetMs] = useState(0);

  const wsRef = useRef<WebSocket | null>(null);
  const authRef = useRef<SocketAuth | null>(auth);
  const onSfxRef = useRef(onSfx);
  const onClosedRef = useRef(onClosed);
  const closedByServerRef = useRef(false);
  const forceConnectRef = useRef<(() => void) | null>(null);

  authRef.current = auth;
  onSfxRef.current = onSfx;
  onClosedRef.current = onClosed;

  const sendRaw = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  useEffect(() => {
    if (!auth) return;
    closedByServerRef.current = false;
    let disposed = false;
    let reconnectTimer: number | null = null;
    let attempt = 0;

    const connect = () => {
      if (disposed || closedByServerRef.current) return;
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (disposed) {
          ws.close();
          return;
        }
        attempt = 0;
        setConnected(true);
        setLastError(null);
        const a = authRef.current;
        if (!a) return;
        if (a.kind === 'tv') {
          ws.send(JSON.stringify({ type: 'auth:tv', code: a.code }));
        } else if (a.kind === 'host') {
          ws.send(JSON.stringify({ type: 'auth:host', code: a.code, hostToken: a.hostToken }));
        } else {
          ws.send(
            JSON.stringify({
              type: 'auth:player',
              code: a.code,
              playerId: a.playerId,
              playerToken: a.playerToken,
            })
          );
        }
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as ServerMessage | { type: 'pong'; serverNow: number };
          if (msg.type === 'state:public') {
            setClockOffsetMs(msg.data.serverNow - Date.now());
            setPublicState(msg.data);
          } else if (msg.type === 'state:private') {
            setPrivateState(msg.data);
          } else if (msg.type === 'state:host') {
            setHostState(msg.data);
          } else if (msg.type === 'sfx') {
            onSfxRef.current?.(msg.cue);
          } else if (msg.type === 'error') {
            setLastError(msg.message);
          } else if (msg.type === 'ack' && !msg.ok && msg.message) {
            setLastError(msg.message);
          } else if (msg.type === 'room:closed') {
            closedByServerRef.current = true;
            setLastError(msg.reason);
            onClosedRef.current?.(msg.reason);
          } else if (msg.type === 'pong') {
            setClockOffsetMs(msg.serverNow - Date.now());
          }
        } catch {
          // Ignore malformed message
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!disposed && !closedByServerRef.current) {
          const delay = Math.min(4000, 450 * Math.pow(1.6, attempt));
          attempt += 1;
          reconnectTimer = window.setTimeout(connect, delay);
        }
      };
    };

    const triggerImmediateReconnect = () => {
      if (disposed || closedByServerRef.current) return;
      const cur = wsRef.current;
      if (cur && (cur.readyState === WebSocket.OPEN || cur.readyState === WebSocket.CONNECTING)) return;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      attempt = 0;
      connect();
    };

    forceConnectRef.current = triggerImmediateReconnect;

    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerImmediateReconnect();
      }
    };
    const onOnline = () => triggerImmediateReconnect();

    window.addEventListener('online', onOnline);
    document.addEventListener('visibilitychange', onVisibility);
    connect();

    return () => {
      disposed = true;
      forceConnectRef.current = null;
      window.removeEventListener('online', onOnline);
      document.removeEventListener('visibilitychange', onVisibility);
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
      wsRef.current = null;
    };
  }, [auth?.kind, auth?.code, auth?.hostToken, auth?.playerId, auth?.playerToken]);

  const reconnectNow = useCallback(() => {
    forceConnectRef.current?.();
  }, []);

  const setReady = useCallback((ready: boolean) => sendRaw({ type: 'player:ready', ready }), [sendRaw]);
  const sendNightAction = useCallback(
    (payload: { targetIds?: string[]; witchHeal?: boolean; witchPoisonTargetId?: string | null; confirm?: boolean; decoy?: boolean }) =>
      sendRaw({ type: 'player:action', ...payload }),
    [sendRaw]
  );
  const sendVote = useCallback(
    (targetId: string | null, confirm: boolean) => sendRaw({ type: 'player:vote', targetId, confirm }),
    [sendRaw]
  );
  const sendHunterShot = useCallback(
    (targetId: string) => sendRaw({ type: 'player:hunter', targetId }),
    [sendRaw]
  );
  const sendHostCommand = useCallback(
    (command: HostCommand) => sendRaw({ type: 'host:command', command }),
    [sendRaw]
  );

  return {
    connected,
    publicState,
    privateState,
    hostState,
    lastError,
    clearError: () => setLastError(null),
    reconnectNow,
    clockOffsetMs,
    setReady,
    sendNightAction,
    sendVote,
    sendHunterShot,
    sendHostCommand,
  };
}

// Accurate synchronized countdown remaining seconds using authoritative server timestamp
export function useServerCountdown(phaseEndsAt: number | undefined, paused: boolean | undefined, clockOffsetMs: number): number {
  const [remaining, setRemaining] = useState(0);

  useEffect(() => {
    if (!phaseEndsAt || paused) {
      if (phaseEndsAt && paused) {
        setRemaining(Math.max(0, Math.ceil((phaseEndsAt - (Date.now() + clockOffsetMs)) / 1000)));
      }
      return;
    }
    const update = () => {
      const serverNow = Date.now() + clockOffsetMs;
      setRemaining(Math.max(0, Math.ceil((phaseEndsAt - serverNow) / 1000)));
    };
    update();
    const id = window.setInterval(update, 250);
    return () => window.clearInterval(id);
  }, [phaseEndsAt, paused, clockOffsetMs]);

  return remaining;
}
