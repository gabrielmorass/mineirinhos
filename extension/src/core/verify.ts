import { analyzeText, analyzeUrl, looksLike, maxRisk, sortSignals, type Risk, type Signal } from './heuristics.ts';
import { classifyInput, extractItems, type Input } from './normalize.ts';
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
    case 'text':
      return verifyText(raw, input.text, registry);
  }
}

function revoked(raw: string, kind: Input['kind'], entry: RegistryEntry, what: string): Verdict {
  return {
    ...base(raw, kind),
    status: 'revogado',
    risk: 'perigo',
    title: `${what} desativado`,
    message: `Isso já foi da Lina (${entry.label}), mas foi desativado em ${fmtDate(entry.revokedAt)}. Não use mais e não envie nada por aqui.`,
    entry,
    signals: [{ id: 'revogado', risk: 'perigo', reason: `Revogado no registro oficial em ${fmtDate(entry.revokedAt)}.` }],
  };
}

function verifyUrl(raw: string, url: URL, host: string, registry: Registry): Verdict {
  const entry = registry.findDomain(host);
  if (entry?.status === 'revoked') return revoked(raw, 'url', entry, 'Endereço');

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

  const signals = sortSignals(analyzeUrl(url, registry.activeDomains()));
  const risk = maxRisk('atencao', ...signals.map((s) => s.risk));
  const message =
    risk === 'perigo'
      ? `Cuidado! ${signals[0]?.reason ?? ''} Não é um site da Lina: feche a página e não digite seus dados.`
      : signals.length > 0
        ? `Este endereço não está na lista oficial e tem sinais estranhos. Se alguém disse que é da Lina, desconfie.`
        : `Não reconhecido neste registro: ${host} não está na lista oficial da Lina. Se alguém disse que este site é nosso, confirme pelo canal oficial antes de agir.`;
  return { ...base(raw, 'url'), status: 'nao_reconhecido', risk, title: 'Endereço não reconhecido', message, signals };
}

function verifyWallet(raw: string, address: string, registry: Registry): Verdict {
  const entry = registry.findWallet(address);
  if (entry?.status === 'revoked') return revoked(raw, 'wallet', entry, 'Carteira');
  if (entry) {
    const chain = entry.chain ? ` na rede ${entry.chain}` : '';
    return {
      ...base(raw, 'wallet'),
      status: 'oficial',
      risk: 'baixo',
      title: 'Carteira oficial',
      message: `Esta é a carteira oficial da Lina: ${entry.label}${chain}. Confira o endereço inteiro antes de enviar.`,
      entry,
      signals: [],
    };
  }
  return {
    ...base(raw, 'wallet'),
    status: 'nao_reconhecido',
    risk: 'atencao',
    title: 'Carteira não reconhecida',
    message: 'Esta carteira não é da Lina. Se alguém pediu para você enviar algo para ela em nosso nome, não envie.',
    signals: [{ id: 'carteira-desconhecida', risk: 'atencao', reason: 'Carteira fora do registro oficial.' }],
  };
}

function verifyMessage(raw: string, code: string, registry: Registry): Verdict {
  const entry = registry.findMessage(code);
  if (entry?.status === 'revoked') {
    return {
      ...revoked(raw, 'message', entry, 'Comunicado'),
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
  if (entry?.status === 'revoked') return revoked(raw, 'profile', entry, 'Perfil');
  if (entry) {
    return {
      ...base(raw, 'profile'),
      status: 'oficial',
      risk: 'baixo',
      title: 'Perfil oficial',
      message: `Este é um perfil oficial da Lina (${entry.label}).`,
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
        : 'Este perfil não está na lista oficial da Lina. Se ele diz falar em nosso nome, desconfie.',
    signals,
  };
}

function verifyText(raw: string, text: string, registry: Registry): Verdict {
  const details = extractItems(text)
    .map((item) => verify(item, registry))
    // Um "@fulano" qualquer na conversa não é suspeito; só importa se for oficial ou imitação.
    .filter((d) => d.kind !== 'profile' || d.status !== 'nao_reconhecido' || d.risk === 'perigo');
  let signals: Signal[] = [...analyzeText(text)];
  let linkQueEsconde = false;
  let carteiraDesconhecida = false;

  for (const d of details) {
    if (d.status === 'oficial') continue;
    const top = d.signals[0];
    if (d.risk === 'perigo' && top) signals.push({ ...top, id: `${top.id}:${d.input}` });
    else if (d.kind === 'url') {
      // Encurtador, terminação suspeita, IP...: o motivo do próprio link aparece para o investidor.
      if (top) linkQueEsconde = true;
      const reason = top ? `${top.reason} (${d.input})` : `Link fora da lista oficial: ${d.input}`;
      signals.push({ id: `link-nao-oficial:${d.input}`, risk: 'atencao', reason });
    } else if (d.kind === 'wallet') {
      if (d.status === 'nao_reconhecido') carteiraDesconhecida = true;
      signals.push({ id: `carteira:${d.input}`, risk: 'atencao', reason: 'Traz uma carteira que não é da Lina.' });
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
  if (ids.has('urgencia') && linkQueEsconde) {
    signals.push({
      id: 'pressa-mais-link-escondido',
      risk: 'perigo',
      reason: 'Junta pressa com um link que esconde o destino real.',
    });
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
  } else if (officialCode) {
    message = 'Os itens desta mensagem conferem com o registro oficial. Compare o texto com o resumo do comunicado.';
  } else {
    message = 'Não encontrei sinais de golpe. Ainda assim, uma mensagem não se prova sozinha: confira links, carteiras e códigos.';
  }

  return {
    ...base(raw, 'text'),
    status: 'nao_reconhecido',
    risk,
    title: 'Mensagem analisada',
    message,
    signals: sorted,
    details,
  };
}
