import { analyzeUrl, skeleton, splitHost, type Signal } from './heuristics.ts';
import { CARGOS, MARCAS_CONHECIDAS, PALAVRAS_INSTITUCIONAIS, WEBMAIL_GRATUITO } from './marcas.ts';
import type { EmailAddress } from './normalize.ts';

/**
 * Verificação de e-mail (camada 2): quem o e-mail DIZ ser contra de onde ele VEM.
 * - remetente: domínio imitando a Lina ou uma marca conhecida ("googIe.com"), webmail gratuito fingindo ser empresa,
 *   nome de exibição de uma marca com o endereço de outra;
 * - e-mail colado inteiro: responder-para em outro domínio e o resultado do DMARC, quando a pessoa cola o "Mostrar original".
 * O endereço do remetente pode ser falsificado: domínio oficial nunca vira "pode seguir". Só o DMARC do servidor que
 * recebeu o e-mail prova o remetente, e mesmo um "pass" nunca baixa o risco do conteúdo.
 */

export interface ContextoMarca {
  officialDomains: readonly string[];
  /** Nome da marca, do registro assinado (ex.: "Lina"). */
  brands: readonly string[];
}

/** Domínio como o DNS o vê: minúsculas e punycode ("gооgle.com" cirílico → "xn--ggle-55da.com"). */
export function dominioAscii(domain: string): string | null {
  try {
    return new URL(`http://${domain}`).hostname;
  } catch {
    return null;
  }
}

export function registravel(domain: string): string {
  return splitHost(dominioAscii(domain) ?? domain.toLowerCase()).registrable;
}

const semAcento = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');
/** "suporte.lina2026" → ["suporte", "lina"]; "Lina Suporte" → ["lina", "suporte"]. */
const palavras = (s: string | undefined) => (s ?? '').split(/[^\p{L}]+/u).filter(Boolean).map((p) => p.toLowerCase());

interface Alegacao {
  nome: string;
  /** Domínios verdadeiros de quem o e-mail diz ser. */
  dominios: readonly string[];
  /** Onde a marca apareceu: no nome mostrado ou no próprio endereço. */
  onde: 'nome' | 'endereco';
}

/** Quem o e-mail diz ser: a Lina ou uma marca conhecida, pelo nome de exibição ou pelo endereço. */
function quemDizSer(email: EmailAddress, ctx: ContextoMarca): Alegacao | null {
  const noNome = palavras(email.display);
  const noEndereco = palavras(email.local);
  // Diz ser a marca só se o nome é a marca + palavras institucionais ("Lina Atendimento", "suporte.lina").
  // "Lina Souza" e "ana.paula.lina" são pessoas que se chamam Lina.
  const dizSer = (lista: string[], sk: string) =>
    lista.some((p) => skeleton(p) === sk) && lista.every((p) => skeleton(p) === sk || PALAVRAS_INSTITUCIONAIS.has(semAcento(p)));
  const achou = (alvo: string) => {
    const sk = skeleton(alvo);
    if (dizSer(noNome, sk)) return 'nome' as const;
    if (dizSer(noEndereco, sk)) return 'endereco' as const;
    return null;
  };
  for (const brand of ctx.brands) {
    const onde = achou(brand);
    if (onde) return { nome: brand, dominios: ctx.officialDomains, onde };
  }
  for (const m of MARCAS_CONHECIDAS) {
    const onde = achou(m.imitado);
    if (onde) return { nome: m.nome, dominios: m.dominios, onde };
  }
  return null;
}

const SO_PARA_LINK = new Set(['sem-https', 'url-com-arroba', 'encurtador']);

/** Sinais de um endereço de e-mail que NÃO é do registro (ou que é, mas com nome de exibição de outra marca). */
export function analyzeEmailAddress(email: EmailAddress, ctx: ContextoMarca): Signal[] {
  const ascii = dominioAscii(email.domain);
  if (!ascii) return [{ id: 'email-invalido', risk: 'atencao', reason: 'O domínio deste e-mail não é válido.' }];
  const reg = splitHost(ascii).registrable;
  const signals: Signal[] = [];

  // 1. O domínio: os mesmos sinais de um link (imitação da Lina ou de marca conhecida, nome + isca...).
  signals.push(...analyzeUrl(new URL(`https://${ascii}`), ctx.officialDomains, ctx.brands, email.domain).filter((s) => !SO_PARA_LINK.has(s.id)));

  // 2. Quem ele diz ser contra de onde ele vem.
  const alegacao = quemDizSer(email, ctx);
  const ehDela = (a: Alegacao) => a.dominios.some((d) => registravel(d) === reg);
  if (WEBMAIL_GRATUITO.has(reg)) {
    if (alegacao && !ehDela(alegacao)) {
      signals.push({
        id: 'webmail-fingindo-empresa',
        risk: 'perigo',
        reason: `Diz ser ${alegacao.nome}, mas escreve de um e-mail gratuito (@${reg}), que qualquer pessoa cria em minutos. ${alegacao.nome} escreve do próprio domínio.`,
      });
    } else if (!alegacao) {
      const cargo = [...palavras(email.display), ...palavras(email.local)].find((p) => CARGOS.has(p) || CARGOS.has(semAcento(p)));
      if (cargo) {
        signals.push({
          id: 'webmail-com-cargo',
          risk: 'atencao',
          reason: `Usa um cargo ("${cargo}") num e-mail gratuito (@${reg}). Pequenas empresas fazem isso, mas golpistas também: confirme por outro canal antes de pagar ou passar dados.`,
        });
      }
    }
  } else if (alegacao && !ehDela(alegacao)) {
    signals.push({
      id: 'nome-de-exibicao-falso',
      risk: 'perigo',
      reason:
        alegacao.onde === 'nome'
          ? `O nome mostrado ("${email.display}") diz ser ${alegacao.nome}, mas o endereço real é @${reg}, que não é de ${alegacao.nome}.`
          : `O endereço usa o nome "${alegacao.nome}", mas é de @${reg}, que não é de ${alegacao.nome}.`,
    });
  }

  const seen = new Set<string>();
  return signals.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}

// ---------- e-mail colado inteiro ----------

/** Cabeçalhos dobrados em várias linhas viram uma linha só (RFC 5322). */
const desdobrar = (text: string) => text.replace(/\r?\n[ \t]+/g, ' ');

export interface CabecalhosEmail {
  from?: string;
  replyTo?: string;
}

/** "De:/From:" e "Responder para:/Reply-To:" de um e-mail colado (em português ou em inglês). */
export function emailHeaders(text: string): CabecalhosEmail {
  const t = desdobrar(text);
  const ler = (nomes: string) => new RegExp(`^(?:${nomes})[ \\t]*:[ \\t]*(.+)$`, 'im').exec(t)?.[1]?.trim();
  const out: CabecalhosEmail = {};
  const from = ler('De|From|Remetente');
  const replyTo = ler('Responder para|Responder a|Reply-To');
  if (from) out.from = from;
  if (replyTo) out.replyTo = replyTo;
  return out;
}

const CABECALHO_TECNICO =
  /^(Authentication-Results|ARC-[\w-]+|Received|Received-SPF|DKIM-Signature|X-[\w-]+|Return-Path|Message-ID|Delivered-To|MIME-Version|Content-[\w-]+|List-[\w-]+|Feedback-ID|In-Reply-To|References|Precedence|Auto-Submitted|SPF|DKIM|DMARC|ID da mensagem|Message ID|Criado em|Created at)[ \t]*:/i;

/** Tira as linhas técnicas do "Mostrar original" (servidores, assinaturas): elas servem para o DMARC, não são links da mensagem. */
export function semCabecalhosTecnicos(text: string): string {
  return desdobrar(text)
    .split(/\r?\n/)
    .filter((linha) => !CABECALHO_TECNICO.test(linha))
    .join('\n');
}

export interface EmailAuth {
  dmarc?: string;
  spf?: string;
  dkim?: string;
  /** Domínio que o DMARC conferiu (header.from). */
  headerFrom?: string;
}

/**
 * Resultado da verificação do servidor (SPF, DKIM, DMARC), do "Mostrar original".
 * Só vale o PRIMEIRO Authentication-Results: é o do servidor que recebeu o e-mail. Os de baixo vieram com
 * a mensagem e podem ser forjados pelo golpista. Sem esse cabeçalho, lê o resumo do Gmail ("DMARC: 'PASS'").
 */
export function analyzeEmailAuth(text: string): EmailAuth {
  const t = desdobrar(text);
  const out: EmailAuth = {};
  const ar = /^Authentication-Results:[ \t]*(.*)$/im.exec(t)?.[1];
  if (ar) {
    const ler = (k: string) => new RegExp(`\\b${k}=([a-z]+)`, 'i').exec(ar)?.[1]?.toLowerCase();
    const dmarc = ler('dmarc');
    const spf = ler('spf');
    const dkim = ler('dkim');
    const headerFrom = /\bheader\.from=([^\s;]+)/i.exec(ar)?.[1]?.toLowerCase();
    if (dmarc) out.dmarc = dmarc;
    if (spf) out.spf = spf;
    if (dkim) out.dkim = dkim;
    if (headerFrom) out.headerFrom = headerFrom;
    return out;
  }
  const resumo = (k: string) => new RegExp(`^${k}:\\s*'?(pass|fail|softfail|neutral|none)\\b`, 'im').exec(t)?.[1]?.toLowerCase();
  const dmarc = resumo('DMARC');
  const spf = resumo('SPF') ?? /^Received-SPF:[ \t]*([a-z]+)/im.exec(t)?.[1]?.toLowerCase();
  const dkim = resumo('DKIM');
  if (dmarc) out.dmarc = dmarc;
  if (spf) out.spf = spf;
  if (dkim) out.dkim = dkim;
  return out;
}
