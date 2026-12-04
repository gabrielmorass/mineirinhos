// Roda o conjunto de teste CEGO uma vez e escreve o relatório, sem ajustar nada.
// Uso: npm run validacao [-- caminho/do/conjunto.jsonl caminho/do/RESULTADO.md]
// Padrão: ../validacao/conjunto-cego.jsonl → ../validacao/RESULTADO.md
import { execSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { REGISTRY_PUBLIC_KEY } from '../src/core/publicKey.ts';
import { verifySignedRegistry } from '../src/core/registry.ts';
import { verify } from '../src/core/verify.ts';
import { agrupar, lerConjunto, montarEntrada, pct, placar, type Placar, type Resultado } from './validacao/conjunto.ts';

const raiz = new URL('../', import.meta.url);
const entrada = resolve(process.argv[2] ?? new URL('../validacao/conjunto-cego.jsonl', raiz).pathname);
const saida = resolve(process.argv[3] ?? new URL('../validacao/RESULTADO.md', raiz).pathname);

const bruto = await readFile(entrada, 'utf8');
const hash = createHash('sha256').update(bruto).digest('hex');
const { itens, problemas } = lerConjunto(bruto);
if (itens.length === 0) throw new Error(`Nenhum item lido de ${entrada}`);

// O mesmo registro assinado que a extensão usa, conferido pela assinatura.
const doc = JSON.parse(await readFile(new URL('static/registry.signed.json', raiz), 'utf8'));
const reg = await verifySignedRegistry(doc, REGISTRY_PUBLIC_KEY);
if (!reg.ok) throw new Error(`registro recusado: ${reg.reason}`);

const resultados: Resultado[] = itens.map((item) => {
  const v = verify(montarEntrada(item), reg.registry);
  const motivos = v.signals.map((s) => s.id.split(':')[0] ?? s.id);
  return { item, risco: v.risk, motivos, motivo: v.signals[0]?.reason ?? v.message };
});

let commit = 'desconhecido';
try {
  commit = execSync('git rev-parse --short HEAD', { encoding: 'utf8' }).trim();
} catch {
  // fora de um repositório git
}

// ---------- relatório ----------

const golpes = (rs: Resultado[]) => rs.filter((r) => r.item.tipo === 'golpe');
const legitimas = (rs: Resultado[]) => rs.filter((r) => r.item.tipo === 'legitima');
const literais = resultados.filter((r) => r.item.literal);
const parafrases = resultados.filter((r) => !r.item.literal);
const trecho = (s: string, n = 110) => {
  const t = s.replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n)}…` : t;
};
const celula = (s: string) => s.replace(/\|/g, '\\|');

function linhaPlacar(nome: string, g: Placar, l: Placar): string {
  return `| ${nome} | ${g.total} | **${g.perigo + g.atencao} (${pct(g.perigo + g.atencao, g.total)})** | ${g.perigo} | ${g.atencao} | **${g.baixo}** | ${l.total} | **${l.perigo}** | ${l.atencao} | ${l.baixo} |`;
}

const md: string[] = [];
md.push('# Validação cega: resultado');
md.push('');
md.push(`Rodado em ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC, no commit \`${commit}\`, **uma vez e sem ajustar nenhuma regra** antes.`);
md.push(`Conjunto: \`${entrada.split('/').slice(-2).join('/')}\`, ${itens.length} itens, SHA-256 \`${hash.slice(0, 16)}…\` (prova de que o conjunto não mudou depois).`);
md.push('');
md.push('Como ler: um **golpe** conta como pego se a ferramenta deu "atenção" ou "perigo", e como **perdido** se deu "baixo". Uma mensagem **legítima** em "perigo" é um alarme falso sério; em "atenção" é um aviso leve (por exemplo, "link fora da lista oficial da Lina", que vale para qualquer link de outra empresa).');
md.push('');
md.push('| Conjunto | Golpes | Pegos | Perigo | Atenção | Perdidos | Legítimas | Alarme falso (perigo) | Atenção | Sem alerta |');
md.push('| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
md.push(linhaPlacar('**Literais** (transcrição exata da fonte)', placar(golpes(literais)), placar(legitimas(literais))));
md.push(linhaPlacar('Parafraseados (reconstruídos da descrição)', placar(golpes(parafrases)), placar(legitimas(parafrases))));
md.push(linhaPlacar('Todos', placar(golpes(resultados)), placar(legitimas(resultados))));
md.push('');
md.push('O número principal é o dos **literais**: os parafraseados foram reescritos a partir de uma descrição e podem não ter as palavras exatas do golpe.');

md.push('');
md.push('## Golpes por categoria');
md.push('');
md.push('| Categoria | Golpes | Pegos | Perdidos |');
md.push('| --- | --- | --- | --- |');
for (const [cat, p] of agrupar(golpes(resultados), (r) => r.item.categoria)) {
  md.push(`| ${celula(cat)} | ${p.total} | ${p.perigo + p.atencao} (${pct(p.perigo + p.atencao, p.total)}) | ${p.baixo} |`);
}

md.push('');
md.push('## Por canal');
md.push('');
md.push('| Canal | Golpes pegos | Legítimas com alarme falso (perigo) |');
md.push('| --- | --- | --- |');
const canais = [...new Set(resultados.map((r) => r.item.canal))].sort();
for (const c of canais) {
  const g = placar(golpes(resultados).filter((r) => r.item.canal === c));
  const l = placar(legitimas(resultados).filter((r) => r.item.canal === c));
  md.push(`| ${celula(c)} | ${g.perigo + g.atencao} de ${g.total} | ${l.perigo} de ${l.total} |`);
}

md.push('');
md.push('## Golpes que passaram (deram "baixo")');
md.push('');
const perdidos = golpes(resultados).filter((r) => r.risco === 'baixo');
if (perdidos.length === 0) md.push('Nenhum.');
for (const r of perdidos) {
  md.push(`- **${r.item.id}** · ${celula(r.item.categoria)} · ${r.item.canal}${r.item.literal ? '' : ' · parafraseado'}: "${celula(trecho(r.item.texto))}" ([fonte](${r.item.fonte}))`);
}

md.push('');
md.push('## Legítimas em "perigo" (alarme falso sério)');
md.push('');
const alarmes = legitimas(resultados).filter((r) => r.risco === 'perigo');
if (alarmes.length === 0) md.push('Nenhuma.');
for (const r of alarmes) {
  md.push(`- **${r.item.id}** · ${celula(r.item.categoria)}: "${celula(trecho(r.item.texto))}". Motivo dado: ${celula(trecho(r.motivo, 160))} ([fonte](${r.item.fonte}))`);
}

md.push('');
md.push('## Legítimas em "atenção" (aviso leve)');
md.push('');
const leves = legitimas(resultados).filter((r) => r.risco === 'atencao');
if (leves.length === 0) md.push('Nenhuma.');
for (const r of leves) md.push(`- **${r.item.id}** · ${celula(r.item.categoria)}: ${celula(trecho(r.motivo, 140))}`);

md.push('');
md.push('## Quais regras pegaram os golpes');
md.push('');
const contagem = new Map<string, number>();
for (const r of golpes(resultados)) for (const m of new Set(r.motivos)) contagem.set(m, (contagem.get(m) ?? 0) + 1);
md.push('| Regra | Golpes em que apareceu |');
md.push('| --- | --- |');
for (const [m, n] of [...contagem.entries()].sort((a, b) => b[1] - a[1])) md.push(`| \`${m}\` | ${n} |`);

if (problemas.length > 0) {
  md.push('');
  md.push('## Linhas com problema no conjunto');
  md.push('');
  for (const p of problemas) md.push(`- linha ${p.linha}: ${p.motivo}`);
}

md.push('');
md.push('## Todos os itens');
md.push('');
md.push('| Id | Tipo | Canal | Categoria | Literal | Resultado | Primeiro motivo |');
md.push('| --- | --- | --- | --- | --- | --- | --- |');
for (const r of resultados) {
  md.push(`| ${r.item.id} | ${r.item.tipo} | ${r.item.canal} | ${celula(r.item.categoria)} | ${r.item.literal ? 'sim' : 'não'} | ${r.risco} | ${celula(trecho(r.motivo, 90))} |`);
}

await writeFile(saida, md.join('\n') + '\n');
await writeFile(saida.replace(/\.md$/, '.json'), JSON.stringify({ commit, sha256: hash, resultados: resultados.map((r) => ({ id: r.item.id, tipo: r.item.tipo, literal: r.item.literal, risco: r.risco, motivos: r.motivos })) }, null, 2) + '\n');

const g = placar(golpes(literais));
const l = placar(legitimas(literais));
console.log(`literais: golpes pegos ${g.perigo + g.atencao}/${g.total} (perdidos ${g.baixo}); legítimas em perigo ${l.perigo}/${l.total}, em atenção ${l.atencao}/${l.total}`);
console.log(`relatório: ${saida}`);
if (problemas.length > 0) console.log(`${problemas.length} linha(s) com problema: ver o relatório`);
