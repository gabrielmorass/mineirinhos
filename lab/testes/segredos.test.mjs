// Falha 03: segredos escritos no código-fonte.
// O teste faz o que um invasor faria: lê o código PÚBLICO da versão examinada (tag v20.5.0),
// tira dali a chave de assinatura das sessões e a frase de recuperação da carteira, e tenta usá-las
// contra a NOSSA cópia. Na imagem original os ataques funcionam (teste falha); na corrigida, não.
// Os segredos não são copiados para este repositório: são lidos do clone em lab/sistema/juice-shop.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createECDH, createHmac, createSign, pbkdf2Sync } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { describe, it } from 'node:test';

const BASE = process.env.JUICE_URL ?? 'http://127.0.0.1:3000';
if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(BASE)) {
  throw new Error(`Só testamos a nossa cópia local. Alvo recusado: ${BASE}`);
}

const CLONE = fileURLToPath(new URL('../sistema/juice-shop', import.meta.url));
/** Arquivo como está publicado na versão examinada (não no clone local, que pode ter correções). */
const codigoPublico = (arquivo) => execFileSync('git', ['-C', CLONE, 'show', `v20.5.0:${arquivo}`], { encoding: 'utf8' });

// ---------- sessão forjada (JWT RS256) ----------

const b64url = (x) => Buffer.from(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');

function forjarToken(chavePrivadaPem, payload) {
  const corpo = `${b64url({ typ: 'JWT', alg: 'RS256' })}.${b64url(payload)}`;
  const assinatura = createSign('RSA-SHA256').update(corpo).sign(chavePrivadaPem).toString('base64url');
  return `${corpo}.${assinatura}`;
}

function chaveDeSessaoVazada() {
  const m = codigoPublico('lib/insecurity.ts').match(/const privateKey = '([^']+)'/);
  assert.ok(m, 'não achei a chave no código publicado');
  return m[1].replace(/\\r/g, '\r').replace(/\\n/g, '\n');
}

async function listarUsuarios(token) {
  const res = await fetch(`${BASE}/api/Users`, { headers: { Authorization: `Bearer ${token}` } });
  return { status: res.status, body: await res.text() };
}

// ---------- carteira (BIP39 + BIP32, caminho padrão do Ethereum m/44'/60'/0'/0/0) ----------

const N = BigInt('0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141');
const hex32 = (n) => n.toString(16).padStart(64, '0');

function chavePrivadaDaFrase(frase) {
  const seed = pbkdf2Sync(Buffer.from(frase.normalize('NFKD')), Buffer.from('mnemonic'), 2048, 64, 'sha512');
  let I = createHmac('sha512', 'Bitcoin seed').update(seed).digest();
  let k = BigInt('0x' + I.subarray(0, 32).toString('hex'));
  let c = I.subarray(32);
  for (const [i, endurecido] of [[44, true], [60, true], [0, true], [0, false], [0, false]]) {
    const idx = Buffer.alloc(4);
    idx.writeUInt32BE((endurecido ? 0x80000000 : 0) + i);
    let dados;
    if (endurecido) {
      dados = Buffer.concat([Buffer.alloc(1), Buffer.from(hex32(k), 'hex'), idx]);
    } else {
      const ecdh = createECDH('secp256k1');
      ecdh.setPrivateKey(Buffer.from(hex32(k), 'hex'));
      dados = Buffer.concat([ecdh.getPublicKey(null, 'compressed'), idx]);
    }
    I = createHmac('sha512', c).update(dados).digest();
    k = (BigInt('0x' + I.subarray(0, 32).toString('hex')) + k) % N;
    c = I.subarray(32);
  }
  return '0x' + hex32(k);
}

function fraseDaCarteiraVazada() {
  const m = codigoPublico('routes/checkKeys.ts').match(/const mnemonic = '([^']+)'/);
  assert.ok(m, 'não achei a frase no código publicado');
  return m[1];
}

// ---------- testes ----------

describe('falha 03 · segredos no código', () => {
  it('sessão de admin forjada com a chave do código público é recusada', async () => {
    const agora = Math.floor(Date.now() / 1000);
    const token = forjarToken(chaveDeSessaoVazada(), {
      status: 'success',
      data: { id: 1, email: 'admin@juice-sh.op', role: 'admin', deluxeToken: '', lastLoginIp: '', profileImage: '', totpSecret: '', isActive: true },
      iat: agora,
      exp: agora + 3600,
    });
    const r = await listarUsuarios(token);
    assert.equal(r.status, 401, `sessão forjada foi aceita (HTTP ${r.status}): a lista de usuários vazou`);
    assert.doesNotMatch(r.body, /admin@juice-sh\.op/);
  });

  it('a carteira não aceita a chave privada derivada da frase publicada no código', async () => {
    const res = await fetch(`${BASE}/rest/web3/submitKey`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ privateKey: chavePrivadaDaFrase(fraseDaCarteiraVazada()) }),
    });
    const body = await res.text();
    assert.notEqual(res.status, 200, `a chave derivada do código abriu a carteira: ${body}`);
    assert.doesNotMatch(body, /"success":true/);
  });

  it('sessão legítima (login de verdade) continua funcionando', async () => {
    const login = await fetch(`${BASE}/rest/user/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ email: 'admin@juice-sh.op', password: 'admin123' }),
    });
    assert.equal(login.status, 200);
    const { authentication } = await login.json();
    const r = await listarUsuarios(authentication.token);
    assert.equal(r.status, 200);
    assert.match(r.body, /admin@juice-sh\.op/);
  });
});
