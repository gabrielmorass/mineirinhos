// Uso: npm run qualidade   (detecção nos casos de teste, tempo de cada verificação, entradas hostis e fuzz)
// Detecção, desempenho e robustez da camada de análise (a mesma que a extensão usa).
import { readFileSync } from 'node:fs';
const R = new URL('../../', import.meta.url).pathname;
const { verify } = await import(R + 'src/core/verify.ts');
const { analyzeWalletRequest } = await import(R + 'src/core/wallet/analyze.ts');
const { verifySignedRegistry } = await import(R + 'src/core/registry.ts');
const { REGISTRY_PUBLIC_KEY } = await import(R + 'src/core/publicKey.ts');
const { CASOS } = await import(R + 'test/fixtures/casos.ts');
const { CASOS_TX } = await import(R + 'test/fixtures/transacoes.ts');
const { lerConjunto, montarEntrada } = await import(R + 'scripts/validacao/conjunto.ts');

const doc = JSON.parse(readFileSync(R + 'static/registry.signed.json', 'utf8'));
const t0 = performance.now();
const r = await verifySignedRegistry(doc, REGISTRY_PUBLIC_KEY);
const tAssinatura = performance.now() - t0;
if (!r.ok) throw new Error('registro');
const reg = r.registry;

// 1) fixtures
const fx = { legit: 0, fp: 0, golpe: 0, fn: 0, statusErrado: 0 };
for (const c of CASOS) {
  const v = verify(c.entrada, reg);
  if (c.legitimo) { fx.legit++; if (v.risk !== 'baixo') fx.fp++; } else { fx.golpe++; if (v.risk === 'baixo') fx.fn++; }
  if (c.status && v.status !== c.status) fx.statusErrado++;
}
const tx = { legit: 0, fp: 0, golpe: 0, fn: 0 };
for (const c of CASOS_TX) {
  const v = analyzeWalletRequest(c.pedido, reg);
  if (c.legitimo) { tx.legit++; if (v.risk !== 'baixo') tx.fp++; } else { tx.golpe++; if (v.risk === 'baixo') tx.fn++; }
}
console.log('FIXTURES', JSON.stringify(fx), 'CARTEIRA', JSON.stringify(tx));

// 2) desempenho: cada entrada real (fixtures + os dois conjuntos), 50 repetições
const entradas: string[] = CASOS.map((c: any) => c.entrada);
for (const f of ['conjunto-cego.jsonl', 'conjunto-cego-2.jsonl']) for (const i of lerConjunto(readFileSync(R + '../validacao/' + f, 'utf8')).itens) entradas.push(montarEntrada(i));
for (let k = 0; k < 3; k++) for (const e of entradas) verify(e, reg); // aquecimento
const tempos: number[] = [];
for (const e of entradas) { const a = performance.now(); for (let k = 0; k < 50; k++) verify(e, reg); tempos.push((performance.now() - a) / 50); }
const q = (xs: number[], p: number): number => { const s = [...xs].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0; };
const tw: number[] = [];
for (const c of CASOS_TX) { const a = performance.now(); for (let k = 0; k < 200; k++) analyzeWalletRequest(c.pedido, reg); tw.push((performance.now() - a) / 200); }
const tam = entradas.map((e) => e.length);
console.log('DESEMPENHO', JSON.stringify({ entradas: entradas.length, tamanhoMediano: q(tam, 0.5), tamanhoMax: Math.max(...tam), mediana_ms: +q(tempos, 0.5).toFixed(3), p95_ms: +q(tempos, 0.95).toFixed(3), max_ms: +Math.max(...tempos).toFixed(3), carteira_mediana_ms: +q(tw, 0.5).toFixed(3), carteira_max_ms: +Math.max(...tw).toFixed(3), assinatura_registro_ms: +tAssinatura.toFixed(1) }));

// 3) robustez: entradas feitas para travar expressões regulares ou estourar memória
const rep = (s: string, n: number) => s.repeat(n);
const hostis: [string, string][] = [
  ['100 mil caracteres aleatórios (unicode)', Array.from({ length: 100_000 }, () => String.fromCodePoint(32 + Math.floor(Math.random() * 0x2fff))).join('')],
  ['100 mil "a"', rep('a', 100_000)],
  ['50 mil espaços', rep(' ', 50_000)],
  ['"a." repetido 30 mil vezes', rep('a.', 30_000)],
  ['domínio com 20 mil rótulos', rep('x.', 20_000) + 'com'],
  ['URL de 50 mil caracteres', 'https://lina-demo.example/' + rep('a/', 25_000)],
  ['5 mil URLs numa mensagem', rep('https://site-qualquer.example/x ', 5_000)],
  ['5 mil e-mails', rep('fulano@exemplo.example ', 5_000)],
  ['"0x" repetido 20 mil vezes', rep('0x', 20_000)],
  ['2 mil carteiras', rep('0x' + 'ab'.repeat(20) + ' ', 2_000)],
  ['@ repetido 30 mil vezes', rep('@', 30_000)],
  ['palavras de regra repetidas', rep('urgente pix cpf confirme sua conta clique no link bloqueio pendência ', 3_000)],
  ['"não " repetido (negação)', rep('não ', 20_000) + 'me passa o código'],
  ['homóglifos misturados', rep('lіnа-dеmо.ехаmрlе ', 5_000)],
  ['quebras de linha', rep('\n', 50_000) + 'De: x@y.z'],
  ['cabeçalhos de e-mail repetidos', rep('Authentication-Results: mx; dmarc=fail\n', 5_000)],
  ['parênteses e colchetes', rep('([{', 20_000)],
  ['R$ e números', rep('R$ 1.000,00 ', 10_000)],
];
let pior = 0; const robustez: any[] = [];
for (const [nome, texto] of hostis) {
  let erro = '';
  const a = performance.now();
  try { verify(texto, reg); } catch (e: any) { erro = String(e?.message ?? e).slice(0, 80); }
  const ms = performance.now() - a; pior = Math.max(pior, ms);
  robustez.push({ nome, kb: Math.round(texto.length / 1024), ms: +ms.toFixed(1), erro });
}
for (const x of robustez) console.log('HOSTIL', JSON.stringify(x));

// 4) fuzz: 3000 mensagens montadas ao acaso com pedaços que as regras procuram
const pedacos = ['urgente', 'pix', 'CPF', 'clique', 'link', 'https://lina-demo.example', 'https://lina-dem0.example/x', 'bit.ly/a', '0x224d821f26aaa1258f4e9a8028efbc3102204117', '@linademo', 'não', 'código', 'senha', 'frase de recuperação', 'AnyDesk', 'Banco', 'Nubank', 'Itaú', 'gov.br', 'De: a@b.com', 'Reply-To: c@d.com', 'dmarc=fail', '\n', '.', ',', '"', ':', 'R$ 50', 'conta', 'bloqueada', 'xn--lina-9ya.example', 'ｌｉｎａ', '😀', '​'];
let fuzzErros = 0, fuzzMax = 0;
for (let i = 0; i < 3000; i++) {
  const n = 1 + Math.floor(Math.random() * 60);
  const t = Array.from({ length: n }, () => pedacos[Math.floor(Math.random() * pedacos.length)]).join(Math.random() < 0.5 ? ' ' : '');
  const a = performance.now();
  try { verify(t, reg); } catch { fuzzErros++; }
  fuzzMax = Math.max(fuzzMax, performance.now() - a);
}
// carteira: pedidos com lixo
let txErros = 0;
const lixo = [null, undefined, 1, '0x', '0xzz', 'x'.repeat(10_000), '0x' + 'f'.repeat(100_000), {}, [], [{}], [{ to: 1, data: {} }], [{ to: '0x' + '1'.repeat(40), data: '0x095ea7b3' }], [{ to: '0x' + '1'.repeat(40), data: '0x095ea7b3' + 'f'.repeat(63) }]];
for (const method of ['eth_sendTransaction', 'eth_signTypedData_v4', 'personal_sign', 'eth_sign', 'wallet_x', '']) for (const p of lixo) {
  try { analyzeWalletRequest({ method, params: p as any, origin: 'https://x.example' } as any, reg); } catch { txErros++; }
}
console.log('FUZZ', JSON.stringify({ mensagens: 3000, erros: fuzzErros, max_ms: +fuzzMax.toFixed(1), pedidosCarteiraComLixo: 6 * lixo.length, errosCarteira: txErros, piorHostil_ms: +pior.toFixed(1) }));
