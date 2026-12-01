import { beforeAll, describe, expect, it } from 'vitest';
import { bytesToBase64, canonicalize } from '../src/core/canonical.ts';
import type { RegistryPayload, SignedRegistry } from '../src/core/registry.ts';
import { Registry } from '../src/core/registry.ts';
import { escolherRegistro, type FonteDeRegistro } from '../src/core/registryLoader.ts';
import { demoPayload } from './fixtures/registro.ts';

const AGORA = new Date('2026-12-01T00:00:00Z');

let privateKey: CryptoKey;
let publicB64: string;

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  privateKey = pair.privateKey;
  publicB64 = bytesToBase64(new Uint8Array(await crypto.subtle.exportKey('raw', pair.publicKey)));
});

async function assinado(over: Partial<RegistryPayload>): Promise<SignedRegistry> {
  const payload = { ...demoPayload(), ...over };
  const sig = await crypto.subtle.sign('Ed25519', privateKey, new TextEncoder().encode(canonicalize(payload)));
  return { payload, signature: bytesToBase64(new Uint8Array(sig)), keyId: 'teste' };
}

const fonte = (nome: string, doc: unknown): FonteDeRegistro => ({ nome, buscar: async () => doc });
const falha = (nome: string): FonteDeRegistro => ({
  nome,
  buscar: async () => {
    throw new Error('sem rede');
  },
});

describe('escolha do registro (cache, rede e anti-rollback)', () => {
  it('registro publicado mais novo vence o embutido (é assim que uma revogação chega a todos)', async () => {
    const embutido = await assinado({ issuedAt: '2026-11-30T00:00:00Z' });
    const publicado = await assinado({ issuedAt: '2026-11-30T12:00:00Z' });
    const e = await escolherRegistro([fonte('embutido', embutido), fonte('rede', publicado)], publicB64, null, AGORA);
    expect(e.fonte).toBe('rede');
  });

  it('anti-rollback: um registro publicado mais antigo não substitui o que já está em uso', async () => {
    const emUso = new Registry((await assinado({ issuedAt: '2026-11-30T12:00:00Z' })).payload);
    const velho = await assinado({ issuedAt: '2026-11-01T00:00:00Z' });
    const e = await escolherRegistro([fonte('rede', velho)], publicB64, emUso, AGORA);
    expect(e.fonte).toBe('em uso');
  });

  it('registro adulterado na rede é ignorado (com aviso) e o embutido continua valendo', async () => {
    const embutido = await assinado({ issuedAt: '2026-11-30T00:00:00Z' });
    const adulterado = await assinado({ issuedAt: '2026-11-30T12:00:00Z' });
    adulterado.payload.entries[2] = { ...adulterado.payload.entries[2]!, value: '0x62957d14c8547e00ea50c9deb2ab51c0455f6fab' };
    const avisos: string[] = [];
    const e = await escolherRegistro([fonte('embutido', embutido), fonte('rede', adulterado)], publicB64, null, AGORA, (m) => avisos.push(m));
    expect(e.fonte).toBe('embutido');
    expect(avisos.join(' ')).toMatch(/assinatura não confere/);
  });

  it('sem rede: continua com o embutido', async () => {
    const embutido = await assinado({ issuedAt: '2026-11-30T00:00:00Z' });
    const e = await escolherRegistro([fonte('embutido', embutido), falha('rede')], publicB64, null, AGORA);
    expect(e.fonte).toBe('embutido');
  });

  it('o cache não segura registro vencido: sai da disputa mesmo estando em uso', async () => {
    const vencido = new Registry((await assinado({ issuedAt: '2026-09-01T00:00:00Z', expiresAt: '2026-11-15T00:00:00Z' })).payload);
    const embutido = await assinado({ issuedAt: '2026-08-01T00:00:00Z' });
    const e = await escolherRegistro([fonte('embutido', embutido)], publicB64, vencido, AGORA);
    expect(e.fonte).toBe('embutido');
  });

  it('nenhum registro válido: erro, para a interface dizer "não consigo confirmar"', async () => {
    const vencido = await assinado({ expiresAt: '2026-11-15T00:00:00Z' });
    await expect(escolherRegistro([fonte('embutido', vencido), falha('rede')], publicB64, null, AGORA)).rejects.toThrow(/Nenhum registro oficial válido/);
  });
});
