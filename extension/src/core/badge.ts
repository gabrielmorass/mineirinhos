import type { Verdict } from './verify.ts';

export interface Badge {
  text: string;
  color: string | null;
  title: string;
}

/**
 * Selo no ícone da extensão para o site aberto.
 * Site comum sem sinais fica sem selo: só marcamos oficial, perigo ou sinais de atenção.
 */
export function badgeFor(v: Verdict): Badge {
  if (v.status === 'oficial' && v.risk === 'baixo') {
    return { text: '✓', color: '#1a7f37', title: `Oficial: ${v.entry?.label ?? ''}` };
  }
  if (v.risk === 'perigo') {
    return { text: '!', color: '#cf222e', title: `Perigo: ${v.signals[0]?.reason ?? v.title}` };
  }
  if (v.signals.length > 0) {
    return { text: '?', color: '#bf8700', title: `Atenção: ${v.signals[0]?.reason ?? v.title}` };
  }
  return { text: '', color: null, title: 'Mineirinhos: este site não está no registro oficial da Lina.' };
}
