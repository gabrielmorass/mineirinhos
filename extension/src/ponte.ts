import { abrirCanal, enviar, EVENTO_PEDIDO, EVENTO_RESPOSTA, ouvir } from './canal.ts';
import type { WalletRequest, WalletVerdict } from './core/wallet/analyze.ts';
import type { Message, Response } from './messages.ts';
import { deveAvisarNaPagina } from './core/badge.ts';
import { mostrarFaixa } from './ui/faixa.ts';
import { el, renderWalletVerdict } from './ui/render.ts';
import overlayCss from './ui/overlay.css';

// Content script isolado: recebe os pedidos de assinatura do inpage.ts, pede a análise ao background
// (que tem o registro oficial verificado) e mostra a tela da Lina por cima do site.
// A tela fica num shadow root fechado: o CSS do site não a altera e o site não lê o conteúdo.
// Todo texto entra via textContent.

type Decisao = 'continuar' | 'cancelar';

interface Pedido {
  id: string;
  method: string;
  params: unknown;
  estado?: unknown;
}

// Canal privado com o inpage.ts (canal.ts): o site não vê os pedidos nem consegue responder no lugar da ponte.
const canal = abrirCanal();
const responder = (id: string, tipo: 'recebido' | 'resposta', decisao?: Decisao) => {
  if (canal) enviar(canal, EVENTO_RESPOSTA, { tipo, id, decisao });
};

// Um pedido por vez: se o site mandar vários, a Lina mostra em fila.
let fila: Promise<void> = Promise.resolve();

if (canal) {
  ouvir(canal, EVENTO_PEDIDO, (dados) => {
    const data = dados as Pedido;
    if (!data || typeof data.id !== 'string' || typeof data.method !== 'string') return;
    responder(data.id, 'recebido');
    fila = fila.then(async () => responder(data.id, 'resposta', await tratar(data)));
  });
}

async function tratar(pedido: Pedido): Promise<Decisao> {
  let verdict: WalletVerdict | null = null;
  try {
    const msg: Message = { type: 'wallet', request: { method: pedido.method, params: pedido.params, origin: location.href, estado: pedido.estado as WalletRequest['estado'] } };
    const res = (await chrome.runtime.sendMessage(msg)) as Response;
    if (res.ok && 'wallet' in res) verdict = res.wallet;
  } catch {
    verdict = null;
  }
  return mostrarTela(verdict);
}

function mostrarTela(v: WalletVerdict | null): Promise<Decisao> {
  return new Promise((resolve) => {
    const host = document.createElement('mineirinhos-lina');
    // Para testes automatizados (o conteúdo fica fechado no shadow root): risco e quantos efeitos foram simulados.
    host.dataset.risco = v?.risk ?? 'desconhecido';
    host.dataset.efeitos = String(v?.efeitos.length ?? 0);
    host.dataset.motivos = (v?.reasons ?? []).map((r) => r.id).join(',');
    const root = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = overlayCss;

    const fundo = el('div', 'fundo');
    const painel = el('div', 'painel');
    painel.setAttribute('role', 'alertdialog');
    painel.setAttribute('aria-modal', 'true');
    painel.setAttribute('aria-label', 'Aviso da Lina antes de assinar');

    const topo = el('div', 'topo');
    topo.append(el('strong', undefined, 'É oficial? · Antes de assinar'), el('span', 'sub', 'A carteira ainda não abriu.'));
    painel.append(topo);

    if (v) {
      painel.append(renderWalletVerdict(v));
    } else {
      const card = el('div', 'card');
      card.dataset.risk = 'atencao';
      card.append(
        el('p', 'card-title', 'Não consegui analisar este pedido'),
        el('p', 'card-msg', 'Lina: não deu para ler o que você vai assinar. Na dúvida, cancele e confira o site.'),
      );
      painel.append(card);
    }

    const risco = v?.risk ?? 'atencao';
    const botoes = el('div', 'botoes');
    const cancelar = el('button', 'btn cancelar', 'Cancelar');
    const continuar = el('button', `btn continuar ${risco === 'perigo' ? 'arriscado' : ''}`, risco === 'perigo' ? 'Continuar mesmo assim' : 'Continuar');
    cancelar.type = 'button';
    continuar.type = 'button';
    botoes.append(cancelar, continuar);
    painel.append(botoes);

    fundo.append(painel);
    root.append(style, fundo);
    (document.body ?? document.documentElement).append(host);

    const fechar = (d: Decisao) => {
      document.removeEventListener('keydown', onKey, true);
      host.remove();
      resolve(d);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        fechar('cancelar');
      }
    };
    document.addEventListener('keydown', onKey, true);
    cancelar.addEventListener('click', () => fechar('cancelar'));
    continuar.addEventListener('click', () => fechar('continuar'));
    // Perigo e atenção: o foco começa no Cancelar. Risco baixo: no Continuar.
    (risco === 'baixo' ? continuar : cancelar).focus();
  });
}

// ---------- faixa de aviso: site em perigo ----------
// A pessoa nem precisa abrir o popup: ao entrar num site que imita a Lina, a faixa aparece no topo.
async function conferirEsteSite(): Promise<void> {
  if (window !== window.top) return; // a faixa é só do documento principal (não aparece dentro de anúncios e iframes)
  try {
    const res = (await chrome.runtime.sendMessage({ type: 'verify', input: location.href } satisfies Message)) as Response;
    if (res.ok && 'verdict' in res && deveAvisarNaPagina(res.verdict)) {
      mostrarFaixa(res.verdict, overlayCss, () => void chrome.runtime.sendMessage({ type: 'sair' } satisfies Message));
    }
  } catch {
    // extensão recarregada ou página especial: sem faixa, sem quebrar o site
  }
}
void conferirEsteSite();

// ---------- configuração de empresa: a página "É oficial?" pede para abrir a tela de importação ----------
// O site só consegue ABRIR a tela da extensão; o aceite é da pessoa, lá. Um pedido a cada 5 s, no máximo,
// para nenhum site abrir abas em sequência.
let ultimoPedidoDeImportacao = 0;
window.addEventListener('message', (ev: MessageEvent) => {
  if (ev.source !== window) return;
  const data = ev.data as { fonte?: unknown; tipo?: unknown; link?: unknown } | undefined;
  if (!data || data.fonte !== 'mineirinhos-site' || data.tipo !== 'abrir-importacao' || typeof data.link !== 'string') return;
  if (Date.now() - ultimoPedidoDeImportacao < 5000 || data.link.length > 30_000) return;
  ultimoPedidoDeImportacao = Date.now();
  void chrome.runtime.sendMessage({ type: 'abrir-importacao', link: data.link } satisfies Message).catch(() => undefined);
  window.postMessage({ fonte: 'mineirinhos-extensao', tipo: 'importacao-aberta' }, location.origin);
});
