// Empacota a extensão em dist/ (carregue essa pasta em chrome://extensions)
// e a página pública "Isto é oficial?" em dist-web/ (qualquer hospedagem estática serve).
import * as esbuild from 'esbuild';
import { cp, mkdir, rm } from 'node:fs/promises';

const watch = process.argv.includes('--watch');

await rm('dist', { recursive: true, force: true });
await rm('dist-web', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
await mkdir('dist-web/icons', { recursive: true });
await cp('static', 'dist', { recursive: true });

// A página usa o mesmo registro assinado e os mesmos ícones da extensão.
await cp('web', 'dist-web', { recursive: true });
await cp('static/registry.signed.json', 'dist-web/registry.signed.json');
for (const size of [32, 128]) await cp(`static/icons/icon-${size}.png`, `dist-web/icons/icon-${size}.png`);

const common = {
  bundle: true,
  format: 'esm',
  sourcemap: watch ? 'inline' : false,
  logLevel: 'info',
};
const builds = [
  {
    ...common,
    entryPoints: { background: 'src/background.ts', popup: 'src/popup.ts', importar: 'src/importar.ts' },
    target: 'chrome120',
    outdir: 'dist',
  },
  {
    // Content scripts não são módulos: iife isola as variáveis, sem vazar nada para o escopo da página.
    ...common,
    format: 'iife',
    entryPoints: { inpage: 'src/inpage.ts', ponte: 'src/ponte.ts', gmail: 'src/gmail.ts' },
    target: 'chrome120',
    outdir: 'dist',
    loader: { '.css': 'text' },
  },
  { ...common, entryPoints: { web: 'src/web.ts', caixa: 'src/caixa.ts' }, target: ['chrome120', 'firefox128', 'safari17'], outdir: 'dist-web' },
  { ...common, format: 'iife', entryPoints: { 'dapp-demo': 'src/dapp-demo.ts' }, target: ['chrome120', 'firefox128', 'safari17'], outdir: 'dist-web' },
];

if (watch) {
  for (const options of builds) await (await esbuild.context(options)).watch();
  console.log('Observando src/ (arquivos de static/ e web/ exigem rodar o build de novo).');
} else {
  await Promise.all(builds.map((options) => esbuild.build(options)));
}
