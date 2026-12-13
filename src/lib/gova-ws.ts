import { WebSocket, WebSocketServer } from 'ws';

interface GovaWsClient {
  ws: WebSocket;
  channel: string;
  userId: number | null;
}

const govaClients = new Set<GovaWsClient>();
let govaWss: WebSocketServer | null = null;

export function getGovaWebSocketServer(): WebSocketServer {
  if (govaWss) return govaWss;

  const wss = new WebSocketServer({ noServer: true });
  govaWss = wss;

  wss.on('connection', (ws) => {
    const client: GovaWsClient = {
      ws,
      channel: 'gova:global',
      userId: null,
    };
    govaClients.add(client);

    ws.on('message', (raw) => {
      try {
        const msg = JSON.parse(String(raw)) as Record<string, unknown>;
        if (msg.type === 'subscribe') {
          client.channel = String(msg.channel || 'gova:global').slice(0, 80);
          client.userId = msg.userId ? Number(msg.userId) : null;
          ws.send(
            JSON.stringify({
              type: 'gova:subscribed',
              channel: client.channel,
              connectedAt: new Date().toISOString(),
            })
          );
        }
      } catch {
        // ignore malformed frames
      }
    });

    ws.on('close', () => {
      govaClients.delete(client);
    });
  });

  return wss;
}

export function broadcastGovaEvent(channel: string, payload: Record<string, unknown>) {
  const frame = JSON.stringify({
    channel,
    timestamp: new Date().toISOString(),
    ...payload,
  });
  for (const client of govaClients) {
    if (
      client.ws.readyState === WebSocket.OPEN &&
      (client.channel === channel ||
        client.channel === 'gova:global' ||
        channel === 'gova:global')
    ) {
      try {
        client.ws.send(frame);
      } catch {
        // ignore socket write error
      }
    }
  }
}
