import { textoCompartilhado } from './compartilhar.ts';
import { REGISTRY_PUBLIC_KEY } from './core/publicKey.ts';
import { verifySignedRegistry, type Registry } from './core/registry.ts';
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

// ---------- página instalável (PWA) ----------

/** Evento do Chrome que permite mostrar o "Instalar" na hora certa (não está nos tipos do TypeScript). */
interface PedidoDeInstalacao extends Event {
  prompt: () => Promise<void>;
}

function prepararInstalacao(): void {
  // Service worker: a página abre offline e o Android aceita instalar. Sem ele, a página funciona igual.
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => void navigator.serviceWorker.register('sw.js').catch(() => undefined));
  }
  const botao = document.getElementById('instalar') as HTMLButtonElement | null;
  const dica = document.getElementById('instalar-dica');
  let pedido: PedidoDeInstalacao | null = null;
  window.addEventListener('beforeinstallprompt', (ev) => {
    ev.preventDefault();
    pedido = ev as PedidoDeInstalacao;
    if (botao) botao.hidden = false;
    if (dica) dica.hidden = true;
  });
  botao?.addEventListener('click', () => {
    void pedido?.prompt();
    pedido = null;
    botao.hidden = true;
  });
  window.addEventListener('appinstalled', () => {
    if (botao) botao.hidden = true;
    if (dica) {
      dica.hidden = false;
      dica.textContent = 'Instalado. Agora "É oficial?" aparece no Compartilhar do WhatsApp.';
    }
  });
  // Já aberta como app instalado: não precisa oferecer de novo.
  if (window.matchMedia?.('(display-mode: standalone)').matches && dica) dica.textContent = 'Você está usando o app instalado.';
}

async function init(): Promise<void> {
  prepararInstalacao();
  const form = document.getElementById('form') as HTMLFormElement;
  const input = document.getElementById('input') as HTMLTextAreaElement;
  const button = document.getElementById('check') as HTMLButtonElement;
  const result = document.getElementById('result')!;
  const status = document.getElementById('registry-status')!;
  const exemplos = document.getElementById('examples')!;

  const estado = await carregarRegistro();
  if (estado.ok) {
    status.dataset.state = 'ok';
    status.textContent = `${registryLine(estado.registry)} · ${estado.registry.entries.length} itens`;
  } else {
    // Sem registro válido não emitimos selo nenhum: melhor admitir que não dá para confirmar.
    status.dataset.state = 'erro';
    status.textContent = `Não consigo confirmar nada agora: o registro oficial não passou na verificação (${estado.motivo}). Nenhum item será mostrado como oficial. Na dúvida, fale com a Lina pelo app.`;
    input.disabled = true;
    button.disabled = true;
    exemplos.parentElement!.hidden = true;
    return;
  }
  const registry = estado.registry;

  const run = (value: string) => {
    const texto = value.trim();
    if (!texto) return;
    result.replaceChildren(renderVerdict(verify(texto, registry), { registry }));
    result.focus();
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    run(input.value);
  });
  input.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) run(input.value);
  });

  for (const ex of EXEMPLOS) {
    const b = el('button', 'chip', ex.rotulo);
    b.type = 'button';
    b.title = ex.entrada;
    b.addEventListener('click', () => {
      input.value = ex.entrada;
      run(ex.entrada);
    });
    exemplos.append(b);
  }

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
    txResult.replaceChildren(renderWalletVerdict(analyzeWalletRequest(pedido, registry)));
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

  // "Colar": no celular, colar numa caixa de texto é trabalhoso (e é o caminho do iPhone, que não tem o Compartilhar).
  const colar = document.getElementById('colar') as HTMLButtonElement | null;
  if (colar && navigator.clipboard?.readText) {
    colar.hidden = false;
    colar.addEventListener('click', async () => {
      try {
        const texto = (await navigator.clipboard.readText()).trim();
        if (!texto) return;
        input.value = texto.slice(0, 100000);
        run(input.value);
      } catch {
        input.focus(); // sem permissão para ler: a pessoa cola com o teclado
      }
    });
  }

  const params = new URLSearchParams(location.search);
  // Mensagem compartilhada pelo WhatsApp (ou outro app) com a página instalada: analisa na hora.
  const compartilhado = textoCompartilhado(params);
  if (compartilhado) {
    input.value = compartilhado;
    run(compartilhado);
    const aviso = document.getElementById('compartilhado')!;
    aviso.hidden = false;
    aviso.scrollIntoView({ block: 'start' }); // no celular, o resultado é o que importa: vai direto para ele
    // A mensagem não fica na barra de endereço nem no histórico do navegador.
    history.replaceState(null, '', location.pathname);
    return;
  }

  const q = params.get('q');
  if (q) {
    input.value = q.slice(0, 100000);
    run(input.value);
  }
}

void init();
