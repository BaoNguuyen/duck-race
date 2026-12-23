import { Server } from 'colyseus';
import { WebSocketTransport } from '@colyseus/ws-transport';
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
