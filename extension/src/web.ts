import { REGISTRY_PUBLIC_KEY } from './core/publicKey.ts';
import { verifySignedRegistry, type Registry } from './core/registry.ts';
import { verify } from './core/verify.ts';
import { el, registryLine, renderVerdict } from './ui/render.ts';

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
  {
    rotulo: '"Conecte sua carteira"',
    entrada: 'Reembolso disponível: conecte sua carteira em https://lina-demo.app e assine a autorização para receber os valores.',
  },
];

type Estado = { ok: true; registry: Registry } | { ok: false; motivo: string };

async function carregarRegistro(): Promise<Estado> {
  try {
    const res = await fetch('registry.signed.json', { cache: 'no-store' });
    if (!res.ok) return { ok: false, motivo: `o servidor respondeu ${res.status}` };
    const result = await verifySignedRegistry(await res.json(), REGISTRY_PUBLIC_KEY);
    return result.ok ? { ok: true, registry: result.registry } : { ok: false, motivo: result.reason };
  } catch (err) {
    return { ok: false, motivo: err instanceof Error ? err.message : String(err) };
  }
}

async function init(): Promise<void> {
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

  const q = new URLSearchParams(location.search).get('q');
  if (q) {
    input.value = q.slice(0, 10000);
    run(input.value);
  }
}

void init();
