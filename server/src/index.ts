import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
import http from 'node:http';
import { LobbyRoom } from './LobbyRoom.js';

const PORT = Number(process.env.PORT ?? 2567);

const gameServer = new Server({
  transport: new WebSocketTransport({}),
});

gameServer.define('lobby', LobbyRoom);

gameServer.listen(PORT).then(() => {
  console.log(`🎮 Duck Race server listening on ws://localhost:${PORT}`);
  console.log(`   Room name: "lobby" — client.create('lobby') / joinById(code)`);
});

/* ── HTTP health endpoint — test từ điện thoại/browser không cần auth ──
   GET /health → JSON trạng thái. nginx sẽ proxy /health về port này. */
const HEALTH_PORT = Number(process.env.HEALTH_PORT ?? PORT + 1);
const startedAt = Date.now();

http.createServer((req, res) => {
  res.setHeader('content-type', 'application/json');
  res.setHeader('access-control-allow-origin', '*');
  if (req.url === '/health' || req.url === '/') {
    res.end(JSON.stringify({
      ok: true,
      service: 'duck-race-server',
      uptimeSec: Math.floor((Date.now() - startedAt) / 1000),
      wsPort: PORT,
      time: new Date().toISOString(),
    }));
  } else {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: 'not found' }));
  }
}).listen(HEALTH_PORT, () => {
  console.log(`💚 Health endpoint on http://localhost:${HEALTH_PORT}/health`);
});
