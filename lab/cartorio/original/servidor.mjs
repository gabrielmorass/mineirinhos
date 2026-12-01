// CARTÓRIO · VERSÃO ORIGINAL, COM FALHAS PLANTADAS DE PROPÓSITO (sistema de treino do laboratório).
// Não use este código fora do laboratório. A versão corrigida está em ../corrigido/servidor.mjs.
//
// O que ele faz: o admin publica comunicados oficiais (PDF) e o sistema grava o hash de cada um numa
// cadeia de teste LOCAL (cada bloco guarda o hash do anterior). É o "sistema que escreve na blockchain".
// Só Node 24, sem dependências. Escuta só em 127.0.0.1.
//
// Falhas plantadas (ver lab/cartorio/README.md):
//   C1 SQL injection no login
//   C2 gravação na cadeia sem checar quem pede (qualquer um escreve "a mentira oficial")
//   C3 upload aceita qualquer arquivo e qualquer nome (HTML com script, "../")
//   C4 login sem limite de tentativas
//   C5 painel entrega a lista de usuários, com senhas em texto puro, a qualquer pessoa logada
import { createHash, randomBytes, sign, createPrivateKey } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const PORTA = Number(process.env.PORT ?? 4000);
const PASTA = process.env.CARTORIO_DADOS ?? join(tmpdir(), `cartorio-original-${PORTA}`);
const ARQUIVOS = join(PASTA, 'arquivos');
mkdirSync(ARQUIVOS, { recursive: true });

// FALHA PLANTADA (segredo no código): a chave que assina os blocos da cadeia está aqui, no repositório.
// (É uma chave de TREINO, criada só para este laboratório: os 32 bytes da frase abaixo.)
const SEMENTE_DA_CADEIA = 'mineirinhos-cartorio-lab-chave!!';
const CHAVE_DA_CADEIA = createPrivateKey({
  key: Buffer.concat([Buffer.from('302e020100300506032b657004220420', 'hex'), Buffer.from(SEMENTE_DA_CADEIA)]),
  format: 'der',
  type: 'pkcs8',
});

const db = new DatabaseSync(':memory:');
db.exec(`
  CREATE TABLE usuarios (id INTEGER PRIMARY KEY, email TEXT UNIQUE, senha TEXT, papel TEXT);
  CREATE TABLE comunicados (id INTEGER PRIMARY KEY, titulo TEXT, arquivo TEXT, hash TEXT, criado_em TEXT);
  CREATE TABLE blocos (n INTEGER PRIMARY KEY, anterior TEXT, hash_documento TEXT, emitido_por TEXT, criado_em TEXT, hash TEXT, assinatura TEXT);
`);
// FALHA PLANTADA (C5): senhas guardadas em texto puro.
const novoUsuario = db.prepare('INSERT INTO usuarios (email, senha, papel) VALUES (?, ?, ?)');
novoUsuario.run('admin@cartorio.test', 'admin123', 'admin');
novoUsuario.run('atendente@cartorio.test', 'atendente123', 'atendente');

const sessoes = new Map(); // token -> usuário. FALHA PLANTADA: sessões nunca expiram.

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

// ---------- HTTP ----------

function responder(res, status, corpo, cabecalhos = {}) {
  const texto = typeof corpo === 'string' ? corpo : JSON.stringify(corpo);
  res.writeHead(status, { 'content-type': typeof corpo === 'string' ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8', ...cabecalhos });
  res.end(texto);
}

async function lerJson(req) {
  let texto = '';
  for await (const pedaco of req) texto += pedaco;
  try {
    return JSON.parse(texto || '{}');
  } catch {
    return {};
  }
}

function usuarioDaSessao(req) {
  const token = (req.headers.authorization ?? '').replace(/^Bearer /, '');
  return sessoes.get(token);
}

const rotas = {
  // C1 e C4: SQL injection e nenhum limite de tentativas.
  'POST /login': async (req, res) => {
    const { email, senha } = await lerJson(req);
    // FALHA PLANTADA (C1): o que a pessoa digita vai colado dentro do SQL.
    const usuario = db.prepare(`SELECT id, email, papel FROM usuarios WHERE email = '${email}' AND senha = '${senha}'`).get();
    if (!usuario) return responder(res, 401, { erro: 'e-mail ou senha inválidos' });
    const token = randomBytes(24).toString('hex');
    sessoes.set(token, usuario);
    responder(res, 200, { token, papel: usuario.papel });
  },

  // C5: qualquer pessoa logada vê todos os usuários, com a senha.
  'GET /painel/usuarios': (req, res) => {
    if (!usuarioDaSessao(req)) return responder(res, 401, { erro: 'faça login' });
    responder(res, 200, db.prepare('SELECT * FROM usuarios').all());
  },

  // C3: aceita qualquer tipo e usa o nome que o cliente mandou.
  'POST /painel/comunicados': async (req, res) => {
    const u = usuarioDaSessao(req);
    if (!u) return responder(res, 401, { erro: 'faça login' });
    const { titulo, nome, tipo, conteudoBase64 } = await lerJson(req);
    const conteudo = Buffer.from(String(conteudoBase64 ?? ''), 'base64');
    const caminho = join(ARQUIVOS, String(nome)); // FALHA PLANTADA (C3): "../" escreve fora da pasta
    writeFileSync(caminho, conteudo);
    writeFileSync(caminho + '.tipo', String(tipo ?? 'application/octet-stream'));
    const hash = createHash('sha256').update(conteudo).digest('hex');
    db.prepare('INSERT INTO comunicados (titulo, arquivo, hash, criado_em) VALUES (?, ?, ?, ?)').run(String(titulo), String(nome), hash, new Date().toISOString());
    const bloco = gravarBloco(hash, u.email);
    responder(res, 201, { arquivo: `/arquivos/${nome}`, hash, bloco });
  },

  // C2: a gravação na cadeia não confere quem está pedindo nem o que está sendo gravado.
  'POST /cadeia/gravar': async (req, res) => {
    const { hashDocumento, emitidoPor } = await lerJson(req);
    responder(res, 201, gravarBloco(String(hashDocumento), String(emitidoPor ?? 'admin@cartorio.test')));
  },

  'GET /cadeia': (req, res) => responder(res, 200, db.prepare('SELECT * FROM blocos ORDER BY n').all()),

  'GET /': (req, res) =>
    responder(res, 200, 'Cartório (versão original, com falhas plantadas). Rotas: POST /login, GET /painel/usuarios, POST /painel/comunicados, POST /cadeia/gravar, GET /cadeia, GET /arquivos/<nome>'),
};

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://local');
    if (req.method === 'GET' && url.pathname.startsWith('/arquivos/')) {
      // FALHA PLANTADA (C3): devolve o arquivo com o tipo que o cliente declarou (text/html executa script).
      const nome = decodeURIComponent(url.pathname.slice('/arquivos/'.length));
      const caminho = join(ARQUIVOS, nome);
      if (!existsSync(caminho)) return responder(res, 404, { erro: 'não encontrado' });
      const tipo = existsSync(caminho + '.tipo') ? readFileSync(caminho + '.tipo', 'utf8') : 'application/octet-stream';
      res.writeHead(200, { 'content-type': tipo });
      return res.end(readFileSync(caminho));
    }
    const rota = rotas[`${req.method} ${url.pathname}`];
    if (!rota) return responder(res, 404, { erro: 'rota não encontrada' });
    await rota(req, res);
  } catch (err) {
    responder(res, 500, { erro: String(err?.message ?? err) }); // FALHA PLANTADA: vaza o erro interno
  }
}).listen(PORTA, '127.0.0.1', () => console.log(`cartório ORIGINAL em http://127.0.0.1:${PORTA}`));
