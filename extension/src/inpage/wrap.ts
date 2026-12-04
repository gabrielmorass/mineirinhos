import { isAnalyzedMethod } from '../core/wallet/methods.ts';

/**
 * Envolve o provedor da carteira (EIP-1193): antes de um pedido de assinatura chegar à carteira,
 * a Lina pergunta. "cancelar" devolve ao site o erro padrão 4001 (usuário recusou), como se a
 * pessoa tivesse cancelado na própria carteira. Os outros métodos passam direto.
 *
 * Envolve também a API antiga (send e sendAsync), que a MetaMask ainda aceita: sem isso, um site
 * malicioso pediria a assinatura por ela e a Lina nem apareceria.
 *
 * Envolve também o método interno _rpcRequest da MetaMask, por onde os outros passam.
 *
 * Limitação (documentada): proteção de interface dentro da página. Outras carteiras podem ter outros caminhos
 * internos. A carteira continua sendo a última palavra.
 */

export type Decisao = 'continuar' | 'cancelar';
/** `consultar` é o request ORIGINAL da carteira: serve para ler o estado na rede antes de assinar. */
export type Perguntar = (method: string, params: unknown, consultar: Eip1193['request']) => Promise<Decisao>;

export interface Eip1193 {
  request: (args: { method: string; params?: unknown }) => Promise<unknown>;
}

interface PayloadJsonRpc {
  id?: unknown;
  jsonrpc?: string;
  method?: unknown;
  params?: unknown;
}
type CallbackJsonRpc = (err: unknown, res?: unknown) => void;

type ProviderLegado = Eip1193 & {
  send?: (...args: unknown[]) => unknown;
  sendAsync?: (payload: unknown, callback: CallbackJsonRpc) => unknown;
  /** Método interno da MetaMask (no protótipo): request, send e sendAsync passam por ele. */
  _rpcRequest?: (payload: unknown, callback: CallbackJsonRpc) => unknown;
} & Record<symbol, unknown>;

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

const ehPayload = (x: unknown): x is PayloadJsonRpc => typeof x === 'object' && x !== null;

/** Pedidos de assinatura dentro de um payload JSON-RPC (sozinho ou em lote). */
function assinaturasNoPayload(payload: unknown): PayloadJsonRpc[] {
  const lista = Array.isArray(payload) ? payload : [payload];
  return lista.filter((p): p is PayloadJsonRpc => ehPayload(p) && isAnalyzedMethod(p.method));
}

/** Resposta JSON-RPC de recusa, no formato que a API antiga devolve no callback. */
function respostaRecusada(payload: unknown, erro: RecusadoPelaLina): unknown {
  const um = (p: unknown) => ({
    id: ehPayload(p) ? p.id : undefined,
    jsonrpc: '2.0',
    error: { code: erro.code, message: erro.message },
  });
  return Array.isArray(payload) ? payload.map(um) : um(payload);
}

/**
 * Troca request, send e sendAsync no próprio objeto. Devolve false se o objeto não deixa (congelado).
 */
export function protegerProvider(provider: unknown, perguntar: Perguntar): boolean {
  if (typeof provider !== 'object' || provider === null) return false;
  const p = provider as ProviderLegado;
  if (jaProtegido(p)) return true;
  if (typeof p.request !== 'function') return false;

  const original = p.request.bind(p);
  const sendOriginal = typeof p.send === 'function' ? p.send.bind(p) : null;
  const sendAsyncOriginal = typeof p.sendAsync === 'function' ? p.sendAsync.bind(p) : null;
  const rpcRequestOriginal = typeof p._rpcRequest === 'function' ? p._rpcRequest.bind(p) : null;

  // Enquanto repassamos um pedido JÁ APROVADO para a carteira, ela pode chamar os próprios métodos por dentro
  // (ex.: sendAsync que usa this.request). Nesse trecho síncrono, nada pergunta de novo: a Lina aparece uma vez só.
  let repassando = 0;
  const repassar = <T>(fn: () => T): T => {
    repassando++;
    try {
      return fn();
    } finally {
      repassando--;
    }
  };

  /** Pergunta à Lina por cada assinatura do payload; qualquer "cancelar" recusa o pedido inteiro. */
  const aprovar = async (assinaturas: PayloadJsonRpc[]): Promise<void> => {
    for (const a of assinaturas) {
      const decisao = await perguntar(String(a.method), a.params, original);
      if (decisao !== 'continuar') throw new RecusadoPelaLina();
    }
  };

  const protegido: Eip1193['request'] = async (args) => {
    if (repassando === 0 && args && isAnalyzedMethod(args.method)) {
      const decisao = await perguntar(args.method, args.params, original);
      if (decisao !== 'continuar') throw new RecusadoPelaLina();
    }
    return repassar(() => original(args));
  };

  /**
   * O callback é código do SITE: ele sempre roda com a janela de repasse fechada. Senão, numa carteira que chama
   * o callback na hora, um site malicioso pediria ali dentro uma segunda assinatura sem a Lina.
   */
  const foraDoRepasse = (cb: CallbackJsonRpc): CallbackJsonRpc => (err, res) => {
    const salvo = repassando;
    repassando = 0;
    try {
      cb(err, res);
    } finally {
      repassando = salvo;
    }
  };

  /** sendAsync(payload, callback) e send(payload, callback): a resposta vai pelo callback. */
  const comCallback = (repasse: (payload: unknown, cb: CallbackJsonRpc) => unknown) => (payload: unknown, cb: CallbackJsonRpc) => {
    const assinaturas = repassando === 0 ? assinaturasNoPayload(payload) : [];
    if (assinaturas.length === 0) return repasse(payload, cb);
    aprovar(assinaturas).then(
      () => repassar(() => repasse(payload, typeof cb === 'function' ? foraDoRepasse(cb) : cb)),
      (erro: unknown) => {
        const recusa = erro instanceof RecusadoPelaLina ? erro : new RecusadoPelaLina();
        if (typeof cb === 'function') cb(recusa, respostaRecusada(payload, recusa));
      },
    );
    return undefined;
  };

  const novos: Record<string, unknown> = { request: protegido };

  if (sendAsyncOriginal) novos.sendAsync = comCallback(sendAsyncOriginal);
  // Quem chama o método interno direto também passa pela Lina. Quando o próprio request da carteira o usa por dentro,
  // o pedido já foi aprovado e está "repassando": não pergunta de novo.
  if (rpcRequestOriginal) novos._rpcRequest = comCallback(rpcRequestOriginal);

  if (sendOriginal) {
    const sendComCallback = comCallback((payload, cb) => sendOriginal(payload, cb));
    novos.send = (a: unknown, b?: unknown): unknown => {
      // send("método", params) → Promise
      if (typeof a === 'string') {
        if (repassando > 0 || !isAnalyzedMethod(a)) return sendOriginal(a, b);
        return aprovar([{ method: a, params: b }]).then(() => repassar(() => sendOriginal(a, b)));
      }
      // send(payload, callback)
      if (typeof b === 'function') return sendComCallback(a, b as CallbackJsonRpc);
      // send(payload) síncrono: não dá para esperar a Lina. Leitura passa; assinatura é recusada.
      if (repassando === 0 && assinaturasNoPayload(a).length > 0) throw new RecusadoPelaLina();
      return repassar(() => sendOriginal(a, b));
    };
  }

  try {
    for (const [nome, valor] of Object.entries(novos)) {
      Object.defineProperty(p, nome, { value: valor, configurable: true, writable: true, enumerable: false });
    }
    Object.defineProperty(p, MARCA, { value: true });
  } catch {
    return false;
  }
  return Object.entries(novos).every(([nome, valor]) => (p as unknown as Record<string, unknown>)[nome] === valor);
}
