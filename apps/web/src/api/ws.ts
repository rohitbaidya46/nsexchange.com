import { env } from '@/config/env';
import type { WsChannel, WsClientMessage, WsServerMessage } from './types';

export type WsStatus = 'idle' | 'connecting' | 'open' | 'reconnecting' | 'closed';
type Listener = (data: unknown) => void;

/**
 * Native WebSocket wrapper: one shared connection, ref-counted channel
 * subscriptions, exponential back-off reconnect with jitter, heartbeat, and
 * automatic re-subscribe after reconnect.
 */
export class MarketSocket {
  private ws: WebSocket | null = null;
  private listeners = new Map<string, Set<Listener>>();
  private statusListeners = new Set<(s: WsStatus) => void>();
  private attempts = 0;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private heartbeat: ReturnType<typeof setInterval> | null = null;
  private manualClose = false;
  status: WsStatus = 'idle';

  constructor(private readonly url: string) {}

  private setStatus(s: WsStatus) {
    this.status = s;
    this.statusListeners.forEach((l) => l(s));
  }

  onStatus(fn: (s: WsStatus) => void): () => void {
    this.statusListeners.add(fn);
    fn(this.status);
    return () => this.statusListeners.delete(fn);
  }

  private connect() {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) return;
    this.manualClose = false;
    this.setStatus(this.attempts > 0 ? 'reconnecting' : 'connecting');
    let ws: WebSocket;
    try {
      ws = new WebSocket(this.url);
    } catch {
      this.scheduleReconnect();
      return;
    }
    this.ws = ws;
    ws.onopen = () => {
      this.attempts = 0;
      this.setStatus('open');
      const channels = [...this.listeners.keys()] as WsChannel[];
      if (channels.length) this.send({ op: 'subscribe', channels });
      this.heartbeat = setInterval(() => this.send({ op: 'ping' }), 20_000);
    };
    ws.onmessage = (ev) => {
      let msg: WsServerMessage;
      try {
        msg = JSON.parse(typeof ev.data === 'string' ? ev.data : '');
      } catch {
        return;
      }
      if ('ch' in msg) this.listeners.get(msg.ch)?.forEach((l) => l(msg.data));
    };
    ws.onclose = () => {
      if (this.heartbeat) clearInterval(this.heartbeat);
      this.ws = null;
      if (this.manualClose || this.listeners.size === 0) {
        this.setStatus('closed');
        return;
      }
      this.scheduleReconnect();
    };
    ws.onerror = () => ws.close();
  }

  private scheduleReconnect() {
    this.attempts += 1;
    this.setStatus('reconnecting');
    const delay = Math.min(30_000, 500 * 2 ** Math.min(this.attempts, 6)) * (0.75 + Math.random() * 0.5);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  private send(msg: WsClientMessage) {
    if (this.ws?.readyState === WebSocket.OPEN) this.ws.send(JSON.stringify(msg));
  }

  subscribe<T>(channel: WsChannel, fn: (data: T) => void): () => void {
    let set = this.listeners.get(channel);
    const isNew = !set;
    if (!set) {
      set = new Set();
      this.listeners.set(channel, set);
    }
    set.add(fn as Listener);
    if (isNew) this.send({ op: 'subscribe', channels: [channel] });
    this.connect();
    return () => {
      const s = this.listeners.get(channel);
      if (!s) return;
      s.delete(fn as Listener);
      if (s.size === 0) {
        this.listeners.delete(channel);
        this.send({ op: 'unsubscribe', channels: [channel] });
      }
      if (this.listeners.size === 0) this.close();
    };
  }

  /** Force a reconnect, e.g. when the browser comes back online. */
  retryNow() {
    if (this.status === 'open' || this.listeners.size === 0) return;
    this.attempts = Math.max(1, this.attempts);
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.connect();
  }

  close() {
    this.manualClose = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
    this.setStatus('closed');
  }
}

export const marketSocket = new MarketSocket(env.wsUrl);
