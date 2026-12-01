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
import { createHash, generateKeyPairSync, createPrivateKey, createPublicKey, randomBytes, randomUUID, scryptSync, sign, timingSafeEqual, verify } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORTA = Number(process.env.PORT ?? 4001);
const PASTA = process.env.CARTORIO_DADOS ?? join(tmpdir(), `cartorio-corrigido-${PORTA}`);
const ARQUIVOS = join(PASTA, 'arquivos');
mkdirSync(ARQUIVOS, { recursive: true });

const SESSAO_MS = Number(process.env.SESSAO_MINUTOS ?? 60) * 60 * 1000;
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
  return `scrypt$${sal.toString('base64')}$${scryptSync(senha, sal, 32).toString('base64')}`;
}
const HASH_FALSO = hashSenha(randomBytes(16).toString('hex'));
function confereSenha(senha, guardado) {
  const [, sal, esperado] = (typeof guardado === 'string' && guardado.startsWith('scrypt$') ? guardado : HASH_FALSO).split('$');
  const h = scryptSync(String(senha), Buffer.from(sal, 'base64'), 32);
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
    if (bloqueado(chave)) return responder(res, 429, { erro: 'muitas tentativas: espere alguns minutos' });
    // C1: consulta parametrizada; C5: senha conferida com scrypt, em tempo constante.
    const usuario = db.prepare('SELECT id, email, senha, papel FROM usuarios WHERE email = ?').get(email);
    if (!confereSenha(corpo.senha ?? '', usuario?.senha)) {
      contarErro(chave);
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
    const u = usuarioDaSessao(req);
    if (!u) return responder(res, 401, { erro: 'faça login' });
    responder(res, 403, { erro: 'a cadeia só recebe blocos ao publicar um comunicado no painel' });
  },

  'GET /cadeia': (req, res) => responder(res, 200, db.prepare('SELECT * FROM blocos ORDER BY n').all()),
  'GET /cadeia/verificar': (req, res) => responder(res, 200, verificarCadeia()),
  'GET /cadeia/chave-publica': (req, res) => responder(res, 200, { chave: CHAVE_PUBLICA.export({ format: 'der', type: 'spki' }).toString('base64') }),

  'GET /': (req, res) =>
    responder(res, 200, 'Cartório (versão corrigida). Rotas: POST /login, GET /painel/usuarios, POST /painel/comunicados, GET /cadeia, GET /cadeia/verificar, GET /cadeia/chave-publica, GET /arquivos/<id>.pdf'),
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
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
