import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

// Runs before each test file loads its modules. The server reads these once,
// at load time, so tests save rooms to a scratch folder and never wait on bots.
process.env.DATA_DIR = mkdtempSync(join(tmpdir(), 'terminal-value-'));
process.env.BOT_DELAY_MS = '0';
