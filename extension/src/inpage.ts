import { planejarSimulacao, type EstadoSimulado } from './core/wallet/simulate.ts';
import { jaProtegido, protegerProvider, type Decisao, type Eip1193 } from './inpage/wrap.ts';

// Roda no mundo da PÁGINA (world: MAIN), em document_start, antes do código do site.
// Não tem acesso às APIs da extensão: conversa com a ponte (ponte.ts) por window.postMessage.
// Se a ponte não responder (extensão desativada, página especial), o pedido segue normalmente:
// a proteção nunca pode quebrar o site.

const FONTE_PAGINA = 'mineirinhos-inpage';
const FONTE_PONTE = 'mineirinhos-ponte';
const ESPERA_RECEBIDO_MS = 1500;
const ESPERA_LEITURA_MS = 2500;

function comTempo<T>(p: Promise<T>, ms: number): Promise<T> {
  return Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => rej(new Error('tempo esgotado')), ms))]);
}

/**
 * Antes de mostrar a Lina, pergunta à própria carteira como está a conta hoje (saldo, permissões)
 * e simula a transação com eth_call. Se a rede não responder a tempo, a Lina aparece sem o antes e depois.
 */
async function lerEstado(method: string, params: unknown, consultar: Eip1193['request']): Promise<EstadoSimulado> {
  const respostas: Record<string, string> = {};
  const plano = planejarSimulacao(method, params);
  const tarefas = plano.leituras.map(async (l) => {
    try {
      const r = await comTempo(consultar({ method: l.metodo, params: l.params }), ESPERA_LEITURA_MS);
      if (typeof r === 'string') respostas[l.id] = r;
    } catch {
      // sem resposta: este efeito não aparece
    }
  });
  let simulacao: EstadoSimulado['simulacao'];
  const tx = Array.isArray(params) ? params[0] : undefined;
  if (method === 'eth_sendTransaction' && tx && typeof tx === 'object') {
    tarefas.push(
      (async () => {
        try {
          await comTempo(consultar({ method: 'eth_call', params: [tx, 'latest'] }), ESPERA_LEITURA_MS);
          simulacao = { ok: true };
        } catch (err) {
          const msg = err instanceof Error ? err.message : String((err as { message?: unknown })?.message ?? err);
          if (msg !== 'tempo esgotado') simulacao = { ok: false, motivo: msg.slice(0, 160) };
        }
      })(),
    );
  }
  await Promise.all(tarefas);
  return { respostas, simulacao };
}

interface MsgPonte {
  fonte: typeof FONTE_PONTE;
  tipo: 'recebido' | 'resposta';
  id: string;
  decisao?: Decisao;
}

const pendentes = new Map<string, { recebido: boolean; resolver: (d: Decisao) => void }>();

window.addEventListener('message', (ev: MessageEvent) => {
  if (ev.source !== window) return;
  const data = ev.data as MsgPonte | undefined;
  if (!data || data.fonte !== FONTE_PONTE || typeof data.id !== 'string') return;
  const p = pendentes.get(data.id);
  if (!p) return;
  if (data.tipo === 'recebido') p.recebido = true;
  if (data.tipo === 'resposta' && (data.decisao === 'continuar' || data.decisao === 'cancelar')) {
    pendentes.delete(data.id);
    p.resolver(data.decisao);
  }
});

async function perguntar(method: string, params: unknown, consultar: Eip1193['request']): Promise<Decisao> {
  const estado = await lerEstado(method, params, consultar).catch(() => undefined);
  return new Promise((resolver) => {
    const id = crypto.randomUUID();
    let parametros: unknown;
    try {
      parametros = structuredClone(params);
    } catch {
      parametros = null; // algo que não dá para copiar: a Lina analisa sem os detalhes
    }
    const pendente = { recebido: false, resolver };
    pendentes.set(id, pendente);
    window.postMessage({ fonte: FONTE_PAGINA, tipo: 'pedido', id, method, params: parametros, estado }, location.origin);
    setTimeout(() => {
      if (!pendente.recebido && pendentes.delete(id)) resolver('continuar');
    }, ESPERA_RECEBIDO_MS);
  });
}

// ---------- window.ethereum ----------

function proteger(provider: unknown): void {
  if (!provider || jaProtegido(provider)) return;
  if (protegerProvider(provider, perguntar)) {
    console.info('[Mineirinhos] carteira protegida: a Lina vai aparecer antes de cada pedido de assinatura.');
  } else {
    console.warn('[Mineirinhos] não consegui proteger este provedor de carteira.');
  }
}

let atual: unknown = (window as unknown as { ethereum?: unknown }).ethereum;
proteger(atual);
try {
  // Carteira que chega depois (injetada por outra extensão): protegemos na atribuição.
  Object.defineProperty(window, 'ethereum', {
    configurable: true,
    enumerable: true,
    get: () => atual,
    set: (v: unknown) => {
      atual = v;
      proteger(v);
    },
  });
} catch {
  // Outra extensão já travou a propriedade: tentamos de novo nos eventos abaixo.
}
// Algumas carteiras redefinem a propriedade em vez de atribuir: conferimos de novo nestes momentos.
const reconferir = () => proteger((window as unknown as { ethereum?: unknown }).ethereum);
window.addEventListener('ethereum#initialized', reconferir, { once: true });
document.addEventListener('DOMContentLoaded', reconferir, { once: true });

// EIP-6963: carteiras que se anunciam por evento.
window.addEventListener('eip6963:announceProvider', (ev: Event) => {
  proteger((ev as CustomEvent<{ provider?: unknown }>).detail?.provider);
});
