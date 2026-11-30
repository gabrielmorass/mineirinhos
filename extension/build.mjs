// Empacota a extensão em dist/ (carregue essa pasta em chrome://extensions).
import * as esbuild from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const watch = process.argv.includes('--watch');

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await cp('static', 'dist', { recursive: true });

const options = {
  entryPoints: { background: 'src/background.ts', popup: 'src/popup.ts' },
  bundle: true,
  format: 'esm',
  target: 'chrome120',
  outdir: 'dist',
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
};

if (watch) {
  const ctx = await esbuild.context(options);
  await ctx.watch();
  console.log('Observando src/ (arquivos de static/ exigem rodar o build de novo).');
} else {
  await esbuild.build(options);
}
