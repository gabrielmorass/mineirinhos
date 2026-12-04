import { encodeCall, MAX_UINT256 } from './core/wallet/abi.ts';

// Dapp de DEMONSTRAÇÃO: uma "carteira" falsa que nunca assina nada de verdade nem fala com rede alguma.
// Serve para ver a extensão interceptando os pedidos (a tela da Lina aparece antes da "carteira").
// Todo texto entra via textContent.

const EU = '0x5e1f0000000000000000000000000000000c0ffe';
const OFICIAL = '0x224d821f26aaa1258f4e9a8028efbc3102204117';
const USDC = '0xb2136e898662f29fcb7e567ea8177c49c578383b';
const NFT = '0x24ad114c76db42198473658f1a6bd4e8463823cd';
const GOLPISTA = '0xebbeb939c1f0cc949d1b4d8b48c6da0e28d847ab';

type Req = { method: string; params?: unknown };

// A carteira falsa entra como uma carteira de verdade entraria: atribuindo window.ethereum.
(window as unknown as { ethereum: unknown }).ethereum = {
  isDemo: true,
  async request({ method, params }: Req): Promise<unknown> {
    if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [EU];
    if (method === 'eth_chainId') return '0xaa36a7';
    if (method === 'eth_getBalance') return '0x' + (10n ** 18n).toString(16); // 1 ETH
    if (method === 'eth_call') return lerOuSimular(params);
    // Histórico de um endereço: o golpista usa uma carteira nova (nunca fez transação); a da Lina tem histórico.
    if (method === 'eth_getTransactionCount') {
      const quem = String((params as unknown[] | undefined)?.[0] ?? '').toLowerCase();
      return quem === GOLPISTA ? '0x0' : '0x2a';
    }
    if (method === 'eth_getCode') return '0x';
    return '0x' + 'f'.repeat(64); // "assinatura" de mentira
  },
};

// Estado da carteira falsa: 500 USDC, nenhuma permissão dada. Responde às leituras da extensão (antes e depois)
// e "simula" a transferência: acima do saldo, a transação falharia.
const SALDO_USDC = 500_000_000n;
const palavra = (n: bigint) => '0x' + n.toString(16).padStart(64, '0');
function lerOuSimular(params: unknown): string {
  const data = String((Array.isArray(params) ? (params[0] as { data?: string }) : undefined)?.data ?? '0x');
  const seletor = data.slice(0, 10);
  if (seletor === '0x70a08231') return palavra(SALDO_USDC); // balanceOf
  if (seletor === '0xdd62ed3e' || seletor === '0xe985e9c5') return palavra(0n); // allowance, isApprovedForAll
  if (seletor === '0xa9059cbb' && BigInt('0x' + data.slice(-64)) > SALDO_USDC) {
    throw new Error('execution reverted: ERC20: transfer amount exceeds balance');
  }
  return palavra(1n);
}

const tx = (to: string, data: string): Req => ({ method: 'eth_sendTransaction', params: [{ from: EU, to, data, value: '0x0' }] });

const ACOES: { rotulo: string; pedido: Req }[] = [
  { rotulo: 'Depositar 50 USDC na Lina', pedido: tx(USDC, encodeCall('transfer(address,uint256)', [OFICIAL, 50_000_000n])) },
  { rotulo: 'Transferir 900 USDC (mais que o saldo)', pedido: tx(USDC, encodeCall('transfer(address,uint256)', [OFICIAL, 900_000_000n])) },
  { rotulo: 'Resgatar bônus (approve ilimitado)', pedido: tx(USDC, encodeCall('approve(address,uint256)', [GOLPISTA, MAX_UINT256])) },
  { rotulo: 'Liberar coleção (setApprovalForAll)', pedido: tx(NFT, encodeCall('setApprovalForAll(address,bool)', [GOLPISTA, true])) },
  {
    rotulo: 'Assinar "verificação" (Permit)',
    pedido: {
      method: 'eth_signTypedData_v4',
      params: [
        EU,
        JSON.stringify({
          domain: { name: 'USDC (teste)', version: '2', chainId: 11155111, verifyingContract: USDC },
          primaryType: 'Permit',
          types: {},
          message: { owner: EU, spender: GOLPISTA, value: MAX_UINT256.toString(), nonce: 0, deadline: 1893456000 },
        }),
      ],
    },
  },
  { rotulo: 'Entrar (assinar texto)', pedido: { method: 'personal_sign', params: ['0x' + [...new TextEncoder().encode('Entrar com esta carteira. Código: 8f2a91')].map((b) => b.toString(16).padStart(2, '0')).join(''), EU] } },
];

const botoes = document.getElementById('acoes')!;
const log = document.getElementById('log')!;

function registrar(texto: string, tipo: 'ok' | 'cancelado'): void {
  const li = document.createElement('li');
  li.className = tipo;
  li.textContent = `${new Date().toLocaleTimeString('pt-BR')} · ${texto}`;
  log.prepend(li);
}

for (const acao of ACOES) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = acao.rotulo;
  b.addEventListener('click', async () => {
    const eth = (window as unknown as { ethereum: { request: (r: Req) => Promise<unknown> } }).ethereum;
    try {
      await eth.request(acao.pedido);
      registrar(`${acao.rotulo}: a "carteira" assinou (simulação).`, 'ok');
    } catch (err) {
      const e = err as { code?: number; message?: string };
      registrar(`${acao.rotulo}: cancelado (código ${e.code ?? '?'}). ${e.message ?? ''}`, 'cancelado');
    }
  });
  botoes.append(b);
}
