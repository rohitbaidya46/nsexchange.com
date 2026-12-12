import { ws } from 'msw';
import { env } from '@/config/env';
import type { Order, WsClientMessage } from '@/api/types';
import { getBook, getTickers, makeTrades, stepMarket } from '../fixtures/market';

/** Mock market-data stream on VITE_WS_URL, implementing the WsServerMessage protocol. */
const stream = ws.link(env.wsUrl);
type Client = Parameters<Parameters<typeof stream.addEventListener>[1]>[0]['client'];

const clients = new Map<Client, Set<string>>();
let timer: ReturnType<typeof setInterval> | null = null;

function broadcast() {
  stepMarket();
  const tickers = getTickers();
  for (const [client, subs] of clients) {
    for (const ch of subs) {
      if (ch === 'tickers') client.send(JSON.stringify({ ch, data: tickers }));
      else if (ch.startsWith('book:')) client.send(JSON.stringify({ ch, data: getBook(ch.slice(5)) }));
      else if (ch.startsWith('trades:') && Math.random() > 0.3) client.send(JSON.stringify({ ch, data: makeTrades(ch.slice(7), 1 + Math.floor(Math.random() * 3)) }));
    }
  }
}

export function emitOrder(order: Order) {
  for (const [client, subs] of clients) {
    if (subs.has('orders')) client.send(JSON.stringify({ ch: 'orders', data: order }));
  }
}

export const wsHandlers = [
  stream.addEventListener('connection', ({ client }) => {
    clients.set(client, new Set());
    if (!timer) timer = setInterval(broadcast, 1000);
    client.addEventListener('message', (event) => {
      let msg: WsClientMessage;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      const subs = clients.get(client)!;
      if (msg.op === 'ping') client.send(JSON.stringify({ op: 'pong' }));
      else if (msg.op === 'subscribe') msg.channels.forEach((c) => subs.add(c));
      else if (msg.op === 'unsubscribe') msg.channels.forEach((c) => subs.delete(c));
    });
    client.addEventListener('close', () => {
      clients.delete(client);
      if (clients.size === 0 && timer) {
        clearInterval(timer);
        timer = null;
      }
    });
  }),
];
