import { REGISTRY_PUBLIC_KEY } from './core/publicKey.ts';
import { verifySignedRegistry, type Registry, type SignedRegistry } from './core/registry.ts';
import {
  adulterar,
  codificarLink,
  decodificarLink,
  ErroDoFormulario,
  exemplosDoRegistro,
  formularioDe,
  impressaoDigital,
  montarPayload,
  problemasDaConfiguracaoRecebida,
  arquivoDaChave,
  assinarCom,
  gerarChave,
  lerArquivoDaChave,
  type ChaveDaEmpresa,
  type FormularioRegistro,
} from './core/meuRegistro.ts';
import { verify } from './core/verify.ts';
import { encodeCall, MAX_UINT256 } from './core/wallet/abi.ts';
import { analyzeWalletRequest, type WalletRequest } from './core/wallet/analyze.ts';
import { el, registryLine, renderVerdict, renderWalletVerdict } from './ui/render.ts';

// ---------- exemplos da camada da carteira (endereços fictícios da demonstração, rede de teste) ----------

const EU = '0x5e1f0000000000000000000000000000000c0ffe';
const CARTEIRA_OFICIAL = '0x224d821f26aaa1258f4e9a8028efbc3102204117';
const USDC_TESTE = '0xb2136e898662f29fcb7e567ea8177c49c578383b';
const NFT_TESTE = '0x24ad114c76db42198473658f1a6bd4e8463823cd';
const DESCONHECIDO = '0xebbeb939c1f0cc949d1b4d8b48c6da0e28d847ab';
const enviar = (to: string, data: string, origin: string): WalletRequest => ({
  method: 'eth_sendTransaction',
  origin,
  params: [{ from: EU, to, data, value: '0x0' }],
});

const EXEMPLOS_CARTEIRA: { rotulo: string; pedido: WalletRequest }[] = [
  {
    rotulo: 'Depósito de 50 USDC na Lina',
    pedido: enviar(USDC_TESTE, encodeCall('transfer(address,uint256)', [CARTEIRA_OFICIAL, 50_000_000n]), 'https://app.lina-demo.example'),
  },
  {
    rotulo: 'Aprovação ilimitada',
    pedido: enviar(USDC_TESTE, encodeCall('approve(address,uint256)', [DESCONHECIDO, MAX_UINT256]), 'https://airdrop-tokens.xyz'),
  },
  {
    rotulo: 'setApprovalForAll',
    pedido: enviar(NFT_TESTE, encodeCall('setApprovalForAll(address,bool)', [DESCONHECIDO, true]), 'https://airdrop-tokens.xyz'),
  },
  {
    rotulo: 'Permit (assinatura sem gás)',
    pedido: {
      method: 'eth_signTypedData_v4',
      origin: 'https://lina-dem0.example/resgate',
      params: [
        EU,
        JSON.stringify({
          domain: { name: 'USDC (teste)', version: '2', chainId: 11155111, verifyingContract: USDC_TESTE },
          primaryType: 'Permit',
          types: {},
          message: { owner: EU, spender: DESCONHECIDO, value: MAX_UINT256.toString(), nonce: 0, deadline: 1893456000 },
        }),
      ],
    },
  },
  {
    rotulo: 'Login assinando um texto',
    pedido: {
      method: 'personal_sign',
      origin: 'https://app.lina-demo.example',
      params: ['0x' + Array.from(new TextEncoder().encode('Entrar na Lina com esta carteira. Código: 8f2a91'), (b) => b.toString(16).padStart(2, '0')).join(''), EU],
    },
  },
  { rotulo: 'eth_sign (assinatura cega)', pedido: { method: 'eth_sign', origin: 'https://airdrop-tokens.xyz', params: [EU, '0x' + 'ab'.repeat(32)] } },
];

// Página pública "Isto é oficial?": a mesma verificação da extensão, rodando no navegador.
// O registro é baixado sem cache e só vale se a assinatura conferir com a chave embutida.
// Todo texto entra via textContent: nada vindo de fora é interpretado como HTML.

const EXEMPLOS: { rotulo: string; entrada: string }[] = [
  { rotulo: 'Site oficial', entrada: 'https://lina-demo.example' },
  { rotulo: 'Site imitando', entrada: 'https://lina-dem0.example/login' },
  { rotulo: 'Carteira oficial', entrada: '0x224d821f26aaa1258f4e9a8028efbc3102204117' },
  { rotulo: 'Comunicado oficial', entrada: 'LN-7K3P-Q9WD' },
  { rotulo: 'Comunicado cancelado', entrada: 'LN-2H8M-X4TR' },
  { rotulo: 'Perfil imitando', entrada: 'https://instagram.com/lina.demo.oficial' },
  {
    rotulo: 'Falso assessor',
    entrada:
      'Olá, sou seu assessor da Lina. URGENTE: sua conta será bloqueada hoje. Faça um Pix de R$ 97 para a chave 31999990000 para regularizar.',
  },
  { rotulo: 'E-mail imitando o Google', entrada: 'suporte@googIe.com' },
  { rotulo: 'Gmail fingindo ser a Lina', entrada: 'Lina Atendimento <suporte.lina@gmail.com>' },
  {
    rotulo: 'E-mail com remetente falsificado',
    entrada: [
      'Authentication-Results: mx.google.com;',
      '       spf=fail smtp.mailfrom=comunicados@lina-demo.example;',
      '       dmarc=fail (p=REJECT) header.from=lina-demo.example',
      'From: Lina <comunicados@lina-demo.example>',
      'Subject: Atualize seus dados',
      '',
      'Sua conta será suspensa hoje. Atualize seus dados no link: https://lina-atualizacao.com',
    ].join('\n'),
  },
  {
    rotulo: '"Conecte sua carteira"',
    entrada: 'Reembolso disponível: conecte sua carteira em https://lina-demo.app e assine a autorização para receber os valores.',
  },
];

type Estado = { ok: true; registry: Registry } | { ok: false; motivo: string };

async function carregarRegistro(): Promise<Estado> {
  // O navegador só libera a criptografia (crypto.subtle) em páginas HTTPS ou em localhost.
  if (!globalThis.crypto?.subtle) {
    return { ok: false, motivo: 'esta página precisa ser aberta por HTTPS para conferir a assinatura do registro' };
  }
  try {
    const res = await fetch('registry.signed.json', { cache: 'no-store' });
    if (!res.ok) return { ok: false, motivo: `o servidor respondeu ${res.status}` };
    const result = await verifySignedRegistry(await res.json(), REGISTRY_PUBLIC_KEY);
    if (result.ok) return { ok: true, registry: result.registry };
    // Chrome anterior ao 137 e Safari/Firefox antigos não conferem Ed25519: é o navegador, não o registro.
    if (/importKey|Unrecognized|NotSupported|not supported/i.test(result.reason)) {
      return { ok: false, motivo: 'seu navegador está desatualizado e não consegue conferir a assinatura. Atualize o navegador (Chrome 137 ou mais novo) e abra a página de novo' };
    }
    return { ok: false, motivo: result.reason };
  } catch (err) {
    return { ok: false, motivo: err instanceof Error ? err.message : String(err) };
  }
}

// ---------- "Minha empresa": a configuração que a empresa cria e compartilha ----------

const CHAVE_LOCAL = 'mineirinhos:meu-registro';
const EXEMPLO_FORMULARIO: FormularioRegistro = {
  empresa: 'Banco Azul',
  artigo: 'o',
  sites: 'bancoazul-demo.github.io\nbancoazul.example',
  carteiras: '0x8ba1f109551bd432803012645ac136ddd64dba72',
  perfis: 'instagram.com/bancoazul',
  golpes: 'premios-bancoazul.example\ninstagram.com/bancoazul.sorteios',
};

interface Guardado {
  doc: SignedRegistry;
  chavePublica: string;
}

/** Guarda só no navegador desta pessoa, para a configuração sobreviver a um recarregamento. Pode falhar: tudo funciona sem. */
function guardar(g: Guardado | null): void {
  try {
    if (g) localStorage.setItem(CHAVE_LOCAL, JSON.stringify({ doc: g.doc, chavePublica: g.chavePublica }));
    else localStorage.removeItem(CHAVE_LOCAL);
  } catch {
    // navegação privada ou armazenamento bloqueado
  }
}

function recuperar(): Guardado | null {
  try {
    const bruto = localStorage.getItem(CHAVE_LOCAL);
    return bruto ? (JSON.parse(bruto) as Guardado) : null;
  } catch {
    return null;
  }
}

const ROTULO_TIPO: Record<string, string> = { domain: 'site', wallet: 'carteira', profile: 'perfil', message: 'comunicado' };

async function init(): Promise<void> {
  const form = document.getElementById('form') as HTMLFormElement;
  const input = document.getElementById('input') as HTMLTextAreaElement;
  const button = document.getElementById('check') as HTMLButtonElement;
  const result = document.getElementById('result')!;
  const status = document.getElementById('registry-status')!;
  const exemplos = document.getElementById('examples')!;
  const seletor = document.querySelector('#verificar .seletor') as HTMLElement;

  const estado = await carregarRegistro();
  if (!estado.ok) {
    // Sem registro válido não emitimos selo nenhum: melhor admitir que não dá para confirmar.
    status.dataset.state = 'erro';
    status.textContent = `Não consigo confirmar nada agora: a configuração não passou na verificação (${estado.motivo}). Nenhum item será mostrado como oficial.`;
    input.disabled = true;
    button.disabled = true;
    exemplos.parentElement!.hidden = true;
    seletor.hidden = true;
    return;
  }
  const registroLina = estado.registry;

  // ---------- configuração ativa ----------
  // "Exemplo pronto: Lina": a configuração publicada da empresa fictícia (chave embutida).
  // "Minha empresa": a configuração criada aqui ou recebida por link; nenhuma (ainda não criada, ou adulterada) trava a conferência.
  let aba: 'lina' | 'minha' = 'lina';
  let meu: { registry: Registry; doc: SignedRegistry; chavePublica: string } | null = null;
  let adulterado = false;
  const ativo = (): Registry | null => (aba === 'lina' ? registroLina : adulterado ? null : (meu?.registry ?? null));

  const mostrarExemplos = (lista: { rotulo: string; entrada: string }[]) => {
    exemplos.replaceChildren(
      ...lista.map((ex) => {
        const b = el('button', 'chip', ex.rotulo);
        b.type = 'button';
        b.title = ex.entrada;
        b.addEventListener('click', () => {
          input.value = ex.entrada;
          run(ex.entrada);
        });
        return b;
      }),
    );
    exemplos.parentElement!.hidden = lista.length === 0;
  };

  const abaLina = document.getElementById('aba-lina') as HTMLButtonElement;
  const abaMinha = document.getElementById('aba-minha') as HTMLButtonElement;
  const nomeDa = document.getElementById('nome-da');
  const nomeA = document.getElementById('nome-a');

  const atualizar = () => {
    const reg = ativo();
    input.disabled = button.disabled = !reg;
    abaLina.setAttribute('aria-selected', String(aba === 'lina'));
    abaMinha.setAttribute('aria-selected', String(aba === 'minha'));
    abaMinha.textContent = meu ? meu.registry.nome : 'Minha empresa';
    // O texto acompanha a empresa ativa: "em nome do Banco Azul", "O Banco Azul nunca pede".
    const empresa = aba === 'minha' && meu ? meu.registry : registroLina;
    if (nomeDa) nomeDa.textContent = empresa.da();
    if (nomeA) nomeA.textContent = empresa.a(true);
    if (aba === 'lina') {
      status.dataset.state = 'ok';
      status.textContent = `Conferindo contra o exemplo pronto: ${registryLine(registroLina)} · ${registroLina.entries.length} itens`;
      mostrarExemplos(EXEMPLOS);
    } else if (adulterado) {
      status.dataset.state = 'erro';
      status.textContent = 'Não consigo confirmar nada agora: a assinatura da configuração não confere (ela foi adulterada). Nenhum item será mostrado como oficial.';
      mostrarExemplos([]);
    } else if (meu) {
      status.dataset.state = 'ok';
      status.textContent = `Conferindo contra a configuração de ${meu.registry.nome}, assinada · válida até ${new Date(meu.registry.expiresAt).toLocaleDateString('pt-BR')} · ${meu.registry.entries.length} itens`;
      mostrarExemplos(exemplosDoRegistro(meu.registry));
    } else {
      status.dataset.state = '';
      status.textContent = 'Você ainda não tem uma configuração. Crie a sua em "Configurar", logo acima, ou abra o link que a sua empresa mandou.';
      mostrarExemplos([]);
    }
  };

  const run = (value: string) => {
    const texto = value.trim();
    const reg = ativo();
    if (!texto || !reg) return;
    const falante = aba === 'lina' ? 'Lina' : reg.nome;
    result.replaceChildren(renderVerdict(verify(texto, reg), { registry: reg, falante }));
    result.focus();
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(input.value);
  });

  const trocarAba = (nova: 'lina' | 'minha') => {
    aba = nova;
    result.replaceChildren();
    input.value = '';
    atualizar();
  };
  abaLina.addEventListener('click', () => trocarAba('lina'));
  abaMinha.addEventListener('click', () => trocarAba('minha'));
  document.getElementById('ver-demo')?.addEventListener('click', () => trocarAba('lina'));
  const irParaVerificar = (nova: 'lina' | 'minha') => {
    trocarAba(nova);
    document.getElementById('verificar')!.scrollIntoView({ block: 'start' });
    input.focus({ preventScroll: true });
  };

  // ---------- configurar ----------
  const campos = {
    empresa: document.getElementById('m-empresa') as HTMLInputElement,
    sites: document.getElementById('m-sites') as HTMLTextAreaElement,
    carteiras: document.getElementById('m-carteiras') as HTMLTextAreaElement,
    perfis: document.getElementById('m-perfis') as HTMLTextAreaElement,
    golpes: document.getElementById('m-golpes') as HTMLTextAreaElement,
  };
  const erros = document.getElementById('m-erros')!;
  const assinado = document.getElementById('m-assinado')!;
  const btnAdulterar = document.getElementById('m-adulterar') as HTMLButtonElement;
  const btnDesfazer = document.getElementById('m-desfazer') as HTMLButtonElement;
  const btnCopiar = document.getElementById('m-copiar') as HTMLButtonElement;
  const campoLink = document.getElementById('m-link') as HTMLInputElement;

  const lerFormulario = (): FormularioRegistro => ({
    empresa: campos.empresa.value,
    artigo: (document.querySelector('input[name="m-artigo"]:checked') as HTMLInputElement | null)?.value === 'o' ? 'o' : 'a',
    sites: campos.sites.value,
    carteiras: campos.carteiras.value,
    perfis: campos.perfis.value,
    golpes: campos.golpes.value,
  });
  const preencher = (f: FormularioRegistro) => {
    campos.empresa.value = f.empresa;
    campos.sites.value = f.sites;
    campos.carteiras.value = f.carteiras;
    campos.perfis.value = f.perfis;
    campos.golpes.value = f.golpes ?? '';
    const radio = document.querySelector(`input[name="m-artigo"][value="${f.artigo === 'o' ? 'o' : 'a'}"]`) as HTMLInputElement | null;
    if (radio) radio.checked = true;
  };

  // A chave da empresa: só na memória, enquanto a página está aberta (ver core/meuRegistro.ts).
  let chaveDaEmpresa: ChaveDaEmpresa | null = null;
  let chaveNova = false;
  const statusChave = document.getElementById('m-chave-status')!;
  const arquivoChave = document.getElementById('m-arquivo-chave') as HTMLInputElement;
  document.getElementById('m-carregar-chave')!.addEventListener('click', () => arquivoChave.click());
  arquivoChave.addEventListener('change', async () => {
    const arquivo = arquivoChave.files?.[0];
    arquivoChave.value = '';
    if (!arquivo) return;
    try {
      chaveDaEmpresa = await lerArquivoDaChave(JSON.parse(await arquivo.text()));
      chaveNova = false;
      const impressao = await impressaoDigital(chaveDaEmpresa.publica);
      const diferente = meu && meu.chavePublica !== chaveDaEmpresa.publica;
      statusChave.textContent = `Chave da empresa carregada (impressão ${impressao}). As próximas assinaturas saem com ela.${
        diferente ? ' Atenção: ela é diferente da configuração atual desta página.' : ''
      }`;
    } catch (err) {
      statusChave.textContent = err instanceof Error ? err.message : 'Não consegui ler este arquivo.';
    }
  });
  document.getElementById('m-baixar-chave')!.addEventListener('click', () => {
    if (!chaveDaEmpresa || !meu) return;
    const a = document.createElement('a');
    a.href = `data:application/json;charset=utf-8,${encodeURIComponent(arquivoDaChave(chaveDaEmpresa, meu.registry.nome))}`;
    a.download = `chave-${meu.registry.nome.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-')}.json`;
    a.click();
  });

  const linkDe = (m: NonNullable<typeof meu>) => `${location.origin}${location.pathname}#${codificarLink(m.doc, m.chavePublica)}`;

  /** Mostra o resultado de "Assinar": o link para a equipe, a impressão digital e a configuração assinada. */
  const mostrarAssinado = async (doc: SignedRegistry) => {
    if (!meu) return;
    assinado.hidden = false;
    document.getElementById('m-nome')!.textContent = meu.registry.nome;
    campoLink.value = linkDe(meu);
    document.getElementById('m-impressao')!.textContent = await impressaoDigital(meu.chavePublica);
    const primeiro = meu.registry.entries.find((e) => e.type === 'domain' && e.status === 'active')?.value;
    document.getElementById('m-endereco-publicacao')!.textContent = primeiro ? `https://${primeiro}/.well-known/e-oficial.json` : 'https://<seu site>/.well-known/e-oficial.json';
    document.getElementById('m-chave')!.textContent = meu.chavePublica;
    document.getElementById('m-json')!.textContent = JSON.stringify(doc, null, 2);
    // Enquanto a chave estiver na memória, dá para baixá-la; logo depois de criada, o aviso para guardar.
    document.getElementById('m-guardar-chave')!.hidden = !(chaveDaEmpresa && chaveDaEmpresa.publica === meu.chavePublica);
    btnAdulterar.hidden = adulterado;
    btnDesfazer.hidden = !adulterado;
    document.getElementById('m-adulterado')!.hidden = !adulterado;
  };

  /** Confere a assinatura de verdade (a mesma função da extensão) e passa a usar a configuração. */
  const usar = async (doc: SignedRegistry, chavePublica: string): Promise<boolean> => {
    const r = await verifySignedRegistry(doc, chavePublica);
    if (!r.ok || problemasDaConfiguracaoRecebida(r.registry).length > 0) return false;
    meu = { registry: r.registry, doc, chavePublica };
    adulterado = false;
    guardar({ doc, chavePublica });
    return true;
  };

  document.getElementById('form-minha')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    erros.hidden = true;
    let assinatura: { doc: SignedRegistry; chavePublica: string };
    try {
      const payload = montarPayload(lerFormulario());
      if (!chaveDaEmpresa) {
        // Já existe uma configuração e a chave dela não foi carregada: assinar agora troca a chave. A pessoa decide sabendo disso.
        if (meu) {
          const impressaoAtual = await impressaoDigital(meu.chavePublica);
          const seguir = window.confirm(
            `Você já tem uma configuração assinada (impressão ${impressaoAtual}), mas a chave da empresa não está carregada.\n\nAssinar agora cria uma chave NOVA: a impressão digital muda, e quem adicionou a empresa pelo site recebe um alerta em vez da atualização.\n\nPara manter a mesma, clique em Cancelar e use "Já tenho a chave da empresa". Continuar com uma chave nova?`,
          );
          if (!seguir) return;
        }
        chaveDaEmpresa = await gerarChave();
        chaveNova = true;
      }
      assinatura = await assinarCom(payload, chaveDaEmpresa);
    } catch (err) {
      const problemas = err instanceof ErroDoFormulario ? err.problemas : [`Não consegui assinar: ${err instanceof Error ? err.message : String(err)}`];
      erros.replaceChildren(...problemas.map((p) => el('li', undefined, p)));
      erros.hidden = false;
      return;
    }
    if (await usar(assinatura.doc, assinatura.chavePublica)) {
      if (chaveNova) statusChave.textContent = 'Chave da empresa criada agora: baixe-a logo abaixo e guarde em lugar seguro.';
      chaveNova = false;
      await mostrarAssinado(assinatura.doc);
      aba = 'minha';
      result.replaceChildren();
      atualizar();
      assinado.scrollIntoView({ block: 'nearest' });
    }
  });
  document.getElementById('m-exemplo')!.addEventListener('click', () => preencher(EXEMPLO_FORMULARIO));
  document.getElementById('m-testar')!.addEventListener('click', () => irParaVerificar('minha'));
  // O arquivo a publicar em https://<site>/.well-known/e-oficial.json: a mesma configuração assinada do link.
  document.getElementById('m-baixar')!.addEventListener('click', () => {
    if (!meu || adulterado) return;
    const conteudo = JSON.stringify({ doc: meu.doc, chavePublica: meu.chavePublica }, null, 2);
    const a = document.createElement('a');
    a.href = `data:application/json;charset=utf-8,${encodeURIComponent(conteudo)}`;
    a.download = 'e-oficial.json';
    a.click();
  });

  // Levar a configuração para a extensão: a página só PEDE para abrir a tela de importação dela (ponte.ts);
  // quem aceita é a pessoa, numa página da própria extensão.
  const statusExtensao = document.getElementById('m-extensao-status')!;
  document.getElementById('m-extensao')!.addEventListener('click', () => {
    if (!meu || adulterado) return;
    let respondeu = false;
    const ouvir = (ev: MessageEvent) => {
      if (ev.source !== window || (ev.data as { fonte?: string })?.fonte !== 'mineirinhos-extensao') return;
      respondeu = true;
      statusExtensao.textContent = 'Abrimos a tela da extensão numa aba nova: confira a impressão digital e aceite lá.';
    };
    window.addEventListener('message', ouvir);
    window.postMessage({ fonte: 'mineirinhos-site', tipo: 'abrir-importacao', link: `#${codificarLink(meu.doc, meu.chavePublica)}` }, location.origin);
    setTimeout(() => {
      window.removeEventListener('message', ouvir);
      if (!respondeu) statusExtensao.textContent = 'Não encontramos a extensão "É oficial?" neste navegador. Ela está no repositório (pasta extension/dist): depois de instalar, clique de novo.';
    }, 1500);
  });

  btnCopiar.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(campoLink.value);
      btnCopiar.textContent = 'Copiado!';
    } catch {
      campoLink.select(); // sem permissão para a área de transferência: a pessoa copia com Ctrl+C
      btnCopiar.textContent = 'Selecionado: Ctrl+C';
    }
    setTimeout(() => (btnCopiar.textContent = 'Copiar link'), 2500);
  });

  btnAdulterar.addEventListener('click', async () => {
    if (!meu) return;
    const falso = adulterar(meu.doc);
    adulterado = !(await verifySignedRegistry(falso, meu.chavePublica)).ok; // falha: é o ponto da demonstração
    await mostrarAssinado(falso);
    aba = 'minha';
    result.replaceChildren();
    atualizar();
  });
  btnDesfazer.addEventListener('click', async () => {
    if (!meu) return;
    adulterado = false;
    await mostrarAssinado(meu.doc);
    atualizar();
  });

  // ---------- receber um link de configuração ----------
  const dialogo = document.getElementById('importar') as HTMLDialogElement;
  const limparLink = () => history.replaceState(null, '', location.pathname + location.search);
  const mostrarErroDoLink = (texto: string) => {
    document.getElementById('i-ok')!.hidden = true;
    document.getElementById('i-erro')!.hidden = false;
    document.getElementById('i-erro-texto')!.textContent = texto;
    dialogo.showModal();
  };
  document.getElementById('i-fechar')!.addEventListener('click', () => {
    dialogo.close();
    limparLink();
  });

  /** O link é dado não confiável: confere a assinatura e deixa a PESSOA decidir, vendo o que está aceitando. */
  const receber = async (hash: string) => {
    const recebido = decodificarLink(hash);
    if (!recebido) return mostrarErroDoLink('Este link de configuração está quebrado ou incompleto. Peça um novo para quem mandou.');
    const r = await verifySignedRegistry(recebido.doc, recebido.chavePublica).catch(() => null);
    if (!r?.ok) {
      return mostrarErroDoLink(
        `Esta configuração não pode ser usada: ${r?.reason === 'registro expirado' ? 'ela venceu. Peça a versão atual para quem mandou.' : 'a assinatura não confere, ou seja, alguém mexeu nela depois de assinada. Não use e avise quem mandou.'}`,
      );
    }
    // A assinatura só prova que ninguém mexeu depois; o conteúdo pode ter sido montado à mão por um golpista.
    const problemas = problemasDaConfiguracaoRecebida(r.registry);
    if (problemas.length > 0) return mostrarErroDoLink(`Esta configuração foi recusada: ${problemas.join(' ')} Não use e avise quem mandou.`);
    document.getElementById('i-ok')!.hidden = false;
    document.getElementById('i-erro')!.hidden = true;
    document.getElementById('i-nome')!.textContent = r.registry.nome;
    document.getElementById('i-itens')!.replaceChildren(
      ...r.registry.entries
        .filter((e) => e.status === 'active' || e.status === 'golpe')
        .map((e) => el('li', undefined, `${e.status === 'golpe' ? 'golpe denunciado · ' : ''}${ROTULO_TIPO[e.type] ?? e.type}: ${e.value}`)),
    );
    document.getElementById('i-impressao')!.textContent = await impressaoDigital(recebido.chavePublica);
    const substitui = document.getElementById('i-substitui')!;
    substitui.hidden = !meu || meu.chavePublica === recebido.chavePublica;
    substitui.textContent = meu ? `Isto substitui a configuração que você usa hoje (${meu.registry.nome}).` : '';
    dialogo.showModal();
    document.getElementById('i-aceitar')!.onclick = async () => {
      dialogo.close();
      limparLink();
      if (await usar(recebido.doc, recebido.chavePublica)) {
        preencher(formularioDe(r.registry));
        await mostrarAssinado(recebido.doc);
        irParaVerificar('minha');
      }
    };
    document.getElementById('i-recusar')!.onclick = () => {
      dialogo.close();
      limparLink();
    };
  };

  // Configuração de uma visita anterior: só volta se a assinatura ainda conferir (e não estiver vencida).
  const anterior = recuperar();
  if (anterior && (await usar(anterior.doc, anterior.chavePublica).catch(() => false))) {
    preencher(formularioDe(meu!.registry));
    await mostrarAssinado(anterior.doc);
    aba = 'minha';
  }
  atualizar();
  if (location.hash.startsWith('#config=')) await receber(location.hash);
  window.addEventListener('hashchange', () => {
    if (location.hash.startsWith('#config=')) void receber(location.hash);
  });

  // ---------- antes de assinar ----------
  const txForm = document.getElementById('tx-form') as HTMLFormElement;
  const txInput = document.getElementById('tx-input') as HTMLTextAreaElement;
  const txResult = document.getElementById('tx-result')!;
  const txExemplos = document.getElementById('tx-examples')!;

  const analisar = (texto: string) => {
    let pedido: WalletRequest;
    try {
      const obj = JSON.parse(texto) as unknown;
      if (!obj || typeof obj !== 'object' || typeof (obj as WalletRequest).method !== 'string') throw new Error('falta o campo "method"');
      pedido = obj as WalletRequest;
    } catch (err) {
      txResult.replaceChildren(el('p', 'form-error', `Não consegui ler o pedido: ${err instanceof Error ? err.message : String(err)}. Cole um JSON como o dos exemplos.`));
      return;
    }
    txResult.replaceChildren(renderWalletVerdict(analyzeWalletRequest(pedido, registroLina)));
  };

  txForm.addEventListener('submit', (e) => {
    e.preventDefault();
    analisar(txInput.value);
  });
  for (const ex of EXEMPLOS_CARTEIRA) {
    const b = el('button', 'chip', ex.rotulo);
    b.type = 'button';
    b.addEventListener('click', () => {
      txInput.value = JSON.stringify(ex.pedido, null, 2);
      analisar(txInput.value);
    });
    txExemplos.append(b);
  }
  // ?tx=N abre o exemplo N (útil para o vídeo e para links diretos)
  const txIdx = Number(new URLSearchParams(location.search).get('tx'));
  const txEx = Number.isInteger(txIdx) ? EXEMPLOS_CARTEIRA[txIdx] : undefined;
  if (new URLSearchParams(location.search).has('tx') && txEx) {
    txInput.value = JSON.stringify(txEx.pedido, null, 2);
    analisar(txInput.value);
    document.getElementById('demonstracao')!.scrollIntoView({ block: 'start' });
  }

  // ?q= vem do "Sair daqui" da extensão, que confere contra a Lina: a página explica com a mesma configuração.
  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    trocarAba('lina');
    input.value = q.slice(0, 100000);
    run(input.value);
    document.getElementById('verificar')!.scrollIntoView({ block: 'start' });
  }
}

void init();
