/**
 * Contratos de TESTE conhecidos (endereços fictícios da demonstração).
 * Esta tabela só ajuda a explicar valores ("50 USDC" em vez de "50000000").
 * Ela NUNCA torna algo "oficial": isso só vem do registro assinado.
 */
export interface KnownToken {
  address: string;
  symbol: string;
  name: string;
  kind: 'erc20' | 'erc721';
  decimals: number;
}

export const DEMO_TOKENS: readonly KnownToken[] = [
  { address: '0xb2136e898662f29fcb7e567ea8177c49c578383b', symbol: 'USDC', name: 'USDC (teste)', kind: 'erc20', decimals: 6 },
  { address: '0x24ad114c76db42198473658f1a6bd4e8463823cd', symbol: 'COTA', name: 'Cotas Lina (NFT de teste)', kind: 'erc721', decimals: 0 },
];

/** Contrato Permit2 da Uniswap: o mesmo endereço em todas as redes. */
export const PERMIT2_ADDRESS = '0x000000000022d473030f116ddee9f6b43ac78ba3';

export function findToken(address: string | undefined): KnownToken | undefined {
  if (!address) return undefined;
  const a = address.toLowerCase();
  return DEMO_TOKENS.find((t) => t.address === a);
}

/** 50000000 com 6 casas → "50"; 1234500 → "1,2345". Formato brasileiro. */
export function formatUnits(value: bigint, decimals: number): string {
  const neg = value < 0n;
  const v = neg ? -value : value;
  const base = 10n ** BigInt(decimals);
  const int = (v / base).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  const frac = decimals > 0 ? (v % base).toString().padStart(decimals, '0').replace(/0+$/, '') : '';
  return (neg ? '-' : '') + int + (frac ? ',' + frac : '');
}
