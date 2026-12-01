// Falha 06: senhas em MD5 sem sal, e o hash (com o segredo do 2FA) dentro do token de sessão.
// Rodam contra a NOSSA cópia local. Na imagem original os testes de segurança FALHAM; na corrigida, PASSAM.
// O teste do banco precisa saber o nome do contêiner: JUICE_CONTAINER (sem ele, é pulado com aviso).
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { alvoLocal, contaDeTeste, conteudoDoToken, login, usuariosNoBanco } from '../ataques.mjs';

const BASE = alvoLocal(process.env.JUICE_URL ?? 'http://127.0.0.1:3000');
const CONTAINER = process.env.JUICE_CONTAINER;

async function trocarSenha(conta, atual, nova) {
  const q = new URLSearchParams({ current: atual, new: nova, repeat: nova });
  const r = await fetch(`${BASE}/rest/user/change-password?${q}`, { headers: conta.headers });
  return { status: r.status, body: await r.text() };
}

describe('falha 06 · senhas', () => {
  it('o token de sessão não carrega o hash da senha nem o segredo do 2FA', async () => {
    const l = await login(BASE, 'admin@juice-sh.op', 'admin123');
    const { data } = conteudoDoToken(JSON.parse(l.body).authentication.token);
    assert.equal(data.password, undefined, `o token leva o hash da senha: ${data.password}`);
    assert.equal(data.totpSecret, undefined, 'o token leva o segredo do 2FA');
  });

  it('trocar a senha não devolve o hash na resposta', async () => {
    const conta = await contaDeTeste(BASE);
    const r = await trocarSenha(conta, conta.password, 'Outra-senha-de-teste-2');
    assert.equal(r.status, 200);
    assert.doesNotMatch(r.body, /"password"/, `a resposta traz o hash: ${r.body.slice(0, 160)}`);
  });

  it('no banco, a senha é guardada com sal e com um algoritmo lento (não MD5)', { skip: CONTAINER ? false : 'defina JUICE_CONTAINER para ler o banco' }, async () => {
    const a = await contaDeTeste(BASE, 'Mesma-senha-123');
    const b = await contaDeTeste(BASE, 'Mesma-senha-123');
    const usuarios = await usuariosNoBanco(CONTAINER);
    const senha = (email) => usuarios.find((u) => u.email === email)?.password;
    assert.doesNotMatch(senha('admin@juice-sh.op'), /^[0-9a-f]{32}$/, `senha do admin em MD5: ${senha('admin@juice-sh.op')}`);
    assert.match(senha('admin@juice-sh.op'), /^scrypt\$/);
    assert.notEqual(senha(a.email), senha(b.email), 'mesma senha, mesmo hash: não há sal');
  });

  it('troca de senha continua funcionando: a nova entra, a antiga não', async () => {
    const conta = await contaDeTeste(BASE);
    const r = await trocarSenha(conta, conta.password, 'Senha-nova-de-teste-3');
    assert.equal(r.status, 200);
    assert.equal((await login(BASE, conta.email, 'Senha-nova-de-teste-3')).status, 200);
    assert.equal((await login(BASE, conta.email, conta.password)).status, 401);
  });

  it('senha atual errada continua impedindo a troca', async () => {
    const conta = await contaDeTeste(BASE);
    const r = await trocarSenha(conta, 'senha-errada', 'Qualquer-outra-4');
    assert.equal(r.status, 401);
  });

  it('a tela de status do 2FA continua funcionando', async () => {
    const conta = await contaDeTeste(BASE);
    const r = await fetch(`${BASE}/rest/2fa/status`, { headers: conta.headers });
    assert.equal(r.status, 200);
    assert.equal((await r.json()).setup, false);
  });
});
