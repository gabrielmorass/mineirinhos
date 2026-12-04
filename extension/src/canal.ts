/**
 * Canal privado entre as duas metades da extensão na página: inpage.ts (no mundo da página, envolve a carteira) e
 * ponte.ts (no mundo isolado, mostra a tela da Lina).
 *
 * Por que não window.postMessage: o site enxerga essas mensagens e pode imitá-las, respondendo "continuar" no lugar
 * da extensão. Aqui as duas metades trocam entre si um elemento que nunca fica no documento: as duas rodam em
 * document_start, ANTES de qualquer código do site. A primeira a rodar põe o elemento no documento; a segunda o
 * pega e o tira de lá. Daí em diante elas falam por eventos nesse elemento, que o site não tem como alcançar.
 * Os dados vão como texto JSON (o que passa entre os dois mundos com segurança).
 */

const TAG = 'mineirinhos-canal';

export function abrirCanal(): HTMLElement | null {
  try {
    const existente = document.querySelector(TAG);
    if (existente instanceof HTMLElement) {
      existente.remove(); // a outra metade chegou primeiro: o canal é nosso e sai do documento
      return existente;
    }
    const novo = document.createElement(TAG);
    (document.documentElement ?? document).appendChild(novo);
    // Se a outra metade não vier logo (extensão com problema), o elemento não fica à vista do site.
    setTimeout(() => novo.isConnected && novo.remove(), 0);
    return novo;
  } catch {
    return null;
  }
}

export const EVENTO_PEDIDO = 'mineirinhos-pedido';
export const EVENTO_RESPOSTA = 'mineirinhos-resposta';

export function enviar(canal: HTMLElement, evento: string, dados: unknown): void {
  canal.dispatchEvent(new CustomEvent(evento, { detail: JSON.stringify(dados) }));
}

export function ouvir(canal: HTMLElement, evento: string, tratar: (dados: unknown) => void): void {
  canal.addEventListener(evento, (ev) => {
    const detalhe = (ev as CustomEvent<unknown>).detail;
    if (typeof detalhe !== 'string') return;
    try {
      tratar(JSON.parse(detalhe));
    } catch {
      // mensagem malformada: ignorada
    }
  });
}
