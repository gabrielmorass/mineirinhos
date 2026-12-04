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
  return vereditos.reduce((a, b) =>
    ORDEM[b.risk] > ORDEM[a.risk] || (ORDEM[b.risk] === ORDEM[a.risk] && b.signals.length > a.signals.length) ? b : a,
  );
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
