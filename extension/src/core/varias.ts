import type { Risk } from './heuristics.ts';
import type { Registry } from './registry.ts';
import { verify, type Verdict } from './verify.ts';
import { analyzeWalletRequest, type WalletRequest, type WalletVerdict } from './wallet/analyze.ts';

/**
 * Várias configurações ao mesmo tempo: a Lina (exemplo) e as empresas que a pessoa aceitou na extensão.
 * Cada uma confere o pedido sozinha; aqui se escolhe a resposta que vale.
 *
 * Ordem esperada: empresas aceitas primeiro, a Lina por último (em empate, a primeira explica).
 */

const ORDEM: Record<Risk, number> = { baixo: 0, atencao: 1, perigo: 2 };

/**
 * - revogado em alguma: vale o aviso (era oficial e não é mais);
 * - oficial em alguma: oficial, falando da empresa dona;
 * - senão, o maior risco: a imitação do Banco Azul é pega pela configuração do Banco Azul. Em empate, a que tem
 *   mais motivos; depois, a ordem da lista.
 */
export function verificarEmTodas(raw: string, registros: readonly Registry[]): Verdict {
  if (registros.length === 0) throw new Error('nenhuma configuração para conferir');
  const vereditos = registros.map((r) => verify(raw, r));
  const revogado = vereditos.find((v) => v.status === 'revogado');
  if (revogado) return revogado;
  const oficial = vereditos.find((v) => v.status === 'oficial');
  if (oficial) return oficial;
  const maior = (a: Verdict, b: Verdict) =>
    ORDEM[b.risk] > ORDEM[a.risk] || (ORDEM[b.risk] === ORDEM[a.risk] && b.signals.length > a.signals.length) ? b : a;
  return mensagemDeUmaEmpresa(vereditos) ?? vereditos.reduce(maior);
}

/** "link-nao-oficial:https://x" → "https://x"; sinais sem item ("urgencia", "pendencia-com-link") → null. */
const itemDoSinal = (id: string) => {
  const i = id.indexOf(':');
  return i < 0 ? null : id.slice(i + 1);
};

/**
 * Mensagem com itens oficiais de uma das empresas (o remetente, o link, a carteira): ela é dessa empresa, e quem
 * explica é a configuração dela. As outras não sabem que aqueles itens são oficiais e diriam "link fora da lista
 * oficial da Lina" sobre o link do próprio Banco Azul. Das outras, só vale o que for sobre um item que NENHUMA
 * reconhece e que a dona não viu (ex.: a imitação da Lina dentro de um e-mail do Banco Azul): aí o golpe aparece.
 */
function mensagemDeUmaEmpresa(vereditos: Verdict[]): Verdict | null {
  if (vereditos[0]?.kind !== 'text') return null;
  const oficiaisPorConfig = vereditos.map((v) => new Set((v.details ?? []).filter((d) => d.status === 'oficial').map((d) => d.input)));
  const todosOficiais = new Set(oficiaisPorConfig.flatMap((s) => [...s]));
  if (todosOficiais.size === 0) return null;
  let dono = 0;
  oficiaisPorConfig.forEach((s, i) => {
    if (s.size > (oficiaisPorConfig[dono]?.size ?? 0)) dono = i;
  });
  const base = vereditos[dono]!;
  const outras = vereditos.filter(
    (v, i) =>
      i !== dono &&
      v.signals.some((s) => {
        const item = itemDoSinal(s.id);
        return item !== null && !todosOficiais.has(item) && ORDEM[s.risk] > ORDEM[base.risk] && !base.signals.some((b) => b.id === s.id);
      }),
  );
  if (outras.length === 0) return base;
  return outras.reduce((a, b) => (ORDEM[b.risk] > ORDEM[a.risk] ? b : a));
}

/**
 * Pedido de assinatura: quem reconhece o pedido (a carteira ou o site são dela) explica melhor. Entre essas, e se
 * nenhuma reconhecer, vale o maior risco.
 */
export function analisarCarteiraEmTodas(req: WalletRequest, registros: readonly Registry[]): WalletVerdict {
  if (registros.length === 0) throw new Error('nenhuma configuração para conferir');
  const vereditos = registros.map((r) => analyzeWalletRequest(req, r));
  const reconhecem = vereditos.filter((v) => v.reconheceOficial);
  const candidatos = reconhecem.length > 0 ? reconhecem : vereditos;
  return candidatos.reduce((a, b) => (ORDEM[b.risk] > ORDEM[a.risk] ? b : a));
}
