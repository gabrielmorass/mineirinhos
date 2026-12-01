import { jaProtegido, protegerProvider, type Decisao } from './inpage/wrap.ts';

// Roda no mundo da PÁGINA (world: MAIN), em document_start, antes do código do site.
// Não tem acesso às APIs da extensão: conversa com a ponte (ponte.ts) por window.postMessage.
// Se a ponte não responder (extensão desativada, página especial), o pedido segue normalmente:
// a proteção nunca pode quebrar o site.

const FONTE_PAGINA = 'mineirinhos-inpage';
const FONTE_PONTE = 'mineirinhos-ponte';
const ESPERA_RECEBIDO_MS = 1500;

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

function perguntar(method: string, params: unknown): Promise<Decisao> {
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
    window.postMessage({ fonte: FONTE_PAGINA, tipo: 'pedido', id, method, params: parametros }, location.origin);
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
