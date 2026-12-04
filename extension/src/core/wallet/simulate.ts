import { arg, decodeCall, MAX_UINT256, parseQuantity, type DecodedCall } from './abi.ts';
import { findToken, formatUnits, type KnownToken } from './tokens.ts';

/**
 * Simulação "antes e depois" (camada 3): o que muda na carteira se a pessoa assinar.
 * - "Antes" vem de leituras reais na rede, feitas pela própria carteira da pessoa (eth_call/eth_getBalance).
 * - "Depois" é calculado a partir da transação decodificada.
 * Estes dados passam pela página, que poderia forjá-los: por isso eles EXPLICAM, mas nunca baixam o risco.
 */

/** Leitura na rede. `data` é a calldata de um eth_call (ou vazio para saldo de ETH). */
export interface Leitura {
  id: string;
  metodo: 'eth_call' | 'eth_getBalance' | 'eth_getTransactionCount' | 'eth_getCode';
  params: unknown[];
}

export interface Efeito {
  rotulo: string;
  antes: string;
  depois: string;
}

/** Resultado das leituras, como a carteira respondeu (hex), indexado pelo id da leitura. */
export type Respostas = Record<string, string | undefined>;

export interface EstadoSimulado {
  respostas: Respostas;
  /** Resultado do eth_call da própria transação: 'ok' ou a mensagem de erro (revert). */
  simulacao?: { ok: true } | { ok: false; motivo: string };
}

export const SELETOR = {
  balanceOf: '0x70a08231', // balanceOf(address)
  allowance: '0xdd62ed3e', // allowance(address,address)
  isApprovedForAll: '0xe985e9c5', // isApprovedForAll(address,address)
} as const;

const palavra = (endereco: string) => endereco.toLowerCase().replace(/^0x/, '').padStart(64, '0');
const chamada = (to: string, data: string): unknown[] => [{ to, data }, 'latest'];
const ENDERECO = /^0x[0-9a-fA-F]{40}$/;

interface Tx {
  from?: string;
  to?: string;
  data?: string;
  input?: string;
  value?: unknown;
}

interface Plano {
  leituras: Leitura[];
  efeitos: (r: Respostas) => Efeito[];
}

const ILIMITADO = 1n << 255n;

function qtd(valor: bigint, token: KnownToken | undefined): string {
  if (valor >= ILIMITADO) return `todo o seu ${token?.symbol ?? 'saldo'} (sem limite)`;
  return token ? `${formatUnits(valor, token.decimals)} ${token.symbol}` : `${valor.toString()} unidades`;
}

function lerNumero(hex: string | undefined): bigint | undefined {
  if (!hex || !/^0x[0-9a-fA-F]*$/.test(hex)) return undefined;
  return hex === '0x' ? 0n : BigInt(hex);
}

/** Decide o que ler na rede para mostrar o antes e depois de um pedido. */
export function planejarSimulacao(method: string, params: unknown): Plano {
  const vazio: Plano = { leituras: [], efeitos: () => [] };
  const lista = Array.isArray(params) ? params : [];

  if (method === 'eth_sendTransaction' || method === 'eth_signTransaction') {
    const tx = (lista[0] ?? {}) as Tx;
    const dono = tx.from;
    if (!dono || !ENDERECO.test(dono) || !tx.to || !ENDERECO.test(tx.to)) return vazio;
    const data = String(tx.data ?? tx.input ?? '0x');

    if (data === '0x' || data === '') {
      let valor: bigint;
      try {
        valor = parseQuantity(tx.value);
      } catch {
        return vazio;
      }
      return {
        leituras: [{ id: 'eth', metodo: 'eth_getBalance', params: [dono, 'latest'] }],
        efeitos: (r) => {
          const antes = lerNumero(r.eth);
          if (antes === undefined) return [];
          return [{ rotulo: 'Seu saldo de ETH (sem contar a taxa)', antes: `${formatUnits(antes, 18)} ETH`, depois: `${formatUnits(antes - valor, 18)} ETH` }];
        },
      };
    }

    let call: DecodedCall | null;
    try {
      call = decodeCall(data);
    } catch {
      return vazio;
    }
    if (!call) return vazio;
    const token = findToken(tx.to);
    const nome = token?.symbol ?? 'token';

    switch (call.fn.name) {
      case 'approve':
      case 'increaseAllowance': {
        const spender = arg(call, 'spender', 'address');
        const valor = arg(call, call.fn.name === 'approve' ? 'amount' : 'addedValue', 'uint256');
        const soma = call.fn.name === 'increaseAllowance';
        return {
          leituras: [{ id: 'allowance', metodo: 'eth_call', params: chamada(tx.to, SELETOR.allowance + palavra(dono) + palavra(spender)) }],
          efeitos: (r) => {
            const antes = lerNumero(r.allowance);
            if (antes === undefined) return [];
            const depois = soma ? (antes + valor > MAX_UINT256 ? MAX_UINT256 : antes + valor) : valor;
            return [{ rotulo: `Quanto ${spender.slice(0, 6)}…${spender.slice(-4)} pode gastar do seu ${nome}`, antes: qtd(antes, token), depois: qtd(depois, token) }];
          },
        };
      }
      case 'transfer': {
        const valor = arg(call, 'amount', 'uint256');
        return {
          leituras: [{ id: 'saldo', metodo: 'eth_call', params: chamada(tx.to, SELETOR.balanceOf + palavra(dono)) }],
          efeitos: (r) => {
            const antes = lerNumero(r.saldo);
            if (antes === undefined) return [];
            const depois = antes >= valor ? qtd(antes - valor, token) : 'saldo insuficiente: a transação falharia';
            return [{ rotulo: `Seu saldo de ${nome}`, antes: qtd(antes, token), depois }];
          },
        };
      }
      case 'setApprovalForAll': {
        const operador = arg(call, 'operator', 'address');
        const aprovado = arg(call, 'approved', 'bool');
        return {
          leituras: [{ id: 'todos', metodo: 'eth_call', params: chamada(tx.to, SELETOR.isApprovedForAll + palavra(dono) + palavra(operador)) }],
          efeitos: (r) => {
            const antes = lerNumero(r.todos);
            if (antes === undefined) return [];
            const txt = (b: boolean) => (b ? 'pode mover todos os seus itens' : 'não pode mover seus itens');
            return [{ rotulo: `${operador.slice(0, 6)}…${operador.slice(-4)} na coleção ${token?.name ?? ''}`.trim(), antes: txt(antes !== 0n), depois: txt(aprovado) }];
          },
        };
      }
      default:
        return vazio;
    }
  }

  if (method === 'eth_signTypedData_v4' || method === 'eth_signTypedData_v3') {
    const raw = typeof lista[0] === 'string' && ENDERECO.test(lista[0]) ? lista[1] : lista[0];
    let td: { primaryType?: string; domain?: { verifyingContract?: string }; message?: Record<string, unknown> };
    try {
      td = typeof raw === 'string' ? JSON.parse(raw) : (raw as typeof td);
    } catch {
      return vazio;
    }
    if (td?.primaryType !== 'Permit') return vazio; // Permit2 guarda a permissão em outro contrato: não simulamos
    const contrato = String(td.domain?.verifyingContract ?? '');
    const dono = String(td.message?.owner ?? '');
    const spender = String(td.message?.spender ?? '');
    if (![contrato, dono, spender].every((a) => ENDERECO.test(a))) return vazio;
    let valor: bigint;
    try {
      valor = parseQuantity(td.message?.value);
    } catch {
      return vazio;
    }
    const token = findToken(contrato);
    return {
      leituras: [{ id: 'allowance', metodo: 'eth_call', params: chamada(contrato, SELETOR.allowance + palavra(dono) + palavra(spender)) }],
      efeitos: (r) => {
        const antes = lerNumero(r.allowance);
        if (antes === undefined) return [];
        return [{ rotulo: `Quanto ${spender.slice(0, 6)}…${spender.slice(-4)} pode gastar do seu ${token?.symbol ?? 'token'}`, antes: qtd(antes, token), depois: qtd(valor, token) }];
      },
    };
  }

  return vazio;
}

/** Junta as respostas da carteira com o plano e devolve os efeitos prontos para mostrar. */
export function calcularEfeitos(method: string, params: unknown, estado: EstadoSimulado | undefined): Efeito[] {
  if (!estado) return [];
  try {
    return planejarSimulacao(method, params).efeitos(estado.respostas ?? {});
  } catch {
    return [];
  }
}
