import { bytesToBase64, canonicalize } from './canonical.ts';
import { splitHost } from './heuristics.ts';
import { MARCAS_CONHECIDAS, WEBMAIL_GRATUITO } from './marcas.ts';
import { classifyInput, parseUrlLike } from './normalize.ts';
import { normalizeProfileKey, validatePayload, type Registry, type RegistryEntry, type RegistryPayload, type SignedRegistry } from './registry.ts';

/**
 * "Monte o seu registro" (página pública): qualquer pessoa cria um registro de TESTE para a própria empresa,
 * assinado com uma chave gerada no navegador, e vê a ferramenta funcionando com ele.
 *
 * Ele vale só na página, só naquele navegador. A extensão confia apenas na chave embutida nela: se confiasse
 * em registros criados por qualquer um, o golpista seria o primeiro a criar o "registro oficial" do banco que imita.
 */

export interface FormularioRegistro {
  empresa: string;
  artigo: 'a' | 'o';
  /** Um por linha. */
  sites: string;
  carteiras: string;
  perfis: string;
  /** Golpes conhecidos em nome da empresa: sites, carteiras ou perfis falsos (um por linha, opcional). */
  golpes?: string;
}

/** Problemas do formulário, todos de uma vez, em português. */
export class ErroDoFormulario extends Error {
  readonly problemas: string[];
  constructor(problemas: string[]) {
    super(problemas.join(' '));
    this.name = 'ErroDoFormulario';
    this.problemas = problemas;
  }
}

const VALIDADE_DIAS = 30;
const NOME_RE = /^[\p{L}\p{N}]+( [\p{L}\p{N}]+)*$/u;
const CARTEIRA_RE = /^0x[0-9a-fA-F]{40}$/;
const linhas = (s: string) => [...new Set(s.split(/\r?\n/).map((l) => l.trim()).filter(Boolean))];

/** Domínios que são de outra empresa: registrar como "oficial" tornaria oficial tudo que passa por eles. */
const DE_OUTRA_EMPRESA = new Set([
  ...WEBMAIL_GRATUITO,
  ...MARCAS_CONHECIDAS.flatMap((m) => m.dominios),
  'instagram.com', 'x.com', 'twitter.com', 't.me', 'tiktok.com', 'youtube.com', 'facebook.com', 'linkedin.com', 'wa.me',
  'bit.ly', 'github.io', 'vercel.app', 'netlify.app', 'pages.dev', 'web.app', 'firebaseapp.com', 'blogspot.com', 'wixsite.com',
]);

/**
 * Uma configuração recebida por link pode ter sido montada à mão, sem passar pelo formulário: a assinatura confere
 * (quem montou assinou), mas o conteúdo precisa ser conferido de novo. Domínio de outra empresa é recusado.
 * (Sufixo como "com.br" já é recusado pelo próprio registro.)
 */
export function problemasDaConfiguracaoRecebida(reg: Registry): string[] {
  return reg.entries
    .filter((e) => e.type === 'domain' && e.status !== 'revoked' && DE_OUTRA_EMPRESA.has(splitHost(e.value).registrable))
    .map((e) =>
      e.status === 'golpe'
        ? `"${e.value}" é de outra empresa: não dá para denunciar o domínio inteiro como golpe.`
        : `"${e.value}" é de outra empresa: com ele na lista, tudo o que passa por ${splitHost(e.value).registrable} pareceria oficial.`,
    );
}

export function montarPayload(f: FormularioRegistro, agora: Date = new Date()): RegistryPayload {
  const problemas: string[] = [];
  const empresa = f.empresa.trim().replace(/\s+/g, ' ');
  if (!NOME_RE.test(empresa) || empresa.replace(/ /g, '').length < 3 || empresa.length > 40) {
    problemas.push('O nome da empresa precisa ter de 3 a 40 caracteres, só letras, números e espaços (ex.: Banco Azul).');
  }

  const desde = agora.toISOString();
  const entradas: RegistryEntry[] = [];

  for (const linha of linhas(f.sites)) {
    if (classifyInput(linha).kind === 'profile') {
      problemas.push(`"${linha}" é um perfil de rede social: coloque no campo Perfis.`);
      continue;
    }
    const url = parseUrlLike(linha);
    if (!url) {
      problemas.push(`"${linha}" não parece um endereço de site (ex.: suaempresa.com.br).`);
      continue;
    }
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    if (DE_OUTRA_EMPRESA.has(splitHost(host).registrable)) {
      problemas.push(`"${host}" é de outra empresa: registrar como oficial tornaria oficial tudo o que passa por ele.`);
      continue;
    }
    if (!entradas.some((e) => e.type === 'domain' && e.value === host)) {
      entradas.push({ type: 'domain', value: host, label: 'Site oficial', status: 'active', since: desde, includeSubdomains: true });
    }
  }

  for (const linha of linhas(f.carteiras)) {
    if (!CARTEIRA_RE.test(linha)) {
      problemas.push(`"${linha}" não é um endereço de carteira (0x seguido de 40 caracteres).`);
      continue;
    }
    const valor = linha.toLowerCase();
    if (!entradas.some((e) => e.value === valor)) entradas.push({ type: 'wallet', value: valor, label: 'Carteira oficial', status: 'active', since: desde });
  }

  for (const linha of linhas(f.perfis)) {
    const input = classifyInput(linha);
    if (input.kind !== 'profile' || !input.network) {
      problemas.push(`"${linha}": cole o link do perfil (ex.: instagram.com/suaempresa), para dizer de qual rede ele é.`);
      continue;
    }
    const valor = normalizeProfileKey(input.network, input.handle);
    if (!entradas.some((e) => e.value === valor)) {
      entradas.push({ type: 'profile', value: valor, label: `Perfil oficial (${input.network})`, status: 'active', since: desde });
    }
  }

  const oficiais = new Set(entradas.map((e) => e.value));
  for (const linha of linhas(f.golpes ?? '')) {
    const input = classifyInput(linha);
    let entrada: RegistryEntry | null = null;
    if (input.kind === 'url') {
      const host = input.host.replace(/^www\./, '');
      if (DE_OUTRA_EMPRESA.has(splitHost(host).registrable)) {
        problemas.push(`"${host}" é de outra empresa: não dá para denunciar o domínio inteiro (ele serve a muita gente).`);
        continue;
      }
      entrada = { type: 'domain', value: host, label: 'Golpe denunciado', status: 'golpe', since: desde, includeSubdomains: true };
    } else if (input.kind === 'wallet') {
      entrada = { type: 'wallet', value: input.address.toLowerCase(), label: 'Golpe denunciado', status: 'golpe', since: desde };
    } else if (input.kind === 'profile' && input.network) {
      entrada = { type: 'profile', value: normalizeProfileKey(input.network, input.handle), label: 'Golpe denunciado', status: 'golpe', since: desde };
    } else {
      problemas.push(`"${linha}": nos golpes conhecidos, coloque o endereço do site, a carteira ou o link do perfil falso.`);
      continue;
    }
    if (oficiais.has(entrada.value)) {
      problemas.push(`"${entrada.value}" está nos oficiais: não pode ser denunciado como golpe ao mesmo tempo.`);
      continue;
    }
    if (!entradas.some((e) => e.value === entrada.value)) entradas.push(entrada);
  }

  if (problemas.length === 0 && !entradas.some((e) => e.status === 'active')) problemas.push('Informe pelo menos um site, carteira ou perfil oficial.');
  if (problemas.length > 0) throw new ErroDoFormulario(problemas);

  const payload: RegistryPayload = {
    version: 1,
    issuer: `${empresa} (teste)`,
    issuedAt: desde,
    expiresAt: new Date(agora.getTime() + VALIDADE_DIAS * 86_400_000).toISOString(),
    entries: entradas,
    artigo: f.artigo === 'o' ? 'o' : 'a',
  };
  try {
    return validatePayload(payload);
  } catch (err) {
    throw new ErroDoFormulario([err instanceof Error ? err.message : String(err)]);
  }
}

// ---------- a chave da empresa ----------
// A empresa assina com a MESMA chave a cada atualização: é ela que dá a impressão digital que a equipe conferiu e que
// faz a atualização pelo site chegar sozinha (a extensão só troca sozinha uma configuração da mesma chave).
// A chave privada sai num arquivo que a empresa guarda. A página não a guarda: ela fica só na memória enquanto
// a página está aberta (o armazenamento do navegador é compartilhado com outras páginas do mesmo endereço).

export interface ChaveDaEmpresa {
  privada: CryptoKey;
  /** Pública, em base64 (a que vai junto da configuração e gera a impressão digital). */
  publica: string;
  jwk: JsonWebKey;
}

const deBase64UrlParaBase64 = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');

export async function gerarChave(): Promise<ChaveDaEmpresa> {
  const par = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const jwk = await crypto.subtle.exportKey('jwk', par.privateKey);
  return { privada: par.privateKey, publica: bytesToBase64(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey))), jwk };
}

/** O arquivo que a empresa guarda. Diz o que é, para ninguém confundir com a configuração (que é pública). */
export function arquivoDaChave(chave: ChaveDaEmpresa, empresa: string): string {
  return JSON.stringify(
    {
      tipo: 'e-oficial/chave-privada',
      empresa,
      aviso: 'Chave secreta da configuração da empresa. Guarde em lugar seguro e não mande para ninguém: quem tem este arquivo assina em nome da empresa.',
      jwk: chave.jwk,
    },
    null,
    2,
  );
}

export async function lerArquivoDaChave(conteudo: unknown): Promise<ChaveDaEmpresa> {
  const o = conteudo as { tipo?: unknown; jwk?: JsonWebKey } | null;
  const jwk = o && typeof o === 'object' ? o.jwk : undefined;
  if (!o || o.tipo !== 'e-oficial/chave-privada' || !jwk || jwk.kty !== 'OKP' || jwk.crv !== 'Ed25519' || typeof jwk.d !== 'string' || typeof jwk.x !== 'string') {
    throw new Error('Este arquivo não é a chave da empresa (o arquivo "chave-…json" baixado na primeira assinatura).');
  }
  try {
    const privada = await crypto.subtle.importKey('jwk', jwk, { name: 'Ed25519' }, true, ['sign']);
    return { privada, publica: deBase64UrlParaBase64(jwk.x), jwk };
  } catch {
    throw new Error('Não consegui ler a chave deste arquivo: ele pode estar corrompido.');
  }
}

export async function assinarCom(payload: RegistryPayload, chave: ChaveDaEmpresa): Promise<{ doc: SignedRegistry; chavePublica: string }> {
  const assinatura = await crypto.subtle.sign('Ed25519', chave.privada, new TextEncoder().encode(canonicalize(payload)));
  return { doc: { payload, signature: bytesToBase64(new Uint8Array(assinatura)), keyId: 'chave-da-empresa' }, chavePublica: chave.publica };
}

/** Assina com uma chave nova (os testes e quem só quer experimentar). */
export async function assinar(payload: RegistryPayload): Promise<{ doc: SignedRegistry; chavePublica: string }> {
  return assinarCom(payload, await gerarChave());
}

/** O que um golpista faria se invadisse o servidor: incluir o site dele como "oficial". A assinatura não confere mais. */
export function adulterar(doc: SignedRegistry): SignedRegistry {
  const copia = JSON.parse(JSON.stringify(doc)) as SignedRegistry;
  copia.payload.entries.push({
    type: 'domain',
    value: 'site-do-golpista.example',
    label: 'Site oficial',
    status: 'active',
    since: copia.payload.issuedAt,
    includeSubdomains: true,
  });
  return copia;
}

/** Troca uma letra por um número parecido: "bancoazul" → "banc0azul". */
function imitar(base: string): string | null {
  for (const [de, para] of [['o', '0'], ['l', '1'], ['i', '1'], ['e', '3'], ['a', '4']] as const) {
    const i = base.indexOf(de);
    if (i >= 0) return base.slice(0, i) + para + base.slice(i + 1);
  }
  return null;
}

const LINK_DA_REDE_EXEMPLO: Record<string, (h: string) => string> = {
  instagram: (h) => `https://instagram.com/${h}`,
  x: (h) => `https://x.com/${h}`,
  telegram: (h) => `https://t.me/${h}`,
};

const slug = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]/g, '');

/** Exemplos clicáveis feitos a partir da configuração da pessoa: o oficial dela e golpes que a imitam. */
export function exemplosDoRegistro(reg: Registry): { rotulo: string; entrada: string }[] {
  const exemplos: { rotulo: string; entrada: string }[] = [];
  const ativos = reg.entries.filter((e) => e.status === 'active');
  const site = ativos.find((e) => e.type === 'domain')?.value;
  const carteira = ativos.find((e) => e.type === 'wallet')?.value;
  const perfil = ativos.find((e) => e.type === 'profile' && !e.value.includes('+'))?.value.split(':@')[1];
  const nome = slug(reg.nome);

  if (site) {
    exemplos.push({ rotulo: 'Seu site', entrada: `https://${site}` });
    const { base, registrable } = splitHost(site);
    const falso = imitar(base);
    if (falso) exemplos.push({ rotulo: 'Site imitando o seu', entrada: `https://${registrable.replace(base, falso)}/login` });
  }
  if (carteira) exemplos.push({ rotulo: 'Sua carteira', entrada: carteira });
  const golpe = reg.entries.find((e) => e.status === 'golpe');
  if (golpe) {
    const [rede = '', handle = ''] = golpe.value.split(':');
    exemplos.push({
      rotulo: 'Golpe denunciado',
      entrada: golpe.type === 'domain' ? `https://${golpe.value}` : golpe.type === 'profile' ? (LINK_DA_REDE_EXEMPLO[rede]?.(handle.replace(/^@/, '')) ?? golpe.value) : golpe.value,
    });
  }
  if (perfil) exemplos.push({ rotulo: 'Perfil imitando o seu', entrada: `@${perfil}.suporte` });
  exemplos.push({
    rotulo: 'Mensagem falsa em seu nome',
    entrada: `${reg.nome} informa: sua conta será bloqueada hoje. Regularize em https://${nome}-suporte.com`,
  });
  exemplos.push({ rotulo: 'E-mail falso em seu nome', entrada: `${reg.nome} Atendimento <suporte.${nome}@gmail.com>` });
  return exemplos;
}

// ---------- compartilhar com a equipe ----------

const PREFIXO_LINK = 'config=';
const LIMITE_LINK = 30_000;

const paraBase64Url = (b64: string) => b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deBase64Url = (s: string) => s.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(s.length / 4) * 4, '=');

/**
 * A configuração assinada vai inteira no link, DEPOIS do "#": o navegador não envia essa parte a servidor nenhum.
 * Quem abre o link confere a assinatura e decide se confia (ver a tela de importação na página).
 */
export function codificarLink(doc: SignedRegistry, chavePublica: string): string {
  const bytes = new TextEncoder().encode(JSON.stringify({ doc, chavePublica }));
  return PREFIXO_LINK + paraBase64Url(bytesToBase64(bytes));
}

/** Lê o "#config=..." de um link. Qualquer coisa estranha devolve null (o link é tratado como dado não confiável). */
export function decodificarLink(hash: string): { doc: SignedRegistry; chavePublica: string } | null {
  const h = hash.replace(/^#/, '');
  if (!h.startsWith(PREFIXO_LINK) || h.length > LIMITE_LINK) return null;
  const corpo = h.slice(PREFIXO_LINK.length);
  if (!/^[A-Za-z0-9_-]+$/.test(corpo)) return null;
  try {
    const texto = new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(deBase64Url(corpo)), (c) => c.charCodeAt(0)));
    const obj = JSON.parse(texto) as { doc?: unknown; chavePublica?: unknown };
    const doc = obj.doc as SignedRegistry | undefined;
    if (!doc || typeof doc !== 'object' || typeof doc.signature !== 'string' || typeof doc.payload !== 'object' || typeof obj.chavePublica !== 'string') {
      return null;
    }
    return { doc, chavePublica: obj.chavePublica };
  } catch {
    return null;
  }
}

/** "A1B2 C3D4 E5F6 7890": 64 bits do SHA-256 da chave. Quem manda e quem recebe comparam por outro canal. */
export async function impressaoDigital(chavePublica: string): Promise<string> {
  const bytes = Uint8Array.from(atob(chavePublica), (c) => c.charCodeAt(0));
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
  const hex = Array.from(hash.slice(0, 8), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return hex.match(/.{4}/g)!.join(' ');
}

const LINK_DA_REDE: Record<string, (h: string) => string> = {
  instagram: (h) => `instagram.com/${h}`,
  x: (h) => `x.com/${h}`,
  telegram: (h) => `t.me/${h}`,
  tiktok: (h) => `tiktok.com/@${h}`,
  youtube: (h) => `youtube.com/@${h}`,
  facebook: (h) => `facebook.com/${h}`,
  linkedin: (h) => `linkedin.com/company/${h}`,
  whatsapp: (h) => `wa.me/${h.replace(/^\+/, '')}`,
};

/** O caminho de volta: de um registro recebido para o formulário (quem recebe o link vê e pode ajustar). */
export function formularioDe(reg: Registry): FormularioRegistro {
  const ativos = reg.entries.filter((e) => e.status === 'active');
  const valores = (tipo: RegistryEntry['type']) => ativos.filter((e) => e.type === tipo).map((e) => e.value);
  const comoLinha = (e: RegistryEntry) => {
    if (e.type !== 'profile') return e.value;
    const [rede = '', handle = ''] = e.value.split(':');
    return LINK_DA_REDE[rede]?.(handle.replace(/^@/, '')) ?? e.value;
  };
  return {
    golpes: reg.entries.filter((e) => e.status === 'golpe').map(comoLinha).join('\n'),
    empresa: reg.nome,
    artigo: reg.artigo,
    sites: valores('domain').join('\n'),
    carteiras: valores('wallet').join('\n'),
    perfis: valores('profile')
      .map((v) => {
        const [rede = '', handle = ''] = v.split(':');
        return LINK_DA_REDE[rede]?.(handle.replace(/^@/, '')) ?? v;
      })
      .join('\n'),
  };
}
