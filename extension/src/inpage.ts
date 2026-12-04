import { abrirCanal, enviar, EVENTO_PEDIDO, EVENTO_RESPOSTA, ouvir } from './canal.ts';
import { leiturasDeHistorico } from './core/wallet/historico.ts';
import { planejarSimulacao, type EstadoSimulado } from './core/wallet/simulate.ts';
import { jaProtegido, protegerProvider, type Decisao, type Eip1193 } from './inpage/wrap.ts';

// Roda no mundo da PÁGINA (world: MAIN), em document_start, antes do código do site.
// Não tem acesso às APIs da extensão: conversa com a ponte (ponte.ts) por um canal privado (canal.ts), que o site
// não alcança: ele não consegue ver os pedidos nem responder "continuar" no lugar da extensão.
// Se a ponte não responder (extensão com problema), o pedido NÃO segue em silêncio: um aviso nativo do navegador
// pergunta à pessoa. A referência a esse aviso é guardada agora, antes de o site poder trocá-la.

const canal = abrirCanal();
const confirmarNativo = window.confirm.bind(window);
const ESPERA_RECEBIDO_MS = 1500;
const SEM_A_LINA =
  'É oficial?: a Lina não conseguiu analisar este pedido de assinatura (a extensão não respondeu).\n\nQuer continuar mesmo assim? Na dúvida, clique em Cancelar.';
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
  const tarefas = [...plano.leituras, ...leiturasDeHistorico(method, params)].map(async (l) => {
    try {
      const r = await comTempo(consultar({ method: l.metodo, params: l.params }), ESPERA_LEITURA_MS);
      // O código de um contrato é enorme: para o histórico basta saber se existe.
      if (typeof r === 'string') respostas[l.id] = l.id === 'historico:codigo' ? (/^0x0*$/.test(r) ? '0x' : '0x1') : r;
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
  tipo: 'recebido' | 'resposta';
  id: string;
  decisao?: Decisao;
}

const pendentes = new Map<string, { recebido: boolean; resolver: (d: Decisao) => void }>();

if (canal) {
  ouvir(canal, EVENTO_RESPOSTA, (dados) => {
    const data = dados as MsgPonte;
    if (!data || typeof data.id !== 'string') return;
    const p = pendentes.get(data.id);
    if (!p) return;
    if (data.tipo === 'recebido') p.recebido = true;
    if (data.tipo === 'resposta' && (data.decisao === 'continuar' || data.decisao === 'cancelar')) {
      pendentes.delete(data.id);
      p.resolver(data.decisao);
    }
  });
}

/** Sem a Lina, a pessoa decide num aviso do próprio navegador: nada segue em silêncio. */
const semALina = (): Decisao => (confirmarNativo(SEM_A_LINA) ? 'continuar' : 'cancelar');

async function perguntar(method: string, params: unknown, consultar: Eip1193['request']): Promise<Decisao> {
  const estado = await lerEstado(method, params, consultar).catch(() => undefined);
  if (!canal) return semALina();
  return new Promise((resolver) => {
    const id = crypto.randomUUID();
    let parametros: unknown;
    try {
      parametros = JSON.parse(JSON.stringify(params ?? null));
    } catch {
      parametros = null; // algo que não vira JSON: a Lina analisa sem os detalhes
    }
    const pendente = { recebido: false, resolver };
    pendentes.set(id, pendente);
    enviar(canal, EVENTO_PEDIDO, { id, method, params: parametros, estado });
    setTimeout(() => {
      if (!pendente.recebido && pendentes.delete(id)) resolver(semALina());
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
