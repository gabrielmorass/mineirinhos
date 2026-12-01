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
  async request({ method }: Req): Promise<unknown> {
    if (method === 'eth_requestAccounts' || method === 'eth_accounts') return [EU];
    if (method === 'eth_chainId') return '0xaa36a7';
    return '0x' + 'f'.repeat(64); // "assinatura" de mentira
  },
};

const tx = (to: string, data: string): Req => ({ method: 'eth_sendTransaction', params: [{ from: EU, to, data, value: '0x0' }] });

const ACOES: { rotulo: string; pedido: Req }[] = [
  { rotulo: 'Depositar 50 USDC na Lina', pedido: tx(USDC, encodeCall('transfer(address,uint256)', [OFICIAL, 50_000_000n])) },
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
