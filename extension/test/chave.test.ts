import { describe, expect, it } from 'vitest';
import { decidirAtualizacao } from '../src/core/dominio.ts';
import { arquivoDaChave, assinarCom, gerarChave, impressaoDigital, lerArquivoDaChave, montarPayload } from '../src/core/meuRegistro.ts';
import { verifySignedRegistry } from '../src/core/registry.ts';

const f = (golpes = '') => ({ empresa: 'Banco Azul', artigo: 'o' as const, sites: 'bancoazul.example', carteiras: '', perfis: '', golpes });

describe('a chave da empresa entre uma assinatura e outra', () => {
  it('o arquivo da chave devolve a mesma chave: a segunda assinatura sai com a mesma impressão digital', async () => {
    const chave = await gerarChave();
    const v1 = await assinarCom(montarPayload(f(), new Date('2026-12-01T00:00:00Z')), chave);
    const arquivo = arquivoDaChave(chave, 'Banco Azul');
    const recarregada = await lerArquivoDaChave(JSON.parse(arquivo));
    expect(recarregada.publica).toBe(chave.publica);
    const v2 = await assinarCom(montarPayload(f('premios-bancoazul.example'), new Date('2026-12-04T00:00:00Z')), recarregada);
    expect(v2.chavePublica).toBe(v1.chavePublica);
    expect(await impressaoDigital(v2.chavePublica)).toBe(await impressaoDigital(v1.chavePublica));
    expect((await verifySignedRegistry(v2.doc, v2.chavePublica, new Date('2026-12-04T12:00:00Z'))).ok).toBe(true);
    // e é isso que faz a atualização pelo site chegar sozinha
    expect(decidirAtualizacao(v1, v2)).toEqual({ acao: 'atualizar' });
  });

  it('o arquivo diz o que é e para quê, e não é a configuração', () => {
    return gerarChave().then((chave) => {
      const conteudo = JSON.parse(arquivoDaChave(chave, 'Banco Azul'));
      expect(conteudo).toMatchObject({ tipo: 'e-oficial/chave-privada', empresa: 'Banco Azul' });
      expect(conteudo.aviso).toMatch(/secreta/);
      expect(conteudo.jwk).toMatchObject({ kty: 'OKP', crv: 'Ed25519' });
    });
  });

  it('arquivo errado (a configuração, um JSON qualquer, chave de outro tipo): recusa com explicação', async () => {
    await expect(lerArquivoDaChave({ doc: {}, chavePublica: 'x' })).rejects.toThrow(/chave/);
    await expect(lerArquivoDaChave('texto')).rejects.toThrow(/chave/);
    await expect(lerArquivoDaChave({ tipo: 'e-oficial/chave-privada', jwk: { kty: 'RSA' } })).rejects.toThrow(/chave/);
  });
});
