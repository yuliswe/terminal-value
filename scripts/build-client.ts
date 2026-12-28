/** Bundles the browser client into dist/client. Usage: npm run build */
import { copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { argv, cwd } from 'node:process';
import { build } from 'esbuild';

const source = join(cwd(), 'src', 'client');
const output = join(cwd(), 'dist', 'client');
const production = !argv.includes('--dev');

mkdirSync(output, { recursive: true });
await build({
  entryPoints: [join(source, 'main.tsx')],
  outfile: join(output, 'app.js'),
  bundle: true,
  format: 'esm',
  target: 'es2022',
  jsx: 'automatic',
  minify: production,
  sourcemap: true,
  define: {
    'process.env.NODE_ENV': JSON.stringify(
      production ? 'production' : 'development'
    ),
  },
  logLevel: 'info',
});
copyFileSync(join(source, 'index.html'), join(output, 'index.html'));
copyFileSync(join(source, 'styles.css'), join(output, 'app.css'));
