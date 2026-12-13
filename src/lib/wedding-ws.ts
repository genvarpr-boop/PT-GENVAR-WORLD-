import { WebSocket, WebSocketServer } from 'ws';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { weddingLiveStreams } from '../db/schema.ts';

interface WeddingWsClient {
  ws: WebSocket;
  streamKey: string;
  senderName: string;
}

const weddingClients = new Set<WeddingWsClient>();
let weddingWss: WebSocketServer | null = null;

export function broadcastWeddingLiveEvent(streamKey: string, event: Record<string, unknown>) {
  const payload = JSON.stringify({ streamKey, ...event });
  for (const c of weddingClients) {
    if (c.streamKey === streamKey && c.ws.readyState === WebSocket.OPEN) {
      try {
        c.ws.send(payload);
      } catch {}
    }
  }
}

export function getWeddingLiveViewerCount(streamKey: string): number {
  let total = 0;
  for (const c of weddingClients) {
    if (c.streamKey === streamKey && c.ws.readyState === WebSocket.OPEN) {
      total += 1;
    }
  }
  return total;
}

export function getWeddingWebSocketServer(): WebSocketServer {
  if (weddingWss) return weddingWss;

  const wss = new WebSocketServer({ noServer: true });
  weddingWss = wss;

  wss.on('connection', (ws) => {
    const client: WeddingWsClient = {
      ws,
      streamKey: 'raka-dinda-live',
      senderName: 'Tamu Undangan',
    };
    weddingClients.add(client);

    ws.on('message', async (raw) => {
      try {
        const data = JSON.parse(String(raw)) as Record<string, unknown>;
        const type = String(data.type || '');

        if (type === 'subscribe') {
          client.streamKey = String(data.streamKey || 'raka-dinda-live').slice(0, 80);
          client.senderName = String(data.senderName || 'Tamu Undangan').trim().slice(0, 48) || 'Tamu Undangan';
          broadcastWeddingLiveEvent(client.streamKey, {
            type: 'presence',
            viewerCount: getWeddingLiveViewerCount(client.streamKey),
            senderName: client.senderName,
          });
          return;
        }

        if (type === 'chat:send') {
          const text = String(data.text || '').trim().slice(0, 400);
          if (!text) return;
          const entry = {
            id: `wchat-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            sender: client.senderName,
            text,
            createdAt: new Date().toISOString(),
          };

          // Persist to wedding_live_streams chat_history_json if room exists
          const [room] = await db
            .select()
            .from(weddingLiveStreams)
            .where(eq(weddingLiveStreams.streamKey, client.streamKey))
            .limit(1);

          if (room) {
            const nextChat = [...(room.chatHistoryJson || []).slice(-79), entry];
            await db
              .update(weddingLiveStreams)
              .set({ chatHistoryJson: nextChat, updatedAt: new Date() })
              .where(eq(weddingLiveStreams.id, room.id))
              .catch(() => {});
          }

          broadcastWeddingLiveEvent(client.streamKey, {
            type: 'chat:new',
            message: entry,
          });
        }
      } catch {}
    });

    ws.on('close', () => {
      const sk = client.streamKey;
      weddingClients.delete(client);
      broadcastWeddingLiveEvent(sk, {
        type: 'presence',
        viewerCount: getWeddingLiveViewerCount(sk),
      });
    });
  });

  return wss;
}
