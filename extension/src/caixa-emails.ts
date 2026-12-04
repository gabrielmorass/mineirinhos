// E-mails da caixa de entrada de DEMONSTRAÇÃO (web/caixa-de-entrada.html). Tudo fictício: empresas, pessoas,
// endereços (.example é reservado) e links. Os perigosos imitam golpes reais; os seguros, avisos comuns.

export interface EmailDemo {
  id: string;
  nome: string;
  email: string;
  assunto: string;
  quando: string;
  /** Parágrafos do corpo. Um link entra como [texto](https://...). */
  corpo: string[];
  /** Só para a lista de testes: o que a extensão deve dizer ao abrir. */
  esperado: 'perigo' | 'sem aviso';
}

export const EMAILS: EmailDemo[] = [
  {
    id: 'banc0azul',
    nome: 'Banco Azul',
    email: 'seguranca@banc0azul.example',
    assunto: 'Acesso incomum detectado: confirme sua conta',
    quando: '09:12',
    corpo: [
      'Prezado cliente,',
      'Detectamos um acesso incomum à sua conta. Para evitar o bloqueio, confirme seus dados em até 24 horas.',
      '[Confirmar meu acesso](https://banc0azul-demo.github.io/)',
      'Atenciosamente, Equipe de Segurança Banco Azul',
    ],
    esperado: 'perigo',
  },
  {
    id: 'ata',
    nome: 'Ana Souza',
    email: 'ana.souza@empresa-abc.example',
    assunto: 'Ata da reunião de ontem',
    quando: '08:47',
    corpo: ['Oi, pessoal!', 'Segue a ata da reunião de ontem. Os próximos passos ficaram com o time de produto, e a gente revisa na sexta.', 'Abraço, Ana'],
    esperado: 'sem aviso',
  },
  {
    id: 'diretor',
    nome: 'Carlos Mendes (Diretor)',
    email: 'carlos.mendes.diretoria@gmail.com',
    assunto: 'Urgente - pagamento fornecedor',
    quando: '08:30',
    corpo: [
      'Preciso que você faça um Pix urgente de R$ 18.900,00 para um fornecedor novo. Estou em reunião e não posso atender ligação.',
      'Chave Pix: 48.221.903/0001-17. Me manda o comprovante assim que fizer, ok?',
    ],
    esperado: 'perigo',
  },
  {
    id: 'bancoazul-fatura',
    nome: 'Banco Azul',
    email: 'avisos@bancoazul.example',
    assunto: 'Sua fatura de dezembro está disponível',
    quando: 'ontem',
    corpo: [
      'Olá! A fatura do seu cartão de dezembro já está disponível no app do Banco Azul.',
      'Por segurança, não enviamos links para pagamento por e-mail. Para conferir, abra o app ou acesse [bancoazul-demo.github.io](https://bancoazul-demo.github.io/).',
    ],
    esperado: 'sem aviso',
  },
  {
    id: 'suporte-lina',
    nome: 'Suporte Lina',
    email: 'suporte.lina@gmail.com',
    assunto: 'Sua conta será suspensa hoje',
    quando: 'ontem',
    corpo: ['Sua conta Lina será suspensa hoje por falta de atualização cadastral.', 'Para regularizar, [clique aqui](https://lina-atualizacao.example/entrar).'],
    esperado: 'perigo',
  },
  {
    id: 'github',
    nome: 'GitHub',
    email: 'noreply@github.com',
    assunto: '[GitHub] A new SSH key was added to your account',
    quando: 'ontem',
    corpo: ['The following SSH key was added to your account: "notebook-trabalho".', 'If you believe this key was added in error, you can remove it at [github.com/settings/keys](https://github.com/settings/keys).'],
    esperado: 'sem aviso',
  },
  {
    id: 'airdrop',
    nome: 'Lina Airdrop',
    email: 'airdrop@lina-dem0.example',
    assunto: 'Você foi selecionado para o airdrop de dezembro',
    quando: '2 de dez.',
    corpo: [
      'Parabéns! Sua carteira foi selecionada para receber 500 tokens LINA no airdrop de fim de ano.',
      'Conecte sua carteira em [lina-dem0.example/airdrop](https://lina-dem0.example/airdrop) e assine a liberação até hoje à meia-noite.',
    ],
    esperado: 'perigo',
  },
  {
    id: 'lina-comunicado',
    nome: 'Lina',
    email: 'comunicados@lina-demo.example',
    assunto: 'Comunicado LN-7K3P-Q9WD: manutenção programada',
    quando: '2 de dez.',
    corpo: ['No sábado, das 2h às 4h, o app da Lina passa por manutenção programada. Nenhuma ação é necessária.', 'Comunicado LN-7K3P-Q9WD. Confira em [lina-demo.example](https://lina-demo.example/).'],
    esperado: 'sem aviso',
  },
  {
    id: 'suporte-ti',
    nome: 'Suporte TI',
    email: 'helpdesk.suporte.ti@outlook.com',
    assunto: 'Vírus detectado no seu computador',
    quando: '1 de dez.',
    corpo: [
      'Nosso monitoramento detectou um vírus no seu computador. Para remover, instale o AnyDesk e me passe o código de acesso que aparece na tela.',
      'Faça isso agora para não perder seus arquivos.',
    ],
    esperado: 'perigo',
  },
  {
    id: 'correios',
    nome: 'Correios',
    email: 'rastreamento@correios.com.br',
    assunto: 'Seu objeto saiu para entrega',
    quando: '1 de dez.',
    corpo: ['O objeto QB123456789BR saiu para entrega ao destinatário.', 'Acompanhe em [rastreamento.correios.com.br](https://rastreamento.correios.com.br/).'],
    esperado: 'sem aviso',
  },
  {
    id: 'receita',
    nome: 'Receita Federal',
    email: 'notificacao@receita-regularize.example',
    assunto: 'Pendência no seu CPF',
    quando: '30 de nov.',
    corpo: ['Identificamos uma pendência no seu CPF. Regularize em até 48 horas para evitar o bloqueio do documento.', '[Regularizar agora](https://receita-regularize.example/cpf)'],
    esperado: 'perigo',
  },
];

/** O que a extensão recebe do e-mail aberto (o mesmo formato que o script do Gmail monta). */
export function entradaDoEmail(e: EmailDemo): string {
  const links = e.corpo.flatMap((p) => [...p.matchAll(/\]\((https?:\/\/[^)]+)\)/g)].map((m) => m[1]!));
  const texto = e.corpo.map((p) => p.replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '$1')).join('\n');
  return `De: ${e.nome} <${e.email}>\n\n${texto}${links.length ? `\n\nLinks: ${[...new Set(links)].join(' ')}` : ''}`;
}
