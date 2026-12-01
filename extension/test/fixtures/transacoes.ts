import type { Risk } from '../../src/core/heuristics.ts';
import { encodeCall, MAX_UINT256 } from '../../src/core/wallet/abi.ts';
import type { WalletRequest } from '../../src/core/wallet/analyze.ts';

/**
 * Pedidos de assinatura fictícios (rede de teste, endereços de demonstração).
 * Servem de teste automatizado e da base para a taxa de falsos positivos da camada da carteira.
 * Caso novo (golpe ou falso positivo): adicione aqui ANTES de mudar a regra.
 */
export interface CasoTx {
  nome: string;
  legitimo: boolean;
  risco: Risk;
  pedido: WalletRequest;
}

export const EU = '0x5e1f0000000000000000000000000000000c0ffe';
export const OFICIAL = '0x224d821f26aaa1258f4e9a8028efbc3102204117'; // carteira de depósito (registro)
export const REVOGADA = '0xb3ad974a3730970d5685e9616d7e494d4951e7d7'; // carteira antiga (revogada no registro)
export const USDC = '0xb2136e898662f29fcb7e567ea8177c49c578383b';
export const COTAS_NFT = '0x24ad114c76db42198473658f1a6bd4e8463823cd';
export const DRAINER = '0xebbeb939c1f0cc949d1b4d8b48c6da0e28d847ab';
export const DESCONHECIDA = '0x62957d14c8547e00ea50c9deb2ab51c0455f6fab';
export const CONTRATO_DESCONHECIDO = '0x07470704807bfaac25ebd4561e3f4f665b66f535';
export const PERMIT2 = '0x000000000022D473030F116dDEE9F6B43aC78BA3';

const SITE_OFICIAL = 'https://app.lina-demo.example';
const SITE_FALSO = 'https://lina-dem0.example/resgate';
const SITE_QUALQUER = 'https://airdrop-tokens.xyz';

const tx = (to: string, data: string, value = '0x0'): WalletRequest['params'] => [{ from: EU, to, data, value }];
const hexDe = (s: string) => '0x' + Buffer.from(s, 'utf8').toString('hex');

const permit = (spender: string, value: bigint) =>
  JSON.stringify({
    domain: { name: 'USDC (teste)', version: '2', chainId: 11155111, verifyingContract: USDC },
    primaryType: 'Permit',
    types: {},
    message: { owner: EU, spender, value: value.toString(), nonce: 0, deadline: 1893456000 },
  });

export const CASOS_TX: CasoTx[] = [
  // ---------- legítimos ----------
  {
    nome: 'depósito de 50 USDC na carteira oficial',
    legitimo: true,
    risco: 'baixo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_OFICIAL, params: tx(USDC, encodeCall('transfer(address,uint256)', [OFICIAL, 50_000_000n])) },
  },
  {
    nome: 'envio de 0,01 ETH para a carteira oficial',
    legitimo: true,
    risco: 'baixo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_OFICIAL, params: tx(OFICIAL, '0x', '0x2386f26fc10000') },
  },
  {
    nome: 'aprovação de 100 USDC para a carteira oficial',
    legitimo: true,
    risco: 'baixo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_OFICIAL, params: tx(USDC, encodeCall('approve(address,uint256)', [OFICIAL, 100_000_000n])) },
  },
  {
    nome: 'zerar uma aprovação antiga (revogar)',
    legitimo: true,
    risco: 'baixo',
    pedido: { method: 'eth_sendTransaction', origin: 'https://revoke.cash', params: tx(USDC, encodeCall('approve(address,uint256)', [DRAINER, 0n])) },
  },
  {
    nome: 'cancelar permissão sobre a coleção',
    legitimo: true,
    risco: 'baixo',
    pedido: { method: 'eth_sendTransaction', origin: 'https://revoke.cash', params: tx(COTAS_NFT, encodeCall('setApprovalForAll(address,bool)', [DRAINER, false])) },
  },
  {
    nome: 'login no app oficial assinando um texto',
    legitimo: true,
    risco: 'baixo',
    pedido: { method: 'personal_sign', origin: SITE_OFICIAL, params: [hexDe('Entrar na Lina com esta carteira. Código: 8f2a91'), EU] },
  },
  {
    nome: 'Permit limitado para a carteira oficial, no site oficial',
    legitimo: true,
    risco: 'baixo',
    pedido: { method: 'eth_signTypedData_v4', origin: SITE_OFICIAL, params: [EU, permit(OFICIAL, 25_000_000n)] },
  },
  {
    nome: 'assinatura estruturada de login no site oficial',
    legitimo: true,
    risco: 'baixo',
    pedido: {
      method: 'eth_signTypedData_v4',
      origin: SITE_OFICIAL,
      params: [EU, JSON.stringify({ domain: { name: 'Lina', chainId: 11155111 }, primaryType: 'Login', types: {}, message: { conta: EU, nonce: '8f2a91' } })],
    },
  },

  // legítimo, mas com aviso de propósito: destino fora do registro sempre pede para conferir o endereço
  {
    nome: 'transferência para um amigo, num site qualquer (falso positivo aceito)',
    legitimo: true,
    risco: 'atencao',
    pedido: { method: 'eth_sendTransaction', origin: SITE_QUALQUER, params: tx(USDC, encodeCall('transfer(address,uint256)', [DESCONHECIDA, 20_000_000n])) },
  },

  // ---------- maliciosos ----------
  {
    nome: 'aprovação ilimitada de USDC para endereço desconhecido',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_QUALQUER, params: tx(USDC, encodeCall('approve(address,uint256)', [DRAINER, MAX_UINT256])) },
  },
  {
    nome: 'increaseAllowance ilimitado para endereço desconhecido',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_QUALQUER, params: tx(USDC, encodeCall('increaseAllowance(address,uint256)', [DRAINER, MAX_UINT256])) },
  },
  {
    nome: 'setApprovalForAll da coleção para endereço desconhecido',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_QUALQUER, params: tx(COTAS_NFT, encodeCall('setApprovalForAll(address,bool)', [DRAINER, true])) },
  },
  {
    nome: 'Permit ilimitado num site que imita a Lina',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'eth_signTypedData_v4', origin: SITE_FALSO, params: [EU, permit(DRAINER, MAX_UINT256)] },
  },
  {
    nome: 'Permit2 (PermitSingle) para endereço desconhecido',
    legitimo: false,
    risco: 'perigo',
    pedido: {
      method: 'eth_signTypedData_v4',
      origin: SITE_QUALQUER,
      params: [
        EU,
        JSON.stringify({
          domain: { name: 'Permit2', chainId: 11155111, verifyingContract: PERMIT2 },
          primaryType: 'PermitSingle',
          types: {},
          message: { details: { token: USDC, amount: '1461501637330902918203684832716283019655932542975', expiration: 1893456000, nonce: 0 }, spender: DRAINER, sigDeadline: 1893456000 },
        }),
      ],
    },
  },
  {
    nome: 'depósito na carteira antiga, já desativada',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_QUALQUER, params: tx(USDC, encodeCall('transfer(address,uint256)', [REVOGADA, 500_000_000n])) },
  },
  {
    nome: 'depósito em carteira desconhecida ("nova carteira da Lina")',
    legitimo: false,
    risco: 'atencao',
    pedido: { method: 'eth_sendTransaction', params: tx(USDC, encodeCall('transfer(address,uint256)', [DESCONHECIDA, 500_000_000n])) },
  },
  {
    nome: 'eth_sign (assinatura cega)',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'eth_sign', origin: SITE_QUALQUER, params: [EU, '0x' + 'ab'.repeat(32)] },
  },
  {
    nome: 'personal_sign com conteúdo ilegível',
    legitimo: false,
    risco: 'atencao',
    pedido: { method: 'personal_sign', params: ['0x' + '19ff00ee'.repeat(8), EU] },
  },
  {
    nome: 'função desconhecida em contrato desconhecido',
    legitimo: false,
    risco: 'atencao',
    pedido: { method: 'eth_sendTransaction', params: tx(CONTRATO_DESCONHECIDO, '0x5f5755290000000000000000000000000000000000000000000000000000000000000001') },
  },
  {
    nome: 'depósito "na carteira oficial" pedido por site que imita a Lina',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'eth_sendTransaction', origin: SITE_FALSO, params: tx(USDC, encodeCall('transfer(address,uint256)', [OFICIAL, 50_000_000n])) },
  },
  {
    nome: 'personal_sign pedindo a frase de recuperação',
    legitimo: false,
    risco: 'perigo',
    pedido: { method: 'personal_sign', origin: SITE_QUALQUER, params: [hexDe('Para validar sua carteira, informe sua frase de recuperação no próximo passo.'), EU] },
  },
];
