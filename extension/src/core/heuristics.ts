/**
 * Camada 2 (parte determinística): sinais de golpe explicáveis.
 * Nenhum sinal daqui torna algo "oficial"; eles só graduam o "não reconhecido".
 */

export type Risk = 'baixo' | 'atencao' | 'perigo';

export interface Signal {
  id: string;
  risk: Risk;
  /** Motivo em português, pronto para mostrar ao investidor. */
  reason: string;
}

const RISK_ORDER: Record<Risk, number> = { baixo: 0, atencao: 1, perigo: 2 };

export function maxRisk(...risks: Risk[]): Risk {
  return risks.reduce<Risk>((a, b) => (RISK_ORDER[b] > RISK_ORDER[a] ? b : a), 'baixo');
}

export function sortSignals(signals: Signal[]): Signal[] {
  return [...signals].sort((a, b) => RISK_ORDER[b.risk] - RISK_ORDER[a.risk]);
}

// ---------- domínios ----------

const TWO_LEVEL_SUFFIXES = new Set(['com.br', 'net.br', 'org.br', 'gov.br', 'edu.br', 'app.br', 'blog.br', 'co.uk', 'com.au']);

/** "app.lina-demo.com.br" → { registrable: "lina-demo.com.br", base: "lina-demo", subLabels: ["app"] } */
export function splitHost(host: string): { registrable: string; base: string; subLabels: string[] } {
  const labels = host.toLowerCase().replace(/\.$/, '').split('.');
  const lastTwo = labels.slice(-2).join('.');
  const size = labels.length >= 3 && TWO_LEVEL_SUFFIXES.has(lastTwo) ? 3 : 2;
  const regLabels = labels.slice(-size);
  return {
    registrable: regLabels.join('.'),
    base: regLabels[0] ?? host,
    subLabels: labels.slice(0, -size),
  };
}

const HOMOGLYPHS: Record<string, string> = {
  '0': 'o', '1': 'l', i: 'l', '!': 'l', '|': 'l', '3': 'e', '4': 'a', '5': 's', '7': 't', '8': 'b', '@': 'a', $: 's',
  // cirílico que parece latino
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'l', 'ј': 'j', 'ѕ': 's',
};

/** Reduz um nome à "forma visual": lina-demo, l1na-dem0 e linademo viram a mesma coisa. */
export function skeleton(s: string): string {
  const base = s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/rn/g, 'm')
    .replace(/vv/g, 'w');
  let out = '';
  for (const ch of base) {
    if (ch === '-' || ch === '_' || ch === '.') continue;
    out += HOMOGLYPHS[ch] ?? ch;
  }
  return out;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur.push(Math.min((prev[j] ?? 0) + 1, (cur[j - 1] ?? 0) + 1, (prev[j - 1] ?? 0) + cost));
    }
    prev = cur;
  }
  return prev[b.length] ?? 0;
}

/** Nome parecido com um oficial? Usado para domínios e perfis. */
export function looksLike(candidate: string, official: string): boolean {
  const c = skeleton(candidate);
  const o = skeleton(official);
  if (!c || !o || c === o) return c === o && c !== '';
  const limit = o.length >= 8 ? 2 : o.length >= 5 ? 1 : 0;
  if (limit > 0 && levenshtein(c, o) <= limit) return true;
  return o.length >= 5 && c.includes(o);
}

const SHORTENERS = new Set([
  'bit.ly', 'tinyurl.com', 'cutt.ly', 'encurtador.com.br', 'rebrand.ly', 'is.gd', 'ow.ly', 't.co', 'shorturl.at', 'tiny.cc', 'rb.gy', 'l1nk.dev',
]);
const SUSPICIOUS_TLDS = new Set(['zip', 'mov', 'top', 'xyz', 'click', 'live', 'vip', 'icu', 'rest', 'cam', 'quest', 'cfd', 'sbs', 'buzz', 'monster']);

/** Sinais de um endereço que NÃO está no registro. */
export function analyzeUrl(url: URL, officialDomains: readonly string[]): Signal[] {
  const signals: Signal[] = [];
  const host = url.hostname.toLowerCase();
  const { registrable, base, subLabels } = splitHost(host);
  const tld = host.split('.').at(-1) ?? '';

  if (url.username || url.password) {
    signals.push({ id: 'url-com-arroba', risk: 'perigo', reason: 'O link usa um "@" para disfarçar o destino real.' });
  }
  if (url.protocol === 'http:') {
    signals.push({ id: 'sem-https', risk: 'atencao', reason: 'O site não usa conexão segura (HTTPS).' });
  }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host) || host.startsWith('[')) {
    signals.push({ id: 'ip-direto', risk: 'atencao', reason: 'O link aponta para um número IP em vez de um nome de site.' });
  }
  if (host.split('.').some((l) => l.startsWith('xn--'))) {
    signals.push({ id: 'punycode', risk: 'atencao', reason: 'O endereço usa letras especiais que podem imitar outras.' });
  }
  if (SHORTENERS.has(host)) {
    signals.push({ id: 'encurtador', risk: 'atencao', reason: 'Link encurtado: ele esconde para onde você vai.' });
  }
  if (SUSPICIOUS_TLDS.has(tld)) {
    signals.push({ id: 'tld-suspeito', risk: 'atencao', reason: `A terminação ".${tld}" é muito usada em golpes.` });
  }

  for (const official of officialDomains) {
    const o = splitHost(official);
    if (registrable === o.registrable) continue; // mesmo site (o registro decide se o subdomínio vale)

    if (host.startsWith(official + '.') || host.includes('.' + official + '.')) {
      signals.push({
        id: 'dominio-oficial-embutido',
        risk: 'perigo',
        reason: `O endereço coloca "${official}" no começo para parecer oficial, mas o site real é ${registrable}.`,
      });
    } else if (looksLike(base, o.base)) {
      signals.push({
        id: 'imitacao-de-dominio',
        risk: 'perigo',
        reason: `"${registrable}" imita o endereço oficial "${official}".`,
      });
    } else if (subLabels.some((l) => looksLike(l, o.base) && skeleton(o.base).length >= 5)) {
      signals.push({
        id: 'nome-oficial-no-subdominio',
        risk: 'perigo',
        reason: `O endereço usa o nome "${o.base}" na frente, mas o site real é ${registrable}.`,
      });
    }
  }

  return dedupe(signals);
}

// ---------- texto ----------

const NEGATION_BEFORE = /\b(nunca|n[aã]o|jamais|nem)\b[^.!?\n]{0,50}$/i;

/** Acha o padrão, mas ignora frases negadas como "nunca peça sua senha". */
function matchesUnnegated(re: RegExp, text: string): boolean {
  const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  for (const m of text.matchAll(global)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 60), m.index);
    if (!NEGATION_BEFORE.test(before)) return true;
  }
  return false;
}

interface TextRule {
  id: string;
  risk: Risk;
  re: RegExp;
  reason: string;
}

const TEXT_RULES: TextRule[] = [
  {
    id: 'pede-seed-phrase',
    risk: 'perigo',
    re: /(frase|palavras?) (de )?(recupera[cç][aã]o|semente|seguran[cç]a)|seed ?phrase|chave privada|private key|\b(12|24) palavras/iu,
    reason: 'Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso.',
  },
  {
    id: 'pede-codigo',
    risk: 'perigo',
    re: /(informe|envie|passe|digite|confirme|compartilhe|me (mande|passa|envia)|nos (envie|informe))[^.!?\n]{0,30}(c[oó]digo|token|senha)/iu,
    reason: 'Pede um código, token ou senha. Isso dá acesso à sua conta.',
  },
  {
    id: 'conectar-carteira',
    risk: 'perigo',
    re: /(conect(e|ar)|valid(e|ar)|sincroniz(e|ar)|verifi(que|car)|desbloque(ie|ar)) (a |sua |seu )?(carteira|wallet)/iu,
    reason: 'Pede para "conectar" ou "validar" a carteira, um golpe comum para roubar permissões.',
  },
  {
    id: 'troca-de-carteira',
    risk: 'atencao',
    re: /(mud(ou|amos|aram|amos de)|troc(ou|amos|aram)) (de |a |o |nossa |nosso |sua |seu )?(carteira|wallet|endere[cç]o (de dep[oó]sito|da carteira)|chave pix)|nova carteira|novo endere[cç]o (de dep[oó]sito|da carteira)/iu,
    reason: 'Diz que a carteira ou o endereço de depósito mudou.',
  },
  {
    id: 'urgencia',
    risk: 'atencao',
    re: /urgente|imediatamente|[uú]ltimas? horas|expira (hoje|em \d)|ser[aá] (bloquead|suspens|cancelad|encerrad)|bloqueio (da|de) (sua )?conta|prazo final|agora mesmo/iu,
    reason: 'Cria urgência para você agir sem pensar.',
  },
  {
    id: 'lucro-garantido',
    risk: 'atencao',
    re: /(rendimento|lucro|retorno|rentabilidade|ganho)s? garantid|sem (nenhum )?risco|dobr(e|ar|a) (o |seu )?(dinheiro|investimento|capital)|\d+ ?% (ao|por) (dia|semana)/iu,
    reason: 'Promete lucro garantido. Investimento real sempre tem risco.',
  },
  {
    id: 'pede-pix',
    risk: 'atencao',
    re: /(fa[cç]a|envie|realize|transfira|mande|pague)[^.!?\n]{0,25}\bpix\b|chave pix/iu,
    reason: 'Pede um Pix ou uma transferência.',
  },
  {
    id: 'premio-airdrop',
    risk: 'atencao',
    re: /airdrop|resgat(e|ar) (seu |o |a )?(b[oô]nus|pr[eê]mio|token|recompensa)|voc[eê] (foi sorteado|ganhou)|brinde exclusivo/iu,
    reason: 'Oferece prêmio, bônus ou airdrop, isca comum de golpe.',
  },
];

export function analyzeText(text: string): Signal[] {
  const signals: Signal[] = [];
  for (const rule of TEXT_RULES) {
    if (matchesUnnegated(rule.re, text)) signals.push({ id: rule.id, risk: rule.risk, reason: rule.reason });
  }
  const ids = new Set(signals.map((s) => s.id));
  if (ids.has('urgencia') && (ids.has('pede-pix') || ids.has('pede-codigo') || ids.has('lucro-garantido'))) {
    signals.push({
      id: 'pressao-mais-pedido',
      risk: 'perigo',
      reason: 'Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe.',
    });
  }
  return signals;
}

function dedupe(signals: Signal[]): Signal[] {
  const seen = new Set<string>();
  return signals.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}
