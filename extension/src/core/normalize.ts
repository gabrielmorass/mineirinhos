import { MESSAGE_CODE_RE } from './registry.ts';

/** O que o investidor colou, já identificado. */
export type Input =
  | { kind: 'url'; url: URL; host: string }
  | { kind: 'wallet'; address: string }
  | { kind: 'message'; code: string }
  | { kind: 'profile'; network: string | null; handle: string }
  | { kind: 'email'; address: string; local: string; domain: string; display?: string }
  | { kind: 'text'; text: string };

const WALLET_RE = /^0x[0-9a-fA-F]{40}$/;
const HANDLE_RE = /^@[a-z0-9._]{2,30}$/i;
const HAS_SCHEME_RE = /^[a-z][a-z0-9+.-]*:\/\//i;

/** Redes sociais: um link de perfil vira verificação de perfil, não de domínio. */
const SOCIAL: Record<string, string> = {
  'instagram.com': 'instagram',
  'x.com': 'x',
  'twitter.com': 'x',
  't.me': 'telegram',
  'tiktok.com': 'tiktok',
  'youtube.com': 'youtube',
  'facebook.com': 'facebook',
  'linkedin.com': 'linkedin',
  'wa.me': 'whatsapp',
};

function socialProfile(url: URL): { network: string; handle: string } | null {
  const host = url.hostname.replace(/^(www|m|mobile)\./, '');
  const network = SOCIAL[host];
  if (!network) return null;
  const parts = url.pathname.split('/').filter(Boolean);
  if (network === 'whatsapp') {
    const digits = parts[0]?.replace(/\D/g, '');
    return digits && digits.length >= 8 ? { network, handle: '+' + digits } : null;
  }
  if (network === 'linkedin') {
    if ((parts[0] === 'company' || parts[0] === 'in') && parts[1]) return { network, handle: parts[1] };
    return null;
  }
  const first = parts[0];
  if (!first) return null;
  const handle = first.replace(/^@/, '');
  if (!/^[a-z0-9._]{2,30}$/i.test(handle)) return null;
  return { network, handle };
}

export function parseUrlLike(raw: string): URL | null {
  const s = raw.trim();
  if (!s || /\s/.test(s)) return null;
  try {
    const url = new URL(HAS_SCHEME_RE.test(s) ? s : 'https://' + s);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    const host = url.hostname;
    const isIp = /^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[');
    if (!isIp && !/\.[a-z0-9-]{2,}$/i.test(host)) return null;
    return url;
  } catch {
    return null;
  }
}

// ---------- e-mail ----------

/** Endereço de e-mail. O domínio aceita letras de outros alfabetos: é assim que o "gооgle" cirílico chega. */
const EMAIL_SRC = String.raw`[A-Za-z0-9._%+-]+@[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}`;
const EMAIL_RE = new RegExp(`^${EMAIL_SRC}$`, 'u');
/** "Lina Suporte <atendimento@lina-seguro.com>" ou "\"Lina\" <...>" */
const EMAIL_COM_NOME_RE = new RegExp(String.raw`^"?([^"<>\n]*?)"?\s*<\s*(${EMAIL_SRC})\s*>$`, 'u');

export interface EmailAddress {
  address: string;
  local: string;
  /** Como veio (com maiúsculas): "googIe.com". */
  domain: string;
  display?: string;
}

/** Lê "endereço" ou "Nome <endereço>". Devolve null se não for e-mail. */
export function parseEmailAddress(raw: string): EmailAddress | null {
  const s = raw.trim();
  let display: string | undefined;
  let address = s;
  const comNome = EMAIL_COM_NOME_RE.exec(s);
  if (comNome) {
    display = comNome[1]?.trim() || undefined;
    address = comNome[2] ?? '';
  } else if (!EMAIL_RE.test(s)) {
    return null;
  }
  const at = address.lastIndexOf('@');
  return { address, local: address.slice(0, at), domain: address.slice(at + 1), ...(display ? { display } : {}) };
}

export function classifyInput(raw: string): Input {
  const s = raw.trim();
  const email = parseEmailAddress(s);
  if (email) return { kind: 'email', ...email };
  if (WALLET_RE.test(s)) return { kind: 'wallet', address: s };
  if (MESSAGE_CODE_RE.test(s.toUpperCase())) return { kind: 'message', code: s.toUpperCase() };
  if (HANDLE_RE.test(s)) return { kind: 'profile', network: null, handle: s.slice(1).toLowerCase() };

  const url = parseUrlLike(s);
  if (url) {
    const social = socialProfile(url);
    if (social) return { kind: 'profile', network: social.network, handle: social.handle.toLowerCase() };
    return { kind: 'url', url, host: url.hostname.toLowerCase() };
  }
  return { kind: 'text', text: s };
}

const TRAILING_PUNCT = /[.,;:!?)\]}"'»”]+$/;
const URL_IN_TEXT = /\bhttps?:\/\/[^\s<>"']+|\bwww\.[^\s<>"']+/gi;
const BARE_DOMAIN_IN_TEXT =
  /(?<![@\w.-])(?:[a-z0-9-]+\.)+(?:(?:com|net|org|br|io|app|xyz|top|online|site|info|live|click|link|shop|vip|example|test)(?:\.br)?(?:\/[^\s<>"']*)?|[a-z]{2,24}\/[^\s<>"']+)(?![\w-])/gi;
// A segunda alternativa pega terminações menos comuns quando há um caminho depois ("s.id/tokenvalida"): sem o "/", "fim.de" seria texto.

/** Itens verificáveis dentro de uma mensagem: links, carteiras, códigos e perfis. */
export function extractItems(text: string): string[] {
  const found: string[] = [];
  const hosts = new Set<string>();
  const addUrl = (candidate: string) => {
    const clean = candidate.replace(TRAILING_PUNCT, '');
    const url = parseUrlLike(clean);
    if (!url || hosts.has(url.hostname)) return;
    hosts.add(url.hostname);
    found.push(clean);
  };
  for (const m of text.matchAll(URL_IN_TEXT)) addUrl(m[0]);
  const withoutUrls = text.replace(URL_IN_TEXT, ' ');
  for (const m of withoutUrls.matchAll(BARE_DOMAIN_IN_TEXT)) addUrl(m[0]);
  for (const m of text.matchAll(new RegExp(`(?<![\\w.+-])${EMAIL_SRC}`, 'gu'))) found.push(m[0].replace(TRAILING_PUNCT, ''));
  for (const m of text.matchAll(/\b0x[0-9a-fA-F]{40}\b/g)) found.push(m[0]);
  for (const m of text.matchAll(/\b[A-Z]{2,4}-[A-Z0-9]{4}-[A-Z0-9]{4}\b/g)) found.push(m[0]);
  for (const m of text.matchAll(/(?:^|\s)(@[a-z0-9._]{3,30})/gi)) {
    if (m[1]) found.push(m[1].replace(/\.+$/, ''));
  }
  return [...new Set(found)];
}
