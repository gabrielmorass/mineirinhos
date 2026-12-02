// CARTÓRIO · VERSÃO CORRIGIDA. Compare com ../original/servidor.mjs: o diff é a correção.
//
// O que ele faz: o admin publica comunicados oficiais (PDF) e o sistema grava o hash de cada um numa
// cadeia de teste LOCAL (cada bloco guarda o hash do anterior e é assinado). Só Node 24, sem dependências.
//
// Correções (ver lab/cartorio/README.md):
//   C1 consultas parametrizadas
//   C2 só o admin grava, e só ao publicar um comunicado; quem emitiu vem da sessão, não do pedido
//   C3 só PDF de verdade (conferido pelo conteúdo), nome gerado pelo servidor, servido como download
//   C4 freio no login: 10 erros em 5 minutos por IP e por conta
//   C5 painel só para admin, sem senha na resposta; senhas com scrypt
//   + chave da cadeia fora do código, sessões que expiram, cabeçalhos de segurança, limite de tamanho, erro genérico
import { createHash, generateKeyPairSync, createPrivateKey, createPublicKey, randomBytes, randomUUID, scrypt, scryptSync, sign, timingSafeEqual, verify } from 'node:crypto';
import { promisify } from 'node:util';
import { createWriteStream, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORTA = Number(process.env.PORT ?? 4001);
const PASTA = process.env.CARTORIO_DADOS ?? join(tmpdir(), `cartorio-corrigido-${PORTA}`);
const ARQUIVOS = join(PASTA, 'arquivos');
mkdirSync(ARQUIVOS, { recursive: true });

const SESSAO_MS = Number(process.env.SESSAO_MINUTOS ?? 60) * 60 * 1000;

// Camada contra sobrecarga: limite por IP. LIMITE_POR_IP=0 desliga, só para o experimento de carga (lab/carga).
const LIMITE_POR_IP = process.env.LIMITE_POR_IP !== '0';
const MAX_POR_IP = Number(process.env.MAX_POR_IP ?? 300); // pedidos por IP a cada 10 s
const MAX_LOGIN_POR_IP = Number(process.env.MAX_LOGIN_POR_IP ?? 60); // tentativas de login por IP por minuto
// Alerta de incidente: webhook no formato Discord/Slack (os dois campos vão juntos: "content" e "text").
const ALERTA_WEBHOOK = /^https?:\/\//.test(process.env.ALERTA_WEBHOOK ?? '') ? process.env.ALERTA_WEBHOOK : '';
const MAX_CORPO = 3 * 1024 * 1024; // 3 MB por pedido
const MAX_PDF = 2 * 1024 * 1024; // 2 MB por documento

// Chave da cadeia: vem do ambiente (cofre/.env). Sem ela, um par novo a cada execução, que ninguém conhece.
const CHAVE_DA_CADEIA = process.env.CARTORIO_CHAVE
  ? createPrivateKey({ key: Buffer.from(process.env.CARTORIO_CHAVE, 'base64'), format: 'der', type: 'pkcs8' })
  : generateKeyPairSync('ed25519').privateKey;
const CHAVE_PUBLICA = createPublicKey(CHAVE_DA_CADEIA);

// ---------- senhas ----------

function hashSenha(senha) {
  const sal = randomBytes(16);
  return `scrypt$${sal.toString('base64')}$${scryptSync(senha, sal, 32).toString('base64')}`; // só na partida
}
const HASH_FALSO = hashSenha(randomBytes(16).toString('hex'));
// No pedido, o scrypt é ASSÍNCRONO: roda em outra thread e não trava o servidor.
// (Com scryptSync, uma rajada de logins congelava até quem só queria ler a cadeia: medido em lab/carga.)
const scryptAsync = promisify(scrypt);
async function confereSenha(senha, guardado) {
  const [, sal, esperado] = (typeof guardado === 'string' && guardado.startsWith('scrypt$') ? guardado : HASH_FALSO).split('$');
  const h = await scryptAsync(String(senha), Buffer.from(sal, 'base64'), 32);
  return guardado !== undefined && timingSafeEqual(h, Buffer.from(esperado, 'base64'));
}

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE usuarios (id INTEGER PRIMARY KEY, email TEXT UNIQUE, senha TEXT, papel TEXT);
  CREATE TABLE comunicados (id INTEGER PRIMARY KEY, titulo TEXT, arquivo TEXT, hash TEXT, criado_em TEXT);
  CREATE TABLE blocos (n INTEGER PRIMARY KEY, anterior TEXT, hash_documento TEXT, emitido_por TEXT, criado_em TEXT, hash TEXT, assinatura TEXT);
`);
const novoUsuario = db.prepare('INSERT INTO usuarios (email, senha, papel) VALUES (?, ?, ?)');
// Senhas de TREINO do laboratório (as mesmas do original, para os testes compararem as duas versões).
novoUsuario.run('admin@cartorio.test', hashSenha(process.env.CARTORIO_SENHA_ADMIN ?? 'admin123'), 'admin');
novoUsuario.run('atendente@cartorio.test', hashSenha(process.env.CARTORIO_SENHA_ATENDENTE ?? 'atendente123'), 'atendente');

const sessoes = new Map(); // token -> { usuario, expira }

// ---------- freio no login (C4) ----------

const JANELA_MS = 5 * 60 * 1000;
const MAX_ERROS = 10;
const erros = new Map(); // "ip|email" -> { n, desde }
function bloqueado(chave) {
  const e = erros.get(chave);
  if (!e || Date.now() - e.desde > JANELA_MS) return false;
  return e.n >= MAX_ERROS;
}
function contarErro(chave) {
  const e = erros.get(chave);
  if (!e || Date.now() - e.desde > JANELA_MS) erros.set(chave, { n: 1, desde: Date.now() });
  else e.n++;
}

// ---------- limite por IP (sobrecarga) ----------

const pedidosPorIp = new Map();
const loginsPorIp = new Map();
function contarNaJanela(mapa, chave, janelaMs) {
  const agora = Date.now();
  let e = mapa.get(chave);
  if (!e || agora - e.desde > janelaMs) {
    e = { n: 0, desde: agora };
    mapa.set(chave, e);
  }
  return ++e.n;
}
// Limpeza periódica: quem troca de e-mail a cada tentativa não pode fazer a memória crescer sem fim.
setInterval(() => {
  const agora = Date.now();
  for (const [mapa, janela] of [[pedidosPorIp, 10_000], [loginsPorIp, 60_000], [erros, JANELA_MS]]) {
    for (const [k, e] of mapa) if (agora - e.desde > janela) mapa.delete(k);
  }
}, 30_000).unref();

// ---------- registro de tentativas suspeitas e alerta de incidente ----------
// O registro nunca guarda senha nem token (só tipo, IP, rota e um trecho curto do e-mail ou do motivo).

const registro = createWriteStream(join(PASTA, 'suspeitas.log'), { flags: 'a' });
const incidentes = []; // os 100 mais recentes, para o painel do admin
const ultimoAlerta = new Map();
const contagemSuspeitas = new Map();
// tipo -> [quantos eventos, em quantos ms] para virar incidente
const LIMIARES = {
  'sql-injection': [1, 60_000],
  'gravacao-negada': [1, 60_000],
  'upload-recusado': [3, 60_000],
  'forca-bruta': [20, 60_000],
  'pico-de-requisicoes': [50, 10_000],
};

function suspeita(tipo, req, detalhe = '') {
  const [limite, janela] = LIMIARES[tipo] ?? [10, 60_000];
  const n = contarNaJanela(contagemSuspeitas, tipo, janela);
  // Num pico, registrar cada pedido custaria caro: guardamos os primeiros e depois 1 a cada 100.
  if (n <= limite || n % 100 === 0) {
    registro.write(
      JSON.stringify({ quando: new Date().toISOString(), tipo, ip: req.socket.remoteAddress, rota: `${req.method} ${req.url.split('?')[0]}`, detalhe: String(detalhe).slice(0, 60) }) + '\n',
    );
  }
  if (n >= limite) alertar(tipo, `${n} evento(s) de ${tipo} em ${janela / 1000} s; o último veio de ${req.socket.remoteAddress}`);
}

function alertar(tipo, resumo) {
  const agora = Date.now();
  if (agora - (ultimoAlerta.get(tipo) ?? 0) < 5 * 60_000) return; // um alerta por tipo a cada 5 minutos
  ultimoAlerta.set(tipo, agora);
  const incidente = { quando: new Date(agora).toISOString(), tipo, resumo };
  incidentes.unshift(incidente);
  incidentes.length = Math.min(incidentes.length, 100);
  console.warn(`[cartório] INCIDENTE ${tipo}: ${resumo}`);
  if (ALERTA_WEBHOOK) void enviarAlerta(incidente);
}

// O alerta não pode depender de uma única tentativa (o serviço de chat pode estar lento, a rede
// congestionada): se falhar, tenta de novo agora, depois de 2 s e depois de 5 s.
async function enviarAlerta(incidente) {
  const texto = `Incidente no cartório (${incidente.tipo}): ${incidente.resumo}`;
  for (const espera of [0, 2000, 5000]) {
    if (espera) await new Promise((r) => setTimeout(r, espera));
    try {
      const res = await fetch(ALERTA_WEBHOOK, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ content: texto, text: texto, incidente }),
        signal: AbortSignal.timeout(3000),
      });
      if (res.ok) return;
    } catch (err) {
      console.warn(`[cartório] o webhook de alerta não respondeu (${err.message}${err.cause ? `: ${err.cause.code ?? err.cause.message}` : ""}); tentando de novo`);
    }
  }
  console.warn('[cartório] alerta não entregue ao webhook; ele continua no painel do admin');
}

const PARECE_SQL = /'|--|;|\/\*|\b(union|select|or\s+\d|and\s+\d)\b/i;

// ---------- cadeia de teste local ----------

function gravarBloco(hashDocumento, emitidoPor) {
  const ultimo = db.prepare('SELECT * FROM blocos ORDER BY n DESC LIMIT 1').get();
  const anterior = ultimo?.hash ?? '0'.repeat(64);
  const criadoEm = new Date().toISOString();
  const hash = createHash('sha256').update(`${anterior}|${hashDocumento}|${emitidoPor}|${criadoEm}`).digest('hex');
  const assinatura = sign(null, Buffer.from(hash, 'hex'), CHAVE_DA_CADEIA).toString('base64');
  const { lastInsertRowid } = db
    .prepare('INSERT INTO blocos (anterior, hash_documento, emitido_por, criado_em, hash, assinatura) VALUES (?, ?, ?, ?, ?, ?)')
    .run(anterior, hashDocumento, emitidoPor, criadoEm, hash, assinatura);
  return { n: Number(lastInsertRowid), anterior, hash_documento: hashDocumento, emitido_por: emitidoPor, criado_em: criadoEm, hash, assinatura };
}

/** Qualquer pessoa confere a cadeia: elos, hashes e assinaturas. */
function verificarCadeia() {
  let anterior = '0'.repeat(64);
  for (const b of db.prepare('SELECT * FROM blocos ORDER BY n').all()) {
    const hash = createHash('sha256').update(`${b.anterior}|${b.hash_documento}|${b.emitido_por}|${b.criado_em}`).digest('hex');
    const assinaturaOk = verify(null, Buffer.from(hash, 'hex'), CHAVE_PUBLICA, Buffer.from(b.assinatura, 'base64'));
    if (b.anterior !== anterior || b.hash !== hash || !assinaturaOk) return { ok: false, bloco: b.n };
    anterior = b.hash;
  }
  return { ok: true };
}

// ---------- HTTP ----------

const SEGURANCA = {
  'x-content-type-options': 'nosniff',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'",
  'referrer-policy': 'no-referrer',
  'cache-control': 'no-store',
};

function responder(res, status, corpo, cabecalhos = {}) {
  const texto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
  res.writeHead(status, {
    'content-type': typeof corpo === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8',
    ...SEGURANCA,
    ...cabecalhos,
  });
  res.end(texto);
}

class PedidoInvalido extends Error {}

async function lerJson(req) {
  let tamanho = 0;
  const partes = [];
  for await (const pedaco of req) {
    tamanho += pedaco.length;
    if (tamanho > MAX_CORPO) throw new PedidoInvalido('pedido grande demais');
    partes.push(pedaco);
  }
  try {
    const obj = JSON.parse(Buffer.concat(partes).toString('utf8') || '{}');
    if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new Error();
    return obj;
  } catch {
    throw new PedidoInvalido('JSON inválido');
  }
}

function usuarioDaSessao(req) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  const s = sessoes.get(token);
  if (!s) return undefined;
  if (Date.now() > s.expira) {
    sessoes.delete(token);
    return undefined;
  }
  return s.usuario;
}

const texto = (v, max) => (typeof v === 'string' && v.trim().length > 0 && v.length <= max ? v.trim() : null);

const rotas = {
  'POST /login': async (req, res) => {
    const corpo = await lerJson(req);
    const email = texto(corpo.email, 200)?.toLowerCase() ?? '';
    const chave = `${req.socket.remoteAddress}|${email}`;
    if (PARECE_SQL.test(String(corpo.email ?? ''))) suspeita('sql-injection', req, corpo.email);
    if (bloqueado(chave)) {
      suspeita('forca-bruta', req, email);
      return responder(res, 429, { erro: 'muitas tentativas: espere alguns minutos' });
    }
    // C1: consulta parametrizada; C5: senha conferida com scrypt, em tempo constante.
    const usuario = db.prepare('SELECT id, email, senha, papel FROM usuarios WHERE email = ?').get(email);
    if (!(await confereSenha(corpo.senha ?? '', usuario?.senha))) {
      contarErro(chave);
      suspeita('forca-bruta', req, email);
      return responder(res, 401, { erro: 'e-mail ou senha inválidos' });
    }
    const token = randomBytes(24).toString('hex');
    sessoes.set(token, { usuario: { id: usuario.id, email: usuario.email, papel: usuario.papel }, expira: Date.now() + SESSAO_MS });
    responder(res, 200, { token, papel: usuario.papel, expiraEmMinutos: SESSAO_MS / 60000 });
  },

  'GET /painel/usuarios': (req, res) => {
    const u = usuarioDaSessao(req);
    if (!u) return responder(res, 401, { erro: 'faça login' });
    if (u.papel !== 'admin') return responder(res, 403, { erro: 'só o admin vê os usuários' });
    responder(res, 200, db.prepare('SELECT id, email, papel FROM usuarios').all());
  },

  'POST /painel/comunicados': async (req, res) => {
    const u = usuarioDaSessao(req);
    if (!u) return responder(res, 401, { erro: 'faça login' });
    if (u.papel !== 'admin') return responder(res, 403, { erro: 'só o admin publica comunicados' });
    const corpo = await lerJson(req);
    const titulo = texto(corpo.titulo, 120);
    if (!titulo) return responder(res, 400, { erro: 'título obrigatório (até 120 caracteres)' });
    const conteudo = Buffer.from(typeof corpo.conteudoBase64 === 'string' ? corpo.conteudoBase64 : '', 'base64');
    // C3: o que vale é o conteúdo, não o nome nem o tipo declarados pelo cliente.
    if (conteudo.length === 0 || conteudo.length > MAX_PDF || conteudo.subarray(0, 5).toString('latin1') !== '%PDF-') {
      suspeita('upload-recusado', req, 'não é PDF ou passou de 2 MB');
      return responder(res, 400, { erro: 'envie um PDF de até 2 MB' });
    }
    const nome = `${randomUUID()}.pdf`;
    writeFileSync(join(ARQUIVOS, nome), conteudo);
    const hash = createHash('sha256').update(conteudo).digest('hex');
    db.prepare('INSERT INTO comunicados (titulo, arquivo, hash, criado_em) VALUES (?, ?, ?, ?)').run(titulo, nome, hash, new Date().toISOString());
    // C2: quem emitiu vem da sessão; a gravação só acontece aqui, ao publicar.
    const bloco = gravarBloco(hash, u.email);
    responder(res, 201, { arquivo: `/arquivos/${nome}`, hash, bloco });
  },

  // C2: não existe mais gravação avulsa na cadeia.
  'POST /cadeia/gravar': (req, res) => {
    suspeita('gravacao-negada', req, 'tentativa de gravar bloco avulso na cadeia');
    const u = usuarioDaSessao(req);
    if (!u) return responder(res, 401, { erro: 'faça login' });
    responder(res, 403, { erro: 'a cadeia só recebe blocos ao publicar um comunicado no painel' });
  },

  'GET /painel/incidentes': (req, res) => {
    const u = usuarioDaSessao(req);
    if (!u) return responder(res, 401, { erro: 'faça login' });
    if (u.papel !== 'admin') return responder(res, 403, { erro: 'só o admin vê os incidentes' });
    responder(res, 200, incidentes);
  },

  'GET /saude': (req, res) => responder(res, 200, { ok: true }),

  'GET /cadeia': (req, res) => responder(res, 200, db.prepare('SELECT * FROM blocos ORDER BY n').all()),
  'GET /cadeia/verificar': (req, res) => responder(res, 200, verificarCadeia()),
  'GET /cadeia/chave-publica': (req, res) => responder(res, 200, { chave: CHAVE_PUBLICA.export({ format: 'der', type: 'spki' }).toString('base64') }),

  'GET /': (req, res) =>
    responder(res, 200, 'Cartório (versão corrigida). Rotas: POST /login, GET /painel/usuarios, GET /painel/incidentes, POST /painel/comunicados, GET /saude, GET /cadeia, GET /cadeia/verificar, GET /cadeia/chave-publica, GET /arquivos/<id>.pdf'),
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
    // Camada contra sobrecarga: antes de ler o corpo ou fazer qualquer conta cara (scrypt).
    if (LIMITE_POR_IP) {
      const ip = req.socket.remoteAddress;
      const excesso =
        contarNaJanela(pedidosPorIp, ip, 10_000) > MAX_POR_IP ||
        (req.method === 'POST' && url.pathname === '/login' && contarNaJanela(loginsPorIp, ip, 60_000) > MAX_LOGIN_POR_IP);
      if (excesso) {
        suspeita('pico-de-requisicoes', req);
        const corpo = '{"erro":"muitos pedidos: espere alguns segundos"}';
        const cabecalhos = { ...SEGURANCA, 'content-type': 'application/json; charset=utf-8', 'retry-after': '10' };
        // Pedido pequeno: descarta o corpo e mantém a conexão (abrir milhares de conexões novas por segundo
        // também cansa o servidor). Pedido grande ou sem tamanho declarado: corta na hora.
        const tamanho = req.headers['content-length'];
        const semCorpo = tamanho === undefined && req.headers['transfer-encoding'] === undefined;
        if (semCorpo || Number(tamanho) <= 64 * 1024) {
          req.resume();
          req.on('end', () => {
            res.writeHead(429, cabecalhos);
            res.end(corpo);
          });
          return;
        }
        res.writeHead(429, { ...cabecalhos, connection: 'close' });
        return res.end(corpo);
      }
    }
    if (req.method === 'GET' && url.pathname.startsWith('/arquivos/')) {
      const nome = url.pathname.slice('/arquivos/'.length);
      // C3: só nomes que o próprio servidor gerou; sempre como download de PDF.
      if (!/^[0-9a-f-]{36}\.pdf$/.test(nome) || !existsSync(join(ARQUIVOS, nome))) return responder(res, 404, { erro: 'não encontrado' });
      res.writeHead(200, { ...SEGURANCA, 'content-type': 'application/pdf', 'content-disposition': 'attachment; filename="comunicado.pdf"' });
      return res.end(readFileSync(join(ARQUIVOS, nome)));
    }
    const rota = rotas[`${req.method} ${url.pathname}`];
    if (!rota) return responder(res, 404, { erro: 'rota não encontrada' });
    await rota(req, res);
  } catch (err) {
    if (err instanceof PedidoInvalido) return responder(res, 400, { erro: err.message });
    console.error('[cartório] erro interno:', err);
    responder(res, 500, { erro: 'erro interno' }); // sem detalhes para quem está de fora
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`cartório CORRIGIDO em http://127.0.0.1:${PORTA}`));
