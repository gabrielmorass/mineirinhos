// Confere se cada item LITERAL do conjunto cego está mesmo na fonte: baixa a página e procura trechos
// de 5 palavras da mensagem no texto dela. Sites que bloqueiam acesso automático ficam para conferência à mão.
// Uso: npm run validacao:fontes [-- caminho/do/conjunto.jsonl]   (acessa a internet: só as URLs de fonte do conjunto)
import { readFileSync } from 'node:fs';
const arquivo = process.argv[2] ?? new URL('../../../validacao/conjunto-cego.jsonl', import.meta.url).pathname;
const itens = readFileSync(arquivo, 'utf8').split('\n').filter((x) => x.trim().startsWith('{')).map((x) => JSON.parse(x));
const norm = (s) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/&[a-z#0-9]+;/g, ' ').replace(/<[^>]+>/g, ' ').replace(/[^a-z0-9$]+/g, ' ').trim();
// Todos os itens: a fonte existe? é uma página específica (não a inicial)? o "trecho_da_fonte" está nela?
// Os literais, além disso, têm a mensagem procurada na página.
const contagem = { ok: 0, inexistente: 0, bloqueada: 0, inicial: 0, semTrecho: 0 };
for (const i of itens) {
  let pagina = '';
  let caminho = '/';
  try { caminho = new URL(i.fonte).pathname; } catch {}
  if (caminho === '/' || caminho === '') { contagem.inicial++; console.log(`${i.id} · fonte é a página inicial de um site: descartar`); continue; }
  try {
    const r = await fetch(i.fonte, { signal: AbortSignal.timeout(20000) });
    if (r.status === 404 || r.status === 410) { contagem.inexistente++; console.log(`${i.id} · fonte ${r.status} (página não existe): descartar`); continue; }
    if (!r.ok) { contagem.bloqueada++; console.log(`${i.id} · fonte ${r.status} (bloqueia acesso automático): conferir à mão`); continue; }
    pagina = norm(await r.text());
  } catch (e) { contagem.bloqueada++; console.log(`${i.id} · fonte não respondeu: conferir à mão`); continue; }
  if (i.trecho_da_fonte !== undefined) {
    const trecho = norm(String(i.trecho_da_fonte));
    if (trecho.split(' ').length < 8 || !pagina.includes(trecho)) { contagem.semTrecho++; console.log(`${i.id} · trecho_da_fonte não está na página: descartar`); continue; }
  }
  contagem.ok++;
  if (!i.literal) continue;
  // trechos de 5 palavras da mensagem (sem marcadores [NOME] e links desarmados)
  const palavras = norm(i.texto.replace(/\[[A-Z]+\]|hxxps?:\S+|\S+\[\.\]\S+/g, ' ')).split(' ').filter(Boolean);
  const trechos = [];
  for (let k = 0; k + 5 <= palavras.length; k += 3) trechos.push(palavras.slice(k, k + 5).join(' '));
  const achados = trechos.filter((t) => pagina.includes(t)).length;
  const taxa = trechos.length ? achados / trechos.length : 0;
  console.log(`${i.id} · ${(100 * taxa).toFixed(0).padStart(3)}% dos trechos encontrados na página${taxa < 0.5 ? '  <-- conferir' : ''}`);
}
console.log(`\nfonte conferida: ${contagem.ok} · página inexistente: ${contagem.inexistente} · página inicial: ${contagem.inicial} · trecho ausente: ${contagem.semTrecho} · bloqueada (à mão): ${contagem.bloqueada}`);
