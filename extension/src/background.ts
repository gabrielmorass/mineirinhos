import { PAGINA_URL, REGISTRY_URL } from './config.ts';
import { badgeFor } from './core/badge.ts';
import { REGISTRY_PUBLIC_KEY } from './core/publicKey.ts';
import type { Registry } from './core/registry.ts';
import { escolherRegistro, type FonteDeRegistro } from './core/registryLoader.ts';
import { adicionarEmpresa, carregarEmpresas, podeAlterarEmpresas, removerEmpresa, type EmpresaCarregada, type EmpresaGuardada } from './core/empresas.ts';
import { conferirPeloDominio, decidirAtualizacao, lerPublicacao, urlDoDominio } from './core/dominio.ts';
import { decodificarLink } from './core/meuRegistro.ts';
import { analisarCarteiraEmTodas, verificarEmTodas } from './core/varias.ts';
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

// ---------- empresas aceitas (Fase 2) ----------
// Guardadas no armazenamento local da extensão. Conferidas de novo (assinatura, validade, conteúdo) ao carregar.

const CHAVE_EMPRESAS = 'empresas';
let empresasCache: EmpresaCarregada[] | null = null;

async function lerGuardadas(): Promise<EmpresaGuardada[]> {
  const { [CHAVE_EMPRESAS]: lista } = await chrome.storage.local.get(CHAVE_EMPRESAS);
  return Array.isArray(lista) ? (lista as EmpresaGuardada[]) : [];
}

async function getEmpresas(): Promise<EmpresaCarregada[]> {
  void atualizarPelosDominios();
  empresasCache ??= await carregarEmpresas(await lerGuardadas());
  return empresasCache;
}

// Empresas adicionadas pelo site delas: a configuração publicada lá é buscada de novo a cada 6 horas.
// Mesma chave e versão mais nova: atualiza sozinha (novos golpes denunciados chegam a todos). Outra chave: só avisa.
const ATUALIZAR_DOMINIOS_MS = 6 * 60 * 60 * 1000;
let atualizandoDominios = false;
async function atualizarPelosDominios(): Promise<void> {
  if (atualizandoDominios) return;
  const { 'empresas-atualizadas-em': ultima = 0 } = await chrome.storage.local.get('empresas-atualizadas-em');
  if (Date.now() - Number(ultima) < ATUALIZAR_DOMINIOS_MS) return;
  atualizandoDominios = true;
  try {
    await chrome.storage.local.set({ 'empresas-atualizadas-em': Date.now() });
    const lista = await lerGuardadas();
    let mudou = false;
    for (const g of lista) {
      const url = g.dominio ? urlDoDominio(g.dominio) : null;
      if (!g.dominio || !url) continue;
      try {
        const res = await fetch(url, { cache: 'no-store', credentials: 'omit', signal: AbortSignal.timeout(8000) });
        if (!res.ok) continue;
        const r = await conferirPeloDominio(g.dominio, await lerPublicacao(res));
        if (!r.ok) continue;
        const decisao = decidirAtualizacao(g, r);
        if (decisao.acao === 'atualizar') {
          g.doc = r.doc;
          delete g.alerta;
          mudou = true;
        } else if (decisao.acao === 'alerta' && g.alerta !== decisao.motivo) {
          g.alerta = decisao.motivo;
          mudou = true;
        }
      } catch {
        // site fora do ar: fica a versão que já temos (ela vale até vencer)
      }
    }
    if (mudou) await chrome.storage.local.set({ [CHAVE_EMPRESAS]: lista });
  } finally {
    atualizandoDominios = false;
  }
}

chrome.storage.onChanged.addListener((mudancas, area) => {
  if (area === 'local' && CHAVE_EMPRESAS in mudancas) {
    empresasCache = null;
    void atualizarSeloDaAbaAtiva();
  }
});

/** Empresas aceitas e válidas primeiro; a Lina (exemplo) por último. Sem a Lina (registro indisponível), só as empresas. */
async function getRegistries(): Promise<Registry[]> {
  const empresas = (await getEmpresas()).flatMap((e) => (e.registry ? [e.registry] : []));
  const lina = await getRegistry().catch((err: unknown) => {
    if (empresas.length === 0) throw err;
    return null;
  });
  return lina ? [...empresas, lina] : empresas;
}

/** Gravar e remover empresas: só as páginas da própria extensão (o popup e a tela de importação), nunca um site. */
function deUmaPaginaDaExtensao(sender: chrome.runtime.MessageSender): boolean {
  return podeAlterarEmpresas(sender, chrome.runtime.id, chrome.runtime.getURL(''));
}

// ---------- selo no ícone ----------

async function updateBadge(tabId: number, url: string | undefined): Promise<void> {
  if (!url || !/^https?:/i.test(url)) {
    await chrome.action.setBadgeText({ tabId, text: '' });
    return;
  }
  try {
    const badge = badgeFor(verificarEmTodas(url, await getRegistries()));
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

async function atualizarSeloDaAbaAtiva(): Promise<void> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true }).catch(() => []);
  if (tab?.id !== undefined) await updateBadge(tab.id, tab.url);
}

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
  void getRegistries().then((regs) =>
    chrome.storage.session.set({ lastCheck: { input, verdict: verificarEmTodas(input, regs), at: Date.now() } }),
  );
});

// ---------- mensagens do popup e da ponte da carteira ----------

chrome.runtime.onMessage.addListener((msg: Message, sender, sendResponse: (r: Response) => void) => {
  if (sender.id !== chrome.runtime.id) return false;
  if (msg?.type === 'verify' && typeof msg.input === 'string' && msg.input.length <= 100_000) {
    getRegistries()
      .then((regs) => sendResponse({ ok: true, verdict: verificarEmTodas(msg.input, regs) }))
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
    getRegistries()
      .then((regs) => sendResponse({ ok: true, wallet: analisarCarteiraEmTodas(msg.request, regs) }))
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
    Promise.all([getRegistry(), getEmpresas()])
      .then(([reg, empresas]) => {
        const info: RegistryInfo = {
          issuer: reg.issuer,
          issuedAt: reg.issuedAt,
          expiresAt: reg.expiresAt,
          entries: reg.entries.length,
        };
        sendResponse({
          ok: true,
          info,
          empresas: empresas.map((e) => ({
            nome: e.nome,
            chavePublica: e.chavePublica,
            impressao: e.impressao,
            itens: e.itens,
            expiresAt: e.expiresAt,
            ativa: e.registry !== null,
            ...(e.motivo ? { motivo: e.motivo } : {}),
            ...(e.dominio ? { dominio: e.dominio } : {}),
            ...(e.alerta ? { alerta: e.alerta } : {}),
          })),
        });
      })
      .catch((err) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }

  // ---------- empresas (Fase 2) ----------

  // Um site pede para abrir a tela de importação com o link que a pessoa clicou. Só abre a tela: quem aceita é a pessoa.
  if (msg?.type === 'abrir-importacao' && typeof msg.link === 'string' && sender.tab) {
    if (!decodificarLink(msg.link)) {
      sendResponse({ ok: false, error: 'link de configuração inválido' });
      return false;
    }
    chrome.tabs.create({ url: `${chrome.runtime.getURL('importar.html')}#${msg.link.replace(/^#/, '')}` }).then(
      () => sendResponse({ ok: false, error: 'aberta a tela de importação' }),
      (err) => sendResponse({ ok: false, error: String(err) }),
    );
    return true;
  }

  if (msg?.type === 'importar' || msg?.type === 'remover') {
    if (!deUmaPaginaDaExtensao(sender)) {
      sendResponse({ ok: false, error: 'só a própria extensão pode alterar as empresas aceitas' });
      return false;
    }
    (async (): Promise<Response> => {
      const lista = await lerGuardadas();
      if (msg.type === 'remover') {
        await chrome.storage.local.set({ [CHAVE_EMPRESAS]: removerEmpresa(lista, msg.chavePublica) });
        return { ok: true, removida: true };
      }
      const dominio = typeof msg.dominio === 'string' && urlDoDominio(msg.dominio) ? msg.dominio.toLowerCase() : undefined;
      const r = await adicionarEmpresa(lista, { doc: msg.doc, chavePublica: msg.chavePublica }, new Date(), dominio);
      if ('erro' in r) return { ok: false, error: r.erro };
      await chrome.storage.local.set({ [CHAVE_EMPRESAS]: r.lista });
      return { ok: true, importada: r.nome, ...(r.substituiu ? { substituiu: r.substituiu } : {}) };
    })().then(sendResponse, (err: unknown) => sendResponse({ ok: false, error: String(err) }));
    return true;
  }
  return false;
});
