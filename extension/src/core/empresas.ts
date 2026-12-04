import { impressaoDigital, problemasDaConfiguracaoRecebida } from './meuRegistro.ts';
import { verifySignedRegistry, type Registry, type SignedRegistry } from './registry.ts';

/**
 * Configurações de empresa aceitas na extensão (Fase 2). Ficam no armazenamento local da extensão; só as páginas
 * da própria extensão gravam (o aceite acontece numa tela dela, nunca na página de um site).
 * A Lina continua sempre ativa, como exemplo; estas entram antes dela.
 */

export interface EmpresaGuardada {
  doc: SignedRegistry;
  chavePublica: string;
  aceitaEm: string;
  /** Adicionada pelo site da empresa (core/dominio.ts): a chave foi achada neste domínio, e é dele que vem a atualização. */
  dominio?: string;
  /** O site passou a publicar outra chave: avisado, nunca trocado sozinho. */
  alerta?: string;
}

export interface EmpresaCarregada {
  nome: string;
  chavePublica: string;
  impressao: string;
  itens: number;
  expiresAt: string;
  /** null quando não vale mais (vencida ou inválida): fica na lista para a pessoa ver e remover. */
  registry: Registry | null;
  motivo?: string;
  dominio?: string;
  alerta?: string;
}

const pareceGuardada = (x: unknown): x is EmpresaGuardada =>
  typeof x === 'object' && x !== null && typeof (x as EmpresaGuardada).chavePublica === 'string' &&
  typeof (x as EmpresaGuardada).doc === 'object' && (x as EmpresaGuardada).doc !== null && typeof (x as EmpresaGuardada).doc.signature === 'string';

const nomeDe = (doc: SignedRegistry) => String(doc.payload?.issuer ?? '').split('(')[0]?.trim() || 'Empresa';
const mesmoNome = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Confere de novo cada configuração guardada: assinatura, validade e conteúdo. */
export async function carregarEmpresas(guardadas: unknown, agora: Date = new Date()): Promise<EmpresaCarregada[]> {
  if (!Array.isArray(guardadas)) return [];
  const saida: EmpresaCarregada[] = [];
  for (const g of guardadas.filter(pareceGuardada)) {
    const base = {
      ...(g.dominio ? { dominio: g.dominio } : {}),
      ...(g.alerta ? { alerta: g.alerta } : {}),
      nome: nomeDe(g.doc),
      chavePublica: g.chavePublica,
      impressao: await impressaoDigital(g.chavePublica).catch(() => '????'),
      itens: Array.isArray(g.doc.payload?.entries) ? g.doc.payload.entries.length : 0,
      expiresAt: String(g.doc.payload?.expiresAt ?? ''),
    };
    const r = await verifySignedRegistry(g.doc, g.chavePublica, agora);
    if (!r.ok) {
      saida.push({ ...base, registry: null, motivo: r.reason === 'registro expirado' ? 'venceu: peça a configuração atual para quem mandou' : `não vale mais (${r.reason})` });
      continue;
    }
    const problemas = problemasDaConfiguracaoRecebida(r.registry);
    saida.push(problemas.length > 0 ? { ...base, registry: null, motivo: problemas.join(' ') } : { ...base, nome: r.registry.nome, registry: r.registry });
  }
  return saida;
}

/** Aceita uma configuração nova. A mesma empresa (mesmo nome) com outra chave substitui a anterior, e isso é avisado. */
export async function adicionarEmpresa(
  lista: EmpresaGuardada[],
  nova: { doc: SignedRegistry; chavePublica: string },
  agora: Date = new Date(),
  dominio?: string,
): Promise<{ lista: EmpresaGuardada[]; nome: string; substituiu?: string } | { erro: string }> {
  const r = await verifySignedRegistry(nova.doc, nova.chavePublica, agora);
  if (!r.ok) {
    return { erro: r.reason === 'registro expirado' ? 'Esta configuração venceu.' : `A assinatura não confere (${r.reason}): alguém mexeu na configuração.` };
  }
  const problemas = problemasDaConfiguracaoRecebida(r.registry);
  if (problemas.length > 0) return { erro: `Configuração recusada: ${problemas.join(' ')}` };
  // "Adicionada pelo domínio" só vale se o domínio está entre os oficiais da própria configuração (a mesma regra da busca).
  if (dominio && r.registry.findDomain(dominio)?.status !== 'active') {
    return { erro: `A configuração não lista ${dominio} como site oficial: ela não pode ser marcada como confirmada por esse domínio.` };
  }
  const anterior = lista.find((e) => e.chavePublica !== nova.chavePublica && mesmoNome(nomeDe(e.doc), r.registry.nome));
  const resto = lista.filter((e) => e.chavePublica !== nova.chavePublica && e !== anterior);
  return {
    lista: [...resto, { doc: nova.doc, chavePublica: nova.chavePublica, aceitaEm: agora.toISOString(), ...(dominio ? { dominio } : {}) }],
    nome: r.registry.nome,
    ...(anterior ? { substituiu: nomeDe(anterior.doc) } : {}),
  };
}

export function removerEmpresa(lista: EmpresaGuardada[], chavePublica: string): EmpresaGuardada[] {
  return lista.filter((e) => e.chavePublica !== chavePublica);
}

/**
 * Quem pode gravar ou remover empresas: só as páginas da própria extensão (popup, tela de importação).
 * Um content script rodando num site chega com a URL do site: recusado, mesmo sendo da extensão.
 */
export function podeAlterarEmpresas(remetente: { id?: string; url?: string }, idDaExtensao: string, baseDaExtensao: string): boolean {
  return remetente.id === idDaExtensao && typeof remetente.url === 'string' && remetente.url.startsWith(baseDaExtensao);
}
