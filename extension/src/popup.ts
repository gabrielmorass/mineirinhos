import type { Verdict } from './core/verify.ts';
import type { Message, RegistryInfo, Response } from './messages.ts';
import { ehSiteComum } from './core/badge.ts';
import { el, registryLine, renderSiteComum, renderVerdict } from './ui/render.ts';

// Todo texto entra via textContent: nada vindo de fora é interpretado como HTML.

let registryInfo: RegistryInfo | undefined;

function send(msg: Message): Promise<Response> {
  return chrome.runtime.sendMessage(msg);
}

function show(target: HTMLElement, content: HTMLElement | string): void {
  target.replaceChildren(typeof content === 'string' ? el('p', 'muted', content) : content);
}

async function verifyInto(target: HTMLElement, input: string, esteSite = false): Promise<void> {
  show(target, 'Verificando…');
  try {
    const res = await send({ type: 'verify', input });
    if (res.ok && 'verdict' in res) {
      const v = res.verdict;
      show(target, esteSite && ehSiteComum(v) ? renderSiteComum(v) : renderVerdict(v, { registry: registryInfo }));
    }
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

  const info = await send({ type: 'info' }).catch(() => null);
  if (info?.ok && 'info' in info) {
    registryInfo = info.info;
    footer.textContent = `${registryLine(info.info)} · ${info.info.entries} itens`;
  } else {
    footer.textContent = 'Registro oficial indisponível: não consigo confirmar nada como oficial agora.';
  }

  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (tab?.url && /^https?:/i.test(tab.url)) await verifyInto(siteResult, tab.url, true);
  else show(siteResult, 'Abra um site para ver se ele é oficial.');

  const { lastCheck } = (await chrome.storage.session.get('lastCheck')) as {
    lastCheck?: { input: string; verdict: Verdict; at: number };
  };
  if (lastCheck && Date.now() - lastCheck.at < 2 * 60 * 1000) {
    lastSection.hidden = false;
    show(lastResult, renderVerdict(lastCheck.verdict, { registry: registryInfo }));
  }

  const run = () => {
    const value = input.value.trim();
    if (value) void verifyInto(checkResult, value);
  };
  button.addEventListener('click', run);
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run();
  });
}

void init();
