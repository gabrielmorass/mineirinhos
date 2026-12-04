import { corDoCartao } from '../core/badge.ts';
import type { Registry } from '../core/registry.ts';
import type { Verdict } from '../core/verify.ts';
import type { WalletVerdict } from '../core/wallet/analyze.ts';

// Cartão do veredito, usado pelo popup e pela página "Isto é oficial?".
// Todo texto entra via textContent: nada vindo de fora é interpretado como HTML.

export const STATUS_LABEL: Record<Verdict['status'], string> = {
  oficial: 'Oficial',
  nao_reconhecido: 'Não reconhecido',
  revogado: 'Revogado',
};
export const RISK_LABEL: Record<Verdict['risk'], string> = { baixo: 'Risco baixo', atencao: 'Atenção', perigo: 'Perigo' };

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

export function fmtDate(iso: string): string {
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

/** "Registro de Lina (demonstração) · versão de 30/11/2026 · válido até 28/02/2027" */
export function registryLine(info: { issuer: string; issuedAt: string; expiresAt: string }): string {
  return `Registro assinado de ${info.issuer} · versão de ${fmtDate(info.issuedAt)} · válido até ${fmtDate(info.expiresAt)}`;
}

export interface RenderOptions {
  compact?: boolean;
  /** Registro usado na verificação: no veredito oficial mostramos a versão e a validade. */
  registry?: Pick<Registry, 'issuer' | 'issuedAt' | 'expiresAt'>;
  /** Quem fala no cartão: "Lina" ou, num registro de teste, o nome da empresa. */
  falante?: string;
}

export function renderVerdict(v: Verdict, opts: RenderOptions = {}): HTMLElement {
  const { compact = false, registry, falante = 'Lina' } = opts;
  const card = el('div', compact ? 'card compact' : 'card');
  card.dataset.status = v.status;
  const cor = corDoCartao(v);
  card.dataset.risk = cor.risco;

  const head = el('div', 'card-head');
  head.append(el('span', 'pill status', STATUS_LABEL[v.status]), el('span', 'pill risk', cor.rotulo));
  card.append(head);

  card.append(el('p', 'card-title', compact ? `${v.title}: ${v.input}` : v.title));
  const msg = el('p', 'card-msg');
  msg.append(el('strong', undefined, `${falante}: `), document.createTextNode(v.message));
  card.append(msg);

  if (!compact && v.signals.length > 0) {
    const ul = el('ul', 'signals');
    for (const s of v.signals.slice(0, 5)) ul.append(el('li', `signal ${s.risk}`, s.reason));
    card.append(ul);
  }
  if (v.details && v.details.length > 0) {
    const box = el('div', 'details');
    box.append(el('p', 'details-title', 'Itens encontrados na mensagem'));
    for (const d of v.details) box.append(renderVerdict(d, { compact: true, falante }));
    card.append(box);
  }
  if (!compact && v.status === 'oficial' && registry) {
    card.append(el('p', 'card-registry', registryLine(registry)));
  }
  return card;
}

/** Popup, "Este site", num site comum: neutro, sem amarelo. Quem só está navegando não precisa de alerta. */
export function renderSiteComum(v: Verdict): HTMLElement {
  const card = el('div', 'card');
  card.dataset.risk = 'neutro';
  const head = el('div', 'card-head');
  head.append(el('span', 'pill', 'Não é da Lina'));
  card.append(head, el('p', 'card-title', 'Este site não é da Lina'));
  const msg = el('p', 'card-msg');
  msg.append(
    el('strong', undefined, 'Lina: '),
    document.createTextNode('Tudo bem se você não esperava que fosse. Mas, se alguém disse que este site é da Lina, não é: não digite senha, código nem a frase da sua carteira aqui.'),
  );
  card.append(msg);
  card.title = v.input;
  return card;
}

/** Tela da Lina antes da carteira abrir: o que vai acontecer, o risco e os motivos. */
export function renderWalletVerdict(v: WalletVerdict): HTMLElement {
  const card = el('div', 'card wallet');
  card.dataset.risk = v.risk;

  const head = el('div', 'card-head');
  head.append(el('span', 'pill risk', RISK_LABEL[v.risk]), el('span', 'pill method', v.method));
  card.append(head);
  card.append(el('p', 'card-title', v.title));

  const msg = el('p', 'card-msg');
  msg.append(el('strong', undefined, 'Lina: '), document.createTextNode(v.summary));
  card.append(msg);

  if (v.reasons.length > 0) {
    const ul = el('ul', 'signals');
    for (const s of v.reasons.slice(0, 5)) ul.append(el('li', `signal ${s.risk}`, s.reason));
    card.append(ul);
  }
  if (v.efeitos.length > 0) {
    const sim = el('div', 'efeitos');
    sim.append(el('p', 'efeitos-titulo', 'Na sua carteira, se você assinar:'));
    const tabela = el('table');
    for (const e of v.efeitos) {
      const tr = el('tr');
      tr.append(el('td', 'efeito-rotulo', e.rotulo), el('td', 'efeito-antes', e.antes), el('td', 'efeito-seta', '→'), el('td', 'efeito-depois', e.depois));
      tabela.append(tr);
    }
    sim.append(tabela);
    card.append(sim);
  }
  if (v.details.length > 0) {
    const det = el('details', 'tx-details');
    det.append(el('summary', undefined, 'O que a carteira vai receber (decodificado)'));
    const dl = el('dl');
    for (const d of v.details) dl.append(el('dt', undefined, d.label), el('dd', undefined, d.value));
    det.append(dl);
    card.append(det);
  }
  return card;
}
