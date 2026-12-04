import { analyzeText, analyzeUrl, looksLike, maxRisk, sortSignals, speaksAsBrand, type Risk, type Signal } from './heuristics.ts';
import { HOSPEDAGEM_DE_TERCEIROS, MARCAS_CONHECIDAS } from './marcas.ts';
import { analyzeEmailAddress, analyzeEmailAuth, dominioAscii, emailHeaders, registravel, semCabecalhosTecnicos, type ContextoMarca } from './email.ts';
import { classifyInput, extractItems, parseEmailAddress, type EmailAddress, type Input } from './normalize.ts';
import type { Registry, RegistryEntry } from './registry.ts';

export type Status = 'oficial' | 'nao_reconhecido' | 'revogado';

export interface Verdict {
  input: string;
  kind: Input['kind'];
  status: Status;
  risk: Risk;
  /** Título curto do cartão. */
  title: string;
  /** A fala da Lina: o que é e o que fazer, sem assustar. */
  message: string;
  entry?: RegistryEntry;
  signals: Signal[];
  /** Itens encontrados dentro de uma mensagem colada. */
  details?: Verdict[];
  /** De qual empresa é a configuração que deu este veredito ("da Lina" / "do Banco Azul"; "pela Lina" / "pelo Banco Azul"). */
  empresa?: { da: string; pela: string };
}

function fmtDate(iso: string | undefined): string {
  if (!iso) return 'data desconhecida';
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? iso : d.toLocaleDateString('pt-BR', { timeZone: 'UTC' });
}

function base(input: string, kind: Input['kind']): Pick<Verdict, 'input' | 'kind'> {
  return { input, kind };
}

/** Ponto de entrada: o investidor colou algo, devolvemos o veredito. */
export function verify(raw: string, registry: Registry): Verdict {
  return { ...verificarItem(raw, registry), empresa: { da: registry.da(), pela: `pel${registry.a()}` } };
}

function verificarItem(raw: string, registry: Registry): Verdict {
  const input = classifyInput(raw);
  switch (input.kind) {
    case 'url':
      return verifyUrl(raw, input.url, input.host, registry);
    case 'wallet':
      return verifyWallet(raw, input.address, registry);
    case 'message':
      return verifyMessage(raw, input.code, registry);
    case 'profile':
      return verifyProfile(raw, input.network, input.handle, registry);
    case 'email':
      return verifyEmail(raw, input, registry);
    case 'text':
      return verifyText(raw, input.text, registry);
  }
}

function revoked(raw: string, kind: Input['kind'], entry: RegistryEntry, what: string, registry: Registry): Verdict {
  return {
    ...base(raw, kind),
    status: 'revogado',
    risk: 'perigo',
    title: `${what} desativado`,
    message: `Isso já foi ${registry.da()} (${entry.label}), mas foi desativado em ${fmtDate(entry.revokedAt)}. Não use mais e não envie nada por aqui.`,
    entry,
    signals: [{ id: 'revogado', risk: 'perigo', reason: `Revogado no registro oficial em ${fmtDate(entry.revokedAt)}.` }],
  };
}

/** A própria empresa denunciou este site, carteira ou perfil como golpe em nome dela (na configuração assinada). */
function denunciado(raw: string, kind: Input['kind'], entry: RegistryEntry, registry: Registry): Verdict {
  return {
    ...base(raw, kind),
    status: 'nao_reconhecido',
    risk: 'perigo',
    title: `Golpe denunciado ${registry.da().replace(/^d/, 'pel')}`,
    message: `Cuidado! ${registry.a(true)} denunciou isto como golpe usando o nome ${registry.artigo === 'o' ? 'dele' : 'dela'}, em ${fmtDate(entry.since)}. Não clique, não pague e não passe nenhum dado.`,
    entry,
    signals: [{ id: 'denunciado', risk: 'perigo', reason: `Denunciado como golpe por ${registry.a()} em ${fmtDate(entry.since)}.` }],
  };
}

function verifyUrl(raw: string, url: URL, host: string, registry: Registry): Verdict {
  const entry = registry.findDomain(host);
  if (entry?.status === 'golpe') return denunciado(raw, 'url', entry, registry);
  if (entry?.status === 'revoked') return revoked(raw, 'url', entry, 'Endereço', registry);

  if (entry) {
    const signals: Signal[] = [];
    if (url.protocol === 'http:') {
      signals.push({ id: 'sem-https', risk: 'atencao', reason: 'Endereço oficial, mas sem HTTPS. Prefira https://.' });
    }
    return {
      ...base(raw, 'url'),
      status: 'oficial',
      risk: maxRisk('baixo', ...signals.map((s) => s.risk)),
      title: 'Site oficial',
      message: `Pode seguir: ${host} está no registro oficial assinado (${entry.label}).`,
      entry,
      signals,
    };
  }

  const signals = sortSignals(analyzeUrl(url, registry.activeDomains(), registry.brandNames(), hostComoColado(raw)));
  const risk = maxRisk('atencao', ...signals.map((s) => s.risk));
  const message =
    risk === 'perigo'
      ? `Cuidado! ${signals[0]?.reason ?? ''} Não é um site ${registry.da()}: feche a página e não digite seus dados.`
      : signals.length > 0
        ? `Este endereço não está na lista oficial e tem sinais estranhos. Se alguém disse que é ${registry.da()}, desconfie.`
        : `Não reconhecido neste registro: ${host} não está na lista oficial ${registry.da()}. Se alguém disse que este site é nosso, confirme pelo canal oficial antes de agir.`;
  return { ...base(raw, 'url'), status: 'nao_reconhecido', risk, title: 'Endereço não reconhecido', message, signals };
}

function verifyWallet(raw: string, address: string, registry: Registry): Verdict {
  const entry = registry.findWallet(address);
  if (entry?.status === 'golpe') return denunciado(raw, 'wallet', entry, registry);
  if (entry?.status === 'revoked') return revoked(raw, 'wallet', entry, 'Carteira', registry);
  if (entry) {
    const chain = entry.chain ? ` na rede ${entry.chain}` : '';
    return {
      ...base(raw, 'wallet'),
      status: 'oficial',
      risk: 'baixo',
      title: 'Carteira oficial',
      message: `Esta é a carteira oficial ${registry.da()}: ${entry.label}${chain}. Confira o endereço inteiro antes de enviar.`,
      entry,
      signals: [],
    };
  }
  return {
    ...base(raw, 'wallet'),
    status: 'nao_reconhecido',
    risk: 'atencao',
    title: 'Carteira não reconhecida',
    message: `Esta carteira não é ${registry.da()}. Se alguém pediu para você enviar algo para ela em nosso nome, não envie.`,
    signals: [{ id: 'carteira-desconhecida', risk: 'atencao', reason: 'Carteira fora do registro oficial.' }],
  };
}

function verifyMessage(raw: string, code: string, registry: Registry): Verdict {
  const entry = registry.findMessage(code);
  if (entry?.status === 'revoked') {
    return {
      ...revoked(raw, 'message', entry, 'Comunicado', registry),
      title: 'Comunicado cancelado',
      message: `O comunicado ${code} foi cancelado em ${fmtDate(entry.revokedAt)}. Desconsidere as instruções dele.`,
    };
  }
  if (entry) {
    return {
      ...base(raw, 'message'),
      status: 'oficial',
      risk: 'baixo',
      title: 'Comunicado oficial',
      message: `Código válido. O comunicado oficial diz: "${entry.summary ?? entry.label}". Se a mensagem que você recebeu diz outra coisa, não é nossa.`,
      entry,
      signals: [],
    };
  }
  return {
    ...base(raw, 'message'),
    status: 'nao_reconhecido',
    risk: 'atencao',
    title: 'Código não encontrado',
    message: `Não encontrei ${code} entre os comunicados oficiais. Confira se digitou certo. Se estiver certo, a mensagem não é nossa.`,
    signals: [{ id: 'codigo-desconhecido', risk: 'atencao', reason: 'Código fora do registro oficial.' }],
  };
}

function verifyProfile(raw: string, network: string | null, handle: string, registry: Registry): Verdict {
  const entry = registry.findProfile(network, handle);
  if (entry?.status === 'golpe') return denunciado(raw, 'profile', entry, registry);
  if (entry?.status === 'revoked') return revoked(raw, 'profile', entry, 'Perfil', registry);
  if (entry) {
    return {
      ...base(raw, 'profile'),
      status: 'oficial',
      risk: 'baixo',
      title: 'Perfil oficial',
      message: `Este é um perfil oficial ${registry.da()} (${entry.label}).`,
      entry,
      signals: [],
    };
  }

  const signals: Signal[] = [];
  for (const p of registry.activeProfiles()) {
    const officialHandle = p.value.split(':')[1]?.replace(/^@/, '') ?? '';
    if (officialHandle.startsWith('+')) continue;
    if (looksLike(handle, officialHandle)) {
      signals.push({
        id: 'imitacao-de-perfil',
        risk: 'perigo',
        reason: `"@${handle}" imita o perfil oficial ${p.value.replace(':', ' ')}.`,
      });
      break;
    }
  }
  const risk = maxRisk('atencao', ...signals.map((s) => s.risk));
  return {
    ...base(raw, 'profile'),
    status: 'nao_reconhecido',
    risk,
    title: 'Perfil não reconhecido',
    message:
      risk === 'perigo'
        ? `Cuidado! ${signals[0]?.reason} Não é nosso: não responda e não envie dinheiro.`
        : `Este perfil não está na lista oficial ${registry.da()}. Se ele diz falar em nosso nome, desconfie.`,
    signals,
  };
}

/** O endereço como a pessoa colou, com maiúsculas ("googIe.com"): o navegador as apaga, mas elas explicam o truque. */
function hostComoColado(raw: string): string | undefined {
  return /^\s*(?:[a-z][a-z0-9+.-]*:\/\/)?(?:[^@/\s]*@)?([^/:?#\s]+)/i.exec(raw)?.[1];
}

const contexto = (registry: Registry): ContextoMarca => ({ officialDomains: registry.activeDomains(), brands: registry.brandNames() });

/** "Mostrar original": o único jeito de PROVAR o remetente. A Lina ensina o caminho. */
const COMO_CONFIRMAR =
  'Para ter certeza, abra o e-mail, use "Mostrar original" (no Gmail, nos três pontinhos) e cole aqui o texto completo: eu leio a verificação do servidor (DMARC).';

function verifyEmail(raw: string, email: EmailAddress, registry: Registry): Verdict {
  const ascii = dominioAscii(email.domain) ?? email.domain.toLowerCase();
  const entry = registry.findDomain(ascii);
  if (entry?.status === 'golpe') return denunciado(raw, 'email', entry, registry);
  if (entry?.status === 'revoked') return revoked(raw, 'email', entry, 'Endereço de e-mail', registry);
  const signals = sortSignals(analyzeEmailAddress(email, contexto(registry)));

  if (entry) {
    // O domínio é da Lina, mas o campo "De" de um e-mail se falsifica: nada de "pode seguir".
    return {
      ...base(raw, 'email'),
      status: 'oficial',
      risk: maxRisk('baixo', ...signals.map((s) => s.risk)),
      title: 'Domínio de e-mail oficial',
      message:
        signals.length > 0
          ? `O domínio ${ascii} é ${registry.da()}, mas: ${signals[0]?.reason}`
          : `O domínio ${ascii} é ${registry.da()} (${entry.label}). Mas o remetente de um e-mail pode ser falsificado: se a mensagem pede senha, código, Pix ou para conectar a carteira, não é ${registry.a()}. ${COMO_CONFIRMAR}`,
      entry,
      signals,
    };
  }

  const risk = maxRisk('atencao', ...signals.map((s) => s.risk));
  const oficiais = registry.activeDomains().map((d) => `@${d}`).join(', ');
  const message =
    risk === 'perigo'
      ? `Cuidado! ${signals[0]?.reason ?? ''} Não responda, não clique nos links e não envie dados.`
      : signals.length > 0
        ? `${signals[0]?.reason} Se ele diz falar em nome ${registry.da()}, desconfie.`
        : `Este e-mail não é ${registry.da()}: os e-mails oficiais só vêm de ${oficiais}. Se ele diz falar em nome ${registry.da()}, não é.`;
  return { ...base(raw, 'email'), status: 'nao_reconhecido', risk, title: 'E-mail não reconhecido', message, signals };
}

/** Sinais do e-mail colado inteiro: DMARC (do "Mostrar original") e responder-para em outro domínio. */
function emailMessageSignals(text: string, registry: Registry) {
  const cab = emailHeaders(text);
  const auth = analyzeEmailAuth(text);
  const remetente = cab.from ? parseEmailAddress(cab.from) : null;
  const responder = cab.replyTo ? parseEmailAddress(cab.replyTo) : null;
  const oficial = (e: EmailAddress | null) => {
    const entry = e ? registry.findDomain(dominioAscii(e.domain) ?? e.domain) : undefined;
    return entry?.status === 'active';
  };
  const remetenteOficial = oficial(remetente);
  const temVerificacao = Object.keys(auth).length > 0;
  const signals: Signal[] = [];

  if (auth.dmarc === 'fail') {
    signals.push({
      id: 'dmarc-falhou',
      risk: 'perigo',
      reason: `O servidor que recebeu este e-mail registrou que o remetente${auth.headerFrom ? ` (${auth.headerFrom})` : ''} NÃO passou na verificação (DMARC falhou): alguém se passou por esse endereço.`,
    });
  } else if (remetenteOficial && temVerificacao && auth.dmarc !== 'pass') {
    signals.push({
      id: 'remetente-nao-confirmado',
      risk: 'atencao',
      reason: `O endereço é ${registry.da()}, mas a verificação do servidor não confirmou o remetente (DMARC: ${auth.dmarc ?? 'ausente'}). Não siga pedidos deste e-mail sem conferir no app.`,
    });
  } else if (!auth.dmarc && /fail/.test(auth.spf ?? '') && auth.dkim !== 'pass') {
    signals.push({ id: 'spf-dkim-falhou', risk: 'atencao', reason: 'A verificação do servidor (SPF e DKIM) falhou: não dá para confirmar quem enviou.' });
  }

  if (remetente && responder && registravel(remetente.domain) !== registravel(responder.domain) && !oficial(responder)) {
    signals.push({
      id: 'responder-para-outro-dominio',
      risk: remetenteOficial ? 'perigo' : 'atencao',
      reason: remetenteOficial
        ? `O e-mail parece vir de ${registravel(remetente.domain)}, mas a resposta vai para ${responder.address}. É o truque para a sua resposta cair com o golpista.`
        : `A resposta vai para outro domínio (${responder.address}), não para quem enviou (${registravel(remetente.domain)}).`,
    });
  }

  const ehEmail = remetente !== null || temVerificacao;
  return { signals, ehEmail, remetente, fromBruto: cab.from, remetenteOficial, dmarcPassou: auth.dmarc === 'pass', dmarcFalhou: auth.dmarc === 'fail', temVerificacao };
}

/**
 * Link que não é motivo de alerta numa mensagem: o site de uma marca conhecida (YouTube, Google, bancos) ou o site do
 * próprio remetente do e-mail. Nunca vale para endereços onde qualquer um publica (Forms, Drive, GitHub Pages...),
 * nem para link com qualquer sinal (o chamador só pergunta sobre links sem sinal).
 */
function linkNeutro(link: string, remetente: string | null): boolean {
  let host: string;
  try {
    host = new URL(/^https?:\/\//i.test(link) ? link : `https://${link}`).hostname.toLowerCase();
  } catch {
    return false;
  }
  const reg = registravel(host);
  if ([...HOSPEDAGEM_DE_TERCEIROS].some((h) => host === h || host.endsWith(`.${h}`))) return false;
  if (MARCAS_CONHECIDAS.some((m) => m.dominios.includes(reg))) return true;
  if (host === 'gov.br' || host.endsWith('.gov.br')) return true; // só o governo registra .gov.br
  return remetente !== null && reg === remetente;
}

function verifyText(raw: string, original: string, registry: Registry): Verdict {
  const email = emailMessageSignals(original, registry);
  // Daqui em diante, sem as linhas técnicas do cabeçalho: "mx.google.com" não é um link da mensagem.
  const text = email.ehEmail ? semCabecalhosTecnicos(original) : original;
  // O remetente entra com o nome de exibição ("Suporte Lina <...>"): é ali que mora o truque.
  const itens = extractItems(text).filter((i) => !email.remetente || i !== email.remetente.address);
  const remetenteReg = email.remetente ? registravel(email.remetente.domain) : null;
  if (email.remetente && email.fromBruto) itens.unshift(email.fromBruto);
  const todos = itens.map((item) => verify(item, registry));
  const details = todos
    // Um "@fulano" ou um e-mail qualquer na conversa não é suspeito; só importa se for oficial ou tiver sinais.
    .filter((d) => d.kind !== 'profile' || d.status !== 'nao_reconhecido' || d.risk === 'perigo')
    .filter((d) => d.kind !== 'email' || d.status !== 'nao_reconhecido' || d.signals.length > 0)
    // Link sem nenhum sinal para uma marca conhecida ou para o site de quem mandou o e-mail: não é motivo de alerta.
    .filter((d) => !(d.kind === 'url' && d.status === 'nao_reconhecido' && d.signals.length === 0 && linkNeutro(d.input, remetenteReg)));
  // Com o "Mostrar original" colado, o cartão do remetente mostra o que o servidor disse (e não pede o original de novo).
  const cartaoRemetente = details[0];
  if (email.remetenteOficial && email.temVerificacao && cartaoRemetente?.kind === 'email' && cartaoRemetente.input === email.fromBruto) {
    details[0] = email.dmarcFalhou
      ? { ...cartaoRemetente, risk: 'perigo', title: 'Remetente falsificado', message: `O endereço usa o domínio ${registry.da()}, mas o servidor mostrou que ESTE e-mail não veio dela (DMARC falhou). Não siga nada do que ele pede.` }
      : email.dmarcPassou
        ? { ...cartaoRemetente, message: `Remetente confirmado pelo servidor (DMARC passou): o e-mail veio mesmo do domínio ${registry.da()}. Ainda assim, ${registry.a()} nunca pede senha, código, Pix nem a frase de recuperação.` }
        : { ...cartaoRemetente, risk: maxRisk(cartaoRemetente.risk, 'atencao'), message: `O endereço usa o domínio ${registry.da()}, mas o servidor não confirmou o remetente. Confira no app antes de seguir qualquer pedido.` };
  }
  // Os sinais do e-mail (DMARC, responder-para) vêm primeiro: são a prova mais forte.
  let signals: Signal[] = [...email.signals, ...analyzeText(text)];
  let linkQueEsconde = false;
  let carteiraDesconhecida = false;

  for (const d of details) {
    if (d.status === 'oficial') continue;
    const top = d.signals[0];
    // O problema do REMETENTE é o motivo mais revelador de um e-mail ("diz ser a Lina, mas escreve de um Gmail"): vem primeiro.
    if (d.risk === 'perigo' && top && email.fromBruto && d.input === email.fromBruto) signals.unshift({ ...top, id: `${top.id}:${d.input}` });
    else if (d.risk === 'perigo' && top) signals.push({ ...top, id: `${top.id}:${d.input}` });
    else if (d.kind === 'url') {
      // Encurtador, terminação suspeita, IP...: o motivo do próprio link aparece para o investidor.
      if (top) linkQueEsconde = true;
      const reason = top ? `${top.reason} (${d.input})` : `Link fora da lista oficial: ${d.input}`;
      signals.push({ id: `link-nao-oficial:${d.input}`, risk: 'atencao', reason });
    } else if (d.kind === 'email' && top) {
      signals.push({ ...top, id: `${top.id}:${d.input}` });
    } else if (d.kind === 'wallet') {
      if (d.status === 'nao_reconhecido') carteiraDesconhecida = true;
      signals.push({ id: `carteira:${d.input}`, risk: 'atencao', reason: `Traz uma carteira que não é ${registry.da()}.` });
    }
  }

  const ids = new Set(signals.map((s) => s.id));
  if (ids.has('troca-de-carteira') && carteiraDesconhecida) {
    signals.push({
      id: 'troca-de-carteira-com-endereco',
      risk: 'perigo',
      reason: 'Diz que a carteira mudou e já traz um endereço fora do registro oficial. É golpe clássico: a carteira oficial só muda no registro.',
    });
  }
  // Pendência ("fatura em atraso", "pontos expiram", "CPF bloqueado") mandando para um link de fora: o formato do phishing.
  // Link para o próprio site de uma marca conhecida não conta (o e-mail de verdade do banco aponta para o site do banco).
  // Aqui vale TODO link, inclusive o do próprio remetente: "pendência no CPF" de um remetente desconhecido apontando
  // para o site dele mesmo é phishing. Só o site de uma marca conhecida fica de fora.
  const linkDeFora = todos.some(
    (d) => d.kind === 'url' && d.status !== 'oficial' && !MARCAS_CONHECIDAS.some((m) => m.dominios.includes(registravel(d.input.replace(/^[a-z]+:\/\//i, '').split(/[/?#]/)[0] ?? ''))),
  );
  if (ids.has('pendencia-com-pedido') && linkDeFora) {
    signals.push({
      id: 'pendencia-com-link',
      risk: 'perigo',
      reason: 'Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o formato do phishing. Entre pelo app ou digitando o endereço oficial.',
    });
  }
  if (ids.has('urgencia') && linkQueEsconde) {
    signals.push({
      id: 'pressa-mais-link-escondido',
      risk: 'perigo',
      reason: 'Junta pressa com um link que esconde o destino real.',
    });
  }
  // Fala em nome da Lina, mas manda para fora do registro: é o golpe que o registro existe para barrar.
  // Só vale quando a mensagem FALA COMO a Lina ("Suporte Lina:", "sou da Lina"); citar a Lina não conta.
  if (speaksAsBrand(text, registry.brandNames())) {
    const fora: string[] = [];
    if (details.some((d) => d.kind === 'url' && d.status !== 'oficial')) fora.push('um link');
    if (details.some((d) => d.kind === 'wallet' && d.status !== 'oficial')) fora.push('uma carteira');
    if (details.some((d) => d.kind === 'email' && d.status !== 'oficial')) fora.push('um e-mail');
    if (ids.has('pede-pix')) fora.push('um Pix');
    if (fora.length > 0) {
      const lista = fora.length > 1 ? `${fora.slice(0, -1).join(', ')} e ${fora.at(-1)}` : fora[0];
      // Logo depois dos sinais do próprio texto: é o motivo mais fácil de entender.
      signals.splice(email.signals.length + analyzeText(text).length, 0, {
        id: 'fala-em-nome-da-lina',
        risk: 'perigo',
        reason: `Fala em nome ${registry.da()}, mas manda para ${lista} fora da lista oficial. ${registry.a(true)} só usa o que está no registro.`,
      });
    }
  }
  // Pressa sozinha (sem link, carteira ou pedido) não é golpe: "a reunião começou, entra!".
  if (signals.length === 1 && signals[0]?.id === 'urgencia' && details.every((d) => d.status === 'oficial')) {
    signals = [];
  }

  const sorted = sortSignals(signals);
  const risk = maxRisk(...sorted.map((s) => s.risk), ...details.map((d) => d.risk));
  const officialCode = details.find((d) => d.kind === 'message' && d.status === 'oficial');
  const top = sorted[0]?.reason ?? '';

  let message: string;
  if (risk === 'perigo') {
    message = `Essa mensagem tem sinais fortes de golpe. ${top} Não clique, não pague e não passe códigos.`;
  } else if (risk === 'atencao') {
    message = `Fique atento: ${top || 'há itens que não estão na lista oficial.'} Antes de agir, confira cada link e código aqui.`;
  } else if (email.remetenteOficial && email.dmarcPassou) {
    message = `O servidor de e-mail confirmou o remetente (DMARC passou) e o domínio é ${registry.da()}. Mesmo assim, ${registry.a()} nunca pede senha, código, Pix nem a frase de recuperação.`;
  } else if (email.remetenteOficial && !email.temVerificacao) {
    message = `O remetente usa o domínio ${registry.da()}, mas o campo "De" pode ser falsificado. ${COMO_CONFIRMAR}`;
  } else if (officialCode) {
    message = 'Os itens desta mensagem conferem com o registro oficial. Compare o texto com o resumo do comunicado.';
  } else {
    message = `Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é ${registry.da()}. ${registry.a(true)} nunca pede senha, código, frase de recuperação ou Pix por mensagem: se pedir, é golpe.`;
  }

  return {
    ...base(raw, 'text'),
    status: 'nao_reconhecido',
    risk,
    title: email.ehEmail ? 'E-mail analisado' : 'Mensagem analisada',
    message,
    signals: sorted,
    details,
  };
}
