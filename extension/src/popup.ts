import type { Verdict } from './core/verify.ts';
import type { Message, Response } from './messages.ts';

// Todo texto entra via textContent: nada vindo de fora é interpretado como HTML.

const STATUS_LABEL: Record<Verdict['status'], string> = {
  oficial: 'Oficial',
  nao_reconhecido: 'Não reconhecido',
  revogado: 'Revogado',
};
const RISK_LABEL: Record<Verdict['risk'], string> = { baixo: 'Risco baixo', atencao: 'Atenção', perigo: 'Perigo' };

function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function send(msg: Message): Promise<Response> {
  return chrome.runtime.sendMessage(msg);
}

function renderVerdict(v: Verdict, compact = false): HTMLElement {
  const card = el('div', compact ? 'card compact' : 'card');
  card.dataset.status = v.status;
  card.dataset.risk = v.risk;

  const head = el('div', 'card-head');
  head.append(el('span', 'pill status', STATUS_LABEL[v.status]), el('span', 'pill risk', RISK_LABEL[v.risk]));
  card.append(head);

  card.append(el('p', 'card-title', compact ? `${v.title}: ${v.input}` : v.title));
  const msg = el('p', 'card-msg');
  msg.append(el('strong', undefined, 'Lina: '), document.createTextNode(v.message));
  card.append(msg);

  if (!compact && v.signals.length > 0) {
    const ul = el('ul', 'signals');
    for (const s of v.signals.slice(0, 5)) {
      const li = el('li', `signal ${s.risk}`, s.reason);
      ul.append(li);
    }
    card.append(ul);
  }
  if (v.details && v.details.length > 0) {
    const box = el('div', 'details');
    box.append(el('p', 'details-title', 'Itens encontrados na mensagem'));
    for (const d of v.details) box.append(renderVerdict(d, true));
    card.append(box);
  }
  return card;
}

function show(target: HTMLElement, content: HTMLElement | string): void {
  target.replaceChildren(typeof content === 'string' ? el('p', 'muted', content) : content);
}

async function verifyInto(target: HTMLElement, input: string): Promise<void> {
  show(target, 'Verificando…');
  try {
    const res = await send({ type: 'verify', input });
    if (res.ok && 'verdict' in res) show(target, renderVerdict(res.verdict));
    else show(target, `Não consegui verificar: ${res.ok ? 'resposta inesperada' : res.error}`);
  } catch (err) {
    show(target, `Não consegui verificar: ${String(err)}`);
  }
}

async function init(): Promise<void> {
  const siteResult = document.getElementById('site-result')!;
  const lastSection = document.getElementById('last')!;
  const lastResult = document.getElementById('last-result')!;
  const input = document.getElementById('input') as HTMLTextAreaElement;
  const button = document.getElementById('check') as HTMLButtonElement;
  const checkResult = document.getElementById('check-result')!;
  const footer = document.getElementById('registry-info')!;

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url && /^https?:/i.test(tab.url)) await verifyInto(siteResult, tab.url);
  else show(siteResult, 'Abra um site para ver se ele é oficial.');

  const { lastCheck } = (await chrome.storage.session.get('lastCheck')) as {
    lastCheck?: { input: string; verdict: Verdict; at: number };
  };
  if (lastCheck && Date.now() - lastCheck.at < 2 * 60 * 1000) {
    lastSection.hidden = false;
    show(lastResult, renderVerdict(lastCheck.verdict));
  }

  const run = () => {
    const value = input.value.trim();
    if (value) void verifyInto(checkResult, value);
  };
  button.addEventListener('click', run);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run();
  });

  const info = await send({ type: 'info' }).catch(() => null);
  if (info?.ok && 'info' in info) {
    const exp = new Date(info.info.expiresAt).toLocaleDateString('pt-BR');
    footer.textContent = `Registro assinado de ${info.info.issuer} · ${info.info.entries} itens · válido até ${exp}`;
  } else {
    footer.textContent = 'Registro oficial indisponível: nada pode ser confirmado como oficial agora.';
  }
}

void init();
