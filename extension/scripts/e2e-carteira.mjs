// Teste de ponta a ponta da camada da carteira, num Chrome de verdade com a extensão carregada.
// Abre a dapp de demonstração (carteira falsa), dispara pedidos e confere a tela da Lina.
// Uso: npm run build && node scripts/e2e-carteira.mjs [pasta-para-prints]
// Requer Google Chrome instalado. Não usa rede: tudo roda em 127.0.0.1 com dados fictícios.
//
// O Chrome atual não aceita --load-extension; o caminho suportado para testes é o comando
// Extensions.loadUnpacked do protocolo de depuração, via --remote-debugging-pipe.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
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
const TIPOS = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const servidor = createServer((req, res) => {
  const caminho = new URL(req.url, 'http://x').pathname.replace(/^\/+/, '') || 'index.html';
  const arquivo = join(DIST_WEB, caminho);
  if (!arquivo.startsWith(DIST_WEB) || !existsSync(arquivo)) return res.writeHead(404).end();
  res.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' }).end(readFileSync(arquivo));
});
await new Promise((r) => servidor.listen(0, '127.0.0.1', r));
const PORTA = servidor.address().port;
const URL_DAPP = `http://127.0.0.1:${PORTA}/dapp-demo.html`;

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
    '--host-resolver-rules=MAP lina-dem0.example 127.0.0.1, MAP lina-demo.example 127.0.0.1',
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

const resultados = [];
function conferir(nome, condicao, detalhe = '') {
  resultados.push({ nome, ok: !!condicao });
  console.log(`${condicao ? '✔' : '✖'} ${nome}${detalhe ? ` · ${detalhe}` : ''}`);
}

try {
  const { id: extId } = await cdp('Extensions.loadUnpacked', { path: DIST });
  console.log(`extensão carregada: ${extId}`);

  const { targetId } = await cdp('Target.createTarget', { url: 'about:blank' });
  const { sessionId: s } = await cdp('Target.attachToTarget', { targetId, flatten: true });
  await cdp('Page.enable', {}, s);
  await cdp('Runtime.enable', {}, s);
  const carregou = new Promise((r) => ouvintes.push((m) => m.method === 'Page.loadEventFired' && m.sessionId === s && r()));
  await cdp('Page.navigate', { url: URL_DAPP }, s);
  await carregou;
  await esperar(800);

  const avaliar = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, s)).result.value;
  const print = async (nome) => {
    if (!PRINTS) return;
    mkdirSync(PRINTS, { recursive: true });
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, s);
    writeFileSync(join(PRINTS, nome), Buffer.from(data, 'base64'));
  };
  const tecla = async (key, code, vk, text) => {
    await cdp('Input.dispatchKeyEvent', { type: 'keyDown', key, code, windowsVirtualKeyCode: vk, text }, s);
    await cdp('Input.dispatchKeyEvent', { type: 'keyUp', key, code, windowsVirtualKeyCode: vk }, s);
  };
  const clicarAcao = (texto) => avaliar(`[...document.querySelectorAll('#acoes button')].find((b) => b.textContent.startsWith(${JSON.stringify(texto)})).click(), true`);
  const dadosDaTela = () => avaliar(`(() => { const h = document.querySelector('mineirinhos-lina'); return h ? { risco: h.dataset.risco, efeitos: Number(h.dataset.efeitos) } : null; })()`);
  const telaAberta = () => avaliar(`!!document.querySelector('mineirinhos-lina')`);
  const ultimoLog = () => avaliar(`(() => { const li = document.querySelector('#log li'); return li ? li.className + '|' + li.textContent : ''; })()`);

  conferir('a extensão protegeu o window.ethereum', await avaliar(`!!window.ethereum && Object.getOwnPropertySymbols(window.ethereum).some((x) => x.description === 'mineirinhos.protegido')`));

  // 1) Aprovação ilimitada para golpista: a Lina aparece e a pessoa cancela.
  await clicarAcao('Resgatar bônus');
  await esperar(1200);
  conferir('aprovação ilimitada: a tela da Lina aparece antes da carteira', await telaAberta());
  conferir('aprovação ilimitada: a "carteira" ainda não foi chamada', (await ultimoLog()) === '');
  const t1 = await dadosDaTela();
  conferir('aprovação ilimitada: perigo, com o antes e depois lido da carteira', t1?.risco === 'perigo' && t1.efeitos >= 1, JSON.stringify(t1));
  await print('e2e-1-aprovacao-ilimitada.png');
  await tecla('Escape', 'Escape', 27);
  await esperar(500);
  const log1 = await ultimoLog();
  conferir('cancelar: o site recebe o erro 4001 (usuário recusou)', log1.startsWith('cancelado|') && log1.includes('4001'), log1.split('|')[1]);
  conferir('cancelar: a tela some', !(await telaAberta()));

  // 2) Depósito na carteira oficial: risco baixo, foco no Continuar, a pessoa confirma.
  await clicarAcao('Depositar 50 USDC');
  await esperar(1200);
  conferir('depósito oficial: a tela da Lina aparece', await telaAberta());
  await print('e2e-2-deposito-oficial.png');
  await tecla('Enter', 'Enter', 13, '\r');
  await esperar(500);
  const log2 = await ultimoLog();
  conferir('continuar: o pedido segue para a "carteira"', log2.startsWith('ok|'), log2.split('|')[1]);

  // 3) Método que não assina nada passa direto, sem tela.
  // Simulação: transferência acima do saldo seria revertida pela rede; a Lina avisa antes.
  await clicarAcao('Transferir 900 USDC');
  await esperar(1200);
  const t2 = await dadosDaTela();
  conferir('transferência acima do saldo: a simulação prevê a falha e sobe para atenção', t2?.risco === 'atencao' && t2.efeitos >= 1, JSON.stringify(t2));
  await print('e2e-2b-saldo-insuficiente.png');
  await tecla('Escape', 'Escape', 27);
  await esperar(400);

  const chain = await avaliar(`window.ethereum.request({ method: 'eth_chainId' })`);
  conferir('eth_chainId passa direto, sem tela', chain === '0xaa36a7' && !(await telaAberta()));

  // 4) Faixa de aviso: site que imita a Lina × site oficial
  const abrir = async (url) => {
    const ok = new Promise((r) => ouvintes.push((m) => m.method === 'Page.loadEventFired' && m.sessionId === s && r()));
    await cdp('Page.navigate', { url }, s);
    await ok;
    await esperar(1000);
  };
  const faixaAberta = () => avaliar(`!!document.querySelector('mineirinhos-aviso')`);
  await abrir(`http://lina-dem0.example:${PORTA}/index.html`);
  conferir('site que imita a Lina: a faixa de aviso aparece', await faixaAberta());
  await print('e2e-3-faixa-site-falso.png');
  await abrir(`http://lina-demo.example:${PORTA}/index.html`);
  conferir('site oficial: sem faixa de aviso', !(await faixaAberta()));
  await abrir(`http://lina-dem0.example:${PORTA}/index.html`);
  await tecla('Enter', 'Enter', 13, String.fromCharCode(13)); // o foco começa no "Sair daqui"
  await esperar(1500);
  const { targetInfo } = await cdp('Target.getTargetInfo', { targetId });
  conferir('"Sair daqui" leva para a página "Isto é oficial?" explicando o endereço', targetInfo.url.startsWith('https://gabrielmorass.github.io/mineirinhos/?q='), targetInfo.url);

  // 5) Página instalável (PWA) com "Compartilhar" do WhatsApp. Em 127.0.0.1, que o navegador trata como seguro.
  const PAGINA = `http://127.0.0.1:${PORTA}/`;
  await abrir(PAGINA);
  const swPronto = await avaliar(`Promise.race([navigator.serviceWorker.ready.then(() => true), new Promise((r) => setTimeout(() => r(false), 5000))])`);
  conferir('página: o service worker foi registrado', swPronto === true);
  const { errors: errosManifesto, data: manifestoBruto } = await cdp('Page.getAppManifest', {}, s);
  const manifesto = manifestoBruto ? JSON.parse(manifestoBruto) : {};
  conferir(
    'página: o Chrome leu o manifesto com o "Compartilhar" (share_target)',
    (errosManifesto ?? []).length === 0 && manifesto.share_target?.params?.text === 'text',
    (errosManifesto ?? []).map((e) => e.message).join('; '),
  );
  const { installabilityErrors } = await cdp('Page.getInstallabilityErrors', {}, s);
  conferir('página: o Chrome considera a página instalável', installabilityErrors.length === 0, installabilityErrors.map((e) => e.errorId).join(', '));

  // O que o Android faz quando a pessoa escolhe "É oficial?" no Compartilhar do WhatsApp:
  const golpe = 'Sou da Lina. Para liberar seu saque pague a taxa de R$ 150 via Pix hoje.';
  await abrir(`${PAGINA}?text=${encodeURIComponent(golpe)}`);
  await esperar(800);
  const compartilhado = await avaliar(
    `({ risco: document.querySelector('#result .card')?.dataset.risk, aviso: !document.getElementById('compartilhado').hidden, busca: location.search })`,
  );
  conferir(
    'compartilhar do WhatsApp: a mensagem é analisada na hora e some da barra de endereço',
    compartilhado.risco === 'perigo' && compartilhado.aviso && compartilhado.busca === '',
    JSON.stringify(compartilhado),
  );
  await print('e2e-4-compartilhado.png');

  // Sem internet: o service worker serve a página guardada.
  await cdp('Network.enable', {}, s);
  await cdp('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, s);
  await abrir(PAGINA);
  const offline = await avaliar(`document.title`);
  await cdp('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 }, s);
  conferir('página: abre sem internet', /Isto é oficial/.test(offline ?? ''), offline);
} finally {
  chrome.kill();
  servidor.close();
  await esperar(300);
  try {
    rmSync(perfil, { recursive: true, force: true });
  } catch {
    // o Windows às vezes segura o perfil por alguns instantes
  }
}

const falhas = resultados.filter((r) => !r.ok).length;
console.log(`\n${resultados.length - falhas} de ${resultados.length} conferências passaram.`);
process.exit(falhas ? 1 : 0);
