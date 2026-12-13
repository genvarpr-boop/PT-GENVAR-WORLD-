import type { Server as HttpServer } from 'http';
import { WebSocket, WebSocketServer } from 'ws';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { gamingChat, gamingStreams } from '../db/schema.ts';
import { inspectGamingInputSafety } from './gaming-catalog-seed.ts';

interface ClientMeta {
  ws: WebSocket;
  channel: string;
  gamerTag: string;
  userId: number | null;
}

const clients = new Set<ClientMeta>();
let wssInstance: WebSocketServer | null = null;

export function broadcastGamingEvent(channel: string, event: Record<string, unknown>) {
  const payload = JSON.stringify({ channel, ...event });
  for (const client of clients) {
    if (
      (client.channel === channel || channel === 'global') &&
      client.ws.readyState === WebSocket.OPEN
    ) {
      try {
        client.ws.send(payload);
      } catch {}
    }
  }
}

export function getOnlineChannelPresence(channel?: string): number {
  let count = 0;
  for (const c of clients) {
    if (c.ws.readyState === WebSocket.OPEN && (!channel || c.channel === channel)) {
      count += 1;
    }
  }
  return count;
}

import { getWeddingWebSocketServer } from './wedding-ws.ts';
import { getGovaWebSocketServer } from './gova-ws.ts';
import { getGenmartWebSocketServer } from './genmart-ws.ts';

export function attachGamingWebSocketServer(httpServer: HttpServer) {
  if (wssInstance) return wssInstance;

  const wss = new WebSocketServer({ noServer: true });
  wssInstance = wss;

  httpServer.on('upgrade', (request, socket, head) => {
    const pathname = (request.url || '').split('?')[0];
    if (pathname === '/ws/gaming') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/wedding-live') {
      const wwss = getWeddingWebSocketServer();
      wwss.handleUpgrade(request, socket, head, (ws) => {
        wwss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/gova') {
      const gwss = getGovaWebSocketServer();
      gwss.handleUpgrade(request, socket, head, (ws) => {
        gwss.emit('connection', ws, request);
      });
    } else if (pathname === '/ws/genmart') {
      const mwss = getGenmartWebSocketServer();
      mwss.handleUpgrade(request, socket, head, (ws) => {
        mwss.emit('connection', ws, request);
      });
    }
  });

  wss.on('connection', (ws) => {
    const meta: ClientMeta = {
      ws,
      channel: 'global',
      gamerTag: 'Guest_Player',
      userId: null,
    };
    clients.add(meta);

    const syncStreamViewers = async (chan: string) => {
      if (chan.startsWith('stream:')) {
        const streamKey = chan.slice('stream:'.length);
        const count = Math.max(1, getOnlineChannelPresence(chan));
        await db
          .update(gamingStreams)
          .set({ viewerCount: count })
          .where(eq(gamingStreams.streamKey, streamKey))
          .catch(() => {});
        broadcastGamingEvent(chan, { type: 'stream:viewers', streamKey, viewerCount: count });
      }
    };

    ws.on('message', async (raw) => {
      try {
        const data = JSON.parse(String(raw)) as Record<string, unknown>;
        const type = String(data.type || '');

        if (type === 'subscribe') {
          const prevChan = meta.channel;
          meta.channel = String(data.channel || 'global').slice(0, 80);
          meta.gamerTag = String(data.gamerTag || 'Player').trim().slice(0, 32) || 'Player';
          meta.userId = data.userId ? Number(data.userId) : null;

          if (prevChan !== meta.channel) {
            await syncStreamViewers(prevChan);
          }
          await syncStreamViewers(meta.channel);

          broadcastGamingEvent(meta.channel, {
            type: 'presence:joined',
            gamerTag: meta.gamerTag,
            onlineCount: getOnlineChannelPresence(meta.channel),
          });
          return;
        }

        if (type === 'chat:send') {
          const channel = meta.channel || 'global';
          const text = String(data.message || '').trim().slice(0, 500);
          if (!text) return;

          const safe = inspectGamingInputSafety([text]);
          if (!safe.ok) {
            ws.send(JSON.stringify({ type: 'error', message: safe.reason }));
            return;
          }

          const [channelType, channelId] = channel.includes(':')
            ? [channel.split(':')[0], channel.split(':').slice(1).join(':')]
            : ['global', 'lobby'];

          const [saved] = await db
            .insert(gamingChat)
            .values({
              channelType,
              channelId,
              userId: meta.userId,
              senderTag: meta.gamerTag,
              message: text,
            })
            .returning();

          broadcastGamingEvent(channel, {
            type: 'chat:new',
            message: saved,
          });
          return;
        }

        // Relay WebRTC signaling messages inside the same live stream / room channel
        if (type === 'webrtc:offer' || type === 'webrtc:answer' || type === 'webrtc:ice') {
          broadcastGamingEvent(meta.channel, {
            type,
            from: meta.gamerTag,
            payload: data.payload || null,
          });
        }
      } catch {}
    });

    ws.on('close', () => {
      const leftChannel = meta.channel;
      clients.delete(meta);
      syncStreamViewers(leftChannel).catch(() => {});
      broadcastGamingEvent(leftChannel, {
        type: 'presence:left',
        gamerTag: meta.gamerTag,
        onlineCount: getOnlineChannelPresence(leftChannel),
      });
    });
  });

  return wss;
}
