// Análise do dataset do modelo antigo: tamanho, rótulos, duplicatas, "moldes", domínio e dados pessoais.
// Uso: node --max-old-space-size=4096 nlp/analisar-dataset.mjs "nlp/dados/dataset_corrigido (1).csv"
// O dataset fica fora do git (nlp/dados/ está no .gitignore).
import { readFileSync } from 'node:fs';

const arquivo = process.argv[2];
const texto = readFileSync(arquivo, 'utf8');

// CSV simples com aspas (RFC 4180)
function* linhas(s) {
  let campo = '', linha = [], aspas = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (aspas) {
      if (c === '"' && s[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') aspas = false;
      else campo += c;
    } else if (c === '"') aspas = true;
    else if (c === ',') { linha.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      linha.push(campo); campo = '';
      yield linha; linha = [];
    } else campo += c;
  }
  if (campo || linha.length) { linha.push(campo); yield linha; }
}

const it = linhas(texto);
const cab = it.next().value;
const rows = [];
for (const l of it) if (l.length >= 2 && l.join('').trim()) rows.push({ t: l[0], y: l[1] });

const contar = (arr) => arr.reduce((m, k) => m.set(k, (m.get(k) ?? 0) + 1), new Map());
console.log('cabeçalho:', cab);
console.log('linhas:', rows.length);
console.log('rótulos:', Object.fromEntries(contar(rows.map((r) => r.y))));

const unicos = new Set(rows.map((r) => r.t));
console.log('textos únicos:', unicos.size, `(${((100 * unicos.size) / rows.length).toFixed(2)}%)`);

// "Molde": troca números, valores, datas, nomes próprios simples e URLs por marcadores
const molde = (t) => t
  .replace(/https?:\/\/\S+/g, '<URL>')
  .replace(/\b[\w.+-]+@[\w-]+\.[\w.]+\b/g, '<EMAIL>')
  .replace(/R\$ ?[\d.,]+/g, '<VALOR>')
  .replace(/\d+/g, '<N>')
  .replace(/\b(Olá|Oi|Prezad[oa]|Caro|Cara)\s+[A-ZÁÉÍÓÚÂÊÔÃÕÇ][a-záéíóúâêôãõç]+/g, '$1 <NOME>');
const moldes = contar(rows.map((r) => molde(r.t)));
console.log('moldes distintos:', moldes.size);
const topo = [...moldes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
for (const [m, n] of topo) console.log(`  ${n}×  ${m.slice(0, 110)}`);

// moldes por rótulo
for (const y of new Set(rows.map((r) => r.y))) {
  console.log(`moldes em "${y}":`, new Set(rows.filter((r) => r.y === y).map((r) => molde(r.t))).size);
}

// Conflito: mesmo molde com os dois rótulos
const porMolde = new Map();
for (const r of rows) { const m = molde(r.t); porMolde.set(m, (porMolde.get(m) ?? new Set()).add(r.y)); }
console.log('moldes com os dois rótulos:', [...porMolde.values()].filter((s) => s.size > 1).length);

// Domínio: finanças/cripto
const temas = {
  'pix': /\bpix\b/i, 'cripto/carteira': /cripto|bitcoin|btc|ethereum|usdt|carteira digital|wallet|token|nft|airdrop/i,
  'seed/chave': /frase de recupera|seed|chave privada|12 palavras/i, 'investimento': /investiment|rendiment|lucro|cota|corretora|a[çc][õo]es/i,
  'banco/cartão': /banco|cart[ãa]o|fatura|boleto/i, 'assessor': /assessor|gerente|consultor/i,
};
for (const [nome, re] of Object.entries(temas)) {
  const n = rows.filter((r) => re.test(r.t)).length;
  console.log(`tema ${nome}: ${n} (${((100 * n) / rows.length).toFixed(1)}%)`);
}

// Dados pessoais
const pii = {
  'e-mail': /\b[\w.+-]+@[\w-]+\.[a-z]{2,}\b/i, 'CPF': /\b\d{3}\.\d{3}\.\d{3}-\d{2}\b/, 'telefone': /\(?\d{2}\)?\s?9?\d{4}-?\d{4}\b/,
  'cartão (16 dígitos)': /\b(?:\d{4}[ -]?){3}\d{4}\b/,
};
for (const [nome, re] of Object.entries(pii)) {
  const achados = rows.filter((r) => re.test(r.t));
  console.log(`PII ${nome}: ${achados.length}` + (achados[0] ? ` · ex.: ${achados[0].t.match(re)[0]}` : ''));
}
const tam = rows.map((r) => r.t.length).sort((a, b) => a - b);
console.log('tamanho (caracteres): mediana', tam[tam.length >> 1], '· máx', tam.at(-1));
