// Falha 03: segredos escritos no código-fonte.
// O teste faz o que um invasor faria: lê o código PÚBLICO da versão examinada (tag v20.5.0),
// tira dali a chave de assinatura das sessões e a frase de recuperação da carteira, e tenta usá-las
// contra a NOSSA cópia. Na imagem original os ataques funcionam (teste falha); na corrigida, não.
// Os segredos não são copiados para este repositório: são lidos do clone em lab/sistema/juice-shop.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { abrirCarteira, alvoLocal, chaveDaCarteiraVazada, listarUsuarios, login, tokenDeAdminForjado } from '../ataques.mjs';

const BASE = alvoLocal(process.env.JUICE_URL ?? 'http://127.0.0.1:3000');

describe('falha 03 · segredos no código', () => {
  it('sessão de admin forjada com a chave do código público é recusada', async () => {
    const r = await listarUsuarios(BASE, tokenDeAdminForjado());
    assert.equal(r.status, 401, `sessão forjada foi aceita (HTTP ${r.status}): a lista de usuários vazou`);
    assert.doesNotMatch(r.body, /admin@juice-sh\.op/);
  });

  it('a carteira não aceita a chave privada derivada da frase publicada no código', async () => {
    const r = await abrirCarteira(BASE, chaveDaCarteiraVazada());
    assert.notEqual(r.status, 200, `a chave derivada do código abriu a carteira: ${r.body}`);
    assert.doesNotMatch(r.body, /"success":true/);
  });

  it('sessão legítima (login de verdade) continua funcionando', async () => {
    const l = await login(BASE, 'admin@juice-sh.op', 'admin123');
    assert.equal(l.status, 200);
    const r = await listarUsuarios(BASE, JSON.parse(l.body).authentication.token);
    assert.equal(r.status, 200);
    assert.match(r.body, /admin@juice-sh\.op/);
  });
});
