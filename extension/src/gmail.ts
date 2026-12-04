import type { Message, Response } from './messages.ts';

// E-mail aberto no Gmail: o remetente (nome e endereço), o texto e os endereços REAIS dos links (inclusive os
// escondidos atrás de "clique aqui") passam pela mesma verificação de um e-mail colado. Só perigo vira aviso:
// "atenção" apareceria em toda newsletter, e aviso que aparece sempre é ignorado.
// Depende dos marcadores que o Gmail usa há anos (span.gD[email] no remetente, div.a3s no corpo). Se o Gmail
// mudar, o aviso simplesmente não aparece: nada quebra. Nada sai da máquina: a análise é a do background.

const vistos = new WeakSet<Element>();

function linksDe(corpo: Element): string[] {
  const hrefs = [...corpo.querySelectorAll('a[href]')]
    .map((a) => (a as HTMLAnchorElement).href)
    .filter((h) => /^https?:\/\//i.test(h) && !/^https?:\/\/(www\.)?google\.com\/url\?/i.test(h));
  return [...new Set(hrefs)].slice(0, 20);
}

function avisar(corpo: Element, motivo: string): void {
  const host = document.createElement('mineirinhos-email');
  const root = host.attachShadow({ mode: 'closed' });
  const estilo = document.createElement('style');
  estilo.textContent = `
    .aviso { margin: 8px 0 12px; padding: 10px 14px; border-radius: 8px; border: 1px solid #cf222e; background: #ffebe9;
             color: #1f2328; font: 14px/1.45 system-ui, sans-serif; }
    strong { color: #cf222e; }`;
  const caixa = document.createElement('div');
  caixa.className = 'aviso';
  caixa.setAttribute('role', 'alert');
  const titulo = document.createElement('strong');
  titulo.textContent = 'É oficial?: cuidado com este e-mail. ';
  caixa.append(titulo, document.createTextNode(`${motivo} Não clique nos links, não pague e não passe dados.`));
  root.append(estilo, caixa);
  corpo.parentElement?.insertBefore(host, corpo);
}

async function conferir(): Promise<void> {
  for (const corpo of document.querySelectorAll('div.a3s')) {
    if (vistos.has(corpo)) continue;
    vistos.add(corpo);
    const mensagem = corpo.closest('div.adn') ?? document;
    const remetente = mensagem.querySelector('span.gD[email]');
    const email = remetente?.getAttribute('email');
    if (!email) continue;
    const nome = remetente?.getAttribute('name') ?? '';
    const texto = (corpo as HTMLElement).innerText.slice(0, 20_000);
    const links = linksDe(corpo);
    const entrada = `De: ${nome} <${email}>\n\n${texto}${links.length ? `\n\nLinks: ${links.join(' ')}` : ''}`;
    try {
      const res = (await chrome.runtime.sendMessage({ type: 'verify', input: entrada } satisfies Message)) as Response;
      if (res.ok && 'verdict' in res && res.verdict.risk === 'perigo') {
        avisar(corpo, res.verdict.signals[0]?.reason ?? res.verdict.message);
      }
    } catch {
      // extensão recarregada: sem aviso, sem quebrar o Gmail
    }
  }
}

let agendado: ReturnType<typeof setTimeout> | undefined;
new MutationObserver(() => {
  clearTimeout(agendado);
  agendado = setTimeout(() => void conferir(), 400);
}).observe(document.documentElement, { childList: true, subtree: true });
void conferir();
