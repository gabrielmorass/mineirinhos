import { describe, expect, it } from 'vitest';
import { conferirPeloDominio, decidirAtualizacao, urlDoDominio } from '../src/core/dominio.ts';
import { adulterar, assinar, montarPayload } from '../src/core/meuRegistro.ts';

const AGORA = new Date('2026-12-04T12:00:00Z');
const config = (sites = 'bancoazul.example\napp.bancoazul.example', agora = AGORA) =>
  assinar(montarPayload({ empresa: 'Banco Azul', artigo: 'o', sites, carteiras: '', perfis: '' }, agora));

describe('endereço do arquivo publicado no site da empresa', () => {
  it('aceita o domínio de várias formas e monta o endereço HTTPS fixo', () => {
    for (const d of ['bancoazul.example', 'https://bancoazul.example/', 'BancoAzul.Example/qualquer/coisa', 'www.bancoazul.example']) {
      expect(urlDoDominio(d), d).toBe(`https://${d.toLowerCase().includes('www.') ? 'www.' : ''}bancoazul.example/.well-known/e-oficial.json`);
    }
  });
  it('recusa o que não é domínio de alguém', () => {
    for (const d of ['', 'com.br', 'isso não é domínio', 'http://10.0.0.1', 'localhost']) expect(urlDoDominio(d), d).toBeNull();
  });
});

describe('conferir a configuração publicada no domínio', () => {
  it('assinatura certa e o domínio digitado entre os oficiais: aceita, dizendo de onde veio', async () => {
    const c = await config();
    const r = await conferirPeloDominio('bancoazul.example', c, AGORA);
    expect(r).toMatchObject({ ok: true });
    if (r.ok) expect(r.registry.nome).toBe('Banco Azul');
  });

  it('subdomínio oficial também vale (includeSubdomains)', async () => {
    expect((await conferirPeloDominio('app.bancoazul.example', await config('bancoazul.example'), AGORA)).ok).toBe(true);
  });

  it('arquivo de um golpista publicado no site dele, dizendo ser o Banco Azul: o domínio dele não é o do banco', async () => {
    const falsa = await config('bancoazul.example');
    const r = await conferirPeloDominio('banc0azul.example', falsa, AGORA);
    expect(r).toMatchObject({ ok: false, erro: expect.stringMatching(/banc0azul\.example/) });
  });

  it('arquivo adulterado, vencido ou malformado: recusa', async () => {
    const c = await config();
    expect((await conferirPeloDominio('bancoazul.example', { doc: adulterar(c.doc), chavePublica: c.chavePublica }, AGORA)).ok).toBe(false);
    expect((await conferirPeloDominio('bancoazul.example', await config(undefined, new Date('2026-09-01T00:00:00Z')), AGORA)).ok).toBe(false);
    expect((await conferirPeloDominio('bancoazul.example', '<html>404</html>', AGORA)).ok).toBe(false);
  });
});

describe('atualização automática pelo domínio', () => {
  it('a mesma versão: mantém; outra chave: nunca troca sozinha, avisa', async () => {
    const v1 = await config('bancoazul.example', new Date('2026-12-01T00:00:00Z'));
    const outra = await config('bancoazul.example');
    expect(decidirAtualizacao(v1, v1)).toEqual({ acao: 'manter' });
    expect(decidirAtualizacao(v1, outra)).toMatchObject({ acao: 'alerta' });
  });

  it('versão mais nova com a mesma chave substitui', () => {
    const antiga = { doc: { payload: { issuedAt: '2026-12-01T00:00:00Z' }, signature: 'a', keyId: 'k' }, chavePublica: 'K' } as never;
    const nova = { doc: { payload: { issuedAt: '2026-12-04T00:00:00Z' }, signature: 'b', keyId: 'k' }, chavePublica: 'K' } as never;
    expect(decidirAtualizacao(antiga, nova)).toEqual({ acao: 'atualizar' });
    expect(decidirAtualizacao(nova, antiga)).toEqual({ acao: 'manter' });
  });
});

describe('resposta do site com limite de tamanho', () => {
  it('arquivo gigante é recusado', async () => {
    const { lerPublicacao, LIMITE_PUBLICACAO } = await import('../src/core/dominio.ts');
    await expect(lerPublicacao(new Response('x'.repeat(LIMITE_PUBLICACAO + 1)))).rejects.toThrow(/grande/);
    await expect(lerPublicacao(new Response('{}', { headers: { 'content-length': String(LIMITE_PUBLICACAO * 10) } }))).rejects.toThrow(/grande/);
    expect(await lerPublicacao(new Response('{"a":1}'))).toEqual({ a: 1 });
  });
});
