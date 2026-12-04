// Auditoria de acessibilidade no Chrome real, temas claro e escuro: contraste de todo texto visível (WCAG AA: 4,5:1,
// ou 3:1 para texto grande), controles sem nome acessível, imagens sem alt e navegação por Tab com indicador de foco.
// Cobre a página, a importação, o popup e as telas em shadow DOM fechado (tela da Lina, faixa, aviso do Gmail).
// Uso: npm run build && npm run acessibilidade   (sai com erro se houver falha)
// Teste de ponta a ponta da camada da carteira, num Chrome de verdade com a extensão carregada.
// Abre a dapp de demonstração (carteira falsa), dispara pedidos e confere a tela da Lina.
// Uso: npm run build && node scripts/e2e-carteira.mjs [pasta-para-prints]
// Requer Google Chrome instalado. Não usa rede: tudo roda em 127.0.0.1 com dados fictícios.
//
// O Chrome atual não aceita --load-extension; o caminho suportado para testes é o comando
// Extensions.loadUnpacked do protocolo de depuração, via --remote-debugging-pipe.
import { execFileSync, spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createServer as createServerHttps } from 'node:https';
import { tmpdir } from 'node:os';
import { extname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DIST = join(RAIZ, 'dist');
const DIST_WEB = join(RAIZ, 'dist-web');
const PRINTS = process.argv[2] ? resolve(process.argv[2]) : null;
const CHROME =
  process.env.CHROME_PATH ??
  [
    'C:/Program Files/Google/Chrome/Application/chrome.exe',
    '/usr/bin/google-chrome',
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  ].find((p) => existsSync(p));
if (!CHROME) throw new Error('Chrome não encontrado (defina CHROME_PATH).');
if (!existsSync(join(DIST, 'inpage.js'))) throw new Error('Rode npm run build antes.');

// ---------- servidor local da dapp ----------
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };
const servidor = createServer((req, res) => {
  const caminho = new URL(req.url, 'http://x').pathname.replace(/^\/+/, '') || 'index.html';
  const arquivo = join(DIST_WEB, caminho);
  if (!arquivo.startsWith(DIST_WEB) || !existsSync(arquivo)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' }).end(readFileSync(arquivo));
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const PORTA = servidor.address().port;
const URL_DAPP = `http://127.0.0.1:${PORTA}/dapp-demo.html`;

// ---------- "site da empresa" em HTTPS (para adicionar a empresa pelo domínio, /.well-known/e-oficial.json) ----------
// Certificado de teste gerado na hora; o Chrome do teste aponta bancoazul.example:443 (e o do golpista) para cá.
let configPublicada = null; // preenchida quando a página assina a configuração do Banco Azul
let servidorTls = null;
let PORTA_TLS = 0;
try {
  const dir = mkdtempSync(join(tmpdir(), 'mineirinhos-tls-'));
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-keyout', join(dir, 'k.pem'), '-out', join(dir, 'c.pem'), '-days', '1', '-subj', '/CN=bancoazul.example'], { stdio: 'ignore' });
  servidorTls = createServerHttps({ key: readFileSync(join(dir, 'k.pem')), cert: readFileSync(join(dir, 'c.pem')) }, (req, res) => {
    // Página com a MESMA estrutura do Gmail (remetente em span.gD[email], corpo em div.a3s), para testar sem conta real.
    if ((req.headers.host ?? '').startsWith('mail.google.com')) {
      const golpe = req.url.includes('golpe');
      const remetente = golpe ? '<span class="gD" email="suporte.lina@gmail.com" name="Suporte Lina">Suporte Lina</span>' : '<span class="gD" email="ana.souza@empresaabc.example" name="Ana Souza">Ana Souza</span>';
      const corpo = golpe
        ? 'Sua conta será suspensa hoje. Para regularizar, <a href="https://lina-atualizacao.com/entrar">clique aqui</a>.'
        : 'Oi! Segue a ata da reunião de ontem. Abraço.';
      return res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }).end(`<!doctype html><meta charset="utf-8"><div class="adn"><h2 class="hP">Assunto</h2>${remetente}<div class="a3s">${corpo}</div></div>`);
    }
    if (req.url !== '/.well-known/e-oficial.json' || !configPublicada) return res.writeHead(404).end();
    res.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(configPublicada));
  });
  await new Promise((r) => servidorTls.listen(0, '127.0.0.1', r));
  PORTA_TLS = servidorTls.address().port;
} catch {
  console.log('(sem openssl: as conferências de "adicionar pelo site da empresa" ficam de fora)');
}

// ---------- Chrome + CDP pela pipe ----------
const perfil = mkdtempSync(join(tmpdir(), 'mineirinhos-e2e-'));
const chrome = spawn(
  CHROME,
  [
    '--headless=new',
    '--remote-debugging-pipe',
    '--enable-unsafe-extension-debugging',
    `--user-data-dir=${perfil}`,
    '--no-first-run',
    '--no-default-browser-check',
    '--window-size=1000,900',
    // Só neste teste: os domínios de demonstração apontam para o servidor local (eles não existem na internet).
    `--host-resolver-rules=${PORTA_TLS ? `MAP bancoazul.example:443 127.0.0.1:${PORTA_TLS}, MAP banc0azul.example:443 127.0.0.1:${PORTA_TLS}, MAP mail.google.com:443 127.0.0.1:${PORTA_TLS}, ` : ''}MAP lina-dem0.example 127.0.0.1, MAP lina-demo.example 127.0.0.1, MAP banc0azul.example 127.0.0.1, MAP bancoazul.example 127.0.0.1, MAP premios-bancoazul.example 127.0.0.1`,
    // Só neste teste: o "site da empresa" em HTTPS usa um certificado gerado agora.
    ...(PORTA_TLS ? ['--ignore-certificate-errors'] : []),
    // Runners Ubuntu 24.04 restringem o sandbox do Chrome; só no CI, e só para esta página de teste local.
    ...(process.env.CI ? ['--no-sandbox'] : []),
    // Chrome anterior ao 137 (ex.: uma máquina local desatualizada) só tem Ed25519 no WebCrypto com esta flag.
    ...(process.env.E2E_ED25519_FLAG ? ['--enable-experimental-web-platform-features'] : []),
    'about:blank',
  ],
  { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'] },
);
const [, , , escrita, leitura] = chrome.stdio;

let proximoId = 1;
const aguardando = new Map();
const ouvintes = [];
let buffer = '';
leitura.on('data', (pedaco) => {
  buffer += pedaco.toString('utf8');
  let fim;
  while ((fim = buffer.indexOf('\0')) >= 0) {
    const msg = JSON.parse(buffer.slice(0, fim));
    buffer = buffer.slice(fim + 1);
    if (msg.id && aguardando.has(msg.id)) {
      const { ok, erro } = aguardando.get(msg.id);
      aguardando.delete(msg.id);
      msg.error ? erro(new Error(`${msg.error.message} (${JSON.stringify(msg.error.data ?? '')})`)) : ok(msg.result);
    } else if (msg.method) {
      for (const f of ouvintes) f(msg);
    }
  }
});
const cdp = (method, params = {}, sessionId) =>
  new Promise((ok, erro) => {
    const id = proximoId++;
    aguardando.set(id, { ok, erro });
    escrita.write(JSON.stringify({ id, method, params, sessionId }) + '\0');
  });

const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
let totalFalhas = 0;
const AUDITAR_FN = String.raw`function () { const RAIZ = this && this.nodeType ? this : document.body;
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const p = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return { r: p[0], g: p[1], b: p[2], a: p[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const mix = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const fundo = (el) => { const pilha = []; let imagem = false; for (let e = el; e; e = e.parentElement || (e.getRootNode() instanceof ShadowRoot ? e.getRootNode().host : null)) { const cs = getComputedStyle(e); if (cs.backgroundImage !== 'none') imagem = true; const c = parse(cs.backgroundColor); if (c && c.a > 0) { pilha.push(c); if (c.a >= 1) break; } } let base = { r: 255, g: 255, b: 255, a: 1 }; const html = parse(getComputedStyle(document.documentElement).backgroundColor); if (pilha.length === 0 || pilha[pilha.length - 1].a < 1) { if (html && html.a) base = html; } for (let i = pilha.length - 1; i >= 0; i--) base = mix(pilha[i], base); return { cor: base, imagem }; };
  const visivel = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.1 && !el.closest('[hidden]'); };
  const falhas = []; const vistos = new Set();
  const w = document.createTreeWalker(RAIZ, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode()); ) {
    if (!n.textContent.trim()) continue; const el = n.parentElement; if (!el || vistos.has(el) || !visivel(el)) continue; vistos.add(el);
    if (el.closest('option, script, style')) continue;
    const cs = getComputedStyle(el); let fg = parse(cs.color); const { cor, imagem } = fundo(el); if (!fg) continue; if (fg.a < 1) fg = mix(fg, cor);
    const L1 = lum(fg), L2 = lum(cor); const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const px = parseFloat(cs.fontSize), bold = Number(cs.fontWeight) >= 700; const grande = px >= 24 || (bold && px >= 18.66);
    const min = grande ? 3 : 4.5;
    if (ratio < min) falhas.push({ tipo: 'contraste', ratio: +ratio.toFixed(2), min, texto: n.textContent.trim().slice(0, 50), sel: el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.split(' ').join('.') : ''), imagem });
  }
  for (const img of RAIZ.querySelectorAll('img')) if (!img.hasAttribute('alt')) falhas.push({ tipo: 'img-sem-alt', sel: img.src.slice(-40) });
  if (RAIZ === document.body && !document.documentElement.lang) falhas.push({ tipo: 'sem-lang' });
  return falhas;
}`;
const AUDITAR = `(${AUDITAR_FN}).call(document.body)`;
const FOCO = String.raw`(() => { const el = document.activeElement; if (!el || el === document.body) return null; let a = el; while (a.shadowRoot && a.shadowRoot.activeElement) a = a.shadowRoot.activeElement; const cs = getComputedStyle(a); const visivel = (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none'; const r = a.getBoundingClientRect(); return { sel: a.tagName.toLowerCase() + (a.id ? '#' + a.id : '') + (a.className && typeof a.className === 'string' ? '.' + a.className.split(' ').join('.') : ''), texto: (a.textContent || a.value || a.getAttribute('aria-label') || '').trim().slice(0, 40), visivel, naTela: r.width > 0 && r.height > 0 }; })()`;
try {
  const { id: extId } = await cdp('Extensions.loadUnpacked', { path: DIST });
  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Page.enable', {}, s); ouvintes.push((m) => { if (m.method === 'Page.javascriptDialogOpening') { console.log('   (diálogo: ' + m.params.message.slice(0, 60) + ')'); cdp('Page.handleJavaScriptDialog', { accept: false }, m.sessionId); } }); await cdp('Runtime.enable', {}, s); await cdp('Accessibility.enable', {}, s); await cdp('Emulation.setFocusEmulationEnabled', { enabled: true }, s);
  const avaliar = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, s)).result.value;
  const abrir = async (url) => { const ok = new Promise((r) => ouvintes.push((m) => m.method === 'Page.loadEventFired' && m.sessionId === s && r())); await cdp('Page.navigate', { url }, s); await Promise.race([ok, esperar(5000)]); await esperar(900); };
  const semNome = async () => { const { nodes } = await cdp('Accessibility.getFullAXTree', {}, s); return nodes.filter((n) => !n.ignored && ['button', 'textbox', 'link', 'combobox', 'checkbox', 'radio', 'tab', 'searchbox'].includes(n.role?.value) && !(n.name?.value ?? '').trim()).map((n) => n.role.value + ' #' + n.backendDOMNodeId); };
  const teclado = async () => { await avaliar(`document.activeElement?.blur(), window.scrollTo(0,0), true`); const sem = []; const vistos = []; for (let i = 0; i < 60; i++) { await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, s); await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, s); const f = await avaliar(FOCO); if (!f) continue; const k = f.sel + '|' + f.texto; if (vistos.includes(k)) break; vistos.push(k); if (!f.visivel) sem.push(`${f.sel} "${f.texto}"`); } return { paradas: vistos.length, semIndicador: sem }; };
  const cenarios = [
    ['página: início', `http://127.0.0.1:${PORTA}/`, ''],
    ['página: golpe verificado', `http://127.0.0.1:${PORTA}/`, `document.getElementById('aba-lina')?.click(); [...document.querySelectorAll('#examples .chip')][2]?.click(); true`],
    ['página: configuração assinada', `http://127.0.0.1:${PORTA}/?limpo`, `document.getElementById('aba-minha').click(); document.getElementById('m-exemplo').click(); document.querySelector('#form-minha button[type=submit]').click(); true`],
    ['caixa de entrada (e-mail aberto)', `http://127.0.0.1:${PORTA}/caixa-de-entrada.html`, `document.querySelector('#lista button').click(), true`],
    ['importar', `chrome-extension://${extId}/importar.html`, ''],
    ['popup', `chrome-extension://${extId}/popup.html`, ''],
  ];

  // Telas em shadow DOM fechado: o DevTools enxerga a raiz; a auditoria roda nela.
  const raizSombra = async (tag) => {
    const { root } = await cdp('DOM.getDocument', { depth: 0 }, s);
    const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: tag }, s);
    if (!nodeId) return null;
    const { node } = await cdp('DOM.describeNode', { nodeId, depth: 1, pierce: true }, s);
    const sr = node.shadowRoots?.[0]; if (!sr) return null;
    return (await cdp('DOM.resolveNode', { backendNodeId: sr.backendNodeId }, s)).object.objectId;
  };
  const naSombra = async (objectId, fn) => (await cdp('Runtime.callFunctionOn', { objectId, functionDeclaration: fn, returnByValue: true }, s)).result.value;
  const FOCO_SOMBRA = String.raw`function () { const a = this.activeElement; if (!a) return null; const cs = getComputedStyle(a); return { sel: a.tagName.toLowerCase() + (a.className ? '.' + String(a.className).split(' ').join('.') : ''), texto: (a.textContent || '').trim().slice(0, 40), visivel: (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' }; }`;
  const telas = [
    ['tela da Lina (perigo)', URL_DAPP, `[...document.querySelectorAll('#acoes button')].find((b) => b.textContent.startsWith('Resgatar')).click(), true`, 'mineirinhos-lina'],
    ['tela da Lina (pedido comum)', URL_DAPP, `[...document.querySelectorAll('#acoes button')].find((b) => b.textContent.startsWith('Depositar')).click(), true`, 'mineirinhos-lina'],
    ['faixa de site falso', `http://lina-dem0.example:${PORTA}/index.html`, '', 'mineirinhos-aviso'],
    ...(PORTA_TLS ? [['aviso no Gmail', 'https://mail.google.com/mail/u/0/golpe', '', 'mineirinhos-email']] : []),
  ];
  for (const tema of ['light', 'dark']) {
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }] }, s);
    for (const [nome, url, acao, tag] of telas) {
      console.log('-> ', tema, nome);
      await abrir(url); if (acao) { await avaliar(acao); await esperar(1800); }
      const id = await raizSombra(tag);
      if (!id) { console.log(`\n== ${tema} · ${nome}: NÃO APARECEU`); continue; }
      const falhas = await naSombra(id, AUDITAR_FN);
      let kb = '';
      let sem = [];
      if (tema === 'light') {
        const vistos = []; sem = [];
        for (let i = 0; i < 25; i++) {
          const f = await naSombra(id, FOCO_SOMBRA);
          if (f) { const k = f.sel + '|' + f.texto; if (vistos.includes(k)) break; vistos.push(k); if (!f.visivel) sem.push(k); }
          await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, s);
          await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }, s);
        }
        const foraDaTela = await avaliar(`document.activeElement?.tagName.toLowerCase()`);
        kb = `, teclado: ${vistos.length} paradas [${vistos.map((v) => v.split('|')[1]).join(' / ')}], sem indicador: [${sem.join(" / ")}], foco final em <${foraDaTela}>`;
      }
      console.log(`\n== ${tema} · ${nome}: ${falhas.length} falhas de contraste${kb}`);
      totalFalhas += falhas.length + (sem?.length ?? 0);
      for (const f of falhas) console.log('  ', JSON.stringify(f));
    }
  }

  for (const tema of ['light', 'dark']) {
    await cdp('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: tema }] }, s);
    for (const [nome, url, acao] of cenarios) { console.log('-> ', tema, nome);
      if (url.endsWith('?limpo')) { await abrir(url); await avaliar('localStorage.clear(), true'); } await abrir(url); if (acao) { await avaliar(acao); await esperar(1200); }
      const falhas = await avaliar(AUDITAR);
      const nomes = await semNome();
      const kb = tema === 'light' ? await teclado() : null;
      console.log(`\n== ${tema} · ${nome}: ${falhas.length} falhas de contraste/alt, ${nomes.length} controles sem nome${kb ? `, teclado: ${kb.paradas} paradas, ${kb.semIndicador.length} sem indicador de foco` : ''}`);
      for (const f of falhas) console.log('  ', JSON.stringify(f));
      totalFalhas += falhas.length + nomes.length + (kb ? kb.semIndicador.length : 0);
      for (const n of nomes) console.log('   sem nome:', n);
      if (kb) for (const x of kb.semIndicador) console.log('   foco invisível:', x);
    }
  }
} finally { chrome.kill(); servidor.close(); servidorTls?.close(); await esperar(300); try { rmSync(perfil, { recursive: true, force: true }); } catch {} }
console.log(totalFalhas ? `\n${totalFalhas} problema(s) de acessibilidade.` : '\nNenhum problema de acessibilidade encontrado.');
process.exit(totalFalhas ? 1 : 0);
