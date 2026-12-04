import { REGISTRY_PUBLIC_KEY } from './core/publicKey.ts';
import { verifySignedRegistry, type Registry, type SignedRegistry } from './core/registry.ts';
import { adulterar, assinar, ErroDoFormulario, exemplosDoRegistro, montarPayload, type FormularioRegistro } from './core/meuRegistro.ts';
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

// ---------- "Minha empresa": registro de teste montado na página ----------

const CHAVE_LOCAL = 'mineirinhos:meu-registro';
const EXEMPLO_FORMULARIO: FormularioRegistro = {
  empresa: 'Banco Azul',
  artigo: 'o',
  sites: 'bancoazul.com.br\nbancoazul.app',
  carteiras: '0x8ba1f109551bd432803012645ac136ddd64dba72',
  perfis: 'instagram.com/bancoazul',
};

interface Guardado {
  doc: SignedRegistry;
  chavePublica: string;
  formulario: FormularioRegistro;
}

/** Guarda só no navegador desta pessoa, para a configuração sobreviver a um recarregamento. Pode falhar: tudo funciona sem. */
function guardar(g: Guardado | null): void {
  try {
    if (g) localStorage.setItem(CHAVE_LOCAL, JSON.stringify(g));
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

async function init(): Promise<void> {
  const form = document.getElementById('form') as HTMLFormElement;
  const input = document.getElementById('input') as HTMLTextAreaElement;
  const button = document.getElementById('check') as HTMLButtonElement;
  const result = document.getElementById('result')!;
  const status = document.getElementById('registry-status')!;
  const exemplos = document.getElementById('examples')!;
  const seletor = document.querySelector('.seletor') as HTMLElement;

  const estado = await carregarRegistro();
  if (!estado.ok) {
    // Sem registro válido não emitimos selo nenhum: melhor admitir que não dá para confirmar.
    status.dataset.state = 'erro';
    status.textContent = `Não consigo confirmar nada agora: o registro oficial não passou na verificação (${estado.motivo}). Nenhum item será mostrado como oficial. Na dúvida, fale com a Lina pelo app.`;
    input.disabled = true;
    button.disabled = true;
    exemplos.parentElement!.hidden = true;
    seletor.hidden = true;
    return;
  }
  const registroLina = estado.registry;

  // ---------- registro ativo ----------
  // Na aba "Lina", o registro publicado (chave embutida). Na aba "Minha empresa", o registro de teste da pessoa,
  // ou nenhum (ainda não assinado, ou adulterado): aí a página se recusa a confirmar qualquer coisa.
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

  const nomeDa = document.getElementById('nome-da');
  const nomeA = document.getElementById('nome-a');
  const atualizar = () => {
    const reg = ativo();
    // O texto da página acompanha a empresa ativa: "em nome do Banco Azul", "O Banco Azul nunca pede".
    const empresa = aba === 'minha' && meu ? meu.registry : registroLina;
    if (nomeDa) nomeDa.textContent = empresa.da();
    if (nomeA) nomeA.textContent = empresa.a(true);
    input.disabled = button.disabled = !reg;
    if (aba === 'lina') {
      status.dataset.state = 'ok';
      status.textContent = `${registryLine(registroLina)} · ${registroLina.entries.length} itens`;
      mostrarExemplos(EXEMPLOS);
    } else if (adulterado) {
      status.dataset.state = 'erro';
      status.textContent = 'Não consigo confirmar nada agora: a assinatura do registro não confere (ele foi adulterado). Nenhum item será mostrado como oficial.';
      mostrarExemplos([]);
    } else if (meu) {
      status.dataset.state = 'ok';
      status.textContent = `Registro de teste de ${meu.registry.nome}, assinado neste navegador · válido até ${new Date(meu.registry.expiresAt).toLocaleDateString('pt-BR')} · ${meu.registry.entries.length} itens · só vale nesta página`;
      mostrarExemplos(exemplosDoRegistro(meu.registry));
    } else {
      status.dataset.state = '';
      status.textContent = 'Monte e assine o seu registro acima para começar a conferir.';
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

  // ---------- abas ----------
  const abaLina = document.getElementById('aba-lina') as HTMLButtonElement;
  const abaMinha = document.getElementById('aba-minha') as HTMLButtonElement;
  const painelMinha = document.getElementById('painel-minha')!;
  const txPainel = document.getElementById('tx-painel')!;
  const txSoLina = document.getElementById('tx-so-lina')!;
  const trocarAba = (nova: 'lina' | 'minha') => {
    aba = nova;
    abaLina.setAttribute('aria-selected', String(nova === 'lina'));
    abaMinha.setAttribute('aria-selected', String(nova === 'minha'));
    painelMinha.hidden = nova !== 'minha';
    txPainel.hidden = nova !== 'lina';
    txSoLina.hidden = nova === 'lina';
    result.replaceChildren();
    input.value = '';
    atualizar();
  };
  abaLina.addEventListener('click', () => trocarAba('lina'));
  abaMinha.addEventListener('click', () => trocarAba('minha'));

  // ---------- formulário "Monte o seu registro" ----------
  const campos = {
    empresa: document.getElementById('m-empresa') as HTMLInputElement,
    sites: document.getElementById('m-sites') as HTMLTextAreaElement,
    carteiras: document.getElementById('m-carteiras') as HTMLTextAreaElement,
    perfis: document.getElementById('m-perfis') as HTMLTextAreaElement,
  };
  const erros = document.getElementById('m-erros')!;
  const assinado = document.getElementById('m-assinado')!;
  const chave = document.getElementById('m-chave')!;
  const json = document.getElementById('m-json')!;
  const btnAdulterar = document.getElementById('m-adulterar') as HTMLButtonElement;
  const btnDesfazer = document.getElementById('m-desfazer') as HTMLButtonElement;
  const explicacao = document.getElementById('m-adulterado')!;

  const lerFormulario = (): FormularioRegistro => ({
    empresa: campos.empresa.value,
    artigo: (document.querySelector('input[name="m-artigo"]:checked') as HTMLInputElement | null)?.value === 'o' ? 'o' : 'a',
    sites: campos.sites.value,
    carteiras: campos.carteiras.value,
    perfis: campos.perfis.value,
  });
  const preencher = (f: FormularioRegistro) => {
    campos.empresa.value = f.empresa;
    campos.sites.value = f.sites;
    campos.carteiras.value = f.carteiras;
    campos.perfis.value = f.perfis;
    const radio = document.querySelector(`input[name="m-artigo"][value="${f.artigo === 'o' ? 'o' : 'a'}"]`) as HTMLInputElement | null;
    if (radio) radio.checked = true;
  };

  const mostrarAssinado = (doc: SignedRegistry) => {
    assinado.hidden = false;
    chave.textContent = meu?.chavePublica ?? '';
    json.textContent = JSON.stringify(doc, null, 2);
    btnAdulterar.hidden = adulterado;
    btnDesfazer.hidden = !adulterado;
    explicacao.hidden = !adulterado;
  };

  /** Confere a assinatura de verdade (a mesma função da extensão), inclusive depois de adulterar. */
  const usar = async (doc: SignedRegistry, chavePublica: string): Promise<boolean> => {
    const r = await verifySignedRegistry(doc, chavePublica);
    if (!r.ok) return false;
    meu = { registry: r.registry, doc, chavePublica };
    return true;
  };

  document.getElementById('form-minha')!.addEventListener('submit', async (e) => {
    e.preventDefault();
    erros.hidden = true;
    let formulario: FormularioRegistro;
    let doc: SignedRegistry;
    let chavePublica: string;
    try {
      formulario = lerFormulario();
      ({ doc, chavePublica } = await assinar(montarPayload(formulario)));
    } catch (err) {
      const problemas = err instanceof ErroDoFormulario ? err.problemas : [`Não consegui assinar: ${err instanceof Error ? err.message : String(err)}`];
      erros.replaceChildren(...problemas.map((p) => el('li', undefined, p)));
      erros.hidden = false;
      return;
    }
    adulterado = false;
    if (await usar(doc, chavePublica)) {
      guardar({ doc, chavePublica, formulario });
      mostrarAssinado(doc);
      result.replaceChildren();
      atualizar();
      input.focus();
    }
  });
  document.getElementById('m-exemplo')!.addEventListener('click', () => preencher(EXEMPLO_FORMULARIO));

  btnAdulterar.addEventListener('click', async () => {
    if (!meu) return;
    const falso = adulterar(meu.doc);
    const r = await verifySignedRegistry(falso, meu.chavePublica); // falha: é o ponto da demonstração
    adulterado = !r.ok;
    mostrarAssinado(falso);
    result.replaceChildren();
    atualizar();
  });
  btnDesfazer.addEventListener('click', () => {
    if (!meu) return;
    adulterado = false;
    mostrarAssinado(meu.doc);
    atualizar();
  });

  // Configuração de uma visita anterior: só volta se a assinatura ainda conferir (e não estiver vencida).
  const anterior = recuperar();
  if (anterior && (await usar(anterior.doc, anterior.chavePublica).catch(() => false))) {
    preencher(anterior.formulario);
    mostrarAssinado(anterior.doc);
  }

  atualizar();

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
    document.getElementById('tx-title')!.scrollIntoView({ block: 'start' });
  }

  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    input.value = q.slice(0, 100000);
    run(input.value);
  }
}

void init();
