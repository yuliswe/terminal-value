import { Env } from '#src/server/env';
import { createGameServer } from '#src/server/http';
import { restoreRooms } from '#src/server/rooms';

const restored = restoreRooms();
const server = createGameServer();
server.listen(Env.port, Env.host, () => {
  console.info(`终值 is running at http://localhost:${Env.port}`);
  console.info(`${restored} saved room(s) restored from ${Env.dataDir}`);
});
