import { decodificarLink, impressaoDigital, problemasDaConfiguracaoRecebida } from './core/meuRegistro.ts';
import { verifySignedRegistry } from './core/registry.ts';
import type { Message, Response } from './messages.ts';
import { el } from './ui/render.ts';

// Tela de importação: uma página da PRÓPRIA extensão. É só daqui que uma empresa pode ser aceita;
// um site, no máximo, abre esta tela. Todo texto entra via textContent.

const ROTULO: Record<string, string> = { domain: 'site', wallet: 'carteira', profile: 'perfil', message: 'comunicado' };
const $ = (id: string) => document.getElementById(id)!;
const send = (msg: Message): Promise<Response> => chrome.runtime.sendMessage(msg);

function erro(texto: string): void {
  $('conferir').hidden = true;
  $('erro').hidden = false;
  $('erro').textContent = texto;
}

async function conferir(link: string): Promise<void> {
  $('erro').hidden = true;
  const hash = link.includes('#') ? link.slice(link.indexOf('#')) : link;
  const recebido = decodificarLink(hash);
  if (!recebido) return erro('Este não é um link de configuração válido. Peça um novo para quem mandou.');
  const r = await verifySignedRegistry(recebido.doc, recebido.chavePublica).catch(() => null);
  if (!r?.ok) {
    return erro(r?.reason === 'registro expirado' ? 'Esta configuração venceu. Peça a versão atual para quem mandou.' : 'A assinatura não confere: alguém mexeu na configuração depois de assinada. Não use e avise quem mandou.');
  }
  const problemas = problemasDaConfiguracaoRecebida(r.registry);
  if (problemas.length > 0) return erro(`Configuração recusada: ${problemas.join(' ')}`);

  $('colar').hidden = true;
  $('conferir').hidden = false;
  $('nome').textContent = r.registry.nome;
  $('itens').replaceChildren(
    ...r.registry.entries
      .filter((e) => e.status === 'active' || e.status === 'golpe')
      .map((e) => el('li', undefined, `${e.status === 'golpe' ? 'golpe denunciado · ' : ''}${ROTULO[e.type] ?? e.type}: ${e.value}`)),
  );
  $('impressao').textContent = await impressaoDigital(recebido.chavePublica);

  // A mesma empresa com OUTRA chave: pode ser uma atualização legítima, ou alguém se passando pela empresa.
  const info = await send({ type: 'info' }).catch(() => null);
  const empresas = info?.ok && 'empresas' in info ? info.empresas : [];
  const mesma = empresas.find((e) => e.nome.toLowerCase() === r.registry.nome.toLowerCase() && e.chavePublica !== recebido.chavePublica);
  $('substitui').hidden = !mesma;
  if (mesma) {
    $('substitui').textContent = `Você já aceitou uma configuração de ${mesma.nome}, com outra impressão digital (${mesma.impressao}). Esta a substitui. Só aceite se a empresa avisou que trocou a configuração.`;
  }

  ($('aceitar') as HTMLButtonElement).onclick = async () => {
    const res = await send({ type: 'importar', doc: recebido.doc, chavePublica: recebido.chavePublica });
    if (!res.ok) return erro(res.error);
    $('conferir').hidden = true;
    $('pronto').hidden = false;
    $('pronto').textContent = `Pronto: a extensão agora confere tudo também contra a configuração de ${r.registry.nome}${
      'substituiu' in res && res.substituiu ? ` (a anterior foi substituída)` : ''
    }. Pode fechar esta aba.`;
  };
  ($('recusar') as HTMLButtonElement).onclick = () => window.close();
}

($('abrir') as HTMLButtonElement).addEventListener('click', () => void conferir(($('link') as HTMLTextAreaElement).value.trim()));
if (location.hash.startsWith('#config=')) {
  const link = location.hash;
  history.replaceState(null, '', location.pathname); // o link não fica no histórico
  void conferir(link);
}
