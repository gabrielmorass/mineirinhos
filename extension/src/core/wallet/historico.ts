import type { Signal } from '../heuristics.ts';
import type { Registry } from '../registry.ts';
import { arg, decodeCall } from './abi.ts';
import type { Leitura, Respostas } from './simulate.ts';

/**
 * Endereço sem histórico: quem vai receber o dinheiro ou a permissão nunca fez nenhuma transação.
 * Golpistas criam uma carteira nova para cada campanha; uma carteira usada há tempo é menos suspeita.
 * A pergunta vai para a carteira da própria pessoa (eth_getTransactionCount e eth_getCode). Como a resposta passa
 * pela página, ela só pode SUBIR o risco: resposta ausente ou estranha não muda nada.
 */

const ENDERECO = /^0x[0-9a-fA-F]{40}$/;

interface Tx {
  to?: string;
  data?: string;
  input?: string;
}

/** Quem recebe: o spender de um approve/Permit, o destino de um transfer/envio de ETH, o operador de setApprovalForAll. */
export function contraparte(method: string, params: unknown): string | null {
  const lista = Array.isArray(params) ? params : [];
  if (method === 'eth_sendTransaction' || method === 'eth_signTransaction') {
    const t = (lista[0] ?? {}) as Tx;
    const data = String(t.data ?? t.input ?? '0x');
    if (data === '0x' || data === '') return typeof t.to === 'string' && ENDERECO.test(t.to) ? t.to.toLowerCase() : null;
    try {
      const call = decodeCall(data);
      if (!call) return null;
      const nome = { approve: 'spender', increaseAllowance: 'spender', transfer: 'to', transferFrom: 'to', safeTransferFrom: 'to', setApprovalForAll: 'operator' }[call.fn.name];
      return nome ? arg(call, nome, 'address').toLowerCase() : null;
    } catch {
      return null;
    }
  }
  if (method === 'eth_signTypedData_v4' || method === 'eth_signTypedData_v3') {
    const bruto = typeof lista[0] === 'string' && ENDERECO.test(lista[0]) ? lista[1] : lista[0];
    try {
      const td = (typeof bruto === 'string' ? JSON.parse(bruto) : bruto) as { message?: { spender?: unknown } };
      const s = td?.message?.spender;
      return typeof s === 'string' && ENDERECO.test(s) ? s.toLowerCase() : null;
    } catch {
      return null;
    }
  }
  return null;
}

export function leiturasDeHistorico(method: string, params: unknown): Leitura[] {
  const quem = contraparte(method, params);
  if (!quem) return [];
  return [
    { id: 'historico:transacoes', metodo: 'eth_getTransactionCount', params: [quem, 'latest'] },
    { id: 'historico:codigo', metodo: 'eth_getCode', params: [quem, 'latest'] },
  ];
}

export function sinalDeHistorico(method: string, params: unknown, respostas: Respostas, registry: Registry): Signal | null {
  const quem = contraparte(method, params);
  if (!quem || registry.findWallet(quem)?.status === 'active') return null;
  const transacoes = respostas['historico:transacoes'];
  const codigo = respostas['historico:codigo'];
  // Só acusa com as duas respostas claras: nenhuma transação enviada E nenhum código (não é contrato).
  if (transacoes === undefined || codigo === undefined) return null;
  if (!/^0x0*$/.test(transacoes) || !/^0x0*$/.test(codigo)) return null;
  return {
    id: 'endereco-sem-historico',
    risk: 'atencao',
    reason: `Quem vai receber (${quem.slice(0, 6)}…${quem.slice(-4)}) é uma carteira que nunca fez nenhuma transação. Golpistas criam carteiras novas para cada golpe: confira de quem é antes de continuar.`,
  };
}
