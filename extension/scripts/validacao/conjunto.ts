/**
 * Conjunto de teste CEGO: mensagens reais coletadas por quem não viu as regras (validacao/README.md).
 * Aqui fica só a parte pura: ler o JSONL, rearmar os links "desarmados" e resumir o resultado.
 */
import type { Risk } from '../../src/core/heuristics.ts';

export interface ItemCego {
  id: string;
  tipo: 'golpe' | 'legitima';
  canal: string;
  categoria: string;
  marca_imitada: string;
  remetente: string;
  texto: string;
  literal: boolean;
  fonte: string;
  fonte_titulo: string;
  data_fonte: string;
}

export interface Leitura {
  itens: ItemCego[];
  /** Linhas que não puderam ser lidas, com o motivo: aparecem no relatório (nada some em silêncio). */
  problemas: { linha: number; motivo: string }[];
}

const texto = (x: unknown) => (typeof x === 'string' ? x : '');

/** Lê o JSONL. Aceita o bloco colado com as cercas ``` e linhas em branco. */
export function lerConjunto(conteudo: string): Leitura {
  const itens: ItemCego[] = [];
  const problemas: Leitura['problemas'] = [];
  const ids = new Set<string>();
  conteudo.split(/\r?\n/).forEach((bruta, i) => {
    const linha = bruta.trim();
    if (!linha || linha.startsWith('```')) return;
    let obj: Record<string, unknown>;
    try {
      obj = JSON.parse(linha) as Record<string, unknown>;
    } catch {
      problemas.push({ linha: i + 1, motivo: 'JSON inválido' });
      return;
    }
    const id = texto(obj.id);
    const tipo = obj.tipo;
    if (!id) return void problemas.push({ linha: i + 1, motivo: 'sem id' });
    if (ids.has(id)) return void problemas.push({ linha: i + 1, motivo: `id repetido (${id})` });
    if (tipo !== 'golpe' && tipo !== 'legitima') return void problemas.push({ linha: i + 1, motivo: `${id}: tipo deve ser "golpe" ou "legitima"` });
    if (!texto(obj.texto).trim()) return void problemas.push({ linha: i + 1, motivo: `${id}: texto vazio` });
    if (!/^https?:\/\//.test(texto(obj.fonte))) problemas.push({ linha: i + 1, motivo: `${id}: sem URL de fonte (item mantido, mas conferir)` });
    ids.add(id);
    itens.push({
      id,
      tipo,
      canal: texto(obj.canal) || 'outro',
      categoria: texto(obj.categoria) || 'sem categoria',
      marca_imitada: texto(obj.marca_imitada),
      remetente: texto(obj.remetente),
      texto: texto(obj.texto),
      literal: obj.literal === true,
      fonte: texto(obj.fonte),
      fonte_titulo: texto(obj.fonte_titulo),
      data_fonte: texto(obj.data_fonte),
    });
  });
  return { itens, problemas };
}

/**
 * Desfaz o "desarme" de links e e-mails: hxxps:// → https://, [.] → ., [@] → @ (e variações comuns).
 * O repositório guarda os golpes desarmados (nada clicável); a ferramenta precisa ver o endereço real.
 */
export function rearmar(s: string): string {
  return s
    .replace(/\bhxxp(s?):\/\//gi, 'http$1://')
    .replace(/\bhxxp(s?)\[:\]\/\//gi, 'http$1://')
    .replace(/\s?\[\s?\.\s?\]\s?|\s?\(\s?\.\s?\)\s?|\[dot\]|\(dot\)/gi, '.')
    .replace(/\s?\[\s?@\s?\]\s?|\s?\(\s?@\s?\)\s?|\[at\]|\(at\)/gi, '@');
}

/**
 * O que a ferramenta recebe: a mensagem, como a pessoa colaria. Em e-mail com remetente conhecido,
 * o remetente entra como cabeçalho "De:", que é como o texto chega quando se copia um e-mail.
 */
/**
 * "[LINK]" é o link que a fonte confirmou existir, mas não mostrou. A mensagem real tinha um link desconhecido,
 * então ele entra como um link desconhecido neutro (sem nenhum sinal no nome), e não some.
 */
export const LINK_OMITIDO = 'https://link-omitido-pela-fonte.example/';

export function montarEntrada(item: ItemCego): string {
  // "[LINK]" e as variações dos modelos de mensagem ("[link]", "[Link do WhatsApp]", "[link para pagamento]").
  const corpo = rearmar(item.texto).replace(/\\n/g, '\n').replace(/\[link[^\]\n]{0,40}\]/gi, LINK_OMITIDO);
  const remetente = rearmar(item.remetente).trim();
  if (item.canal === 'email' && remetente.includes('@')) return `De: ${remetente}\n${corpo}`;
  return corpo;
}

export interface Resultado {
  item: ItemCego;
  risco: Risk;
  motivos: string[];
  /** Primeiro motivo, em português, para o relatório. */
  motivo: string;
}

export interface Placar {
  total: number;
  perigo: number;
  atencao: number;
  baixo: number;
}

export function placar(rs: Resultado[]): Placar {
  return {
    total: rs.length,
    perigo: rs.filter((r) => r.risco === 'perigo').length,
    atencao: rs.filter((r) => r.risco === 'atencao').length,
    baixo: rs.filter((r) => r.risco === 'baixo').length,
  };
}

export const pct = (n: number, d: number) => (d === 0 ? '—' : `${((100 * n) / d).toFixed(0)}%`);

/** Agrupa por um campo (categoria, canal...), do grupo maior para o menor. */
export function agrupar(rs: Resultado[], campo: (r: Resultado) => string): [string, Placar][] {
  const grupos = new Map<string, Resultado[]>();
  for (const r of rs) grupos.set(campo(r), [...(grupos.get(campo(r)) ?? []), r]);
  return [...grupos.entries()].map(([k, v]) => [k, placar(v)] as [string, Placar]).sort((a, b) => b[1].total - a[1].total);
}
