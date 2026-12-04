import { base64ToBytes, canonicalize } from './canonical.ts';
import { ehSufixoPublico } from './heuristics.ts';

/**
 * Registro oficial assinado (camada 1).
 * Só o que está aqui, com assinatura válida, pode ser chamado de "oficial".
 */

export type EntryType = 'domain' | 'wallet' | 'profile' | 'message';
/** active: oficial · revoked: já foi oficial · golpe: denunciado pela empresa como golpe em nome dela (since = data da denúncia). */
export type EntryStatus = 'active' | 'revoked' | 'golpe';

export interface RegistryEntry {
  type: EntryType;
  /** domain: "lina-demo.example" · wallet: "0x…" · profile: "instagram:@lina.demo" · message: "LN-7K3P-Q9WD" */
  value: string;
  /** Nome amigável mostrado ao investidor. */
  label: string;
  status: EntryStatus;
  /** Data ISO em que passou a valer. */
  since: string;
  revokedAt?: string;
  /** Só para domain: subdomínios também são oficiais. */
  includeSubdomains?: boolean;
  /** Só para wallet: rede (ex.: "sepolia"). */
  chain?: string;
  /** Só para message: resumo oficial do comunicado, para o investidor comparar. */
  summary?: string;
}

export interface RegistryPayload {
  version: 1;
  issuer: string;
  issuedAt: string;
  expiresAt: string;
  entries: RegistryEntry[];
  /**
   * Artigo da empresa ("a Lina", "o Banco Azul"), para as mensagens falarem certo. Opcional: sem ele, "a".
   * Faz parte do que é assinado, como o resto.
   */
  artigo?: 'a' | 'o';
}

export interface SignedRegistry {
  payload: RegistryPayload;
  /** Ed25519 sobre canonicalize(payload), em base64. */
  signature: string;
  keyId: string;
}

const ENTRY_TYPES: readonly string[] = ['domain', 'wallet', 'profile', 'message'];
const WALLET_RE = /^0x[0-9a-fA-F]{40}$/;
export const MESSAGE_CODE_RE = /^[A-Z]{2,4}-[A-Z0-9]{4}-[A-Z0-9]{4}$/;
const PROFILE_RE = /^[a-z]+:(@[a-z0-9._]{2,30}|\+\d{8,15})$/;
const DOMAIN_RE = /^(?=.{1,253}$)([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9-]{2,63}$/;

function isObject(x: unknown): x is Record<string, unknown> {
  return typeof x === 'object' && x !== null && !Array.isArray(x);
}

function isIsoDate(x: unknown): x is string {
  return typeof x === 'string' && !Number.isNaN(Date.parse(x));
}

/** Valida a estrutura do registro. Lança Error com motivo em português. */
export function validatePayload(x: unknown): RegistryPayload {
  if (!isObject(x)) throw new Error('payload não é um objeto');
  if (x.version !== 1) throw new Error('versão do registro não suportada');
  if (typeof x.issuer !== 'string' || !x.issuer) throw new Error('issuer ausente');
  if (!isIsoDate(x.issuedAt)) throw new Error('issuedAt inválido');
  if (!isIsoDate(x.expiresAt)) throw new Error('expiresAt inválido');
  if (!Array.isArray(x.entries)) throw new Error('entries não é uma lista');
  if (x.artigo !== undefined && x.artigo !== 'a' && x.artigo !== 'o') throw new Error('artigo deve ser "a" ou "o"');

  const seen = new Set<string>();
  x.entries.forEach((e: unknown, i: number) => {
    const where = `entrada ${i}`;
    if (!isObject(e)) throw new Error(`${where}: não é um objeto`);
    if (typeof e.type !== 'string' || !ENTRY_TYPES.includes(e.type)) throw new Error(`${where}: tipo inválido`);
    if (typeof e.value !== 'string' || !e.value) throw new Error(`${where}: value ausente`);
    if (typeof e.label !== 'string' || !e.label) throw new Error(`${where}: label ausente`);
    if (e.status !== 'active' && e.status !== 'revoked' && e.status !== 'golpe') throw new Error(`${where}: status inválido`);
    if (e.status === 'golpe' && e.type === 'message') throw new Error(`${where}: só site, carteira ou perfil podem ser denunciados`);
    if (!isIsoDate(e.since)) throw new Error(`${where}: since inválido`);
    if (e.status === 'revoked' && !isIsoDate(e.revokedAt)) throw new Error(`${where}: revogada sem revokedAt`);
    if (e.type === 'domain' && !DOMAIN_RE.test(e.value)) throw new Error(`${where}: domínio inválido`);
    if (e.type === 'domain' && ehSufixoPublico(e.value)) {
      throw new Error(`${where}: "${e.value}" é um sufixo (como com.br), não o site de alguém: marcaria como oficial todo site embaixo dele`);
    }
    if (e.type === 'wallet' && !WALLET_RE.test(e.value)) throw new Error(`${where}: carteira inválida`);
    if (e.type === 'message' && !MESSAGE_CODE_RE.test(e.value)) throw new Error(`${where}: código inválido`);
    if (e.type === 'profile' && !PROFILE_RE.test(e.value)) throw new Error(`${where}: perfil inválido`);
    const key = `${e.type}|${e.value.toLowerCase()}`;
    if (seen.has(key)) throw new Error(`${where}: duplicada`);
    seen.add(key);
  });

  return x as unknown as RegistryPayload;
}

export type VerifyResult = { ok: true; registry: Registry } | { ok: false; reason: string };

const CLOCK_SKEW_MS = 5 * 60 * 1000;

/**
 * Confere a assinatura Ed25519 e a validade do registro.
 * A chave pública vem embutida na extensão: nem um servidor invadido consegue forjar um "oficial".
 */
export async function verifySignedRegistry(
  doc: unknown,
  publicKeyB64: string,
  now: Date = new Date(),
): Promise<VerifyResult> {
  try {
    if (!isObject(doc)) return { ok: false, reason: 'documento não é um objeto' };
    if (typeof doc.signature !== 'string') return { ok: false, reason: 'assinatura ausente' };
    const payload = validatePayload(doc.payload);

    const key = await crypto.subtle.importKey('raw', base64ToBytes(publicKeyB64), { name: 'Ed25519' }, false, [
      'verify',
    ]);
    const data = new TextEncoder().encode(canonicalize(payload));
    const valid = await crypto.subtle.verify('Ed25519', key, base64ToBytes(doc.signature), data);
    if (!valid) return { ok: false, reason: 'assinatura não confere' };

    if (Date.parse(payload.issuedAt) > now.getTime() + CLOCK_SKEW_MS) {
      return { ok: false, reason: 'registro emitido no futuro' };
    }
    if (Date.parse(payload.expiresAt) <= now.getTime()) {
      return { ok: false, reason: 'registro expirado' };
    }
    return { ok: true, registry: new Registry(payload) };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

export function normalizeProfileKey(network: string, handle: string): string {
  const n = network.toLowerCase();
  if (handle.startsWith('+')) return `${n}:${handle}`;
  return `${n}:@${handle.replace(/^@/, '').toLowerCase()}`;
}

/** Consulta em memória sobre um registro já verificado. */
export class Registry {
  readonly issuer: string;
  /** Nome da empresa, sem o comentário entre parênteses: "Lina (demonstração)" → "Lina". */
  readonly nome: string;
  readonly artigo: 'a' | 'o';
  readonly issuedAt: string;
  readonly expiresAt: string;
  readonly entries: readonly RegistryEntry[];
  private readonly domains: RegistryEntry[];
  private readonly byKey: Map<string, RegistryEntry>;

  constructor(payload: RegistryPayload) {
    validatePayload(payload);
    this.issuer = payload.issuer;
    this.nome = payload.issuer.split('(')[0]?.trim() || payload.issuer;
    this.artigo = payload.artigo ?? 'a';
    this.issuedAt = payload.issuedAt;
    this.expiresAt = payload.expiresAt;
    this.entries = payload.entries;
    this.domains = payload.entries.filter((e) => e.type === 'domain');
    this.byKey = new Map();
    for (const e of payload.entries) {
      if (e.type === 'domain') continue;
      const value = e.type === 'message' ? e.value.toUpperCase() : e.value.toLowerCase();
      this.byKey.set(`${e.type}|${value}`, e);
    }
  }

  /** Domínio exato, ou subdomínio de um domínio com includeSubdomains. O mais específico vence. */
  findDomain(host: string): RegistryEntry | undefined {
    const h = host.toLowerCase().replace(/\.$/, '');
    let best: RegistryEntry | undefined;
    for (const e of this.domains) {
      const match = h === e.value || (e.includeSubdomains === true && h.endsWith('.' + e.value));
      if (match && (!best || e.value.length > best.value.length)) best = e;
    }
    return best;
  }

  findWallet(address: string): RegistryEntry | undefined {
    return this.byKey.get(`wallet|${address.toLowerCase()}`);
  }

  findMessage(code: string): RegistryEntry | undefined {
    return this.byKey.get(`message|${code.toUpperCase()}`);
  }

  /** network null = qualquer rede (o investidor colou só "@perfil"). */
  findProfile(network: string | null, handle: string): RegistryEntry | undefined {
    if (network) return this.byKey.get(`profile|${normalizeProfileKey(network, handle)}`);
    const suffix = normalizeProfileKey('x', handle).slice(1); // ":@handle"
    return this.entries.find((e) => e.type === 'profile' && e.value.toLowerCase().endsWith(suffix));
  }

  /**
   * Nome da marca, para as heurísticas reconhecerem quem usa o nome dela ("suporte-lina.com", "Suporte Lina:").
   * Vem do emissor assinado: "Lina (demonstração)" → ["Lina"]. Nunca torna nada oficial.
   */
  brandNames(): string[] {
    const palavras = this.nome.split(/\s+/).filter(Boolean);
    if (!palavras.every((p) => /^[\p{L}\p{N}]+$/u.test(p)) || this.nome.replace(/\s/g, '').length < 3) return [];
    return palavras.length === 1 ? [this.nome] : [this.nome, palavras.join('')];
  }

  /** "da Lina" / "do Banco Azul". */
  da(): string {
    return `${this.artigo === 'o' ? 'do' : 'da'} ${this.nome}`;
  }

  /** "a Lina" / "o Banco Azul"; com maiuscula = true, "A Lina" / "O Banco Azul". */
  a(maiuscula = false): string {
    const art = maiuscula ? this.artigo.toUpperCase() : this.artigo;
    return `${art} ${this.nome}`;
  }


  activeDomains(): string[] {
    return this.domains.filter((e) => e.status === 'active').map((e) => e.value);
  }

  activeProfiles(): RegistryEntry[] {
    return this.entries.filter((e) => e.type === 'profile' && e.status === 'active');
  }
}
