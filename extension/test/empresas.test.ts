import { describe, expect, it } from 'vitest';
import { adicionarEmpresa, carregarEmpresas, podeAlterarEmpresas, removerEmpresa, type EmpresaGuardada } from '../src/core/empresas.ts';
import { adulterar, assinar, montarPayload } from '../src/core/meuRegistro.ts';

const AGORA = new Date('2026-12-04T12:00:00Z');
const assinada = (empresa: string, sites: string, agora = AGORA) =>
  assinar(montarPayload({ empresa, artigo: 'o', sites, carteiras: '', perfis: '' }, agora));

describe('empresas aceitas na extensão', () => {
  it('adiciona, carrega e remove', async () => {
    const ba = await assinada('Banco Azul', 'bancoazul.example');
    const r = await adicionarEmpresa([], ba, AGORA);
    if ('erro' in r) throw new Error(r.erro);
    expect(r.lista).toHaveLength(1);
    const carregadas = await carregarEmpresas(r.lista, AGORA);
    expect(carregadas[0]).toMatchObject({ nome: 'Banco Azul', itens: 1 });
    expect(carregadas[0]?.registry?.nome).toBe('Banco Azul');
    expect(carregadas[0]?.impressao).toMatch(/^[0-9A-F]{4}( [0-9A-F]{4}){3}$/);
    expect(removerEmpresa(r.lista, ba.chavePublica)).toEqual([]);
  });

  it('recusa configuração adulterada ou com domínio de outra empresa', async () => {
    const ba = await assinada('Banco Azul', 'bancoazul.example');
    expect(await adicionarEmpresa([], { doc: adulterar(ba.doc), chavePublica: ba.chavePublica }, AGORA)).toMatchObject({ erro: expect.stringMatching(/assinatura/) });
    const doc = JSON.parse(JSON.stringify(ba.doc));
    const comGmail = await assinar({ ...doc.payload, entries: [...doc.payload.entries, { ...doc.payload.entries[0], value: 'gmail.com' }] });
    expect(await adicionarEmpresa([], comGmail, AGORA)).toMatchObject({ erro: expect.stringMatching(/gmail\.com/) });
  });

  it('mesma empresa com outra chave: substitui, e avisa qual era a anterior', async () => {
    const v1 = await assinada('Banco Azul', 'bancoazul.example');
    const v2 = await assinada('banco azul', 'bancoazul.example\napp.bancoazul.example');
    const r1 = await adicionarEmpresa([], v1, AGORA);
    if ('erro' in r1) throw new Error(r1.erro);
    const r2 = await adicionarEmpresa(r1.lista, v2, AGORA);
    if ('erro' in r2) throw new Error(r2.erro);
    expect(r2.lista).toHaveLength(1);
    expect(r2.lista[0]?.chavePublica).toBe(v2.chavePublica);
    expect(r2.substituiu).toBe('Banco Azul');
  });

  it('empresas diferentes convivem', async () => {
    const r1 = await adicionarEmpresa([], await assinada('Banco Azul', 'bancoazul.example'), AGORA);
    if ('erro' in r1) throw new Error(r1.erro);
    const r2 = await adicionarEmpresa(r1.lista, await assinada('Corretora Verde', 'corretoraverde.example'), AGORA);
    if ('erro' in r2) throw new Error(r2.erro);
    expect(r2.lista).toHaveLength(2);
    expect(r2.substituiu).toBeUndefined();
  });

  it('vencida continua na lista (para a pessoa ver e pedir a atual), mas não vale', async () => {
    const antiga = await assinada('Banco Azul', 'bancoazul.example', new Date('2026-09-01T00:00:00Z'));
    const lista: EmpresaGuardada[] = [{ ...antiga, aceitaEm: '2026-09-01T00:00:00Z' }];
    const [c] = await carregarEmpresas(lista, AGORA);
    expect(c?.registry).toBeNull();
    expect(c?.motivo).toMatch(/venceu/);
  });

  it('lixo no armazenamento não quebra nada', async () => {
    expect(await carregarEmpresas('lixo', AGORA)).toEqual([]);
    expect(await carregarEmpresas([{ doc: 1 }, null], AGORA)).toEqual([]);
  });
});

describe('quem pode gravar empresas na extensão', () => {
  const ID = 'abcdefghijklmnop';
  const BASE = `chrome-extension://${ID}/`;
  it('só as páginas da própria extensão', () => {
    expect(podeAlterarEmpresas({ id: ID, url: `${BASE}importar.html` }, ID, BASE)).toBe(true);
    expect(podeAlterarEmpresas({ id: ID, url: `${BASE}popup.html` }, ID, BASE)).toBe(true);
  });
  it('content script num site (mesmo id, URL do site), outra extensão ou sem URL: recusado', () => {
    expect(podeAlterarEmpresas({ id: ID, url: 'https://golpe.example/' }, ID, BASE)).toBe(false);
    expect(podeAlterarEmpresas({ id: 'outra', url: `chrome-extension://outra/x.html` }, ID, BASE)).toBe(false);
    expect(podeAlterarEmpresas({ id: ID }, ID, BASE)).toBe(false);
    expect(podeAlterarEmpresas({ id: ID, url: `chrome-extension://${ID}evil/x.html` }, ID, BASE)).toBe(false);
  });
});

describe('empresa adicionada "pelo domínio": o domínio precisa estar entre os oficiais', () => {
  it('recusa gravar com um domínio que a configuração não lista', async () => {
    const ba = await assinada('Banco Azul', 'bancoazul.example');
    expect(await adicionarEmpresa([], ba, AGORA, 'banc0azul.example')).toMatchObject({ erro: expect.stringMatching(/banc0azul\.example/) });
    const ok = await adicionarEmpresa([], ba, AGORA, 'bancoazul.example');
    expect('lista' in ok && ok.lista[0]?.dominio).toBe('bancoazul.example');
  });
});
