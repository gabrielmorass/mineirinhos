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
