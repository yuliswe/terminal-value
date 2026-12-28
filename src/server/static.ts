import { createReadStream, existsSync, statSync } from 'node:fs';
import type { ServerResponse } from 'node:http';
import { extname, join, normalize, resolve } from 'node:path';
import { cwd } from 'node:process';

const CLIENT_DIR = resolve(cwd(), 'dist', 'client');

const CONTENT_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.map': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
};

function fileFor(pathname: string): string | null {
  const relative = normalize(decodeURIComponent(pathname)).replace(
    /^[/\\]+/,
    ''
  );
  const candidate = join(CLIENT_DIR, relative);
  if (!candidate.startsWith(CLIENT_DIR)) return null;
  return existsSync(candidate) && statSync(candidate).isFile()
    ? candidate
    : null;
}

/** Serves the built client. Any other path gets the page, which routes itself. */
export function serveClient(pathname: string, response: ServerResponse): void {
  const file = fileFor(pathname) ?? fileFor('index.html');
  if (!file) {
    response.writeHead(503, { 'content-type': 'text/plain; charset=utf-8' });
    response.end('The client has not been built yet. Run: npm run build');
    return;
  }
  const isPage = extname(file) === '.html';
  response.writeHead(200, {
    'content-type': CONTENT_TYPES[extname(file)] ?? 'application/octet-stream',
    'cache-control': isPage ? 'no-cache' : 'public, max-age=300',
  });
  createReadStream(file).pipe(response);
}
