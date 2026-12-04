import { describe, expect, it } from 'vitest';
import { deveAvisarNaPagina } from '../src/core/badge.ts';
import { ehSufixoPublico, splitHost } from '../src/core/heuristics.ts';
import { montarPayload, assinar } from '../src/core/meuRegistro.ts';
import { verifySignedRegistry } from '../src/core/registry.ts';
import { verify } from '../src/core/verify.ts';
import { demoRegistry } from './fixtures/registro.ts';

// github.io, netlify.app, vercel.app... são sufixos públicos (Public Suffix List): cada subdomínio é o site de
// um dono diferente, como cada "algo.com.br".
const form = (sites: string, golpes = '') => ({ empresa: 'Banco Azul', artigo: 'o' as const, sites, carteiras: '', perfis: '', golpes });
async function registro(sites: string, golpes = '') {
  const a = await assinar(montarPayload(form(sites, golpes)));
  const r = await verifySignedRegistry(a.doc, a.chavePublica);
  if (!r.ok) throw new Error(r.reason);
  return r.registry;
}

describe('hospedagem compartilhada tratada como sufixo público', () => {
  it('cada subdomínio é um site separado', () => {
    expect(splitHost('bancoazul-demo.github.io').registrable).toBe('bancoazul-demo.github.io');
    expect(splitHost('app.bancoazul-demo.github.io').registrable).toBe('bancoazul-demo.github.io');
    expect(splitHost('loja.netlify.app').registrable).toBe('loja.netlify.app');
    expect(ehSufixoPublico('github.io')).toBe(true);
    expect(ehSufixoPublico('bancoazul-demo.github.io')).toBe(false);
  });

  it('a empresa registra o próprio site no github.io, mas não o github.io inteiro', async () => {
    const reg = await registro('bancoazul-demo.github.io');
    expect(verify('https://bancoazul-demo.github.io/', reg).status).toBe('oficial');
    expect(verify('https://outra-pessoa.github.io/', reg).status).not.toBe('oficial');
    expect(() => montarPayload(form('github.io'))).toThrow();
  });

  it('imitação do site da empresa no github.io: perigo, com a faixa', async () => {
    const reg = await registro('bancoazul-demo.github.io');
    for (const falso of ['https://banc0azul-demo.github.io/entrar', 'https://bancoazu1-demo.github.io/']) {
      const v = verify(falso, reg);
      expect(v.risk, falso).toBe('perigo');
      expect(deveAvisarNaPagina(v), falso).toBe(true);
    }
  });

  it('a empresa denuncia um site de golpe hospedado no github.io sem atingir os outros', async () => {
    const reg = await registro('bancoazul-demo.github.io', 'premios-bancoazul.github.io');
    expect(verify('https://premios-bancoazul.github.io/resgate', reg).risk).toBe('perigo');
    expect(verify('https://fulano.github.io/', reg).risk).not.toBe('perigo');
  });

  it('link para um site no github.io numa mensagem continua pedindo atenção', () => {
    expect(verify('Veja: https://fulano.github.io/promo', demoRegistry()).risk).toBe('atencao');
    expect(verify('Baixe: https://arquivo.netlify.app/x', demoRegistry()).risk).toBe('atencao');
  });
});
