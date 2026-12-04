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

/**
 * Faixa de aviso dentro da página: só para endereços em perigo (imitação, revogado, truque na URL).
 * "Atenção" fica só no selo do ícone, para não incomodar a navegação comum.
 */
export function deveAvisarNaPagina(v: Verdict): boolean {
  return v.kind === 'url' && v.status !== 'oficial' && v.risk === 'perigo';
}

/**
 * Popup, "Este site": um site comum (fora do registro, sem nenhum sinal) não é motivo de alerta para quem só está
 * navegando. Ele ganha um cartão neutro ("não é da Lina"), não o amarelo. Se tudo fica amarelo, a pessoa aprende a
 * ignorar o amarelo, e o vermelho perde força.
 */
export function ehSiteComum(v: Verdict): boolean {
  return v.kind === 'url' && v.status === 'nao_reconhecido' && v.signals.length === 0;
}

/**
 * Cor do cartão do veredito. Verde é só para o que está no registro assinado: um item não reconhecido e sem sinais
 * fica neutro ("sem sinais conhecidos"), porque verde ao lado de "isso não prova que é da Lina" soa como "pode confiar".
 */
export function corDoCartao(v: Verdict): { risco: Verdict['risk'] | 'neutro'; rotulo: string } {
  if (v.status === 'nao_reconhecido' && v.risk === 'baixo') return { risco: 'neutro', rotulo: 'Sem sinais conhecidos' };
  return { risco: v.risk, rotulo: { baixo: 'Risco baixo', atencao: 'Atenção', perigo: 'Perigo' }[v.risk] };
}
