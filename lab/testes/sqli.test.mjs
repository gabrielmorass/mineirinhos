// Falhas 01 e 02: SQL injection no login e na busca de produtos.
// Rodam contra a NOSSA cópia do Juice Shop (padrão http://127.0.0.1:3000).
// Na imagem original estes testes FALHAM; na imagem corrigida, PASSAM.
// Uso: node --test lab/testes/   (alvo: JUICE_URL=http://127.0.0.1:3000)
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

const BASE = process.env.JUICE_URL ?? 'http://127.0.0.1:3000';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) {
  throw new Error(`Só testamos a nossa cópia local. Alvo recusado: ${BASE}`);
}

async function login(email, password) {
  const res = await fetch(`${BASE}/rest/user/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  return { status: res.status, body: await res.text() };
}

async function search(q) {
  const res = await fetch(`${BASE}/rest/products/search?q=${encodeURIComponent(q)}`);
  return { status: res.status, body: await res.text() };
}

describe('falha 01 · SQL injection no login', () => {
  it('SQL no e-mail não entra como ninguém', async () => {
    for (const email of ["' OR 1=1--", "admin@juice-sh.op'--", "' OR '1'='1' --"]) {
      const r = await login(email, 'qualquer-coisa');
      assert.equal(r.status, 401, `entrou com o e-mail ${JSON.stringify(email)}`);
      assert.doesNotMatch(r.body, /token/i);
    }
  });

  it('o erro do banco não aparece para quem está de fora', async () => {
    const r = await login("'", 'x');
    assert.doesNotMatch(r.body, /SQLITE|SELECT \*|syntax error/i);
  });

  it('login legítimo continua funcionando', async () => {
    const r = await login('admin@juice-sh.op', 'admin123');
    assert.equal(r.status, 200);
    assert.match(r.body, /"token"/);
  });

  it('senha errada continua recusada', async () => {
    const r = await login('admin@juice-sh.op', 'senha-errada');
    assert.equal(r.status, 401);
  });
});

describe('falha 02 · SQL injection na busca de produtos', () => {
  it('UNION não lê a tabela de usuários', async () => {
    const cols = Array.from({ length: 7 }, (_, i) => `'${i + 4}'`).join(', ');
    const r = await search(`qwert')) UNION SELECT id, email, password, ${cols} FROM Users--`);
    assert.doesNotMatch(r.body, /@juice-sh\.op/, 'a busca devolveu e-mails de usuários');
    assert.doesNotMatch(r.body, /0192023a7bbd73250516f069df18b500/, 'a busca devolveu o hash da senha do admin');
  });

  it('não dá para ler a estrutura do banco', async () => {
    const cols = Array.from({ length: 9 }, (_, i) => `'${i + 2}'`).join(', ');
    const r = await search(`qwert')) UNION SELECT sql, ${cols} FROM sqlite_master--`);
    assert.doesNotMatch(r.body, /CREATE TABLE/i);
  });

  it('aspas na busca não quebram a consulta nem vazam o erro do banco', async () => {
    const r = await search("'))");
    assert.equal(r.status, 200);
    assert.doesNotMatch(r.body, /SQLITE|syntax error/i);
  });

  it('busca normal continua funcionando', async () => {
    const r = await search('apple');
    assert.equal(r.status, 200);
    const nomes = JSON.parse(r.body).data.map((p) => p.name);
    assert.ok(nomes.includes('Apple Juice (1000ml)'), `resultado: ${nomes.join(', ')}`);
  });
});
