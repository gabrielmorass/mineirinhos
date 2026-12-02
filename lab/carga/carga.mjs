// Teste de sobrecarga do cartório (nível difícil do desafio 10): o serviço fica de pé sob ataque?
//
// Sobe três versões do cartório, só em 127.0.0.1:
//   original              · sem nenhuma defesa
//   corrigido sem limite  · com as correções, mas LIMITE_POR_IP=0 (para medir o efeito do limite)
//   corrigido             · completo
// Para cada uma, ataca a partir de 127.0.0.1 enquanto um CLIENTE LEGÍTIMO, de outro endereço (127.0.0.2),
// consulta a cadeia a cada 100 ms. Mede quantos pedidos legítimos foram atendidos e em quanto tempo.
// Também recebe os alertas de incidente (webhook local) e confere se o corrigido avisou.
//
// Uso: node lab/carga/carga.mjs [pasta-de-saída]     (DURACAO_S=8 por cenário de ataque)
// Saída: resultados.json, RESULTADOS.md, atendimento.svg e latencia.svg na pasta de saída.
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SAIDA = resolve(process.argv[2] ?? join(AQUI, 'resultados'));
const DURACAO_MS = Number(process.env.DURACAO_S ?? 8) * 1000;
const PORTA_ALERTAS = 4199; // cuidado: o fetch bloqueia algumas portas (ex.: 4190), e o alerta falharia com "bad port"
mkdirSync(SAIDA, { recursive: true });

const VERSOES = [
  { id: 'original', nome: 'Original', arquivo: 'original/servidor.mjs', porta: 4180, env: {} },
  { id: 'sem-limite', nome: 'Corrigido sem limite por IP', arquivo: 'corrigido/servidor.mjs', porta: 4181, env: { LIMITE_POR_IP: '0' } },
  { id: 'corrigido', nome: 'Corrigido', arquivo: 'corrigido/servidor.mjs', porta: 4182, env: {} },
];

const CORPO_GIGANTE = Buffer.from(`{"email":"${'a'.repeat(8 * 1024 * 1024)}","senha":"x"}`);
const CENARIOS = [
  { id: 'sem-ataque', nome: 'Sem ataque', duracao: 3000, atacantes: 0 },
  {
    id: 'logins',
    nome: 'Enxurrada de logins',
    descricao: '64 conexões em paralelo tentando logins, cada um com um e-mail diferente (foge do freio por conta)',
    duracao: DURACAO_MS,
    atacantes: 64,
    pedido: (i) => ({ caminho: '/login', corpo: Buffer.from(JSON.stringify({ email: `robo-${i}@ataque.test`, senha: `chute-${i}` })) }),
  },
  {
    id: 'corpos',
    nome: 'Corpos gigantes',
    descricao: '6 conexões em paralelo enviando pedidos de 8 MB',
    duracao: DURACAO_MS,
    atacantes: 6,
    pedido: () => ({ caminho: '/login', corpo: CORPO_GIGANTE }),
  },
];

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));
const percentil = (lista, p) => {
  if (lista.length === 0) return 0;
  const ord = [...lista].sort((a, b) => a - b);
  return ord[Math.min(ord.length - 1, Math.ceil((p / 100) * ord.length) - 1)];
};

// ---------- receptor de alertas (faz o papel do Discord/Slack) ----------
const alertas = [];
const receptor = http.createServer((req, res) => {
  let corpo = '';
  req.on('data', (c) => (corpo += c));
  req.on('end', () => {
    try {
      const { incidente } = JSON.parse(corpo);
      alertas.push({ versao: req.url.split('/').pop(), tipo: incidente?.tipo, resumo: incidente?.resumo });
    } catch {
      // ignora corpo inválido
    }
    res.end('ok');
  });
});
await new Promise((r) => receptor.listen(PORTA_ALERTAS, '127.0.0.1', r));

// ---------- pedidos ----------
function pedir({ porta, metodo = 'GET', caminho, corpo, endereco, agente, limite = 2000 }) {
  return new Promise((resolver) => {
    const inicio = performance.now();
    const req = http.request(
      { host: '127.0.0.1', port: porta, method: metodo, path: caminho, localAddress: endereco, agent: agente, headers: corpo ? { 'content-type': 'application/json', 'content-length': corpo.length } : {} },
      (res) => {
        res.resume();
        res.on('end', () => resolver({ status: res.statusCode, ms: performance.now() - inicio }));
      },
    );
    req.setTimeout(limite, () => req.destroy(new Error('tempo esgotado')));
    req.on('error', (err) => resolver({ status: err.message === 'tempo esgotado' ? 'tempo' : 'erro', ms: Math.min(performance.now() - inicio, limite) }));
    if (corpo) req.end(corpo);
    else req.end();
  });
}

async function rodarCenario(versao, cenario) {
  let ativo = true;
  const agente = new http.Agent({ keepAlive: true, maxSockets: Math.max(1, cenario.atacantes) });
  const ataque = { total: 0, status: {} };
  const atacantes = Array.from({ length: cenario.atacantes }, async (_, w) => {
    let i = w * 1_000_000;
    while (ativo) {
      const { caminho, corpo } = cenario.pedido(i++);
      const r = await pedir({ porta: versao.porta, metodo: 'POST', caminho, corpo, endereco: '127.0.0.1', agente, limite: 5000 });
      ataque.total++;
      const chave = typeof r.status === 'number' ? String(r.status) : r.status;
      ataque.status[chave] = (ataque.status[chave] ?? 0) + 1;
    }
  });
  // cliente legítimo, de outro endereço
  const legitimo = [];
  const sonda = (async () => {
    const fim = Date.now() + cenario.duracao;
    while (Date.now() < fim) {
      const r = await pedir({ porta: versao.porta, caminho: '/cadeia', endereco: '127.0.0.2', limite: 2000 });
      legitimo.push({ ok: r.status === 200, ms: r.ms });
      await dormir(100);
    }
  })();
  await sonda;
  ativo = false;
  await Promise.race([Promise.all(atacantes), dormir(6000)]);
  agente.destroy();
  const tempos = legitimo.map((x) => (x.ok ? x.ms : 2000));
  return {
    legitimos: legitimo.length,
    atendidos: legitimo.filter((x) => x.ok).length,
    atendimento: legitimo.length ? (100 * legitimo.filter((x) => x.ok).length) / legitimo.length : 0,
    p50: percentil(tempos, 50),
    p95: percentil(tempos, 95),
    ataque: { pedidos: ataque.total, porSegundo: ataque.total / (cenario.duracao / 1000), status: ataque.status },
  };
}

// ---------- execução ----------
const resultados = {};
const logServidores = [];
for (const versao of VERSOES) {
  const dados = mkdtempSync(join(tmpdir(), `carga-${versao.id}-`));
  const proc = spawn(process.execPath, ['--no-warnings', join(AQUI, '..', 'cartorio', versao.arquivo)], {
    env: { ...process.env, ...versao.env, PORT: String(versao.porta), CARTORIO_DADOS: dados, ALERTA_WEBHOOK: `http://127.0.0.1:${PORTA_ALERTAS}/alerta/${versao.id}` },
    stdio: ['ignore', 'ignore', 'pipe'],
  });
  proc.stderr.on('data', (d) => {
    for (const l of String(d).split(/\r?\n/)) if (/INCIDENTE|webhook/.test(l)) logServidores.push(`${versao.id}: ${l.trim()}`);
  });
  for (let i = 0; i < 50; i++) {
    if ((await pedir({ porta: versao.porta, caminho: '/cadeia', limite: 500 })).status === 200) break;
    await dormir(100);
  }
  resultados[versao.id] = {};
  for (const cenario of CENARIOS) {
    process.stdout.write(`${versao.nome.padEnd(28)} · ${cenario.nome.padEnd(20)} `);
    const r = await rodarCenario(versao, cenario);
    resultados[versao.id][cenario.id] = r;
    console.log(`atendidos ${r.atendimento.toFixed(0).padStart(3)}% · p50 ${r.p50.toFixed(0).padStart(4)} ms · p95 ${r.p95.toFixed(0).padStart(4)} ms · ataque ${r.ataque.porSegundo.toFixed(0)} pedidos/s`);
    await dormir(1000); // deixa o servidor respirar entre cenários
  }
  proc.kill();
  await dormir(500);
}
await dormir(1000); // alertas atrasados
if (process.env.MOSTRAR_LOG) for (const l of logServidores) console.log(l);
receptor.close();

writeFileSync(join(SAIDA, 'resultados.json'), JSON.stringify({ quando: new Date().toISOString(), duracaoS: DURACAO_MS / 1000, resultados, alertas }, null, 2));

// ---------- gráficos (SVG estático, sem dependências) ----------
// Paleta categórica validada (ordem fixa): azul, laranja, verde-água. Contraste baixo de 2 tons
// sobre o branco: por isso cada barra tem o valor escrito e há a tabela no RESULTADOS.md.
const CORES = ['#257de0', '#f47230', '#00b894'];
const ATAQUES = CENARIOS.filter((c) => c.atacantes > 0);
const GRUPOS = CENARIOS;
function grafico({ titulo, subtitulo, valor, maximo, formato, arquivo }) {
  const L = 760;
  const A = 340;
  const m = { e: 56, d: 16, t: 70, b: 70 };
  const largura = L - m.e - m.d;
  const altura = A - m.t - m.b;
  const grupo = largura / GRUPOS.length;
  const barra = Math.min(46, (grupo - 40) / VERSOES.length - 2);
  const y = (v) => m.t + altura - (Math.min(v, maximo) / maximo) * altura;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">\n`;
  svg += `<rect width="${L}" height="${A}" fill="#ffffff"/>\n`;
  svg += `<text x="${m.e}" y="26" font-size="16" font-weight="700" fill="#1f2328">${esc(titulo)}</text>\n`;
  svg += `<text x="${m.e}" y="46" font-size="12" fill="#59636e">${esc(subtitulo)}</text>\n`;
  for (let k = 0; k <= 4; k++) {
    const v = (maximo * k) / 4;
    svg += `<line x1="${m.e}" x2="${L - m.d}" y1="${y(v)}" y2="${y(v)}" stroke="#e6e8eb" stroke-width="1"/>\n`;
    svg += `<text x="${m.e - 8}" y="${y(v) + 4}" font-size="11" fill="#59636e" text-anchor="end">${esc(formato(v))}</text>\n`;
  }
  GRUPOS.forEach((c, g) => {
    const x0 = m.e + g * grupo + (grupo - (barra + 2) * VERSOES.length) / 2;
    VERSOES.forEach((v, s) => {
      const val = resultados[v.id][c.id][valor];
      const x = x0 + s * (barra + 2);
      const topo = y(val);
      const h = Math.max(1, m.t + altura - topo);
      const r = Math.min(4, h, barra / 2);
      // barra com cantos arredondados só em cima (ancorada na base)
      svg += `<path d="M${x},${m.t + altura} V${topo + r} Q${x},${topo} ${x + r},${topo} H${x + barra - r} Q${x + barra},${topo} ${x + barra},${topo + r} V${m.t + altura} Z" fill="${CORES[s]}"><title>${esc(`${v.nome} · ${c.nome}: ${formato(val)}`)}</title></path>\n`;
      svg += `<text x="${x + barra / 2}" y="${topo - 6}" font-size="11" fill="#1f2328" text-anchor="middle">${esc(formato(val))}</text>\n`;
    });
    svg += `<text x="${m.e + g * grupo + grupo / 2}" y="${m.t + altura + 20}" font-size="12" fill="#1f2328" text-anchor="middle">${esc(c.nome)}</text>\n`;
  });
  svg += `<line x1="${m.e}" x2="${L - m.d}" y1="${m.t + altura}" y2="${m.t + altura}" stroke="#8c959f" stroke-width="1"/>\n`;
  let lx = m.e;
  VERSOES.forEach((v, s) => {
    svg += `<rect x="${lx}" y="${A - 24}" width="12" height="12" rx="3" fill="${CORES[s]}"/><text x="${lx + 18}" y="${A - 14}" font-size="12" fill="#1f2328">${esc(v.nome)}</text>\n`;
    lx += 30 + v.nome.length * 7;
  });
  svg += '</svg>\n';
  writeFileSync(join(SAIDA, arquivo), svg);
}
// Escala do tempo de resposta ajustada aos dados (teto "redondo" acima do maior p95).
const maiorP95 = Math.max(...VERSOES.flatMap((v) => CENARIOS.map((c) => resultados[v.id][c.id].p95)));
const tetoP95 = [25, 50, 100, 200, 500, 1000, 2000].find((t) => t >= maiorP95 * 1.15) ?? 2000;
grafico({
  titulo: 'Cliente legítimo: tempo de resposta durante o ataque (p95)',
  subtitulo: 'Consulta à cadeia a cada 100 ms, de outro endereço. 95% das consultas responderam em até este tempo',
  valor: 'p95',
  maximo: tetoP95,
  formato: (v) => `${Math.round(v).toLocaleString('pt-BR')} ms`,
  arquivo: 'latencia.svg',
});

// Tentativas de senha que chegaram a ser conferidas (respostas 401) por segundo, na enxurrada de logins.
// Vai de dezenas de milhares a quase zero: escala logarítmica, com o valor escrito em cada barra.
for (const v of VERSOES) {
  const r = resultados[v.id].logins;
  r.senhasPorSegundo = (r.ataque.status['401'] ?? 0) / (DURACAO_MS / 1000);
}
function graficoSenhas(arquivo) {
  const L = 760;
  const A = 230;
  const m = { e: 210, d: 70, t: 64, b: 36 };
  const largura = L - m.e - m.d;
  const passo = (A - m.t - m.b) / VERSOES.length;
  const barra = Math.min(30, passo - 10);
  const maxLog = Math.ceil(Math.log10(Math.max(10, ...VERSOES.map((v) => resultados[v.id].logins.senhasPorSegundo))));
  const x = (val) => m.e + (Math.log10(Math.max(1, val)) / maxLog) * largura;
  const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}" font-family="system-ui, -apple-system, 'Segoe UI', sans-serif">\n<rect width="${L}" height="${A}" fill="#ffffff"/>\n`;
  svg += `<text x="16" y="26" font-size="16" font-weight="700" fill="#1f2328">Senhas que o atacante conseguiu testar, por segundo</text>\n`;
  svg += `<text x="16" y="46" font-size="12" fill="#59636e">Enxurrada de logins com e-mails trocados; conta só as tentativas que chegaram a ser conferidas (escala logarítmica)</text>\n`;
  for (let k = 0; k <= maxLog; k++) {
    const gx = m.e + (k / maxLog) * largura;
    svg += `<line x1="${gx}" x2="${gx}" y1="${m.t - 6}" y2="${A - m.b}" stroke="#e6e8eb"/><text x="${gx}" y="${A - m.b + 16}" font-size="11" fill="#59636e" text-anchor="middle">${(10 ** k).toLocaleString('pt-BR')}</text>\n`;
  }
  VERSOES.forEach((v, s) => {
    const val = resultados[v.id].logins.senhasPorSegundo;
    const y0 = m.t + s * passo + (passo - barra) / 2;
    const fim = Math.max(m.e + 2, x(val));
    const r = Math.min(4, barra / 2, fim - m.e);
    svg += `<text x="${m.e - 10}" y="${y0 + barra / 2 + 4}" font-size="12" fill="#1f2328" text-anchor="end">${esc(v.nome)}</text>\n`;
    svg += `<path d="M${m.e},${y0} H${fim - r} Q${fim},${y0} ${fim},${y0 + r} V${y0 + barra - r} Q${fim},${y0 + barra} ${fim - r},${y0 + barra} H${m.e} Z" fill="${CORES[s]}"><title>${esc(`${v.nome}: ${val.toFixed(1)} senhas por segundo`)}</title></path>\n`;
    svg += `<text x="${fim + 8}" y="${y0 + barra / 2 + 4}" font-size="12" font-weight="600" fill="#1f2328">${esc(val >= 10 ? Math.round(val).toLocaleString('pt-BR') : val.toFixed(1).replace('.', ','))}/s</text>\n`;
  });
  svg += '</svg>\n';
  writeFileSync(join(SAIDA, arquivo), svg);
}
graficoSenhas('senhas.svg');

// ---------- relatório ----------
const linha = (v, c) => {
  const r = resultados[v.id][c.id];
  const st = Object.entries(r.ataque.status).map(([k, n]) => `${k}: ${n}`).join(', ') || '—';
  return `| ${v.nome} | ${c.nome} | ${r.atendimento.toFixed(0)}% (${r.atendidos}/${r.legitimos}) | ${r.p50.toFixed(0)} ms | ${r.p95.toFixed(0)} ms | ${c.atacantes ? `${r.ataque.porSegundo.toFixed(0)}/s · ${st}` : '—'} |`;
};
let md = `# Teste de sobrecarga do cartório: resultados

Gerado por [\`carga.mjs\`](../carga.mjs) em ${new Date().toLocaleString('pt-BR')}, ${DURACAO_MS / 1000} s por cenário de ataque, tudo em \`127.0.0.1\` (só a nossa cópia).

![Senhas testadas por segundo](senhas.svg)

![Tempo de resposta p95](latencia.svg)

| Versão | Cenário | Cliente legítimo atendido | p50 | p95 | Ataque (pedidos/s · respostas) |
| --- | --- | --- | --- | --- | --- |
${VERSOES.flatMap((v) => CENARIOS.map((c) => linha(v, c))).join('\n')}

Cenários de ataque: ${ATAQUES.map((c) => `**${c.nome}**: ${c.descricao}`).join('; ')}.

## Alertas de incidente recebidos (webhook)

${alertas.length ? alertas.map((a) => `- **${VERSOES.find((v) => v.id === a.versao)?.nome ?? a.versao}** · \`${a.tipo}\`: ${a.resumo}`).join('\n') : 'Nenhum.'}
`;
writeFileSync(join(SAIDA, 'RESULTADOS.md'), md);

// ---------- critérios: o corrigido precisa ficar de pé e avisar ----------
const falhas = [];
for (const c of ATAQUES) {
  const r = resultados.corrigido[c.id];
  if (r.atendimento < 95) falhas.push(`corrigido · ${c.nome}: só ${r.atendimento.toFixed(0)}% atendidos (mínimo 95%)`);
  if (r.p95 > 1000) falhas.push(`corrigido · ${c.nome}: p95 de ${r.p95.toFixed(0)} ms (máximo 1.000 ms)`);
}
if (!alertas.some((a) => a.versao === 'corrigido' && a.tipo === 'pico-de-requisicoes')) falhas.push('corrigido: nenhum alerta de pico de requisições');
console.log(`\nAlertas recebidos: ${alertas.length}. Saída em ${SAIDA}`);
if (falhas.length) {
  console.log('\nO corrigido NÃO passou:\n- ' + falhas.join('\n- '));
  process.exit(1);
}
console.log('\nO corrigido ficou de pé nos dois ataques e disparou o alerta de incidente.');
