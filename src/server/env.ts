import { env } from 'node:process';

function numberFrom(value: string | undefined, fallback: number): number {
  const parsed = Number(value);
  return value !== undefined && Number.isFinite(parsed) ? parsed : fallback;
}

/** The only place that reads environment variables. */
export const Env = {
  port: numberFrom(env.PORT, 3000),
  host: env.HOST ?? '0.0.0.0',
  /** Pause before a computer player moves, so people can follow the game. */
  botDelayMs: numberFrom(env.BOT_DELAY_MS, 700),
  /** Rooms nobody has touched for this long are deleted, files included. */
  roomIdleHours: numberFrom(env.ROOM_IDLE_HOURS, 24 * 30),
  /** Where rooms are saved so that games survive a restart. */
  dataDir: env.DATA_DIR ?? 'data',
};
