import { PAGINA_URL, REGISTRY_URL } from './config.ts';
import { badgeFor } from './core/badge.ts';
import { REGISTRY_PUBLIC_KEY } from './core/publicKey.ts';
import type { Registry } from './core/registry.ts';
import { escolherRegistro, type FonteDeRegistro } from './core/registryLoader.ts';
import { analyzeWalletRequest } from './core/wallet/analyze.ts';
import { verify } from './core/verify.ts';
import type { Message, RegistryInfo, Response } from './messages.ts';

// ---------- registro ----------

// O registro é escolhido entre o embutido e o publicado (REGISTRY_URL), sempre conferido pela assinatura.
// Fica em memória por no máximo 10 minutos: depois disso, buscamos de novo. Assim uma revogação
// publicada chega a todas as extensões em minutos, e o cache não segura informação velha.
const RECARREGAR_MS = 10 * 60 * 1000;
let cache: { registry: Registry; at: number } | null = null;
let carregando: Promise<Registry> | null = null;

function fonteHttp(nome: string, url: string): FonteDeRegistro {
  return {
    nome,
    buscar: async () => {
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.json();
    },
  };
}

function getRegistry(): Promise<Registry> {
  const agora = Date.now();
  if (cache && agora - cache.at < RECARREGAR_MS && Date.parse(cache.registry.expiresAt) > agora) {
    return Promise.resolve(cache.registry);
  }
  const fontes = [fonteHttp('embutido', chrome.runtime.getURL('registry.signed.json'))];
  if (REGISTRY_URL) fontes.push(fonteHttp('publicado', REGISTRY_URL));
  carregando ??= escolherRegistro(fontes, REGISTRY_PUBLIC_KEY, cache?.registry ?? null, new Date(), (m) => console.warn(`[mineirinhos] ${m}`))
    .then(({ registry }) => {
      cache = { registry, at: Date.now() };
      return registry;
    })
    .finally(() => {
      carregando = null;
    });
  return carregando;
}

// ---------- selo no ícone ----------

async function updateBadge(tabId: number, url: string | undefined): Promise<void> {
  if (!url || !/^https?:/i.test(url)) {
    await chrome.action.setBadgeText({ tabId, text: '' });
    return;
  }
  try {
    const badge = badgeFor(verify(url, await getRegistry()));
    await chrome.action.setBadgeText({ tabId, text: badge.text });
    if (badge.color) await chrome.action.setBadgeBackgroundColor({ tabId, color: badge.color });
    await chrome.action.setTitle({ tabId, title: badge.title });
  } catch (err) {
    console.warn('[mineirinhos] não foi possível atualizar o selo', err);
  }
}

chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.url || changeInfo.status === 'complete') void updateBadge(tabId, tab.url);
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  chrome.tabs.get(tabId).then((tab) => updateBadge(tabId, tab.url), () => undefined);
});

// ---------- menu do botão direito ----------

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({ id: 'verificar-link', title: 'É oficial? Verificar este link', contexts: ['link'] });
  chrome.contextMenus.create({ id: 'verificar-selecao', title: 'É oficial? Verificar o texto selecionado', contexts: ['selection'] });
  void getRegistry();
});

chrome.contextMenus.onClicked.addListener((info) => {
  const input = info.menuItemId === 'verificar-link' ? info.linkUrl : info.selectionText;
  if (!input) return;
  // openPopup precisa ser chamado ainda dentro do gesto do usuário.
  chrome.action.openPopup().catch(() => undefined);
  void getRegistry().then((reg) =>
    chrome.storage.session.set({ lastCheck: { input, verdict: verify(input, reg), at: Date.now() } }),
  );
});

// ---------- mensagens do popup e da ponte da carteira ----------

chrome.runtime.onMessage.addListener((msg: Message, sender, sendResponse: (r: Response) => void) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (msg?.type === 'verify' && typeof msg.input === 'string' && msg.input.length <= 100_000) {
    getRegistry()
      .then((reg) => sendResponse({ ok: true, verdict: verify(msg.input, reg) }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
  // Pedido de assinatura interceptado (ponte.ts): a Lina analisa com o registro verificado.
  if (msg?.type === 'wallet' && msg.request && typeof msg.request.method === 'string') {
    const tamanho = JSON.stringify(msg.request.params ?? null).length;
    if (tamanho > 200_000) {
      sendResponse({ ok: false, error: 'pedido grande demais' });
      return false;
    }
    getRegistry()
      .then((reg) => sendResponse({ ok: true, wallet: analyzeWalletRequest(msg.request, reg) }))
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
  // "Sair daqui" na faixa de perigo: troca a aba pela página "Isto é oficial?", já explicando o endereço.
  if (msg?.type === 'sair' && sender.tab?.id !== undefined && sender.url) {
    const destino = `${PAGINA_URL}?q=${encodeURIComponent(sender.url)}`;
    chrome.tabs.update(sender.tab.id, { url: destino }).then(
      () => sendResponse({ ok: false, error: 'saindo' }),
      (err) => sendResponse({ ok: false, error: String(err) }),
    );
    return true;
  }
  if (msg?.type === 'info') {
    getRegistry()
      .then((reg) => {
        const info: RegistryInfo = {
          issuer: reg.issuer,
          issuedAt: reg.issuedAt,
          expiresAt: reg.expiresAt,
          entries: reg.entries.length,
        };
        sendResponse({ ok: true, info });
      })
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
  return false;
});
