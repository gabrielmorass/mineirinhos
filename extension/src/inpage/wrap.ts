import { isAnalyzedMethod } from '../core/wallet/methods.ts';

/**
 * Envolve o provedor da carteira (EIP-1193): antes de um pedido de assinatura chegar à carteira,
 * a Lina pergunta. "cancelar" devolve ao site o erro padrão 4001 (usuário recusou), como se a
 * pessoa tivesse cancelado na própria carteira. Os outros métodos passam direto.
 *
 * Limitação (documentada): proteção de interface dentro da página. Um site malicioso sofisticado
 * pode tentar falar com a carteira por outro caminho. A carteira continua sendo a última palavra.
 */

export type Decisao = 'continuar' | 'cancelar';
/** `consultar` é o request ORIGINAL da carteira: serve para ler o estado na rede antes de assinar. */
export type Perguntar = (method: string, params: unknown, consultar: Eip1193['request']) => Promise<Decisao>;

export interface Eip1193 {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
}

const MARCA = Symbol.for('mineirinhos.protegido');

export class RecusadoPelaLina extends Error {
  readonly code = 4001;
  constructor() {
    super('Cancelado pelo usuário depois do aviso da Lina (Mineirinhos).');
    this.name = 'UserRejectedRequestError';
  }
}

export function jaProtegido(provider: unknown): boolean {
  return typeof provider === 'object' && provider !== null && (provider as Record<symbol, unknown>)[MARCA] === true;
}

/** Troca provider.request no próprio objeto. Devolve false se o objeto não deixa (congelado). */
export function protegerProvider(provider: unknown, perguntar: Perguntar): boolean {
  if (typeof provider !== 'object' || provider === null) return false;
  const p = provider as Eip1193 & Record<symbol, unknown>;
  if (jaProtegido(p)) return true;
  if (typeof p.request !== 'function') return false;

  const original = p.request.bind(p);
  const protegido: Eip1193['request'] = async (args) => {
    if (args && isAnalyzedMethod(args.method)) {
      const decisao = await perguntar(args.method, args.params, original);
      if (decisao !== 'continuar') throw new RecusadoPelaLina();
    }
    return original(args);
  };

  try {
    Object.defineProperty(p, 'request', { value: protegido, configurable: true, writable: true, enumerable: false });
    Object.defineProperty(p, MARCA, { value: true });
  } catch {
    return false;
  }
  return p.request === protegido;
}
