import type { Verdict } from './core/verify.ts';
import type { EmpresaInfo, Message, RegistryInfo, Response } from './messages.ts';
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

/** Empresas aceitas: a extensão confere tudo contra elas (e contra a Lina, o exemplo). */
function mostrarEmpresas(empresas: EmpresaInfo[]): void {
  const lista = document.getElementById('empresas')!;
  const lina = el('li');
  lina.append(el('span', undefined, 'Lina (exemplo, sempre ativa)'));
  const itens = empresas.map((e) => {
    const li = el('li');
    const texto = el('span');
    texto.append(
      el('strong', undefined, e.nome),
      el('span', 'muted', e.ativa ? `${e.impressao} · válida até ${new Date(e.expiresAt).toLocaleDateString('pt-BR')}` : `Não vale: ${e.motivo ?? 'inválida'}`),
    );
    if (e.dominio) texto.append(el('span', 'muted confirmada', `✓ confirmada pelo site ${e.dominio}`));
    if (e.alerta) texto.append(el('span', 'muted alerta-mini', `Atenção: ${e.alerta}`));
    const remover = el('button', 'secundario', 'Remover');
    remover.type = 'button';
    remover.addEventListener('click', async () => {
      await send({ type: 'remover', chavePublica: e.chavePublica });
      const novo = await send({ type: 'info' }).catch(() => null);
      mostrarEmpresas(novo?.ok && 'empresas' in novo ? novo.empresas : []);
    });
    li.append(texto, remover);
    return li;
  });
  lista.replaceChildren(...itens, lina);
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
    footer.textContent = `Exemplo (Lina): ${registryLine(info.info)} · ${info.info.entries} itens`;
  } else {
    footer.textContent = 'Registro oficial indisponível: não consigo confirmar nada como oficial agora.';
  }
  mostrarEmpresas(info?.ok && 'empresas' in info ? info.empresas : []);
  document.getElementById('adicionar')!.addEventListener('click', () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL('importar.html') });
  });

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
