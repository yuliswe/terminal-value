import { Env } from '#src/server/env';
import { createGameServer } from '#src/server/http';

const server = createGameServer();
server.listen(Env.port, Env.host, () => {
  console.info(`终值 is running at http://localhost:${Env.port}`);
});
