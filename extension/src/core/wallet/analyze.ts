import { maxRisk, sortSignals, type Risk, type Signal } from '../heuristics.ts';
import { analyzeText } from '../heuristics.ts';
import type { Registry, RegistryEntry } from '../registry.ts';
import { verify } from '../verify.ts';
import { arg, decodeCall, isHex, MAX_UINT256, parseQuantity, type DecodedCall } from './abi.ts';
import { sinalDeHistorico } from './historico.ts';
import { calcularEfeitos, type Efeito, type EstadoSimulado } from './simulate.ts';
import { findToken, formatUnits, PERMIT2_ADDRESS, type KnownToken } from './tokens.ts';

/**
 * Camada 3: a Lina traduz o pedido de assinatura ANTES de a carteira abrir.
 * Entrada: o mesmo pedido EIP-1193 que o site manda para a carteira ({ method, params }).
 * Saída: o que vai acontecer, em português, com risco e motivos.
 * "Oficial" aqui só vale para endereços que estão no registro assinado.
 */

export interface WalletRequest {
  method: string;
  params?: unknown;
  /** Site que pediu a assinatura (ex.: "https://app.lina-demo.example"). */
  origin?: string;
  /**
   * Leituras na rede feitas pela carteira da pessoa antes de assinar (só com a extensão).
   * Passam pela página, que poderia forjá-las: servem para EXPLICAR o antes e depois, nunca para baixar o risco.
   */
  estado?: EstadoSimulado;
}

export interface WalletVerdict {
  risk: Risk;
  /** Título curto: "Aprovação ilimitada", "Transferência". */
  title: string;
  /** A fala da Lina: 1 ou 2 frases sobre o que acontece, e o que fazer. */
  summary: string;
  reasons: Signal[];
  /** Campos decodificados, para quem quiser conferir. */
  details: { label: string; value: string }[];
  /** Antes e depois na carteira (saldo, permissões), quando a carteira respondeu às leituras. */
  efeitos: Efeito[];
  method: string;
  /**
   * O pedido envolve algo desta configuração: uma carteira dela (destino, quem recebe a permissão...) ou o site dela.
   * Com várias configurações (Lina + empresas), é a que reconhece o pedido que explica melhor (core/varias.ts).
   */
  reconheceOficial: boolean;
}

export { ANALYZED_METHODS } from './methods.ts';

/** O que os analisadores internos devolvem; os efeitos da simulação entram no fim. */
type Base = Omit<WalletVerdict, 'method' | 'efeitos' | 'reconheceOficial'>;

const UNLIMITED_THRESHOLD = 1n << 255n;

const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

// ---------- quem é quem ----------

interface Party {
  address: string;
  /** Como a Lina fala desse endereço. */
  label: string;
  official: boolean;
  revoked?: RegistryEntry;
  denunciada?: RegistryEntry;
  token?: KnownToken;
}

function who(address: string, registry: Registry): Party {
  const a = address.toLowerCase();
  const entry = registry.findWallet(a);
  if (entry?.status === 'active') return { address: a, label: `a carteira oficial ${registry.da()} (${entry.label})`, official: true };
  if (entry?.status === 'revoked') return { address: a, label: `uma carteira antiga ${registry.da()}, já desativada (${entry.label})`, official: false, revoked: entry };
  if (entry?.status === 'golpe') return { address: a, label: `uma carteira denunciada como golpe por ${registry.a()} (${short(a)})`, official: false, denunciada: entry };
  const token = findToken(a);
  if (token) return { address: a, label: `o contrato ${token.name}`, official: false, token };
  if (a === PERMIT2_ADDRESS) return { address: a, label: 'o contrato Permit2', official: false };
  return { address: a, label: `um endereço desconhecido (${short(a)})`, official: false };
}

function amountText(value: bigint, token: KnownToken | undefined): string {
  if (value >= UNLIMITED_THRESHOLD) return `todo o seu ${token?.symbol ?? 'saldo desse token'}, sem limite`;
  if (!token) return `${value.toString()} unidades de um token desconhecido`;
  return `${formatUnits(value, token.decimals)} ${token.symbol}`;
}

// ---------- origem ----------

function originSignals(origin: string | undefined, registry: Registry): { signals: Signal[]; official: boolean } {
  if (!origin) return { signals: [], official: false };
  const v = verify(origin, registry);
  if (v.status === 'oficial') return { signals: [], official: true };
  if (v.risk === 'perigo') {
    return {
      signals: [{ id: 'origem-perigosa', risk: 'perigo', reason: `O pedido vem de um site com sinais de golpe: ${v.signals[0]?.reason ?? v.title}` }],
      official: false,
    };
  }
  return { signals: [{ id: 'origem-nao-oficial', risk: 'atencao', reason: `O pedido vem de um site que não está na lista oficial ${registry.da()}.` }], official: false };
}

// ---------- transações ----------

interface TxParams {
  from?: string;
  to?: string;
  data?: string;
  input?: string;
  value?: unknown;
}

function analyzeTransaction(tx: TxParams, registry: Registry): Base {
  if (!tx.to || !/^0x[0-9a-fA-F]{40}$/.test(tx.to)) {
    return {
      risk: 'perigo',
      title: 'Criação de contrato',
      summary: 'Esta transação cria um contrato novo, algo que um investidor quase nunca precisa fazer. Se não foi você quem pediu, cancele.',
      reasons: [{ id: 'sem-destino', risk: 'perigo', reason: 'Transação sem destinatário (cria um contrato).' }],
      details: [],
    };
  }
  const to = who(tx.to, registry);
  const data = (tx.data ?? tx.input ?? '0x').toString();
  const value = parseQuantity(tx.value);
  const details = [{ label: 'Contrato ou destino', value: tx.to.toLowerCase() }];
  if (value > 0n) details.push({ label: 'Valor em ETH', value: formatUnits(value, 18) });

  // Envio simples de ETH
  if (data === '0x' || data === '') {
    return transferVerdict(to, `${formatUnits(value, 18)} ETH`, details, registry);
  }

  let call: DecodedCall | null;
  try {
    call = decodeCall(data);
  } catch (err) {
    return {
      risk: 'perigo',
      title: 'Dados malformados',
      summary: 'Os dados desta transação estão malformados, um truque usado para confundir carteiras. Cancele.',
      reasons: [{ id: 'calldata-invalida', risk: 'perigo', reason: err instanceof Error ? err.message : String(err) }],
      details,
    };
  }

  if (!call) {
    const reasons: Signal[] = [{ id: 'funcao-desconhecida', risk: 'atencao', reason: `Função desconhecida (${data.slice(0, 10)}): não dá para dizer o que ela faz.` }];
    if (value > 0n) reasons.push({ id: 'eth-para-contrato', risk: 'atencao', reason: `Envia ${formatUnits(value, 18)} ETH junto.` });
    return {
      risk: 'atencao',
      title: 'Chamada de contrato desconhecida',
      summary: `Você vai chamar ${to.label}, e eu não consigo ler o que a função faz. Só continue se você confia muito neste site.`,
      reasons,
      details,
    };
  }

  details.push({ label: 'Função', value: call.fn.signature });
  for (const a of call.args) details.push({ label: a.name, value: a.type === 'uint256' && a.value >= UNLIMITED_THRESHOLD ? 'ilimitado (2^256 − 1)' : String(a.value) });
  const token = to.token;

  switch (call.fn.name) {
    case 'transfer': {
      const dest = who(arg(call, 'to', 'address'), registry);
      return transferVerdict(dest, amountText(arg(call, 'amount', 'uint256'), token), details, registry, token ? undefined : to);
    }
    case 'approve':
    case 'increaseAllowance': {
      const spender = who(arg(call, 'spender', 'address'), registry);
      const amount = arg(call, call.fn.name === 'approve' ? 'amount' : 'addedValue', 'uint256');
      return approvalVerdict(spender, amount, token, to, details, registry);
    }
    case 'setApprovalForAll': {
      const operator = who(arg(call, 'operator', 'address'), registry);
      const approved = arg(call, 'approved', 'bool');
      const colecao = token?.name ?? `a coleção em ${short(to.address)}`;
      if (!approved) {
        return { risk: 'baixo', title: 'Cancelamento de permissão', summary: `Você está tirando de ${operator.label} a permissão sobre ${colecao}. Isso só aumenta a sua segurança.`, reasons: [], details };
      }
      if (operator.official) {
        return {
          risk: 'atencao',
          title: 'Permissão sobre a coleção inteira',
          summary: `Você vai deixar ${operator.label} movimentar todos os seus itens de ${colecao}. Mesmo para ${registry.a()}, confirme se era isso que você queria.`,
          reasons: [{ id: 'approval-for-all-oficial', risk: 'atencao', reason: 'Permissão sobre todos os itens da coleção.' }],
          details,
        };
      }
      return {
        risk: 'perigo',
        title: 'Permissão sobre a coleção inteira',
        summary: `Espera aí! Você vai deixar ${operator.label} levar todos os seus itens de ${colecao}, quando quiser. ${registry.a(true)} nunca pede isso. Se não tem certeza, cancele.`,
        reasons: [{ id: 'approval-for-all', risk: 'perigo', reason: 'setApprovalForAll para um endereço fora do registro oficial.' }, ...partySignals(operator)],
        details,
      };
    }
    case 'transferFrom':
    case 'safeTransferFrom': {
      const dest = who(arg(call, 'to', 'address'), registry);
      const qtd = call.fn.name === 'safeTransferFrom' ? `o item nº ${arg(call, 'tokenId', 'uint256').toString()} de ${token?.name ?? 'uma coleção'}` : amountText(arg(call, 'amount', 'uint256'), token);
      return transferVerdict(dest, qtd, details, registry);
    }
  }
  return { risk: 'atencao', title: 'Chamada de contrato', summary: `Você vai chamar ${call.fn.signature} em ${to.label}.`, reasons: [], details };
}

function partySignals(p: Party): Signal[] {
  if (p.denunciada) return [{ id: 'carteira-denunciada', risk: 'perigo', reason: 'Carteira denunciada como golpe pela própria empresa.' }];
  if (p.revoked) return [{ id: 'carteira-revogada', risk: 'perigo', reason: `Carteira desativada no registro oficial (${p.revoked.label}).` }];
  if (!p.official && !p.token) return [{ id: 'destino-desconhecido', risk: 'atencao', reason: `${short(p.address)} não está no registro oficial.` }];
  return [];
}

function transferVerdict(dest: Party, what: string, details: WalletVerdict['details'], registry: Registry, unknownContract?: Party): Base {
  const extra: Signal[] = unknownContract ? [{ id: 'token-desconhecido', risk: 'atencao', reason: `Token desconhecido (${short(unknownContract.address)}).` }] : [];
  if (dest.official) {
    return {
      risk: maxRisk('baixo', ...extra.map((s) => s.risk)),
      title: 'Transferência',
      summary: `Você vai enviar ${what} para ${dest.label}. Tudo certo.`,
      reasons: extra,
      details,
    };
  }
  if (dest.denunciada) {
    return {
      risk: 'perigo',
      title: 'Transferência para golpe denunciado',
      summary: `Cuidado! Você vai enviar ${what} para ${dest.label}. Não envie.`,
      reasons: [...partySignals(dest), ...extra],
      details,
    };
  }
  if (dest.revoked) {
    return {
      risk: 'perigo',
      title: 'Transferência para carteira desativada',
      summary: `Cuidado! Você vai enviar ${what} para ${dest.label}. Ela não recebe mais depósitos: não envie.`,
      reasons: [...partySignals(dest), ...extra],
      details,
    };
  }
  return {
    risk: 'atencao',
    title: 'Transferência',
    summary: `Você vai enviar ${what} para ${dest.label}. Se alguém disse que essa carteira é ${registry.da()}, não é: confira o endereço antes de continuar.`,
    reasons: [...partySignals(dest), ...extra],
    details,
  };
}

function approvalVerdict(spender: Party, amount: bigint, token: KnownToken | undefined, contract: Party, details: WalletVerdict['details'], registry: Registry): Base {
  const tokenSignals: Signal[] = token ? [] : [{ id: 'token-desconhecido', risk: 'atencao', reason: `Token desconhecido (${short(contract.address)}).` }];
  if (amount === 0n) {
    return { risk: 'baixo', title: 'Cancelamento de permissão', summary: `Você está zerando a permissão de ${spender.label}. Isso só aumenta a sua segurança.`, reasons: [], details };
  }
  const unlimited = amount >= UNLIMITED_THRESHOLD;
  const what = amountText(amount, token);
  if (unlimited && !spender.official) {
    return {
      risk: 'perigo',
      title: 'Aprovação ilimitada',
      summary: `Espera aí! Você está dando a ${spender.label} permissão para movimentar ${what} e sem prazo. ${registry.a(true)} nunca pede isso. Se não tem certeza, cancele.`,
      reasons: [{ id: 'aprovacao-ilimitada', risk: 'perigo', reason: 'Aprovação ilimitada (2^256 − 1) para um endereço fora do registro oficial.' }, ...partySignals(spender), ...tokenSignals],
      details,
    };
  }
  if (unlimited) {
    return {
      risk: 'atencao',
      title: 'Aprovação ilimitada',
      summary: `Você vai deixar ${spender.label} movimentar ${what}. Mesmo para ${registry.a()}, prefira aprovar só o valor que vai usar.`,
      reasons: [{ id: 'aprovacao-ilimitada-oficial', risk: 'atencao', reason: 'Aprovação sem limite, mesmo para um endereço oficial.' }, ...tokenSignals],
      details,
    };
  }
  return {
    risk: maxRisk(spender.official ? 'baixo' : 'atencao', ...tokenSignals.map((s) => s.risk)),
    title: 'Aprovação de gasto',
    summary: spender.official
      ? `Você vai deixar ${spender.label} usar até ${what}. Tudo certo.`
      : `Você vai deixar ${spender.label} usar até ${what}. Só continue se você conhece esse site e esse endereço.`,
    reasons: [...partySignals(spender), ...tokenSignals],
    details,
  };
}

// ---------- assinaturas ----------

interface TypedData {
  domain?: { name?: string; verifyingContract?: string; chainId?: unknown };
  primaryType?: string;
  message?: Record<string, unknown>;
}

function analyzeTypedData(raw: unknown, registry: Registry, fromOfficialSite: boolean): Base {
  let td: TypedData;
  try {
    td = (typeof raw === 'string' ? JSON.parse(raw) : raw) as TypedData;
    if (!td || typeof td !== 'object') throw new Error();
  } catch {
    return { risk: 'atencao', title: 'Assinatura ilegível', summary: 'Não consigo ler o que você vai assinar. Só continue se você confia muito neste site.', reasons: [{ id: 'typed-data-invalido', risk: 'atencao', reason: 'Dados estruturados inválidos.' }], details: [] };
  }
  const type = td.primaryType ?? '';
  const msg = td.message ?? {};
  const details = [
    { label: 'Tipo', value: type || 'desconhecido' },
    { label: 'Contrato', value: String(td.domain?.verifyingContract ?? '—') },
  ];

  const isPermit2 = /^Permit(Single|Batch|TransferFrom|BatchTransferFrom|WitnessTransferFrom)$/.test(type);
  if (type === 'Permit' || isPermit2) {
    const spenderAddr = String(msg.spender ?? '');
    const spender = /^0x[0-9a-fA-F]{40}$/.test(spenderAddr) ? who(spenderAddr, registry) : undefined;
    const detailsObj = (msg.details ?? {}) as Record<string, unknown>;
    const tokenAddr = isPermit2 ? String(detailsObj.token ?? (msg.permitted as Record<string, unknown> | undefined)?.token ?? '') : String(td.domain?.verifyingContract ?? '');
    const token = findToken(tokenAddr);
    let amount: bigint | undefined;
    try {
      amount = parseQuantity(isPermit2 ? (detailsObj.amount ?? (msg.permitted as Record<string, unknown> | undefined)?.amount) : msg.value);
    } catch {
      amount = undefined;
    }
    const what = amount === undefined ? 'seus tokens' : amountText(amount, token);
    if (spender) details.push({ label: 'Quem recebe a permissão', value: spender.address });
    details.push({ label: 'Quanto', value: amount === undefined ? '—' : amount >= UNLIMITED_THRESHOLD ? 'ilimitado' : String(amount) });

    const nome = isPermit2 ? 'Permit2' : 'Permit';
    if (spender?.official && fromOfficialSite) {
      return {
        risk: amount !== undefined && amount >= UNLIMITED_THRESHOLD ? 'atencao' : 'baixo',
        title: `Permissão por assinatura (${nome})`,
        summary: `Você vai assinar uma permissão para ${spender.label} usar ${what}. Não custa gás, mas vale como uma aprovação.`,
        reasons: amount !== undefined && amount >= UNLIMITED_THRESHOLD ? [{ id: 'permit-ilimitado', risk: 'atencao', reason: 'Permissão sem limite.' }] : [],
        details,
      };
    }
    return {
      risk: 'perigo',
      title: `Permissão por assinatura (${nome})`,
      summary: `Espera aí! Esta "assinatura" não custa nada, mas dá a ${spender?.label ?? 'alguém'} permissão para levar ${what}. É o golpe mais comum de hoje. Se não tem certeza, cancele.`,
      reasons: [
        { id: 'permit-fora-oficial', risk: 'perigo', reason: `${nome} fora de um site oficial: assinatura sem gás que libera tokens.` },
        ...(spender ? partySignals(spender) : []),
      ],
      details,
    };
  }

  return {
    risk: fromOfficialSite ? 'baixo' : 'atencao',
    title: 'Assinatura de dados',
    summary: fromOfficialSite
      ? `Você vai assinar uma mensagem do tipo "${type || 'desconhecido'}" para ${td.domain?.name ?? 'o site'}. Ela não movimenta dinheiro por si só.`
      : `Você vai assinar uma mensagem do tipo "${type || 'desconhecido'}". Confira se você reconhece o site antes de continuar.`,
    reasons: fromOfficialSite ? [] : [{ id: 'typed-data-desconhecido', risk: 'atencao', reason: 'Assinatura estruturada de um site fora da lista oficial.' }],
    details,
  };
}

function decodePersonalMessage(raw: unknown): { text: string | null; hex: string } {
  const s = String(raw ?? '');
  if (!isHex(s)) return { text: s, hex: '' };
  const bytes = Uint8Array.from(s.slice(2).match(/../g) ?? [], (h) => parseInt(h, 16));
  try {
    const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    // eslint-disable-next-line no-control-regex
    return /[\x00-\x08\x0e-\x1f\x7f]/.test(text) ? { text: null, hex: s } : { text, hex: s };
  } catch {
    return { text: null, hex: s };
  }
}

function analyzePersonalSign(params: unknown[]): Base {
  // personal_sign(mensagem, conta); algumas carteiras antigas invertem a ordem.
  const [a, b] = params;
  const msg = typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a) && typeof b === 'string' ? b : a;
  const { text, hex } = decodePersonalMessage(msg);
  if (text === null) {
    return {
      risk: 'atencao',
      title: 'Assinatura de texto ilegível',
      summary: 'Você vai assinar algo que não é um texto legível. Golpistas usam isso para esconder o que está sendo autorizado. Na dúvida, cancele.',
      reasons: [{ id: 'mensagem-ilegivel', risk: 'atencao', reason: 'Mensagem em hexadecimal que não forma um texto.' }],
      details: [{ label: 'Mensagem (hex)', value: hex.length > 80 ? hex.slice(0, 80) + '…' : hex }],
    };
  }
  const signals = analyzeText(text);
  const risk = maxRisk('baixo', ...signals.map((s) => s.risk));
  const trecho = text.length > 120 ? text.slice(0, 120) + '…' : text;
  return {
    risk,
    title: 'Assinatura de texto',
    summary:
      risk === 'baixo'
        ? `Você vai assinar o texto "${trecho}". Isso não movimenta dinheiro.`
        : `Você vai assinar o texto "${trecho}". O texto tem sinais de golpe: leia com calma antes de continuar.`,
    reasons: signals,
    details: [{ label: 'Mensagem', value: text }],
  };
}

// ---------- ponto de entrada ----------

export function analyzeWalletRequest(req: WalletRequest, registry: Registry): WalletVerdict {
  const params = Array.isArray(req.params) ? req.params : [];
  const origin = originSignals(req.origin, registry);
  let base: Base;

  try {
    switch (req.method) {
      case 'eth_sendTransaction':
      case 'eth_signTransaction':
        base = analyzeTransaction((params[0] ?? {}) as TxParams, registry);
        break;
      case 'eth_signTypedData_v4':
      case 'eth_signTypedData_v3': {
        // [conta, dados]; algumas carteiras invertem: os dados são o que não é endereço.
        const raw = typeof params[0] === 'string' && /^0x[0-9a-fA-F]{40}$/.test(params[0]) ? params[1] : params[0];
        base = analyzeTypedData(raw, registry, origin.official);
        break;
      }
      case 'personal_sign':
        base = analyzePersonalSign(params);
        break;
      case 'eth_sign':
        base = {
          risk: 'perigo',
          title: 'Assinatura "cega" (eth_sign)',
          summary: 'Espera aí! Este tipo de assinatura pode autorizar qualquer coisa, inclusive tirar dinheiro da sua carteira, e não mostra o quê. Cancele.',
          reasons: [{ id: 'eth-sign', risk: 'perigo', reason: 'eth_sign assina um valor bruto, sem dizer o que ele autoriza.' }],
          details: [],
        };
        break;
      default:
        base = { risk: 'baixo', title: 'Nada a assinar', summary: 'Este pedido não movimenta nada da sua carteira.', reasons: [], details: [] };
    }
  } catch (err) {
    base = {
      risk: 'perigo',
      title: 'Pedido inválido',
      summary: 'Não consegui entender este pedido de assinatura. Na dúvida, cancele.',
      reasons: [{ id: 'pedido-invalido', risk: 'perigo', reason: err instanceof Error ? err.message : String(err) }],
      details: [],
    };
  }

  // A carteira roda em qualquer site: "fora da lista oficial", sozinho, não é alerta
  // (revogar uma permissão no revoke.cash é seguro). Só vira motivo quando a ação já tem risco.
  // Site com sinais de golpe, esse sim, eleva para perigo.
  const originSignalsKept = origin.signals.filter((s) => s.id !== 'origem-nao-oficial' || base.risk !== 'baixo');
  const reasons = sortSignals([...originSignalsKept, ...base.reasons]);
  const risk = maxRisk(base.risk, ...originSignalsKept.map((s) => s.risk));
  let summary = base.summary;
  if (origin.signals[0]?.risk === 'perigo' && base.risk !== 'perigo') {
    summary = `${base.summary} Mas atenção: este pedido vem de um site com sinais de golpe. Cancele.`;
  }
  // Simulação: o antes e depois explica; uma falha prevista só pode SUBIR o risco, nunca baixar.
  const efeitos = calcularEfeitos(req.method, req.params, validarEstado(req.estado));
  const sim = validarEstado(req.estado)?.simulacao;
  let riscoFinal = risk;
  let falaFinal = summary;
  if (sim && !sim.ok) {
    falaFinal = `${summary.replace(/\s*Tudo certo\.$/, '')} Mas a simulação na rede indica que ela falharia: confira antes de continuar.`;
    reasons.push({ id: 'simulacao-falharia', risk: 'atencao', reason: `A simulação na rede indica que esta transação falharia (${sim.motivo}). Você pagaria a taxa à toa.` });
    riscoFinal = maxRisk(risk, 'atencao');
  }
  // Um motivo de perigo (carteira denunciada ou desativada) nunca fica num cartão de risco menor.
  riscoFinal = maxRisk(riscoFinal, ...reasons.map((r) => r.risk));
  // Endereço sem histórico: lido pela carteira da pessoa, só sobe o risco.
  const historico = sinalDeHistorico(req.method, req.params, validarEstado(req.estado)?.respostas ?? {}, registry);
  if (historico) {
    reasons.push(historico);
    riscoFinal = maxRisk(riscoFinal, historico.risk);
    falaFinal = `${falaFinal.replace(/\s*Tudo certo\.$/, '')} Mas quem vai receber é uma carteira nova, sem nenhuma transação: confira de quem é antes de continuar.`;
  }
  const enderecos = JSON.stringify(req.params ?? null).match(/0x[0-9a-fA-F]{40}/g) ?? [];
  const reconheceOficial = origin.official || enderecos.some((a) => registry.findWallet(a)?.status === 'active');
  return { ...base, risk: riscoFinal, summary: falaFinal, reasons, efeitos, method: req.method, reconheceOficial };
}

/** O estado vem da página: aceitamos só o formato esperado, com textos curtos. */
function validarEstado(e: unknown): EstadoSimulado | undefined {
  if (!e || typeof e !== 'object') return undefined;
  const { respostas, simulacao } = e as { respostas?: unknown; simulacao?: unknown };
  const limpas: Record<string, string> = {};
  if (respostas && typeof respostas === 'object') {
    for (const [k, v] of Object.entries(respostas)) if (typeof v === 'string' && /^0x[0-9a-fA-F]{0,128}$/.test(v)) limpas[k] = v;
  }
  let sim: EstadoSimulado['simulacao'];
  if (simulacao && typeof simulacao === 'object') {
    const so = simulacao as { ok?: unknown; motivo?: unknown };
    if (so.ok === true) sim = { ok: true };
    else if (so.ok === false) sim = { ok: false, motivo: String(so.motivo ?? 'motivo desconhecido').slice(0, 160) };
  }
  return { respostas: limpas, simulacao: sim };
}
