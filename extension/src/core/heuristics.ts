import { MARCAS_CONHECIDAS } from './marcas.ts';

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

const TWO_LEVEL_SUFFIXES = new Set([
  'com.br', 'net.br', 'org.br', 'gov.br', 'edu.br', 'app.br', 'blog.br', 'co.uk', 'com.au',
  // Hospedagem onde cada subdomínio é o site de um dono diferente (estão na Public Suffix List, como "com.br"):
  // "fulano.github.io" é o site do fulano, não do GitHub.
  'github.io', 'netlify.app', 'vercel.app', 'pages.dev', 'web.app', 'firebaseapp.com', 'blogspot.com',
]);

/** Segundo nível genérico de país: "com.br", "gov.br", "co.uk", "com.au"... */
const SEGUNDO_NIVEL_GENERICO = new Set([
  'com', 'net', 'org', 'gov', 'edu', 'co', 'ac', 'mil', 'nom', 'adv', 'eng', 'med', 'ind', 'tv', 'art', 'blog', 'app', 'eco',
  'inf', 'srv', 'tur', 'emp', 'arq', 'jor', 'psi', 'rec', 'tmp', 'etc', 'esp', 'ong', 'leg', 'jus', 'mp', 'def',
]);

/**
 * Sufixo onde cada um registra o próprio site ("com.br", "co.uk", "gov.br"), e não o site de alguém.
 * Marcar um sufixo como oficial tornaria oficial todo site embaixo dele: nenhum registro pode fazer isso.
 */
export function ehSufixoPublico(host: string): boolean {
  const h = host.toLowerCase().replace(/\.$/, '');
  const labels = h.split('.');
  if (labels.length < 2) return true;
  if (TWO_LEVEL_SUFFIXES.has(h)) return true;
  return labels.length === 2 && (labels[1] ?? '').length === 2 && SEGUNDO_NIVEL_GENERICO.has(labels[0] ?? '');
}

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
  's.id', 't.ly', 'bit.do', 'cutt.us', 'abre.ai', 'encurta.net', 'curto.io', 'u.to', 'v.gd', 'shre.ink',
]);
const SUSPICIOUS_TLDS = new Set(['zip', 'mov', 'top', 'xyz', 'click', 'live', 'vip', 'icu', 'rest', 'cam', 'quest', 'cfd', 'sbs', 'buzz', 'monster']);

/** Palavras que golpistas juntam ao nome da marca para o endereço parecer oficial. */
const ISCAS = new Set([
  'suporte', 'support', 'atendimento', 'sac', 'ajuda', 'help', 'central', 'app', 'login', 'entrar', 'acesso', 'auth', 'conta', 'contas',
  'seguro', 'segura', 'secure', 'seguranca', 'oficial', 'official', 'validacao', 'validar', 'verificacao', 'verificar', 'verify',
  'carteira', 'wallet', 'resgate', 'bonus', 'premio', 'airdrop', 'pix', 'saque', 'cadastro', 'recuperacao', 'desbloqueio', 'token',
  'promo', 'invest', 'investimentos', 'online', 'web', 'site', 'br', 'atualizacao', 'atualizar', 'regularizacao', 'regularizar',
  'desbloquear', 'confirmacao', 'confirmar', 'reembolso', 'restituicao',
]);

const semAcento = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '');

/**
 * Nome da marca como PALAVRA inteira do endereço ("suporte-lina.com", "lina-app.com", "l1na-login.com").
 * "carolina-moveis" e "disciplina" não contam: "lina" ali é pedaço de outra palavra.
 */
function brandSignals(host: string, brands: readonly string[]): Signal[] {
  const { registrable, base, subLabels } = splitHost(host);
  const tokens = [...subLabels, base].flatMap((l) => l.split('-')).filter(Boolean);
  for (const brand of brands) {
    const alvo = skeleton(brand);
    if (alvo.length < 3 || !tokens.some((t) => skeleton(t) === alvo)) continue;
    const isca = tokens.find((t) => skeleton(t) !== alvo && ISCAS.has(semAcento(t)));
    if (isca) {
      return [
        {
          id: 'marca-com-isca',
          risk: 'perigo',
          reason: `O endereço junta o nome "${brand}" com "${isca}" para parecer oficial, mas o site real é ${registrable}, que não é da ${brand}.`,
        },
      ];
    }
    return [{ id: 'marca-no-endereco', risk: 'atencao', reason: `O endereço usa o nome "${brand}", mas ${registrable} não está na lista oficial.` }];
  }
  return [];
}

const DESCRICAO_CARACTERE: Record<string, string> = {
  '0': '"0" (zero)', '1': '"1" (número um)', I: '"I" (i maiúsculo)', '|': '"|" (barra)', '!': '"!"', '3': '"3"', '4': '"4"', '5': '"5"', '7': '"7"', '8': '"8"', '@': '"@"', $: '"$"',
};

function descreverCaractere(ch: string): string {
  if (DESCRICAO_CARACTERE[ch]) return DESCRICAO_CARACTERE[ch];
  if (/[^\x00-\x7f]/.test(ch)) return `"${ch}" (letra de outro alfabeto)`;
  return `"${ch}"`;
}

/**
 * Explica a troca visual, para a pessoa aprender a olhar: em "googIe", "I" (i maiúsculo) no lugar de "l".
 * `original` é o endereço como a pessoa colou, com maiúsculas (o navegador as apaga: googIe.com vira googie.com).
 */
export function explicarTroca(original: string, imitado: string): string {
  // "lina-demo" imitado por "lina-dem0": compara pedaço com pedaço.
  if (/[-.]/.test(imitado)) {
    for (const pedaco of imitado.split(/[-.]/).filter(Boolean)) {
      const r = explicarTroca(original, pedaco);
      if (r) return r;
    }
    return '';
  }
  const alvo = skeleton(imitado);
  for (const p of original.split(/[.\-_@]/)) {
    if (!p || skeleton(p) !== alvo || p.toLowerCase() === imitado) continue;
    if ([...p].length !== imitado.length) {
      return /rn/i.test(p) && imitado.includes('m') ? ` Repare: em "${p}", "rn" faz as vezes de "m".` : '';
    }
    const trocas = [...new Set([...p].flatMap((ch, i) => (ch !== imitado[i] ? [`${descreverCaractere(ch)} no lugar de "${imitado[i]}"`] : [])))];
    if (trocas.length > 0) return ` Repare: em "${p}", ${trocas.join(' e ')}.`;
  }
  return '';
}

/**
 * Imitação de marcas conhecidas (Google, Microsoft, bancos, corretoras...): troca visual de letras
 * ("g00gle", "paypa1", "rnicrosoft") ou nome da marca junto de uma isca ("itau-seguranca", "suporte-binance").
 * Sem "uma letra de diferença": "finance" está a uma letra de "binance" e não é golpe.
 */
export function knownBrandSignals(host: string, originalHost: string = host): Signal[] {
  const formas = [host.toLowerCase(), originalHost.toLowerCase()];
  const registrable = splitHost(host).registrable;
  const mostrar = splitHost(originalHost.toLowerCase()).registrable;
  if (MARCAS_CONHECIDAS.some((m) => m.dominios.some((d) => registrable === d))) return []; // o próprio site da marca
  const tokens = [...new Set(formas.flatMap((f) => {
    const { base, subLabels } = splitHost(f);
    return [base, ...[...subLabels, base].flatMap((l) => l.split('-'))].filter(Boolean);
  }))];
  for (const m of MARCAS_CONHECIDAS) {
    const alvo = skeleton(m.imitado);
    if (tokens.some((t) => t !== m.imitado && skeleton(t) === alvo)) {
      return [{
        id: 'imita-marca-conhecida',
        risk: 'perigo',
        reason: `"${mostrar}" imita ${m.nome} (o endereço verdadeiro é ${m.dominios[0]}).${explicarTroca(originalHost, m.imitado)}`,
      }];
    }
    const isca = tokens.find((t) => skeleton(t) !== alvo && ISCAS.has(semAcento(t)));
    if (isca && tokens.some((t) => t === m.imitado)) {
      return [{
        id: 'marca-conhecida-com-isca',
        risk: 'perigo',
        reason: `O endereço junta "${m.nome}" com "${isca}" para parecer oficial, mas o site real é ${mostrar}, que não é ${m.nome}.`,
      }];
    }
  }
  return [];
}

/**
 * Sinais de um endereço que NÃO está no registro. `brands`: nomes da marca (ex.: "Lina"), tirados do registro.
 * `originalHost`: o endereço como a pessoa colou (com maiúsculas e letras de outros alfabetos), para explicar a troca.
 */
export function analyzeUrl(url: URL, officialDomains: readonly string[], brands: readonly string[] = [], originalHost?: string): Signal[] {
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
        reason: `"${registrable}" imita o endereço oficial "${official}".${explicarTroca(originalHost ?? host, o.base)}`,
      });
    } else if (subLabels.some((l) => looksLike(l, o.base) && skeleton(o.base).length >= 5)) {
      signals.push({
        id: 'nome-oficial-no-subdominio',
        risk: 'perigo',
        reason: `O endereço usa o nome "${o.base}" na frente, mas o site real é ${registrable}.`,
      });
    }
  }

  // Nome da marca no endereço: só quando nenhuma imitação mais específica já explicou o golpe,
  // e nunca num site que é o próprio domínio oficial.
  const imitacao = signals.some((s) => ['dominio-oficial-embutido', 'imitacao-de-dominio', 'nome-oficial-no-subdominio'].includes(s.id));
  const mesmoSite = officialDomains.some((o) => splitHost(o).registrable === registrable);
  if (!imitacao && !mesmoSite) signals.push(...brandSignals(host, brands));
  if (!imitacao && !mesmoSite) signals.push(...knownBrandSignals(host, originalHost ?? host));

  return dedupe(signals);
}

// ---------- texto ----------

// A negação vale até o fim da frase ou até um ":" / ";": em "você não é um robô: aperte Win + R" o pedido NÃO está negado.
const NEGATION_BEFORE = /\b(nunca|n[aã]o|jamais|nem)\b[^.!?:;"“”\n]{0,50}$/i;

/** Acha o padrão, mas ignora frases negadas como "nunca peça sua senha". */
function matchesUnnegated(re: RegExp, text: string): boolean {
  const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  for (const m of text.matchAll(global)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 60), m.index);
    if (!NEGATION_BEFORE.test(before)) return true;
  }
  return false;
}

/** Programas de acesso remoto usados em golpes de "suporte" (os legítimos também: o problema é alguém pedir). */
const FERRAMENTAS_REMOTAS = [
  'anydesk', 'team ?viewer', 'rustdesk', 'quick ?support', 'quick ?assist', 'assist[eê]ncia r[aá]pida', 'ultraviewer', 'airdroid',
  'ammyy', 'supremo', 'splashtop', 'screenconnect', 'connectwise', 'logmein', 'zoho assist', 'remote utilities', 'getscreen',
  'hoptodesk', 'dwservice', 'chrome remote desktop', '[aá]rea de trabalho remota', 'acesso remoto',
].join('|');

interface TextRule {
  id: string;
  risk: Risk;
  re: RegExp;
  /** Condições extras: todas precisam aparecer no texto (ex.: taxa E saque E pagamento). */
  also?: RegExp[];
  /** Se aparecer no texto, a regra não vale (ex.: o próprio serviço mandando o código e dizendo "não compartilhe"). */
  exceto?: RegExp;
  reason: string;
}

const TEXT_RULES: TextRule[] = [
  {
    id: 'pede-seed-phrase',
    risk: 'perigo',
    re: /(frase|palavras?)[ -](de )?(recupera[cç][aã]o|semente|seguran[cç]a)|seed ?phrase|chave privada|private key|\b(12|24) palavras/iu,
    reason: 'Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso.',
  },
  {
    // Pedir o código PARA SI ("me passa", "responda com", "informe aqui"): sempre.
    id: 'pede-codigo',
    risk: 'perigo',
    re: /(\bme (passa|passe|manda|mande|envia|envie|informa|informe|fala|diz)|\bnos (envie|informe|passe)|passe para (mim|n[oó]s)|responda com|informe aqui|envie (para|pra) (mim|n[oó]s|este n[uú]mero))[^.!?\n]{0,40}(c[oó]digo|token|senha)/iu,
    reason: 'Pede um código, token ou senha. Isso dá acesso à sua conta.',
  },
  {
    // "Digite/informe o código": o próprio serviço também diz isso ao mandar o código ("não compartilhe", "na tela de entrada").
    id: 'pede-codigo',
    risk: 'perigo',
    re: /(informe|envie|passe|digite|confirme|compartilhe)[^.!?\n]{0,30}(c[oó]digo|token|senha)/iu,
    exceto: /(n[aã]o|nunca) (compartilhe|informe|passe|envie|forne[cç]a)|na tela (de entrada|do app)|no (app|aplicativo)( oficial)?\b|para (ativar|iniciar sess[aã]o|entrar)/iu,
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
    re: /urgente|imediatamente|[uú]ltimas? horas|expira (hoje|em \d)|ser[aá] (bloquead|suspens|cancelad|encerrad)|bloqueio (da|de) (sua )?conta|prazo final|agora mesmo|vagas limitadas|[uú]ltimo aviso|(em|prazo de) (at[eé] )?\d+ ?horas/iu,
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
    // Sempre com uma ordem ("faça um Pix", "pague via Pix", "me envia um pix de R$"): "pagamento via Pix efetuado" e
    // "valide sua chave Pix" são avisos do próprio banco.
    re: /(fa[cç]a|fazer|envie|enviar|me envia|realize|transfira|transferir|mande|mandar|me manda|pague|pagando|consegue|pode)[^.!?\n]{0,25}\bpix\b|\bpix de r\$|para a chave( pix)? \d/iu,
    reason: 'Pede um Pix ou uma transferência.',
  },
  {
    id: 'premio-airdrop',
    risk: 'atencao',
    re: /airdrop|resgat(e|ar) (seu |o |a )?(b[oô]nus|pr[eê]mio|token|recompensa)|voc[eê] (foi sorteado|ganhou)|brinde exclusivo/iu,
    reason: 'Oferece prêmio, bônus ou airdrop, isca comum de golpe.',
  },
  {
    // "Seu saque está liberado, só falta pagar a taxa": precisa da taxa, do dinheiro a liberar E do pedido de pagamento.
    // "O resgate antecipado tem taxa de 2%" e "paguei a taxa do condomínio" não bastam.
    id: 'taxa-para-liberar',
    risk: 'perigo',
    re: /\b(taxas?|impostos?|tarifas?|iof|custas)\b/iu,
    also: [
      /liber|\bsa(que|car)\b|desbloque|resgat|reembols|pr[eê]mio|b[oô]nus|indeniza/iu,
      // Pedido de pagamento dirigido à pessoa ("pague a taxa", "falta pagar o IOF", "faça um Pix"); "melhor usar Pix" não conta.
      /\bpague\b|\bpagar (a|o|as|os|uma|um)\b|\bpagamento d[aoe]s?\b|\bquit(e|ar)\b|\bfa[cç]a (um|o) pix\b|\bvia pix\b|\bno boleto\b|\bdeposite\b|\btransfira\b|\benvie\b|\brecolh(a|er)\b/iu,
    ],
    reason: 'Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você receber o seu dinheiro.',
  },
  {
    id: 'acesso-remoto',
    risk: 'perigo',
    re: new RegExp(`\\b(instal(e|ar|a)|baix(e|ar)|abr(a|ir)|us(e|ar)|liber(e|ar)|ativ(e|ar))\\b[^.!?\\n]{0,30}\\b(${FERRAMENTAS_REMOTAS})\\b|\\bcompartilh(e|ar)\\b[^.!?\\n]{0,15}\\b(sua|a) tela\\b`, 'iu'),
    reason: 'Pede para instalar um programa de acesso remoto ou mostrar a tela. Assim o golpista controla o seu celular ou computador.',
  },
  {
    id: 'devolve-o-dobro',
    risk: 'perigo',
    // "Envie X e receba o dobro / 200 USDT" ou "Ganhe 2x seu USDT! Envie...". Só verbos no imperativo:
    // "mandei e recebi R$ 200" e "ganhei o dobro de pontos" são conversa, não pedido.
    re: /\b(envie|enviar|mande|mandar|transfira|transferir|deposite|depositar)\b[^!?\n]{0,120}\b(receba|receber[aá]?|ganhe|ganhar[aá]?|devolvemos|devolveremos|devolvo|retorna|volta)\b[^!?\n]{0,40}(o dobro|em dobro|o triplo|\b[2-9] ?x\b|\d[\d.,]* ?(usdt|usdc|eth|btc|bnb|sol|reais)\b|r\$ ?\d)|\b(ganhe|receba)\b (o dobro|em dobro|o triplo|[2-9] ?x (seu|sua|mais)\b)(?=[\s\S]*\b(envie|mande|transfira|deposite)\b)/iu,
    reason: 'Promete devolver o dobro do que você enviar. Esse é um golpe clássico: o dinheiro nunca volta.',
  },
  {
    // Falso captcha / falso suporte ("ClickFix"): a pessoa mesma roda o programa que rouba senhas e carteiras.
    // "Abri o PowerShell e rodei o backup" é conversa: precisa da ordem (aperte, cole, copie, execute...).
    id: 'comando-colado',
    risk: 'perigo',
    re: /\b(aperte|pressione|tecle|segure)\b[^.!?\n]{0,15}\b(win(dows)?|⊞) ?\+ ?r\b|\b(cole|copie|execute|rode|digite)\b[^.!?\n]{0,40}\b(powershell|cmd|prompt de comando|terminal|executar)\b|\b(cole|copie|execute|rode)\b[^.!?\n]{0,30}\b(este|esse|o) (comando|script)\b|\bcurl\b[^\n]{0,120}\|\s*(ba|z)?sh\b|\b(mshta|iex|invoke-expression|downloadstring)\b/iu,
    reason: 'Pede para colar ou rodar um comando no seu computador. É o golpe do "falso captcha" ou "falso suporte": o comando instala um programa que rouba senhas e carteiras.',
  },

  // ---------- padrões que a validação cega mostrou (validacao/README.md) ----------
  {
    id: 'falsa-central',
    risk: 'perigo',
    re: /\b(caso|se)\s+(voc[eê]\s+)?(n[aã]o\s+(reconhe[cç]a|reconhece|tenha\s+(efetuado|feito|realizado|autorizado)|fez|foi\s+voc[eê])|desconhe[cç]a)[^.!?\n]{0,80}(ligue|ligar|contate|entre em contato|telefone|aguarde para falar|fale com|chame)/iu,
    reason: 'Manda você ligar ou falar com uma "central" da própria mensagem se não reconhecer uma compra ou um acesso: é o golpe da falsa central. Ligue para o número atrás do seu cartão ou use o app oficial.',
  },
  {
    id: 'numero-novo',
    risk: 'atencao',
    re: /troquei de (n[uú]mero|celular|chip|whats|zap)|(esse|este) [eé] (o )?meu (n[uú]mero|whats|zap|celular) novo|meu (n[uú]mero|celular|whats) novo|n[uú]mero (antigo|velho|outro) (deu|est[aá]) (problema|bloqueado|com defeito)/iu,
    reason: 'Diz que trocou de número. Antes de qualquer pedido, ligue para o número antigo ou confirme por outro canal: é assim que começa o golpe do falso parente.',
  },
  {
    id: 'pendencia-com-pedido',
    risk: 'atencao',
    re: /\b(acesse|clique|toque|regularize|atualize|verifique|confirme|consulte|resgate|pague|efetue|baixe)\b/iu,
    also: [/pend[eê]ncia|irregularidade|diverg[eê]ncia|malha fiscal|d[ií]vida ativa|bloquead|bloqueio|suspens|restri[cç][aã]o|negativa[cç][aã]o|\bspc\b|serasa|fatura (em aberto|vencida|atrasada)|em atraso|pontos[^.!?\n]{0,25}expir|expiram em breve|encomenda[^.!?\n]{0,20}(retida|parada|taxada)|entrega[^.!?\n]{0,30}(suspensa|n[aã]o realizada)|dados de pagamento|atividade incomum|acesso (suspeito|incomum)|regulariza/iu],
    exceto: /(n[aã]o|nunca) (pede|pedimos|solicita|solicitamos|envia|enviamos) (senha|pagamento|link)|\b(pelo|no|o|nosso) (app|aplicativo)( oficial)?\b/iu,
    reason: 'Fala de pendência, bloqueio, fatura ou prazo e manda você clicar, pagar ou atualizar dados por aqui. Empresas e órgãos sérios mostram isso no app ou no site oficial: entre por lá, não pela mensagem.',
  },
  {
    // "Confirme sua conta para não perder o acesso": o phishing de conta clássico. O link costuma vir num botão
    // ("[Confirmar minha conta]"), que some quando a pessoa copia só o texto; por isso não depende de ver o endereço.
    id: 'confirme-ou-perde-acesso',
    risk: 'perigo',
    re: /\b(confirm|verifi|valid|atualiz|reativ)\w*\b[^.!?\n]{0,30}\b(sua |seus |a sua |os seus )?(identidade|conta|cadastro|dados|caixa de (correio|e-?mail))/iu,
    also: [
      /(manter|continuar|perder|evitar|interrup|desativ|suspens|bloquei|bloqueio|encerr|cancel)\w*[^.!?\n]{0,40}(acesso|conta|caixa|servi[cç]o|recebendo)|(acesso|conta|caixa de correio)[^.!?\n]{0,30}(ser[aá]|vai ser) (desativad|suspens|bloquead|encerrad|cancelad)/iu,
      /clic|link|bot[aã]o|aqui|abaixo/iu,
    ],
    exceto: /\b(pelo|no|o|nosso|do) (app|aplicativo)( oficial)?\b|se (foi|n[aã]o foi) voc[eê]|sim, sou eu/iu,
    reason: 'Ameaça cortar o seu acesso e pede para confirmar a conta ou os dados por um link da mensagem. É o formato do roubo de senha: confirme pelo app ou pelo site que você já usa, nunca pelo botão do e-mail.',
  },
  {
    // "Descubra se tem dinheiro para receber: basta o seu CPF". O CPF é a isca para o golpe seguinte.
    id: 'dinheiro-pelo-cpf',
    risk: 'atencao',
    re: /\bcpf\b/iu,
    also: [
      /dinheiro|valores?|indeniza|restitui|receber|direito a|medidas cab[ií]veis/iu,
      /consult|verifi|descubr|saiba se|informe|digite|basta|apenas/iu,
    ],
    exceto: /nota fiscal|\b(pelo|no|o|nosso|do) (app|aplicativo)( oficial)?\b|gov\.br\/|bcb\.gov\.br/iu,
    reason: 'Promete dinheiro ou indenização e pede só o seu CPF para "consultar". É a isca de golpes que depois cobram uma taxa ou usam os seus dados. Valores a receber de verdade se consultam no site oficial (gov.br, Banco Central).',
  },
  {
    id: 'deposito-para-liberar',
    risk: 'perigo',
    re: /(liberar|desbloquear|ativar|receber)[^.!?\n]{0,50}(saques?|conta|saldo|valor|pagamento|recebimento|pr[eê]mio)/iu,
    also: [/dep[oó]sito|depositar|deposite|efetuar previamente|pagamento antecipado/iu],
    reason: 'Pede um depósito para liberar saque, saldo ou pagamento. Ninguém sério cobra para você receber o seu dinheiro.',
  },
  {
    id: 'alarme-de-virus',
    risk: 'perigo',
    re: /(seu|sua|o seu) (celular|computador|aparelho|telefone|pc|notebook)[^.!?\n]{0,20}(est[aá] com|infectad|tem)[^.!?\n]{0,15}v[ií]rus|\b\d+ v[ií]rus\b/iu,
    also: [/clique|toque|baixe|instale|proteg|limp/iu],
    reason: 'Diz que o seu aparelho está com vírus e manda tocar ou instalar algo: é um alarme falso para você instalar um programa malicioso.',
  },
  {
    id: 'tarefa-paga',
    risk: 'atencao',
    re: /(ganh(e|ar|os)|renda extra|pagamentos? di[aá]rios?|por dia)[^.!?\n]{0,80}(tarefas?|curtir|curtidas|avalia[cç][oõ]es|meio per[ií]odo|trabalho remoto|home ?office)|(tarefas?|curtidas|meio per[ií]odo)[^.!?\n]{0,80}(ganh|pagament|por dia|di[aá]ri)/iu,
    reason: 'Oferece dinheiro fácil por tarefas simples ou meio período: é o golpe da tarefa paga, que depois cobra para você "sacar".',
  },
  {
    id: 'grupo-de-investimento',
    risk: 'atencao',
    re: /(grupo|comunidade|sala|canal)\s+(exclusiv|vip|de sinais|de investimentos?)|opera[cç][oõ]es exclusivas|retornos? (elevados|altos)|convidad[oa] para (o |entrar n[oa] )?grupo/iu,
    reason: 'Convida para um grupo "exclusivo" de investimentos: golpistas usam nomes de corretoras conhecidas para isso.',
  },
  {
    id: 'convite-para-investir',
    risk: 'atencao',
    re: /invista (apenas |s[oó] |somente )?(r\$|us\$|\$)\s?\d+/iu,
    reason: 'Convida a investir um valor pequeno "hoje": é a isca dos falsos anúncios de investimento.',
  },
  {
    id: 'beneficio-a-receber',
    risk: 'atencao',
    re: /aux[ií]lio|benef[ií]cio|indeniza[cç][aã]o|valores? a receber|dinheiro esquecido|tem direito (a|ao|de)/iu,
    also: [/consult|acess|descubr|saiba se|verifique|resgat|solicit/iu],
    exceto: /(n[aã]o|nunca) (pede|pedimos|solicita|solicitamos) (senha|pagamento)/iu,
    reason: 'Promete benefício, indenização ou dinheiro a receber e manda consultar por aqui: confira só no site ou app oficial do órgão.',
  },
  {
    id: 'heranca',
    risk: 'atencao',
    re: /heran[cç]a|fortuna (esquecida|parada|bloqueada)/iu,
    also: [/acess|resgat|senha|login|ajuda/iu],
    reason: 'Fala de herança ou fortuna para resgatar: é um golpe antigo, agora com criptomoedas.',
  },
  {
    id: 'boleto-anexo',
    risk: 'atencao',
    re: /boleto (que )?(anexamos|anexado|em anexo|segue anexo)|(anexamos|segue|em anexo)[^.!?\n]{0,20}boleto/iu,
    reason: 'Manda pagar um boleto anexado à mensagem. Confira o boleto no app ou site oficial antes de pagar: boleto falso é golpe comum.',
  },
];

// ---------- engenharia social com jargão técnico ----------
// A raiz do golpe não é a palavra: é a estrutura PRETEXTO + PEDIDO.
// O pretexto (Microsoft, pentest, TPRM, Banco Central, "carteira dessincronizada") dá autoridade;
// o pedido (acesso, credencial, dinheiro, assinatura, comando) é o golpe. Jargão sozinho é informação.

interface Pretexto {
  id: string;
  re: RegExp;
  /** Por que esse pretexto é desculpa: o que a pessoa precisa aprender. */
  porque: string;
}

const PRETEXTOS: Pretexto[] = [
  {
    id: 'pretexto-suporte',
    re: /\b(suporte|central|equipe|t[eé]cnico|seguran[cç]a)( t[eé]cnico)?( da| de| do)? (microsoft|windows|apple|icloud|google|android|samsung)\b|\b(microsoft|windows|apple|google) (support|suporte|detectou|identificou|bloqueou|informa)\b|\b(v[ií]rus|malware|trojan|ransomware|spyware)\b|\b(infectad[oa]|hackead[oa]|invadid[oa]|clonad[oa])\b|\bacesso (suspeito|n[aã]o autorizado)\b|\blicen[cç]a\b[^.!?\n]{0,20}\b(expir|venc)|\b(windows|office)\b[^.!?\n]{0,15}\b(expirou|vencid|expirad)/iu,
    porque: 'Microsoft, Apple, Google, bancos e operadoras não avisam de vírus, invasão ou clonagem por mensagem pedindo para você agir. Na dúvida, abra você mesmo o app ou o site oficial.',
  },
  {
    id: 'pretexto-seguranca',
    re: /\b(pentest|pen test|teste de (intrus[aã]o|invas[aã]o|penetra[cç][aã]o)|red team|auditoria( de seguran[cç]a| de compliance| externa)?|tprm|due diligence|risco de terceiros|compliance|iso ?27001|soc ?2|lgpd|pci( dss)?|kyc|aml|pld|lavagem de dinheiro|ciberseguran[cç]a|seguran[cç]a da informa[cç][aã]o|equipe de seguran[cç]a|time de seguran[cç]a)\b/iu,
    porque: 'Pentest, auditoria, KYC e avaliação de fornecedores (TPRM) são feitos entre empresas, por contrato. Ninguém de verdade pede a um cliente acesso, códigos, chaves ou dinheiro por mensagem para isso.',
  },
  {
    id: 'pretexto-autoridade',
    re: /\b(banco central|bacen|coaf|cvm|receita federal|pol[ií]cia federal|minist[eé]rio p[uú]blico|ordem judicial|bloqueio judicial|intima[cç][aã]o|processo judicial|mandado|interpol)\b/iu,
    porque: 'Banco Central, CVM, COAF, Receita e Justiça não cobram, não pedem códigos e não pedem acesso por mensagem. Intimação de verdade chega por canal oficial e você confere no site do órgão.',
  },
  {
    id: 'pretexto-cripto',
    re: /\b(dessincroniz\w*|sincroniz\w* (a |sua )?(carteira|wallet)|valida[cç][aã]o (de |da |do )?(n[oó]|carteira|wallet|endere[cç]o)|migra[cç][aã]o (do|de|dos|da) (contrato|token|tokens|ativos?|rede)|retifica[cç][aã]o|whitelist|smart contract|contrato inteligente|taxa de (gas|g[aá]s|rede|desbloqueio)|gas fee|liquidez (bloqueada|travada)|staking (bloqueado|travado)|n[oó] validador|nova blockchain|carteira (bloqueada|travada|corrompida))(?!\p{L})/iu, // \b não entende acento: "nó" precisa deste fim
    porque: 'Carteira não "dessincroniza", contrato não "migra" com a sua assinatura e não existe "validação de carteira": são termos técnicos usados para fazer você assinar ou entregar o que não deve.',
  },
];

interface Pedido {
  oQue: string;
  re: RegExp;
}

/** O que o golpe quer. Verbos no imperativo ou de obrigação: "vou transferir para o Tesouro" não é pedido. */
const PEDIDOS: Pedido[] = [
  {
    oQue: 'acesso ao seu aparelho',
    re: new RegExp(`\\b(${FERRAMENTAS_REMOTAS})\\b|\\bcompartilh(e|ar)\\b[^.!?\\n]{0,15}\\b(sua|a) tela\\b|\\b(instal(e|ar)|baix(e|ar))\\b[^.!?\\n]{0,20}\\b(apk|extens[aã]o|certificado|m[oó]dulo|plugin|programa|antiv[ií]rus)\\b|\\b(instal(e|ar)|baix(e|ar))\\b[^.!?\\n]{0,20}\\b(app|aplicativo)\\b[^.!?\\n]{0,25}\\b(link|de seguran[cç]a|de limpeza|de prote[cç][aã]o|abaixo|anexo|que (eu|vou|te) (mand|envi))`, 'iu'),
  },
  {
    oQue: 'uma chave ou senha',
    re: /\b(informe|envie|passe|digite|confirme|compartilhe|forne[cç]a|exporte|me (mande|passa|envia)|nos (envie|informe))\b[^.!?\n]{0,40}\b(c[oó]digo|token|senha|2fa|frase|chave|api ?key|keystore|seed|credenciais|login)\b/iu,
  },
  {
    oQue: 'dinheiro',
    // "Vou pagar o conserto" é conversa; "pague", "regularize pagando", "é necessário pagar" são ordens.
    re: /\bpague\b|\bpagando\b|\b(precisa|necess[aá]rio|deve|falta|tem que|tera que|terá que) pagar\b|\bfa[cç]a (um|o) pix\b|\bvia pix\b|\btransfira\b|\bdeposite\b|\bno boleto\b|\bquite\b|\brecolha\b/iu,
  },
  {
    oQue: 'uma assinatura na sua carteira',
    re: /\b(assine|aprove|autorize|confirme|conecte)\b[^.!?\n]{0,30}\b(transa[cç][aã]o|contrato|permiss[aã]o|carteira|wallet|assinatura)\b/iu,
  },
  {
    oQue: 'um comando no seu computador',
    re: /\b(win(dows)?|⊞) ?\+ ?r\b|\b(cole|copie|execute|rode|digite)\b[^.!?\n]{0,40}\b(comando|script|powershell|terminal|cmd)\b/iu,
  },
];

function primeiroNaoNegado(re: RegExp, text: string): RegExpMatchArray | undefined {
  const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  for (const m of text.matchAll(global)) {
    const before = text.slice(Math.max(0, (m.index ?? 0) - 60), m.index);
    if (!NEGATION_BEFORE.test(before)) return m;
  }
  return undefined;
}

/** Pretexto técnico ou de autoridade junto de um pedido: perigo, citando o termo e explicando por que é desculpa. */
export function analyzePretexts(text: string): Signal[] {
  const pedido = PEDIDOS.find((p) => primeiroNaoNegado(p.re, text));
  if (!pedido) return [];
  const signals: Signal[] = [];
  for (const p of PRETEXTOS) {
    const m = text.match(p.re);
    if (!m) continue;
    signals.push({ id: p.id, risk: 'perigo', reason: `Usa "${m[0].trim()}" como desculpa para pedir ${pedido.oQue}. ${p.porque}` });
  }
  return signals;
}

export function analyzeText(text: string): Signal[] {
  // O pretexto vem primeiro: é o motivo que melhor explica o golpe ("usa 'pentest' como desculpa para...").
  const signals: Signal[] = analyzePretexts(text);
  for (const rule of TEXT_RULES) {
    if (signals.some((s) => s.id === rule.id)) continue;
    if (rule.exceto?.test(text)) continue;
    if (matchesUnnegated(rule.re, text) && (rule.also ?? []).every((re) => re.test(text))) {
      signals.push({ id: rule.id, risk: rule.risk, reason: rule.reason });
    }
  }
  const ids = new Set(signals.map((s) => s.id));
  // Falso parente: trocou de número E já pede dinheiro.
  if (ids.has('numero-novo') && (ids.has('pede-pix') || /dinheiro|transfer[eê]ncia|pagar (uma )?conta|empr[eé]st|me ajuda com|r\$ ?\d/iu.test(text))) {
    signals.push({
      id: 'falso-parente',
      risk: 'perigo',
      reason: 'Diz que trocou de número e já pede dinheiro: é o golpe do falso parente. Ligue para o número antigo da pessoa antes de qualquer coisa.',
    });
  }
  if (ids.has('urgencia') && (ids.has('pede-pix') || ids.has('pede-codigo') || ids.has('lucro-garantido') || ids.has('pendencia-com-pedido'))) {
    signals.push({
      id: 'pressao-mais-pedido',
      risk: 'perigo',
      reason: 'Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe.',
    });
  }
  return signals;
}

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * A mensagem FALA EM NOME da marca ("Lina:", "Suporte Lina", "sou da Lina", "a Lina mudou...")?
 * Citar a marca ("viu que a Lina lançou o app?") não conta.
 */
export function speaksAsBrand(text: string, brands: readonly string[]): boolean {
  return brands.some((brand) => {
    const b = escapar(brand);
    const padroes = [
      `(^|[\\n.!?]\\s*)${b}\\s*[:\\-–—]`,
      `\\b${b} (informa|comunica|avisa|alerta)\\b`,
      `\\b(equipe|suporte|gerente|assessora?|atendimento|atendente|central|time|setor|departamento|financeiro|seguran[cç]a|compliance|analista|consultora?)( de| da| do)? ${b}\\b`,
      `\\b(sou|somos|aqui [eé]|falo|falamos)( [\\p{L}]+){0,3} (da|do|de|na|no) ${b}\\b`,
      `\\b(a|o|da|do) ${b} (mudou|trocou|transferiu|atualizou|liberou|bloqueou|suspendeu|encerrou)\\b`,
    ];
    return padroes.some((p) => new RegExp(p, 'iu').test(text));
  });
}

function dedupe(signals: Signal[]): Signal[] {
  const seen = new Set<string>();
  return signals.filter((s) => (seen.has(s.id) ? false : (seen.add(s.id), true)));
}
