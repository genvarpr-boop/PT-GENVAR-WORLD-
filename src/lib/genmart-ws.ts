import { WebSocket, WebSocketServer } from 'ws';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { genmartLiveSessions } from '../db/schema.ts';
import { OWNER_EMAILS, resolveAuthFromHeader } from '../middleware/auth.ts';

interface GenmartWsClient {
  ws: WebSocket;
  channel: string;
  userId: number | null;
  email: string;
  isOwner: boolean;
}

const genmartClients = new Set<GenmartWsClient>();
let genmartWss: WebSocketServer | null = null;

export function getGenmartLivePresence(channel: string): number {
  let count = 0;
  for (const c of genmartClients) {
    if (c.ws.readyState === WebSocket.OPEN && c.channel === channel) {
      count += 1;
    }
  }
  return count;
}

export function broadcastGenmartEvent(channel: string, payload: Record<string, unknown>) {
  const frame = JSON.stringify({
    channel,
    timestamp: new Date().toISOString(),
    ...payload,
  });
  for (const c of genmartClients) {
    if (c.ws.readyState !== WebSocket.OPEN) continue;
    if (channel === 'owner:alerts' && !c.isOwner) continue;
    if (c.channel === channel) {
      try {
        c.ws.send(frame);
      } catch {
        // Ignore socket write error
      }
    }
  }
}

async function syncLiveViewerCount(channel: string) {
  if (!channel.startsWith('live:')) return;
  const sessionId = Number(channel.slice('live:'.length));
  if (!Number.isFinite(sessionId) || sessionId <= 0) return;
  const count = getGenmartLivePresence(channel);
  await db
    .update(genmartLiveSessions)
    .set({ viewerCount: count })
    .where(eq(genmartLiveSessions.id, sessionId))
    .catch(() => {});
  broadcastGenmartEvent(channel, {
    type: 'live:viewers',
    sessionId,
    viewerCount: count,
  });
}

export function getGenmartWebSocketServer(): WebSocketServer {
  if (genmartWss) return genmartWss;

  const wss = new WebSocketServer({ noServer: true });
  genmartWss = wss;

  wss.on('connection', (ws) => {
    const client: GenmartWsClient = {
      ws,
      channel: 'market:public',
      userId: null,
      email: '',
      isOwner: false,
    };
    genmartClients.add(client);

    ws.on('message', async (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        if (msg.type === 'subscribe') {
          const prevChannel = client.channel;
          const requestedChannel = String(msg.channel || 'market:public').slice(0, 100);
          const token = typeof msg.token === 'string' ? msg.token.trim() : '';

          if (token) {
            const auth = await resolveAuthFromHeader(`Bearer ${token}`).catch(() => null);
            if (auth?.dbUser) {
              client.userId = auth.dbUser.id;
              client.email = (auth.dbUser.email || '').toLowerCase();
              client.isOwner = OWNER_EMAILS.includes(client.email);
            }
          }

          if (requestedChannel === 'owner:alerts' && !client.isOwner) {
            ws.send(JSON.stringify({ type: 'error', message: 'Forbidden: Owner authorization required' }));
            return;
          }

          client.channel = requestedChannel;
          if (prevChannel !== client.channel) {
            await syncLiveViewerCount(prevChannel);
          }
          await syncLiveViewerCount(client.channel);

          ws.send(
            JSON.stringify({
              type: 'genmart:subscribed',
              channel: client.channel,
              viewerCount: getGenmartLivePresence(client.channel),
            })
          );
        }
      } catch {
        // Ignore malformed frame
      }
    });

    ws.on('close', () => {
      const prev = client.channel;
      genmartClients.delete(client);
      syncLiveViewerCount(prev).catch(() => {});
    });
  });

  return wss;
}
