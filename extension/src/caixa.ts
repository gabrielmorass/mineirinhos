import { EMAILS, type EmailDemo } from './caixa-emails.ts';

// Caixa de entrada de DEMONSTRAÇÃO. O e-mail aberto é montado com os mesmos marcadores do Gmail
// (div.adn, span.gD[email][name], div.a3s): o script da extensão que roda no Gmail roda aqui igual, sem atalho.
// Todo texto entra via textContent.

const lista = document.getElementById('lista')!;
const leitura = document.getElementById('leitura')!;
const lidos = new Set<string>();

function el<K extends keyof HTMLElementTagNameMap>(tag: K, classe?: string, texto?: string): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag);
  if (classe) e.className = classe;
  if (texto !== undefined) e.textContent = texto;
  return e;
}

const LINK = /\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g;
const semLinks = (p: string) => p.replace(LINK, '$1');

/** Um parágrafo com [texto](url) vira texto + <a>. Endereço .example (fictício) não abre: explica. */
function paragrafo(p: string): HTMLParagraphElement {
  const par = el('p');
  let ultimo = 0;
  for (const m of p.matchAll(LINK)) {
    par.append(document.createTextNode(p.slice(ultimo, m.index)));
    const a = el('a', undefined, m[1]);
    a.href = m[2]!;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    if (new URL(a.href).hostname.endsWith('.example')) {
      a.addEventListener('click', (ev) => {
        ev.preventDefault();
        const nota = el('span', 'caixa-nota', ' (endereço fictício: num golpe de verdade, este link levaria ao site do golpista)');
        if (!a.nextElementSibling?.classList.contains('caixa-nota')) a.after(nota);
      });
    }
    par.append(a);
    ultimo = (m.index ?? 0) + m[0].length;
  }
  par.append(document.createTextNode(p.slice(ultimo)));
  return par;
}

function abrir(e: EmailDemo, botao: HTMLButtonElement): void {
  lidos.add(e.id);
  for (const b of lista.querySelectorAll('button[aria-current]')) b.removeAttribute('aria-current');
  botao.setAttribute('aria-current', 'true');
  botao.classList.remove('nao-lido');

  const mensagem = el('div', 'adn');
  const assunto = el('h2', 'hP', e.assunto);
  const cabecalho = el('div', 'caixa-cabecalho');
  const remetente = el('span', 'gD', e.nome);
  remetente.setAttribute('email', e.email);
  remetente.setAttribute('name', e.nome);
  cabecalho.append(remetente, el('span', 'go', ` <${e.email}>`), el('span', 'caixa-quando', e.quando));
  const corpo = el('div', 'a3s');
  for (const p of e.corpo) corpo.append(paragrafo(p));
  mensagem.append(assunto, cabecalho, corpo);
  leitura.replaceChildren(mensagem);
  assunto.tabIndex = -1;
  assunto.focus();
}

for (const e of EMAILS) {
  const li = el('li');
  const b = el('button', 'caixa-item nao-lido');
  b.type = 'button';
  const linha = el('span', 'caixa-linha');
  linha.append(el('span', 'caixa-de', e.nome), el('span', 'caixa-quando', e.quando));
  b.append(linha, el('span', 'caixa-assunto', e.assunto), el('span', 'caixa-trecho', semLinks(e.corpo.join(' '))));
  b.addEventListener('click', () => abrir(e, b));
  li.append(b);
  lista.append(li);
}
