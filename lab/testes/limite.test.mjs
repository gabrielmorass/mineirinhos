// Falha 05: limite de requisições ausente (login) e contornável (redefinição de senha).
// Rodam contra a NOSSA cópia local. Na imagem original os testes de segurança FALHAM; na corrigida, PASSAM.
// A força bruta mira a conta jim@juice-sh.op, que nenhum outro teste usa: o freio é por conta,
// então os logins legítimos dos outros testes não são afetados.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alvoLocal, login } from '../ataques.mjs';

const BASE = alvoLocal(process.env.JUICE_URL ?? 'http://127.0.0.1:3000');
const JSON_H = { 'content-type': 'application/json' };

function contar(statuses) {
  return statuses.reduce((acc, s) => ({ ...acc, [s]: (acc[s] ?? 0) + 1 }), {});
}

describe('falha 05 · limite de requisições', () => {
  it('força bruta no login é freada (no máximo 10 erros seguidos por conta)', async () => {
    const statuses = [];
    for (let i = 0; i < 15; i++) statuses.push((await login(BASE, 'jim@juice-sh.op', `chute-${i}`)).status);
    assert.ok(statuses.includes(429), `15 senhas erradas e nenhum bloqueio: ${JSON.stringify(contar(statuses))}`);
    assert.ok(statuses.indexOf(429) <= 10, `bloqueou tarde demais (tentativa ${statuses.indexOf(429) + 1})`);
  });

  it('trocar o X-Forwarded-For não fura o freio do login', async () => {
    const statuses = [];
    for (let i = 0; i < 15; i++) {
      const r = await fetch(`${BASE}/rest/user/login`, {
        method: 'POST',
        headers: { ...JSON_H, 'X-Forwarded-For': `10.1.0.${i}` },
        body: JSON.stringify({ email: 'jim@juice-sh.op', password: `outro-chute-${i}` }),
      });
      statuses.push(r.status);
    }
    assert.ok(statuses.includes(429), `o cabeçalho falso furou o freio: ${JSON.stringify(contar(statuses))}`);
  });

  it('trocar o X-Forwarded-For não fura o limite da redefinição de senha', async () => {
    const statuses = [];
    for (let i = 0; i < 110; i++) {
      const r = await fetch(`${BASE}/rest/user/reset-password`, {
        method: 'POST',
        headers: { ...JSON_H, 'X-Forwarded-For': `10.2.${i >> 8}.${i & 255}` },
        body: JSON.stringify({ email: 'jim@juice-sh.op', answer: 'chute', new: 'abcdef', repeat: 'abcdef' }),
      });
      statuses.push(r.status);
    }
    assert.ok(statuses.includes(429), `110 tentativas e nenhum bloqueio: ${JSON.stringify(contar(statuses))}`);
  });

  it('o freio é por conta: o admin continua entrando normalmente', async () => {
    const r = await login(BASE, 'admin@juice-sh.op', 'admin123');
    assert.equal(r.status, 200);
  });
});
