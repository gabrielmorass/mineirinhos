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

  if (problemas.length === 0 && entradas.length === 0) problemas.push('Informe pelo menos um site, carteira ou perfil oficial.');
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

/**
 * Gera um par de chaves Ed25519 NO NAVEGADOR e assina o registro. A chave privada não sai daqui e é descartada:
 * para mudar o registro, assina-se de novo (com uma chave nova).
 */
export async function assinar(payload: RegistryPayload): Promise<{ doc: SignedRegistry; chavePublica: string }> {
  const par = (await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify'])) as CryptoKeyPair;
  const assinatura = await crypto.subtle.sign('Ed25519', par.privateKey, new TextEncoder().encode(canonicalize(payload)));
  const chavePublica = bytesToBase64(new Uint8Array(await crypto.subtle.exportKey('raw', par.publicKey)));
  return { doc: { payload, signature: bytesToBase64(new Uint8Array(assinatura)), keyId: 'teste-no-navegador' }, chavePublica };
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
  if (perfil) exemplos.push({ rotulo: 'Perfil imitando o seu', entrada: `@${perfil}.suporte` });
  exemplos.push({
    rotulo: 'Mensagem falsa em seu nome',
    entrada: `${reg.nome} informa: sua conta será bloqueada hoje. Regularize em https://${nome}-suporte.com`,
  });
  exemplos.push({ rotulo: 'E-mail falso em seu nome', entrada: `${reg.nome} Atendimento <suporte.${nome}@gmail.com>` });
  return exemplos;
}
