import type { Verdict } from '../core/verify.ts';
import { el } from './render.ts';

/**
 * Faixa no topo da página quando o site está em perigo (imitação, revogado, truque na URL).
 * Fica num shadow root fechado: o CSS do site não a esconde e o site não lê o conteúdo.
 * Todo texto entra via textContent.
 */
export function mostrarFaixa(v: Verdict, css: string, aoSair: () => void): void {
  const host = document.createElement('mineirinhos-aviso');
  const root = host.attachShadow({ mode: 'closed' });
  const style = document.createElement('style');
  style.textContent = css;

  const faixa = el('div', 'faixa');
  faixa.setAttribute('role', 'alert');

  const texto = el('div', 'faixa-texto');
  texto.append(
    // O nome é o da empresa cuja configuração acusou o site (a imitação do Banco Azul fala do Banco Azul).
    el('strong', undefined, v.status === 'revogado' ? `Cuidado: este site foi desativado ${v.empresa?.pela ?? 'pela empresa'}` : `Cuidado: este site não é ${v.empresa?.da ?? 'oficial'}`),
    el('span', undefined, v.signals[0]?.reason ?? v.message),
    el('span', 'faixa-dica', 'Não digite senhas, códigos nem a frase da sua carteira aqui.'),
  );

  const botoes = el('div', 'faixa-botoes');
  const sair = el('button', 'btn sair', 'Sair daqui');
  const ficar = el('button', 'btn ficar', 'Entendi, continuar');
  sair.type = 'button';
  ficar.type = 'button';
  sair.addEventListener('click', aoSair);
  ficar.addEventListener('click', () => host.remove());
  botoes.append(sair, ficar);

  faixa.append(el('span', 'faixa-icone', '!'), texto, botoes);
  root.append(style, faixa);
  document.documentElement.append(host);
  sair.focus();
}
