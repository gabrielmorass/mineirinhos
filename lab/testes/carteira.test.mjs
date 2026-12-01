// Falha 04: o saldo da carteira aceita qualquer valor na recarga.
// Cada teste usa uma conta descartável, criada na NOSSA cópia local.
// Na imagem original os testes de segurança FALHAM; na corrigida, PASSAM.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alvoLocal, contaDeTesteComCartao } from '../ataques.mjs';

const BASE = alvoLocal(process.env.JUICE_URL ?? 'http://127.0.0.1:3000');

async function recargaRecusada(valor) {
  const conta = await contaDeTesteComCartao(BASE);
  const antes = await conta.saldo();
  const r = await conta.recarregar(valor);
  const depois = await conta.saldo();
  assert.equal(r.status, 400, `recarga de ${JSON.stringify(valor)} foi aceita (HTTP ${r.status}: ${r.body.slice(0, 80)})`);
  assert.equal(depois, antes, `o saldo mudou de ${antes} para ${depois}`);
}

describe('falha 04 · saldo da carteira sem validação', () => {
  it('recarga absurda (1 bilhão) é recusada', () => recargaRecusada(1_000_000_000));
  it('recarga negativa não vira débito', () => recargaRecusada(-500));
  it('texto que parece número ("7e3") é recusado', () => recargaRecusada('7e3'));
  it('valor inválido ("abc") é recusado, sem responder "success"', () => recargaRecusada('abc'));
  it('valor quebrado (10,5) é recusado: o saldo é em unidades inteiras', () => recargaRecusada(10.5));

  it('recarga legítima continua funcionando', async () => {
    const conta = await contaDeTesteComCartao(BASE);
    const antes = await conta.saldo();
    const r = await conta.recarregar(100);
    assert.equal(r.status, 200);
    assert.equal(await conta.saldo(), antes + 100);
  });
});
