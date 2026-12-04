// Uso: node scripts/qualidade/escala.ts   (tempo de análise de 100 KB a 1 MB: confere que cresce em linha reta)
import { readFileSync } from 'node:fs';
const R = new URL('../../', import.meta.url).pathname;
const { verify } = await import(R + 'src/core/verify.ts');
const { verifySignedRegistry } = await import(R + 'src/core/registry.ts');
const { REGISTRY_PUBLIC_KEY } = await import(R + 'src/core/publicKey.ts');
const reg = (await verifySignedRegistry(JSON.parse(readFileSync(R + 'static/registry.signed.json', 'utf8')), REGISTRY_PUBLIC_KEY) as any).registry;
const casos: [string, string][] = [['palavras de regra', 'urgente pix cpf confirme sua conta clique no link bloqueio pendência '], ['URLs', 'https://site-qualquer.example/x '], ['domínio com rótulos', 'x.'], ['homóglifos', 'lіnа-dеmо.ехаmрlе '], ['texto comum', 'Oi, tudo bem? Segue a ata da reunião de ontem, com os próximos passos. ']];
for (const [nome, peca] of casos) {
  const linha = [100_000, 200_000, 500_000, 1_000_000].map((alvo) => { const t = peca.repeat(Math.ceil(alvo / peca.length)).slice(0, alvo); const a = performance.now(); verify(t, reg); return `${alvo / 1000}KB=${(performance.now() - a).toFixed(0)}ms`; });
  console.log(nome.padEnd(22), linha.join('  '));
}
