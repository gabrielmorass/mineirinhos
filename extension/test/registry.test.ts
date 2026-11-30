import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { bytesToBase64, canonicalize } from '../src/core/canonical.ts';
import { REGISTRY_PUBLIC_KEY } from '../src/core/publicKey.ts';
import { validatePayload, verifySignedRegistry, type RegistryPayload, type SignedRegistry } from '../src/core/registry.ts';
import { demoPayload, demoRegistry } from './fixtures/registro.ts';

const NOW = new Date('2026-12-01T00:00:00Z');

async function keyPair() {
  const pair = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const pub = new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey));
  return { privateKey: pair.privateKey, publicB64: bytesToBase64(pub) };
}

async function signDoc(payload: RegistryPayload, privateKey: CryptoKey): Promise<SignedRegistry> {
  const sig = await crypto.subtle.sign('Ed25519', privateKey, new TextEncoder().encode(canonicalize(payload)));
  return { payload, signature: bytesToBase64(new Uint8Array(sig)), keyId: 'teste' };
}

describe('verifySignedRegistry', () => {
  let keys: Awaited<ReturnType<typeof keyPair>>;
  let doc: SignedRegistry;

  beforeAll(async () => {
    keys = await keyPair();
    doc = await signDoc(demoPayload(), keys.privateKey);
  });

  it('aceita um registro bem assinado e dentro da validade', async () => {
    const r = await verifySignedRegistry(doc, keys.publicB64, NOW);
    expect(r.ok).toBe(true);
  });

  it('recusa se alguém trocar a carteira oficial (adulteração)', async () => {
    const tampered = structuredClone(doc);
    tampered.payload.entries[2]!.value = '0x000000000000000000000000000000000000dEaD';
    const r = await verifySignedRegistry(tampered, keys.publicB64, NOW);
    expect(r).toEqual({ ok: false, reason: 'assinatura não confere' });
  });

  it('recusa se alguém reativar uma entrada revogada', async () => {
    const tampered = structuredClone(doc);
    const e = tampered.payload.entries[1]!;
    e.status = 'active';
    delete e.revokedAt;
    expect((await verifySignedRegistry(tampered, keys.publicB64, NOW)).ok).toBe(false);
  });

  it('recusa registro assinado por outra chave (servidor invadido)', async () => {
    const attacker = await keyPair();
    const forged = await signDoc(demoPayload(), attacker.privateKey);
    const r = await verifySignedRegistry(forged, keys.publicB64, NOW);
    expect(r).toEqual({ ok: false, reason: 'assinatura não confere' });
  });

  it('recusa registro expirado', async () => {
    const r = await verifySignedRegistry(doc, keys.publicB64, new Date('2027-03-01T00:00:00Z'));
    expect(r).toEqual({ ok: false, reason: 'registro expirado' });
  });

  it('recusa registro "emitido no futuro"', async () => {
    const r = await verifySignedRegistry(doc, keys.publicB64, new Date('2026-11-01T00:00:00Z'));
    expect(r).toEqual({ ok: false, reason: 'registro emitido no futuro' });
  });

  it('recusa documento malformado sem lançar exceção', async () => {
    for (const bad of [null, 42, 'x', {}, { payload: {}, signature: 'x' }, { ...doc, signature: undefined }]) {
      expect((await verifySignedRegistry(bad, keys.publicB64, NOW)).ok).toBe(false);
    }
  });
});

describe('validatePayload', () => {
  it('recusa entradas inválidas ou duplicadas', () => {
    const base = demoPayload();
    const cases: Array<(p: RegistryPayload) => void> = [
      (p) => (p.entries[0]!.value = 'não é domínio'),
      (p) => (p.entries[2]!.value = '0x123'),
      (p) => (p.entries[7]!.value = 'lixo'),
      (p) => (p.entries[1]!.revokedAt = undefined),
      (p) => p.entries.push({ ...p.entries[0]! }),
    ];
    for (const mutate of cases) {
      const p = structuredClone(base);
      mutate(p);
      expect(() => validatePayload(p)).toThrow();
    }
  });
});

describe('Registry', () => {
  const reg = demoRegistry();

  it('acha domínio exato e subdomínio quando permitido', () => {
    expect(reg.findDomain('lina-demo.example')?.status).toBe('active');
    expect(reg.findDomain('APP.Lina-Demo.example.')?.status).toBe('active');
    expect(reg.findDomain('lina-demo.example.golpe.com')).toBeUndefined();
    expect(reg.findDomain('xlina-demo.example')).toBeUndefined();
  });

  it('acha carteira sem diferenciar maiúsculas', () => {
    expect(reg.findWallet('0x224D821F26AAA1258F4E9A8028EFBC3102204117')?.label).toBe('Carteira de depósito');
  });

  it('acha perfil com ou sem rede', () => {
    expect(reg.findProfile('instagram', '@Lina.Demo')?.status).toBe('active');
    expect(reg.findProfile(null, 'linademo')?.value).toBe('x:@linademo');
    expect(reg.findProfile(null, 'xlina.demo')).toBeUndefined();
  });
});

describe('registro publicado com a extensão', () => {
  it('static/registry.signed.json confere com a chave pública embutida', async () => {
    const doc = JSON.parse(readFileSync(new URL('../static/registry.signed.json', import.meta.url), 'utf8'));
    const r = await verifySignedRegistry(doc, REGISTRY_PUBLIC_KEY, new Date(doc.payload.issuedAt));
    expect(r.ok ? 'ok' : r.reason).toBe('ok');
  });
});
