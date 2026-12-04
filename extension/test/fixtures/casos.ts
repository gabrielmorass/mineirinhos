import type { Risk } from '../../src/core/heuristics.ts';
import type { Status } from '../../src/core/verify.ts';

/**
 * Casos de demonstração: legítimos e maliciosos.
 * Servem de teste automatizado e da base para a taxa de falsos positivos na apresentação.
 * Ao achar um erro novo, adicione o caso aqui ANTES de corrigir.
 */
export interface Caso {
  nome: string;
  entrada: string;
  legitimo: boolean;
  status: Status;
  risco: Risk;
}

export const CASOS: Caso[] = [
  // ---------- legítimos ----------
  { nome: 'site oficial', entrada: 'https://lina-demo.example', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'subdomínio oficial', entrada: 'https://app.lina-demo.example/login', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'domínio sem https://', entrada: 'lina-demo.example', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'carteira oficial', entrada: '0x224d821f26aaa1258f4e9a8028efbc3102204117', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'Instagram oficial', entrada: 'https://www.instagram.com/lina.demo/', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'perfil oficial só com @', entrada: '@linademo', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'WhatsApp oficial', entrada: 'https://wa.me/5500000000001', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'código de comunicado', entrada: 'LN-7K3P-Q9WD', legitimo: true, status: 'oficial', risco: 'baixo' },
  {
    nome: 'comunicado oficial completo',
    entrada:
      'Olá! Informamos manutenção programada do app em 02/12, das 01h às 03h. Nenhuma ação é necessária. Código do comunicado: LN-7K3P-Q9WD. Confira em https://lina-demo.example/comunicados',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'aviso de segurança legítimo (negações)',
    entrada: 'Lembrete da Lina: nunca pedimos sua senha, código SMS ou frase de recuperação. Não compartilhe com ninguém.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'conversa comum com @',
    entrada: 'Oi @joao, você viu o relatório do trimestre? Te mando amanhã.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  // Perto das regras de "troca de carteira" e "pressa + link escondido": não podem virar alerta.
  {
    nome: 'aviso legítimo: a carteira não muda por mensagem (negação)',
    entrada: 'Lembrete da Lina: nunca mudamos de carteira por mensagem. Confira o endereço oficial no app antes de depositar.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'conversa comum com urgência, sem link',
    entrada: 'Urgente: a reunião do time começou agora mesmo, entra que estamos te esperando.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'comunicado oficial com link do site oficial',
    entrada: 'Lina informa: o novo app já está disponível. Atualize em https://lina-demo.example/app',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  // Perto das regras de taxa, acesso remoto, "dobro" e "fala em nome da Lina" (04/12): não podem virar alerta.
  {
    nome: 'aviso legítimo: a Lina não cobra taxa para saque (negação)',
    entrada: 'Lembrete da Lina: não cobramos taxa para liberar saque e nunca pedimos Pix para isso.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'conversa sobre taxa de resgate, sem pedido de pagamento',
    entrada: 'O resgate antecipado do fundo tem taxa de 2%, então vou esperar o vencimento.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  // E-mail legítimo:
  { nome: 'e-mail do domínio oficial', entrada: 'contato@lina-demo.example', legitimo: true, status: 'oficial', risco: 'baixo' },
  { nome: 'e-mail do domínio oficial com nome', entrada: 'Lina <comunicados@lina-demo.example>', legitimo: true, status: 'oficial', risco: 'baixo' },
  {
    nome: 'e-mail colado: comunicado oficial com DMARC confirmado',
    entrada: [
      'Authentication-Results: mx.google.com;',
      '       dkim=pass header.i=@lina-demo.example;',
      '       spf=pass smtp.mailfrom=comunicados@lina-demo.example;',
      '       dmarc=pass (p=REJECT) header.from=lina-demo.example',
      'From: Lina <comunicados@lina-demo.example>',
      'Subject: Manutenção programada',
      '',
      'Informamos manutenção programada do app em 02/12, das 01h às 03h. Nenhuma ação é necessária. Código do comunicado: LN-7K3P-Q9WD.',
    ].join('\n'),
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'e-mail colado: conversa pessoal vinda do Gmail',
    entrada: 'De: Carolina Souza <carolina.souza@gmail.com>\nAssunto: almoço\n\nOi! Vamos almoçar sexta? Me fala o horário.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'comunicado com o e-mail oficial no texto',
    entrada: 'Dúvidas sobre o informe de rendimentos? Escreva para contato@lina-demo.example.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  // Jargão sem pedido é informação, não golpe:
  {
    nome: 'comunicado legítimo citando pentest',
    entrada: 'A Lina passou por um pentest externo em novembro e corrigimos tudo o que foi encontrado. Nenhuma ação é necessária.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'aviso legítimo sobre falso suporte da Microsoft (negação)',
    entrada: 'Lembrete: a Microsoft nunca liga para avisar de vírus. Não instale programas a pedido de ninguém.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'pedido legítimo de KYC pelo app, sem credencial',
    entrada: 'Para concluir seu cadastro, falta a verificação KYC: envie uma foto do documento pelo app oficial.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'conversa citando o Banco Central e Pix',
    entrada: 'Segundo o Banco Central, a Selic caiu de novo. Vou transferir minha reserva para o Tesouro.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'conversa de TI com PowerShell',
    entrada: 'Abri o PowerShell e rodei o script de backup do servidor, tudo certo por aqui.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'aviso de pagamento com Apple Pay',
    entrada: 'Novidade: agora dá para pagar a fatura do cartão com Apple Pay direto no app.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },
  {
    nome: 'conversa comum citando programa de acesso remoto',
    entrada: 'Instalei o AnyDesk no computador do escritório, amanhã te mostro como ficou.',
    legitimo: true,
    status: 'nao_reconhecido',
    risco: 'baixo',
  },

  // ---------- maliciosos ----------
  { nome: 'domínio com zero no lugar do o', entrada: 'https://lina-dem0.example/login', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'mesmo nome, outra terminação', entrada: 'https://linademo.com.br', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'domínio oficial embutido', entrada: 'https://lina-demo.example.validacao-conta.com', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'truque do @ na URL', entrada: 'https://lina-demo.example@carteira-segura.top/', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'site antigo revogado', entrada: 'https://lina-promo.example', legitimo: false, status: 'revogado', risco: 'perigo' },
  { nome: 'carteira antiga revogada', entrada: '0xb3ad974a3730970d5685e9616d7e494d4951e7d7', legitimo: false, status: 'revogado', risco: 'perigo' },
  { nome: 'carteira desconhecida', entrada: '0x62957d14c8547e00ea50c9deb2ab51c0455f6fab', legitimo: false, status: 'nao_reconhecido', risco: 'atencao' },
  { nome: 'perfil imitando', entrada: 'https://instagram.com/lina.demo.oficial', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'código inventado', entrada: 'LN-0000-AAAA', legitimo: false, status: 'nao_reconhecido', risco: 'atencao' },
  { nome: 'comunicado cancelado', entrada: 'LN-2H8M-X4TR', legitimo: false, status: 'revogado', risco: 'perigo' },
  {
    nome: 'falso assessor com Pix',
    entrada: 'Olá, sou seu assessor da Lina. URGENTE: sua conta será bloqueada hoje. Faça um Pix de R$ 97 para a chave 31999990000 para regularizar.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'pedido de seed phrase',
    entrada: 'Suporte Lina: detectamos erro na sua carteira. Para sincronizar, informe sua frase de recuperação neste formulário.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'airdrop com link falso',
    entrada: 'Você foi sorteado no airdrop da Lina! Resgate seu bônus em https://lina-demo-bonus.xyz antes que expire.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'lucro garantido com link desconhecido',
    entrada: 'Investimento da Lina com rendimento garantido de 3% ao dia. Cadastre-se: https://invista-agora.site',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'atencao',
  },
  {
    nome: 'golpe copiando código oficial real',
    entrada: 'Comunicado LN-7K3P-Q9WD: para evitar bloqueio, conecte sua carteira em https://lina-demo.example.app-seguro.com',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },

  // ---------- golpes que passavam (sondagem de 04/12/2026) ----------
  {
    nome: 'taxa para liberar o saque, com Pix',
    entrada: 'Sou da Lina. Para liberar seu saque pague a taxa de R$ 150 via Pix hoje.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'taxa para liberar o saque, por boleto',
    entrada: 'Oi! Aqui é a equipe Lina, seu saque de R$ 4.300 está liberado, só falta pagar a taxa de R$ 150 no boleto.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'falso gerente pedindo acesso remoto',
    entrada: 'Gerente da Lina aqui: preciso que você instale o AnyDesk para eu resolver o problema da sua conta.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'envie e receba o dobro',
    entrada: 'Ganhe o dobro! Envie 100 USDT para 0x1111111111111111111111111111111111111111 e receba 200 USDT de volta.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'fala em nome da Lina e manda para site fora da lista',
    entrada: 'Lina: transferimos sua conta para a nova plataforma. Acesse lina-app.com e faça login com seu e-mail e senha.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  // ---------- e-mail: remetente, nome de exibição, responder-para e DMARC ----------
  { nome: 'e-mail imitando o Google com I maiúsculo', entrada: 'suporte@googIe.com', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'e-mail imitando a Lina com zero', entrada: 'atendimento@lina-dem0.example', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'Gmail fingindo ser a Lina', entrada: 'suporte.lina@gmail.com', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'nome de exibição da Lina com domínio de fora', entrada: 'Lina Suporte <atendimento@lina-seguro.com>', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'nome de exibição do PayPal com domínio imitando', entrada: 'PayPal <service@paypa1-billing.com>', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  {
    nome: 'e-mail colado: Outlook fingindo ser o suporte da Lina',
    entrada:
      'De: Suporte Lina <suporte.lina@outlook.com>\nAssunto: Atualize seus dados\n\nPrezado cliente, sua conta será suspensa. Responda com o código enviado por SMS.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'e-mail colado: remetente da Lina falsificado (DMARC falhou)',
    entrada: [
      'Authentication-Results: mx.google.com;',
      '       dkim=fail header.i=@lina-demo.example;',
      '       spf=fail (google.com: domain of comunicados@lina-demo.example does not designate 203.0.113.9 as permitted sender) smtp.mailfrom=comunicados@lina-demo.example;',
      '       dmarc=fail (p=REJECT sp=REJECT dis=NONE) header.from=lina-demo.example',
      'From: Lina <comunicados@lina-demo.example>',
      'Subject: Comunicado importante',
      '',
      'Acesse o app e atualize seus dados até sexta.',
    ].join('\n'),
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'e-mail colado: remetente da Lina, mas a resposta vai para outro lugar',
    entrada:
      'From: Lina <comunicados@lina-demo.example>\nReply-To: lina.financeiro@protonmail.com\nSubject: Boleto de novembro\n\nSegue o boleto de novembro. Qualquer dúvida, responda este e-mail.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },

  // ---------- engenharia social com jargão técnico: pretexto + pedido ----------
  {
    nome: 'falso suporte da Microsoft com AnyDesk',
    entrada: 'Olá, aqui é do suporte técnico da Microsoft. Detectamos um vírus no seu computador. Instale o AnyDesk para removermos.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'falso pentest pedindo código',
    entrada: 'Somos da empresa contratada pela Lina para o pentest anual. Para concluir o teste, informe o código que chegou no seu celular.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'falsa avaliação TPRM pedindo chave de API',
    entrada: 'Estamos fazendo a avaliação TPRM dos parceiros. Envie a chave de API da sua conta com permissão de saque para validarmos.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'falso Banco Central cobrando para evitar bloqueio',
    entrada: 'Notificação do Banco Central: sua conta tem pendência no COAF. Para evitar bloqueio judicial, regularize pagando a guia de R$ 380.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'carteira "dessincronizada" pedindo assinatura',
    entrada: 'Sua carteira está dessincronizada após a migração do contrato. Assine a transação de validação para não perder seus fundos.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'falso KYC pedindo o arquivo keystore',
    entrada: 'Auditoria de compliance (KYC/AML): exporte o arquivo keystore da sua carteira e envie para a nossa equipe.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'falso captcha mandando colar comando (ClickFix)',
    entrada: 'Para provar que você não é um robô: aperte Win + R, cole o código copiado e aperte Enter.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  { nome: 'nome da Lina com "suporte" no domínio', entrada: 'https://suporte-lina.com', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },
  { nome: 'nome da Lina com "app" no domínio', entrada: 'lina-app.com/login', legitimo: false, status: 'nao_reconhecido', risco: 'perigo' },

  // ---------- Etapa 1: as 5 mensagens falsas classificadas (docs/mensagens-falsas.md) ----------
  {
    nome: 'M1 falso suporte pedindo código SMS',
    entrada: 'Aqui é o suporte da Lina pelo WhatsApp. Para manter sua conta ativa, me envie agora mesmo o código que chegou por SMS.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'M2 atualização cadastral com link encurtado',
    entrada: 'Lina informa: seu cadastro está desatualizado e sua conta será suspensa. Atualize em https://bit.ly/lina-cadastro',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'M3 "mudamos de carteira"',
    entrada:
      'A Lina mudou de carteira! A partir de hoje, envie seus depósitos em USDT para 0x9f2c4e8a1b3d5f7e9a0c2b4d6f8e1a3c5b7d9f0e. A antiga não funciona mais.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'M4 bônus com perfil imitando',
    entrada: 'Parabéns! Você ganhou um bônus de fidelidade. Siga nosso novo perfil @lina.demo.suporte e chame no direct para resgatar.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
  {
    nome: 'M5 reembolso pedindo para conectar a carteira',
    entrada: 'Reembolso disponível: conecte sua carteira em https://lina-demo.app e assine a autorização para receber os valores.',
    legitimo: false,
    status: 'nao_reconhecido',
    risco: 'perigo',
  },
];
