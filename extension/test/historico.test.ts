import { describe, expect, it } from 'vitest';
import { analyzeWalletRequest } from '../src/core/wallet/analyze.ts';
import { encodeCall, MAX_UINT256 } from '../src/core/wallet/abi.ts';
import { contraparte, leiturasDeHistorico, sinalDeHistorico } from '../src/core/wallet/historico.ts';
import { demoRegistry } from './fixtures/registro.ts';

const reg = demoRegistry();
const EU = '0x5e1f0000000000000000000000000000000c0ffe';
const USDC_DE_TESTE = '0xb2136e898662f29fcb7e567ea8177c49c578383b';
const GOLPISTA = '0xebbeb939c1f0cc949d1b4d8b48c6da0e28d847ab';
const OFICIAL = '0x224d821f26aaa1258f4e9a8028efbc3102204117';
const tx = (data: string, to = USDC_DE_TESTE, value = '0x0') => [{ from: EU, to, data, value }];

describe('quem recebe o dinheiro ou a permissão', () => {
  it('approve, transfer, setApprovalForAll, envio de ETH e Permit', () => {
    expect(contraparte('eth_sendTransaction', tx(encodeCall('approve(address,uint256)', [GOLPISTA, MAX_UINT256])))).toBe(GOLPISTA);
    expect(contraparte('eth_sendTransaction', tx(encodeCall('transfer(address,uint256)', [GOLPISTA, 5n])))).toBe(GOLPISTA);
    expect(contraparte('eth_sendTransaction', tx(encodeCall('setApprovalForAll(address,bool)', [GOLPISTA, true])))).toBe(GOLPISTA);
    expect(contraparte('eth_sendTransaction', tx('0x', GOLPISTA, '0x1'))).toBe(GOLPISTA);
    const permit = JSON.stringify({ primaryType: 'Permit', domain: { verifyingContract: USDC_DE_TESTE }, message: { owner: EU, spender: GOLPISTA, value: '1' } });
    expect(contraparte('eth_signTypedData_v4', [EU, permit])).toBe(GOLPISTA);
    expect(contraparte('personal_sign', ['0x68', EU])).toBeNull();
  });

  it('as leituras perguntam à carteira quantas transações e se há código no endereço', () => {
    const l = leiturasDeHistorico('eth_sendTransaction', tx(encodeCall('approve(address,uint256)', [GOLPISTA, 1n])));
    expect(l.map((x) => [x.id, x.metodo])).toEqual([
      ['historico:transacoes', 'eth_getTransactionCount'],
      ['historico:codigo', 'eth_getCode'],
    ]);
  });
});

describe('endereço sem histórico', () => {
  const approve = tx(encodeCall('approve(address,uint256)', [GOLPISTA, 1_000_000n]));
  it('carteira nunca usada recebendo permissão: atenção, explicando por quê', () => {
    const s = sinalDeHistorico('eth_sendTransaction', approve, { 'historico:transacoes': '0x0', 'historico:codigo': '0x' }, reg);
    expect(s?.id).toBe('endereco-sem-historico');
    expect(s?.risk).toBe('atencao');
  });
  it('carteira com histórico, contrato, sem resposta ou endereço oficial: nada', () => {
    expect(sinalDeHistorico('eth_sendTransaction', approve, { 'historico:transacoes': '0x2a', 'historico:codigo': '0x' }, reg)).toBeNull();
    expect(sinalDeHistorico('eth_sendTransaction', approve, { 'historico:transacoes': '0x0', 'historico:codigo': '0x1' }, reg)).toBeNull();
    expect(sinalDeHistorico('eth_sendTransaction', approve, {}, reg)).toBeNull();
    const paraOficial = tx(encodeCall('transfer(address,uint256)', [OFICIAL, 5n]));
    expect(sinalDeHistorico('eth_sendTransaction', paraOficial, { 'historico:transacoes': '0x0', 'historico:codigo': '0x' }, reg)).toBeNull();
  });
  it('na análise: só sobe o risco (de baixo para atenção), nunca baixa', () => {
    const pequeno = { method: 'eth_sendTransaction', origin: 'https://app.lina-demo.example', params: approve };
    const sem = analyzeWalletRequest({ ...pequeno, estado: { respostas: { 'historico:transacoes': '0x0', 'historico:codigo': '0x' } } }, reg);
    expect(sem.reasons.map((r) => r.id)).toContain('endereco-sem-historico');
    const ilimitado = { method: 'eth_sendTransaction', origin: 'https://golpe.example', params: tx(encodeCall('approve(address,uint256)', [GOLPISTA, MAX_UINT256])) };
    const comHistorico = analyzeWalletRequest({ ...ilimitado, estado: { respostas: { 'historico:transacoes': '0x99', 'historico:codigo': '0x' } } }, reg);
    expect(comHistorico.risk).toBe('perigo');
  });
});
