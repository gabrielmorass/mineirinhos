import { ehSufixoPublico } from './heuristics.ts';
import { problemasDaConfiguracaoRecebida } from './meuRegistro.ts';
import { parseUrlLike } from './normalize.ts';
import { verifySignedRegistry, type Registry, type SignedRegistry } from './registry.ts';

/**
 * Chave ligada ao domínio da empresa. A empresa publica a configuração assinada no próprio site, em
 * https://<domínio>/.well-known/e-oficial.json. Quem a adiciona digita só o domínio que já conhece; a configuração
 * só vale se o PRÓPRIO domínio digitado estiver entre os oficiais dela. Um golpista não publica nada no domínio do
 * banco: a confiança vem de quem controla o domínio, o mesmo princípio do cadeado do HTTPS.
 */

export const CAMINHO_PUBLICACAO = '/.well-known/e-oficial.json';
/** Uma configuração cabe folgada em 200 KB; resposta maior é recusada sem ser lida inteira. */
export const LIMITE_PUBLICACAO = 200_000;

/** Lê a resposta do site com limite de tamanho (um site não trava a extensão com um arquivo gigante). */
export async function lerPublicacao(res: Response): Promise<unknown> {
  const declarado = Number(res.headers.get('content-length') ?? '0');
  if (declarado > LIMITE_PUBLICACAO) throw new Error('arquivo grande demais');
  const texto = await res.text();
  if (texto.length > LIMITE_PUBLICACAO) throw new Error('arquivo grande demais');
  return JSON.parse(texto);
}

/** "bancoazul.com.br", "https://bancoazul.com.br/..." → endereço HTTPS fixo do arquivo. Sem HTTPS, sem domínio de verdade: null. */
export function urlDoDominio(entrada: string): string | null {
  const url = parseUrlLike(entrada.trim());
  if (!url) return null;
  const host = url.hostname.toLowerCase();
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[') || !host.includes('.') || ehSufixoPublico(host)) return null;
  return `https://${host}${CAMINHO_PUBLICACAO}`;
}

export interface ConfiguracaoPublicada {
  doc: SignedRegistry;
  chavePublica: string;
}

export function pareceConfiguracao(x: unknown): x is ConfiguracaoPublicada {
  const o = x as ConfiguracaoPublicada | null;
  return !!o && typeof o === 'object' && typeof o.chavePublica === 'string' && !!o.doc && typeof o.doc === 'object' && typeof o.doc.signature === 'string';
}

export async function conferirPeloDominio(
  dominio: string,
  conteudo: unknown,
  agora: Date = new Date(),
): Promise<({ ok: true; registry: Registry } & ConfiguracaoPublicada) | { ok: false; erro: string }> {
  const host = (parseUrlLike(dominio)?.hostname ?? dominio).toLowerCase();
  if (!pareceConfiguracao(conteudo)) return { ok: false, erro: `Não há uma configuração válida publicada em ${host}.` };
  const r = await verifySignedRegistry(conteudo.doc, conteudo.chavePublica, agora);
  if (!r.ok) {
    return { ok: false, erro: r.reason === 'registro expirado' ? `A configuração publicada em ${host} venceu.` : `A assinatura da configuração publicada em ${host} não confere.` };
  }
  const problemas = problemasDaConfiguracaoRecebida(r.registry);
  if (problemas.length > 0) return { ok: false, erro: `Configuração recusada: ${problemas.join(' ')}` };
  // A ligação com o domínio: o site onde o arquivo foi achado precisa ser um dos oficiais da própria configuração.
  if (r.registry.findDomain(host)?.status !== 'active') {
    return { ok: false, erro: `A configuração encontrada em ${host} não lista ${host} como site oficial: ela não é deste domínio.` };
  }
  return { ok: true, registry: r.registry, doc: conteudo.doc, chavePublica: conteudo.chavePublica };
}

/**
 * Empresa adicionada pelo domínio: a configuração publicada mudou?
 * Mesma chave e versão mais nova: atualiza sozinha. Outra chave: nunca troca sozinha, avisa.
 */
export function decidirAtualizacao(
  atual: ConfiguracaoPublicada,
  publicada: ConfiguracaoPublicada,
): { acao: 'manter' } | { acao: 'atualizar' } | { acao: 'alerta'; motivo: string } {
  if (publicada.chavePublica !== atual.chavePublica) {
    return { acao: 'alerta', motivo: 'o site da empresa passou a publicar outra chave: confirme com a empresa antes de aceitar a nova configuração' };
  }
  return Date.parse(publicada.doc.payload.issuedAt) > Date.parse(atual.doc.payload.issuedAt) ? { acao: 'atualizar' } : { acao: 'manter' };
}
