import { describe, expect, it } from 'vitest';
import { montarPayload } from '../src/core/meuRegistro.ts';
import { Registry } from '../src/core/registry.ts';
import { analisarCarteiraEmTodas, verificarEmTodas } from '../src/core/varias.ts';
import { encodeCall, MAX_UINT256 } from '../src/core/wallet/abi.ts';
import { demoRegistry } from './fixtures/registro.ts';

const AGORA = new Date('2026-12-04T12:00:00Z');
const lina = demoRegistry();
const CARTEIRA_BA = '0x8ba1f109551bd432803012645ac136ddd64dba72';
const bancoAzul = new Registry(
  montarPayload({ empresa: 'Banco Azul', artigo: 'o', sites: 'bancoazul.example', carteiras: CARTEIRA_BA, perfis: 'instagram.com/bancoazul' }, AGORA),
);
// Como a extensão monta a lista: as empresas aceitas primeiro, a Lina (exemplo) por último.
const todas = [bancoAzul, lina];

describe('várias configurações ao mesmo tempo (Lina + empresas aceitas)', () => {
  it('oficial em qualquer uma é oficial, falando da empresa dona', () => {
    const ba = verificarEmTodas('https://app.bancoazul.example/login', todas);
    expect(ba.status).toBe('oficial');
    expect(ba.message).toContain('bancoazul.example');
    expect(verificarEmTodas('https://lina-demo.example', todas).status).toBe('oficial');
    expect(verificarEmTodas('https://lina-demo.example', [lina, bancoAzul]).status).toBe('oficial'); // a ordem não importa
  });

  it('a imitação de cada empresa é pega pela configuração dela', () => {
    const imitaBA = verificarEmTodas('https://banc0azul.example', todas);
    expect(imitaBA.risk).toBe('perigo');
    expect(imitaBA.message).toContain('do Banco Azul');
    const imitaLina = verificarEmTodas('https://lina-dem0.example', todas);
    expect(imitaLina.risk).toBe('perigo');
    expect(imitaLina.message).toContain('da Lina');
  });

  it('mensagem que fala em nome de uma das empresas', () => {
    const v = verificarEmTodas('Banco Azul informa: sua conta será bloqueada. Regularize em https://bancoazul-suporte.com', todas);
    expect(v.risk).toBe('perigo');
  });

  it('site comum continua sem sinal (e não vira perigo por ter duas configurações)', () => {
    const v = verificarEmTodas('https://www.wikipedia.org', todas);
    expect(v.status).toBe('nao_reconhecido');
    expect(v.signals).toEqual([]);
  });

  it('item revogado numa configuração vale mais que "oficial" em outra', () => {
    expect(verificarEmTodas('https://lina-promo.example', todas).status).toBe('revogado');
  });

  it('sem nenhuma configuração, não há o que conferir', () => {
    expect(() => verificarEmTodas('https://x.example', [])).toThrow();
  });
});

describe('carteira com várias configurações', () => {
  const USDC_TESTE = '0xb2136e898662f29fcb7e567ea8177c49c578383b';
  const EU = '0x5e1f0000000000000000000000000000000c0ffe';
  const transferir = (para: string, origem: string) => ({
    method: 'eth_sendTransaction',
    origin: origem,
    params: [{ from: EU, to: USDC_TESTE, data: encodeCall('transfer(address,uint256)', [para, 50_000_000n]), value: '0x0' }],
  });

  it('depósito na carteira oficial do Banco Azul: risco baixo, falando do Banco Azul', () => {
    const v = analisarCarteiraEmTodas(transferir(CARTEIRA_BA, 'https://bancoazul.example'), todas);
    expect(v.risk).toBe('baixo');
    expect(v.summary).toContain('do Banco Azul');
  });

  it('depósito na carteira da Lina continua reconhecido', () => {
    const v = analisarCarteiraEmTodas(transferir('0x224d821f26aaa1258f4e9a8028efbc3102204117', 'https://app.lina-demo.example'), todas);
    expect(v.risk).toBe('baixo');
    expect(v.summary).toContain('da Lina');
  });

  it('aprovação ilimitada para um desconhecido continua perigo', () => {
    const v = analisarCarteiraEmTodas(
      {
        method: 'eth_sendTransaction',
        origin: 'https://banc0azul.example',
        params: [{ from: EU, to: USDC_TESTE, data: encodeCall('approve(address,uint256)', ['0xebbeb939c1f0cc949d1b4d8b48c6da0e28d847ab', MAX_UINT256]) }],
      },
      todas,
    );
    expect(v.risk).toBe('perigo');
  });
});

describe('mensagem de uma empresa com outra configurada ao lado', () => {
  it('e-mail legítimo do Banco Azul com o link oficial dele: a configuração da Lina não o acusa', () => {
    const fatura = 'De: Banco Azul <avisos@bancoazul.example>\n\nA fatura de dezembro está disponível. Confira em https://bancoazul.example/fatura';
    expect(verificarEmTodas(fatura, todas).risk).toBe('baixo');
    // pendência + link: perigo se o link fosse de fora; aqui o link é do próprio Banco Azul
    const atraso = 'De: Banco Azul <avisos@bancoazul.example>\n\nSua fatura está em atraso. Regularize em https://bancoazul.example/fatura';
    expect(verificarEmTodas(atraso, todas).risk).not.toBe('perigo');
    expect(verificarEmTodas(atraso, [lina, bancoAzul]).risk).not.toBe('perigo'); // a ordem não importa
  });

  it('comunicado oficial da Lina com o Banco Azul configurado ao lado', () => {
    expect(verificarEmTodas('Comunicado LN-7K3P-Q9WD. Confira em https://lina-demo.example/', todas).risk).toBe('baixo');
  });

  it('continua pegando o golpe: link oficial de uma junto com imitação da outra, ou com link de fora', () => {
    expect(verificarEmTodas('Banco Azul: veja https://bancoazul.example e resgate em https://lina-dem0.example/airdrop', todas).risk).toBe('perigo');
    expect(verificarEmTodas('De: Banco Azul <avisos@bancoazul.example>\n\nSua conta será bloqueada. Regularize em https://bancoazul-regulariza.example', todas).risk).toBe('perigo');
  });
});

describe('o veredito diz de qual empresa é a configuração que o deu', () => {
  it('a imitação do Banco Azul fala do Banco Azul, a da Lina fala da Lina (é o título da faixa)', () => {
    expect(verificarEmTodas('https://banc0azul.example', todas).empresa).toEqual({ da: 'do Banco Azul', pela: 'pelo Banco Azul' });
    expect(verificarEmTodas('https://lina-dem0.example', todas).empresa).toEqual({ da: 'da Lina', pela: 'pela Lina' });
  });
});
