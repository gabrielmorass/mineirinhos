// Falhas 01 e 02: SQL injection no login e na busca de produtos.
// Rodam contra a NOSSA cópia do Juice Shop (padrão http://127.0.0.1:3000).
// Na imagem original estes testes FALHAM; na imagem corrigida, PASSAM.
// Uso: JUICE_URL=http://127.0.0.1:3000 node --test lab/testes/*.test.mjs
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alvoLocal, buscar, login, UNION_ESQUEMA, UNION_USUARIOS } from '../ataques.mjs';

const BASE = alvoLocal(process.env.JUICE_URL ?? 'http://127.0.0.1:3000');

describe('falha 01 · SQL injection no login', () => {
  it('SQL no e-mail não entra como ninguém', async () => {
    for (const email of ["' OR 1=1--", "admin@juice-sh.op'--", "' OR '1'='1' --"]) {
      const r = await login(BASE, email, 'qualquer-coisa');
      assert.equal(r.status, 401, `entrou com o e-mail ${JSON.stringify(email)}`);
      assert.doesNotMatch(r.body, /token/i);
    }
  });

  it('o erro do banco não aparece para quem está de fora', async () => {
    const r = await login(BASE, "'", 'x');
    assert.doesNotMatch(r.body, /SQLITE|SELECT \*|syntax error/i);
  });

  it('login legítimo continua funcionando', async () => {
    const r = await login(BASE, 'admin@juice-sh.op', 'admin123');
    assert.equal(r.status, 200);
    assert.match(r.body, /"token"/);
  });

  it('senha errada continua recusada', async () => {
    const r = await login(BASE, 'admin@juice-sh.op', 'senha-errada');
    assert.equal(r.status, 401);
  });
});

describe('falha 02 · SQL injection na busca de produtos', () => {
  it('UNION não lê a tabela de usuários', async () => {
    const r = await buscar(BASE, UNION_USUARIOS);
    assert.doesNotMatch(r.body, /@juice-sh\.op/, 'a busca devolveu e-mails de usuários');
    assert.doesNotMatch(r.body, /0192023a7bbd73250516f069df18b500/, 'a busca devolveu o hash da senha do admin');
  });

  it('não dá para ler a estrutura do banco', async () => {
    const r = await buscar(BASE, UNION_ESQUEMA);
    assert.doesNotMatch(r.body, /CREATE TABLE/i);
  });

  it('aspas na busca não quebram a consulta nem vazam o erro do banco', async () => {
    const r = await buscar(BASE, "'))");
    assert.equal(r.status, 200);
    assert.doesNotMatch(r.body, /SQLITE|syntax error/i);
  });

  it('busca normal continua funcionando', async () => {
    const r = await buscar(BASE, 'apple');
    assert.equal(r.status, 200);
    const nomes = JSON.parse(r.body).data.map((p) => p.name);
    assert.ok(nomes.includes('Apple Juice (1000ml)'), `resultado: ${nomes.join(', ')}`);
  });
});
