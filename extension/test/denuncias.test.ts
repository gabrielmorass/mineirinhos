import { describe, expect, it } from 'vitest';
import { ErroDoFormulario, exemplosDoRegistro, montarPayload, problemasDaConfiguracaoRecebida } from '../src/core/meuRegistro.ts';
import { Registry, validatePayload } from '../src/core/registry.ts';
import { verificarEmTodas } from '../src/core/varias.ts';
import { verify } from '../src/core/verify.ts';
import { analyzeWalletRequest } from '../src/core/wallet/analyze.ts';
import { encodeCall } from '../src/core/wallet/abi.ts';
import { demoRegistry } from './fixtures/registro.ts';

const AGORA = new Date('2026-12-04T12:00:00Z');
const GOLPISTA = '0xebbeb939c1f0cc949d1b4d8b48c6da0e28d847ab';
const ba = () =>
  new Registry(
    montarPayload(
      {
        empresa: 'Banco Azul',
        artigo: 'o',
        sites: 'bancoazul.example',
        carteiras: '',
        perfis: 'instagram.com/bancoazul',
        golpes: `premios-bancoazul.example\n${GOLPISTA}\ninstagram.com/bancoazul.sorteios`,
      },
      AGORA,
    ),
  );

describe('golpes denunciados pela empresa, na configuração assinada', () => {
  it('o formulário transforma cada linha em denúncia (site, carteira, perfil)', () => {
    const r = ba();
    expect(r.entries.filter((e) => e.status === 'golpe').map((e) => [e.type, e.value])).toEqual([
      ['domain', 'premios-bancoazul.example'],
      ['wallet', GOLPISTA],
      ['profile', 'instagram:@bancoazul.sorteios'],
    ]);
  });

  it('site, carteira e perfil denunciados viram perigo, dizendo quem denunciou e quando', () => {
    const r = ba();
    for (const entrada of ['https://premios-bancoazul.example/resgate', GOLPISTA, 'https://instagram.com/bancoazul.sorteios']) {
      const v = verify(entrada, r);
      expect(v.risk, entrada).toBe('perigo');
      expect(v.title, entrada).toBe('Golpe denunciado pelo Banco Azul');
      expect(v.message, entrada).toContain('04/12/2026');
    }
  });

  it('numa mensagem e na carteira também', () => {
    const r = ba();
    expect(verify(`Ganhe 500 USDT! Envie para ${GOLPISTA}`, r).risk).toBe('perigo');
    const v = analyzeWalletRequest(
      { method: 'eth_sendTransaction', origin: 'https://bancoazul.example', params: [{ from: '0x5e1f0000000000000000000000000000000c0ffe', to: '0xb2136e898662f29fcb7e567ea8177c49c578383b', data: encodeCall('transfer(address,uint256)', [GOLPISTA, 5n]) }] },
      r,
    );
    expect(v.risk).toBe('perigo');
    expect(v.reasons.map((x) => x.id)).toContain('carteira-denunciada');
  });

  it('o oficial de outra configuração vence a denúncia (uma empresa não derruba o site de outra)', () => {
    const malicioso = new Registry(
      montarPayload({ empresa: 'Empresa X', artigo: 'a', sites: 'empresax.example', carteiras: '', perfis: '', golpes: 'lina-demo.example' }, AGORA),
    );
    expect(verificarEmTodas('https://lina-demo.example', [malicioso, demoRegistry()]).status).toBe('oficial');
  });

  it('não dá para denunciar o domínio de outra empresa nem algo que a própria configuração diz ser oficial', () => {
    expect(() => montarPayload({ empresa: 'Banco Azul', artigo: 'o', sites: 'bancoazul.example', carteiras: '', perfis: '', golpes: 'gmail.com' }, AGORA)).toThrow(ErroDoFormulario);
    expect(() => montarPayload({ empresa: 'Banco Azul', artigo: 'o', sites: 'bancoazul.example', carteiras: '', perfis: '', golpes: 'bancoazul.example' }, AGORA)).toThrow(ErroDoFormulario);
    const montada = {
      ...montarPayload({ empresa: 'Banco Azul', artigo: 'o', sites: 'bancoazul.example', carteiras: '', perfis: '' }, AGORA),
    };
    montada.entries = [...montada.entries, { type: 'domain', value: 'google.com', label: 'Golpe denunciado', status: 'golpe', since: AGORA.toISOString() }];
    expect(problemasDaConfiguracaoRecebida(new Registry(validatePayload(montada))).join(' ')).toMatch(/google\.com/);
  });

  it('o exemplo "Golpe denunciado" aparece entre os exemplos da configuração', () => {
    expect(exemplosDoRegistro(ba()).map((e) => e.rotulo)).toContain('Golpe denunciado');
  });
});
