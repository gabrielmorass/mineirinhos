// Monta a imagem CORRIGIDA do Juice Shop: original v20.5.0 + nossos patches de lab/correcoes/.
//
// 1. Pega os arquivos originais direto da tag v20.5.0 (no clone em lab/sistema/juice-shop).
// 2. Aplica os patches, em ordem, numa pasta temporária (o clone não é alterado).
// 3. Transpila só os arquivos alterados (esbuild) para o formato que a imagem roda.
// 4. docker build: imagem original, fixada pelo digest, com esses arquivos por cima.
//
// Uso: node lab/construir.mjs        → imagem mineirinhos/juice-shop:corrigido
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LAB = dirname(fileURLToPath(import.meta.url));
const SRC = join(LAB, 'sistema', 'juice-shop');
const PATCHES = join(LAB, 'correcoes');
const TAG = 'v20.5.0';
const BASE_IMAGE = 'bkimminich/juice-shop:v20.5.0@sha256:c9fee339f833aafdcd7da115c9b99409f2766de5e2882f0267838efafbfedd09';
const IMAGE = process.env.IMAGEM_CORRIGIDA ?? 'mineirinhos/juice-shop:corrigido';

// esbuild já é dependência da extensão; não trazemos nada novo.
const esbuild = createRequire(join(LAB, '..', 'extension', 'package.json'))('esbuild');

const git = (...args) => execFileSync('git', ['-C', SRC, ...args], { encoding: 'utf8' });

const patches = readdirSync(PATCHES).filter((f) => f.endsWith('.patch')).sort();
if (patches.length === 0) throw new Error('Nenhum patch em lab/correcoes/.');

// Arquivos tocados pelos patches ("+++ b/routes/login.ts").
const files = new Set();
for (const p of patches) {
  for (const m of readFileSync(join(PATCHES, p), 'utf8').matchAll(/^\+\+\+ b\/(.+)$/gm)) files.add(m[1].trim());
}

const work = mkdtempSync(join(tmpdir(), 'juice-corrigido-'));
try {
  const src = join(work, 'src');
  for (const f of files) {
    mkdirSync(dirname(join(src, f)), { recursive: true });
    writeFileSync(join(src, f), git('show', `${TAG}:${f}`));
  }
  execFileSync('git', ['init', '-q'], { cwd: src });
  for (const p of patches) {
    // Linhas removidas que continham segredo ficam no patch como {{linha-original:arquivo:N}}:
    // assim nenhum segredo do sistema vulnerável entra no nosso git. Recolocamos a linha a partir da tag.
    const texto = readFileSync(join(PATCHES, p), 'utf8').replace(/\{\{linha-original:([^:}]+):(\d+)\}\}/g, (_, arq, n) => {
      const linha = git('show', `${TAG}:${arq}`).split('\n')[Number(n) - 1];
      if (linha === undefined) throw new Error(`${p}: linha ${n} de ${arq} não existe na ${TAG}`);
      return linha;
    });
    const resolvido = join(work, p);
    writeFileSync(resolvido, texto);
    execFileSync('git', ['apply', '--whitespace=nowarn', resolvido], { cwd: src, stdio: 'inherit' });
    console.log(`patch aplicado: ${p}`);
  }

  const ctx = join(work, 'ctx');
  for (const f of files) {
    if (!f.endsWith('.ts')) throw new Error(`Só sabemos transpilar .ts por enquanto: ${f}`);
    const out = join(ctx, 'overlay', f.replace(/\.ts$/, '.js'));
    mkdirSync(dirname(out), { recursive: true });
    const { code } = esbuild.transformSync(readFileSync(join(src, f), 'utf8'), {
      loader: 'ts',
      format: 'cjs',
      platform: 'node',
      target: 'node24',
      sourcefile: f,
    });
    writeFileSync(out, code);
    console.log(`transpilado: ${f} → build/${f.replace(/\.ts$/, '.js')}`);
  }
  writeFileSync(join(ctx, 'Dockerfile'), `FROM ${BASE_IMAGE}\nCOPY overlay/ /juice-shop/build/\n`);

  execFileSync('docker', ['build', '-q', '-t', IMAGE, ctx], { stdio: 'inherit' });
  console.log(`imagem pronta: ${IMAGE}`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
