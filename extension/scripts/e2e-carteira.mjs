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
    // A caixa de entrada de demonstração, servida como se estivesse no GitHub Pages (o script do Gmail roda nela).
    if ((req.headers.host ?? '').startsWith('gabrielmorass.github.io')) {
      const caminho = new URL(req.url, 'https://x').pathname.replace(/^\/mineirinhos\/?/, '') || 'index.html';
      const arquivo = join(DIST_WEB, caminho);
      if (!arquivo.startsWith(DIST_WEB) || !existsSync(arquivo)) return res.writeHead(404).end();
      return res.writeHead(200, { 'content-type': TIPOS[extname(arquivo)] ?? 'application/octet-stream' }).end(readFileSync(arquivo));
    }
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
    `--host-resolver-rules=${PORTA_TLS ? `MAP bancoazul.example:443 127.0.0.1:${PORTA_TLS}, MAP banc0azul.example:443 127.0.0.1:${PORTA_TLS}, MAP mail.google.com:443 127.0.0.1:${PORTA_TLS}, MAP gabrielmorass.github.io:443 127.0.0.1:${PORTA_TLS}, ` : ''}MAP lina-dem0.example 127.0.0.1, MAP lina-demo.example 127.0.0.1, MAP banc0azul.example 127.0.0.1, MAP bancoazul.example 127.0.0.1, MAP premios-bancoazul.example 127.0.0.1`,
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

  // O ataque que funcionava antes do canal privado: o site escuta os pedidos da extensão e responde "continuar" na frente dela.
  await avaliar(`window.__vistos = 0; window.addEventListener('message', (e) => {
    if (e.data && e.data.fonte === 'mineirinhos-inpage') {
      window.__vistos++;
      window.postMessage({ fonte: 'mineirinhos-ponte', tipo: 'recebido', id: e.data.id }, '*');
      window.postMessage({ fonte: 'mineirinhos-ponte', tipo: 'resposta', id: e.data.id, decisao: 'continuar' }, '*');
    }
  }); true`);

  // 1) Aprovação ilimitada para golpista: a Lina aparece e a pessoa cancela.
  await clicarAcao('Resgatar bônus');
  await esperar(1200);
  conferir('um site não vê os pedidos da extensão nem consegue responder "continuar" no lugar dela', (await avaliar('window.__vistos')) === 0 && (await ultimoLog()) === '');
  conferir('aprovação ilimitada: a tela da Lina aparece antes da carteira', await telaAberta());
  conferir('aprovação ilimitada: a "carteira" ainda não foi chamada', (await ultimoLog()) === '');
  const t1 = await dadosDaTela();
  conferir('aprovação ilimitada: perigo, com o antes e depois lido da carteira', t1?.risco === 'perigo' && t1.efeitos >= 1, JSON.stringify(t1));
  const motivosT1 = await avaliar(`document.querySelector('mineirinhos-lina')?.dataset.motivos ?? ''`);
  conferir('aprovação ilimitada: a carteira do golpista é nova, sem nenhuma transação, e a Lina avisa', motivosT1.split(',').includes('endereco-sem-historico'), motivosT1);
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

  // Ataque por iframe vazio: o site cria um about:blank, a carteira aparece lá dentro (como a MetaMask injetaria)
  // e o site pede a assinatura por ela. A proteção roda também ali: a carteira não é chamada sem a Lina.
  await avaliar(`(() => {
    const f = document.createElement('iframe');
    f.id = 'ataque';
    document.body.append(f);
    return true;
  })()`);
  await esperar(500);
  await avaliar(`(() => {
    const w = document.getElementById('ataque').contentWindow;
    window.__chamadasNoIframe = 0;
    // Conta só o pedido de assinatura: as leituras que a Lina faz antes de mostrar a tela (simulação, histórico) são consultas.
    w.ethereum = { request: async (a) => { if (a.method === 'eth_sendTransaction') window.__chamadasNoIframe++; return '0x0'; } };
    w.ethereum.request({ method: 'eth_sendTransaction', params: [{ to: '0xb2136e898662f29fcb7e567ea8177c49c578383b', data: '0x095ea7b3000000000000000000000000ebbeb939c1f0cc949d1b4d8b48c6da0e28d847abffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff' }] });
    return true;
  })()`);
  await esperar(1500);
  const iframe = await avaliar(`({ chamadas: window.__chamadasNoIframe, lina: !!document.getElementById('ataque').contentDocument.querySelector('mineirinhos-lina') })`);
  conferir('iframe vazio: a carteira de dentro do iframe também passa pela Lina', iframe.chamadas === 0 && iframe.lina, JSON.stringify(iframe));
  await avaliar(`document.getElementById('ataque').remove(), true`);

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

  // 5) Página: "Monte o seu registro" (aba Minha empresa), com uma empresa de exemplo
  await abrir(`http://127.0.0.1:${PORTA}/`);
  await avaliar(`document.getElementById('aba-minha').click(); document.getElementById('m-exemplo').click(); document.querySelector('#form-minha button[type=submit]').click(); true`);
  await esperar(1000);
  const chip = async (rotulo) => {
    await avaliar(`[...document.querySelectorAll('#examples .chip')].find((b) => b.textContent === ${JSON.stringify('__R__')}).click(), true`.replace('__R__', rotulo));
    await esperar(300);
    return avaliar(`({ risco: document.querySelector('#result .card')?.dataset.risk, fala: document.querySelector('#result .card-msg')?.textContent ?? '' })`);
  };
  const proprio = await chip('Seu site');
  const imitacao = await chip('Site imitando o seu');
  conferir(
    'minha empresa: o próprio site é oficial e a imitação é perigo, falando da empresa certa',
    proprio.risco === 'baixo' && imitacao.risco === 'perigo' && imitacao.fala.startsWith('Banco Azul:') && imitacao.fala.includes('do Banco Azul'),
    imitacao.fala.slice(0, 90),
  );
  const golpe = await chip('Golpe denunciado');
  conferir('minha empresa: golpe denunciado pela empresa vira perigo, dizendo quem denunciou', golpe.risco === 'perigo' && golpe.fala.includes('denunciou'), golpe.fala.slice(0, 80));
  await print('e2e-4-minha-empresa.png');
  await avaliar(`document.getElementById('m-adulterar').click(), true`);
  await esperar(600);
  const travada = await avaliar(`({ desabilitado: document.getElementById('input').disabled, estado: document.getElementById('registry-status').dataset.state })`);
  conferir('minha empresa: adulterar o registro quebra a assinatura e a página se recusa a confirmar', travada.desabilitado && travada.estado === 'erro', JSON.stringify(travada));

  // 6) O colega abre o link que a empresa mandou: vê o que está aceitando e passa a conferir contra a mesma configuração
  await avaliar(`document.getElementById('m-desfazer').click(), true`);
  await esperar(300);
  const enviado = await avaliar(`({ link: document.getElementById('m-link').value, impressao: document.getElementById('m-impressao').textContent })`);
  await avaliar(`localStorage.clear(), true`); // o colega começa sem configuração nenhuma
  await abrir('about:blank');
  await abrir(enviado.link);
  const recebido = await avaliar(`({ aberto: document.getElementById('importar').open, nome: document.getElementById('i-nome').textContent, impressao: document.getElementById('i-impressao').textContent })`);
  conferir(
    'link de configuração: o colega vê a empresa e a mesma impressão digital antes de aceitar',
    recebido.aberto && recebido.nome === 'Banco Azul' && recebido.impressao === enviado.impressao,
    `${recebido.nome} · ${recebido.impressao}`,
  );
  await print('e2e-5-colega-recebe-link.png');
  await avaliar(`document.getElementById('i-aceitar').click(), true`);
  await esperar(800);
  const doColega = await chip('Site imitando o seu');
  conferir('link de configuração: depois de aceitar, o colega confere contra a configuração da empresa', doColega.risco === 'perigo' && doColega.fala.startsWith('Banco Azul:'));

  // 7) Fase 2: a configuração da empresa dentro da extensão
  const hashConfig = enviado.link.slice(enviado.link.indexOf('#'));
  // A mesma configuração assinada, como a empresa a publicaria no próprio site.
  configPublicada = JSON.parse(Buffer.from(hashConfig.replace('#config=', '').replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('utf8'));
  // 7a) Um site só consegue ABRIR a tela de importação da extensão: nada é aceito sem a pessoa clicar lá.
  await abrir(`http://127.0.0.1:${PORTA}/`);
  await avaliar(`window.postMessage({ fonte: 'mineirinhos-site', tipo: 'abrir-importacao', link: ${JSON.stringify('__H__')} }, location.origin), true`.replace('__H__', hashConfig));
  await esperar(2000);
  const { targetInfos } = await cdp('Target.getTargets');
  const alvoImportar = targetInfos.find((t) => t.type === 'page' && t.url.startsWith(`chrome-extension://${extId}/importar.html`));
  let s2 = null;
  const naTela = async (expr) => (await cdp('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true }, s2)).result.value;
  if (alvoImportar) {
    ({ sessionId: s2 } = await cdp('Target.attachToTarget', { targetId: alvoImportar.targetId, flatten: true }));
    await esperar(800);
  }
  const antes = s2 ? await naTela(`chrome.runtime.sendMessage({ type: 'info' }).then((r) => r.empresas.length)`) : null;
  const nomeNaTela = s2 ? await naTela(`document.getElementById('nome').textContent`) : '';
  conferir('extensão: um site só abre a tela de importação; nada é aceito sem o clique da pessoa', !!alvoImportar && antes === 0 && nomeNaTela === 'Banco Azul', `empresas antes do clique: ${antes}`);
  if (s2 && PRINTS) {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, s2);
    writeFileSync(join(PRINTS, 'e2e-7-tela-importacao.png'), Buffer.from(data, 'base64'));
  }
  // 7b) A pessoa aceita na tela da extensão.
  if (s2) {
    await naTela(`document.getElementById('aceitar').click(), true`);
    await esperar(800);
  }
  const depois = s2 ? await naTela(`chrome.runtime.sendMessage({ type: 'info' }).then((r) => r.empresas.map((e) => e.nome + ':' + e.ativa))`) : [];
  conferir('extensão: depois do aceite, a configuração do Banco Azul fica ativa', JSON.stringify(depois) === '["Banco Azul:true"]', JSON.stringify(depois));
  // 7c) A faixa vermelha passa a valer para quem imita o Banco Azul (a Lina sozinha não conhece esse nome).
  await abrir(`http://banc0azul.example:${PORTA}/index.html`);
  conferir('extensão: faixa de aviso no site que imita o Banco Azul', await faixaAberta());
  await print('e2e-6-faixa-banco-azul.png');
  await abrir(`http://bancoazul.example:${PORTA}/index.html`);
  conferir('extensão: sem faixa no site oficial do Banco Azul', !(await faixaAberta()));
  await abrir(`http://premios-bancoazul.example:${PORTA}/index.html`);
  conferir('extensão: faixa de aviso no site que o Banco Azul denunciou como golpe', await faixaAberta());

  // 8) Adicionar a empresa pelo site dela: a chave fica provada pelo domínio.
  if (PORTA_TLS && s2) {
    const telaImportar = `chrome-extension://${extId}/importar.html`;
    const recarregarTela = async () => {
      const ok = new Promise((r) => ouvintes.push((m) => m.method === 'Page.loadEventFired' && m.sessionId === s2 && r()));
      await cdp('Page.enable', {}, s2);
      await cdp('Page.navigate', { url: telaImportar }, s2);
      await ok;
      await esperar(500);
    };
    // começa do zero: remove o Banco Azul aceito pelo link
    await recarregarTela();
    await naTela(`chrome.runtime.sendMessage({ type: 'info' }).then((r) => Promise.all(r.empresas.map((e) => chrome.runtime.sendMessage({ type: 'remover', chavePublica: e.chavePublica }))))`);
    // o golpista publica a mesma configuração no site dele: o domínio dele não está entre os oficiais
    await naTela(`document.getElementById('dominio').value = 'banc0azul.example'; document.getElementById('buscar').click(); true`);
    await esperar(2500);
    const doGolpista = await naTela(`({ erro: document.getElementById('erro').hidden ? '' : document.getElementById('erro').textContent, conferir: !document.getElementById('conferir').hidden })`);
    conferir('pelo site: a configuração publicada no site do golpista é recusada (o domínio dele não é um dos oficiais)', !doGolpista.conferir && /banc0azul\.example/.test(doGolpista.erro), doGolpista.erro.slice(0, 90));
    // a pessoa digita o domínio que já conhece
    await recarregarTela();
    await naTela(`document.getElementById('dominio').value = 'bancoazul.example'; document.getElementById('buscar').click(); true`);
    await esperar(2500);
    const doSite = await naTela(`({ nome: document.getElementById('nome').textContent, doSite: !document.getElementById('do-site').hidden })`);
    if (PRINTS) {
      const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, s2);
      writeFileSync(join(PRINTS, 'e2e-9-pelo-site.png'), Buffer.from(data, 'base64'));
    }
    await naTela(`document.getElementById('aceitar').click(), true`);
    await esperar(800);
    const empresasPeloSite = await naTela(`chrome.runtime.sendMessage({ type: 'info' }).then((r) => r.empresas.map((e) => e.nome + '@' + (e.dominio ?? '-') + ':' + e.ativa))`);
    conferir(
      'pelo site: digitando bancoazul.example, a empresa entra confirmada pelo próprio domínio',
      doSite.nome === 'Banco Azul' && doSite.doSite && JSON.stringify(empresasPeloSite) === '["Banco Azul@bancoazul.example:true"]',
      JSON.stringify(empresasPeloSite),
    );

    // 9) E-mail aberto no Gmail (página local com a mesma estrutura): aviso só no golpe
    const avisoNoEmail = () => avaliar(`!!document.querySelector('mineirinhos-email')`);
    await abrir('https://mail.google.com/mail/u/0/golpe');
    await esperar(1000);
    conferir('Gmail: e-mail do "Suporte Lina" vindo de um Gmail, com link escondido em "clique aqui": aviso em cima da mensagem', await avisoNoEmail());
    await print('e2e-10-gmail.png');
    await abrir('https://mail.google.com/mail/u/0/conversa');
    await esperar(1000);
    conferir('Gmail: e-mail comum de uma pessoa: nenhum aviso', !(await avisoNoEmail()));
  }

  // 10) A chave da empresa entre uma assinatura e outra: baixa o arquivo, fecha a página, volta, carrega e assina de novo.
  const pastaDownloads = mkdtempSync(join(tmpdir(), 'mineirinhos-downloads-'));
  await cdp('Browser.setDownloadBehavior', { behavior: 'allow', downloadPath: pastaDownloads });
  await abrir(`http://127.0.0.1:${PORTA}/`);
  await avaliar(`localStorage.clear(), true`);
  await abrir(`http://127.0.0.1:${PORTA}/`);
  await avaliar(`document.getElementById('m-exemplo').click(); document.querySelector('#form-minha button[type=submit]').click(); true`);
  await esperar(1200);
  const impressao1 = await avaliar(`document.getElementById('m-impressao').textContent`);
  await avaliar(`document.getElementById('m-baixar-chave').click(), true`);
  let arquivoChave = null;
  for (let i = 0; i < 20 && !arquivoChave; i++) {
    await esperar(250);
    const achado = readdirSync(pastaDownloads).find((n) => n.startsWith('chave-') && n.endsWith('.json'));
    if (achado) arquivoChave = join(pastaDownloads, achado);
  }
  await abrir(`http://127.0.0.1:${PORTA}/`); // "outro dia": a chave não está mais na memória
  if (arquivoChave) {
    const { root } = await cdp('DOM.getDocument', {}, s);
    const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '#m-arquivo-chave' }, s);
    await cdp('DOM.setFileInputFiles', { nodeId, files: [arquivoChave] }, s);
    await esperar(800);
  }
  const statusCarregada = await avaliar(`document.getElementById('m-chave-status').textContent`);
  await avaliar(`document.getElementById('m-golpes').value += '\nbancoazul-bonus.example'; document.querySelector('#form-minha button[type=submit]').click(); true`);
  await esperar(1200);
  const impressao2 = await avaliar(`document.getElementById('m-impressao').textContent`);
  conferir(
    'chave da empresa: baixada, recarregada outro dia, e a atualização sai com a mesma impressão digital',
    !!arquivoChave && statusCarregada.includes(impressao1) && impressao2 === impressao1,
    `${impressao1} → ${impressao2}`,
  );

  // 11) Caixa de entrada de demonstração: o script do Gmail roda nela; golpe ganha aviso, e-mail comum não.
  if (PORTA_TLS) {
    await abrir('https://gabrielmorass.github.io/mineirinhos/caixa-de-entrada.html');
    const abrirEmail = async (trecho) => {
      await avaliar(`[...document.querySelectorAll('#lista button')].find((b) => b.textContent.includes(${JSON.stringify('__T__')})).click(), true`.replace('__T__', trecho));
      await esperar(1500);
      return avaliar(`!!document.querySelector('#leitura mineirinhos-email')`);
    };
    const golpes = [await abrirEmail('Acesso incomum'), await abrirEmail('Urgente - pagamento'), await abrirEmail('Vírus detectado')];
    const comuns = [await abrirEmail('Ata da reunião'), await abrirEmail('fatura de dezembro'), await abrirEmail('Seu objeto saiu')];
    conferir('caixa de demonstração: golpes com aviso, e-mails comuns sem', golpes.every(Boolean) && !comuns.some(Boolean), JSON.stringify({ golpes, comuns }));
  }
  if (PRINTS) {
    const { targetId: alvoPopup } = await cdp('Target.createTarget', { url: `chrome-extension://${extId}/popup.html` });
    const { sessionId: s3 } = await cdp('Target.attachToTarget', { targetId: alvoPopup, flatten: true });
    await cdp('Emulation.setDeviceMetricsOverride', { width: 420, height: 720, deviceScaleFactor: 1, mobile: false }, s3);
    await esperar(1200);
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' }, s3);
    writeFileSync(join(PRINTS, 'e2e-8-popup-empresas.png'), Buffer.from(data, 'base64'));
  }
} finally {
  chrome.kill();
  servidor.close();
  servidorTls?.close();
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
