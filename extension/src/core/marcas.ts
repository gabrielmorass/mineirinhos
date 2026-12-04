/**
 * Marcas que golpistas imitam (fora da Lina) e provedores de e-mail gratuitos.
 * Só servem para DESCONFIAR: nada aqui torna um endereço "oficial" (isso só vem do registro assinado).
 */

export interface MarcaConhecida {
  /** Como a Lina fala da marca. */
  nome: string;
  /** Nome que o golpista imita no endereço (comparado pela "forma visual"). */
  imitado: string;
  /** Domínios verdadeiros da marca (registráveis): eles nunca são acusados. */
  dominios: string[];
}

export const MARCAS_CONHECIDAS: readonly MarcaConhecida[] = [
  { nome: 'Google', imitado: 'google', dominios: ['google.com', 'google.com.br', 'googleapis.com', 'googleusercontent.com', 'gstatic.com', 'withgoogle.com'] },
  { nome: 'Gmail', imitado: 'gmail', dominios: ['gmail.com', 'googlemail.com'] },
  { nome: 'Microsoft', imitado: 'microsoft', dominios: ['microsoft.com', 'microsoftonline.com', 'office.com', 'office365.com', 'live.com', 'azure.com'] },
  { nome: 'Outlook', imitado: 'outlook', dominios: ['outlook.com', 'outlook.com.br', 'live.com', 'office.com'] },
  { nome: 'Hotmail', imitado: 'hotmail', dominios: ['hotmail.com', 'hotmail.com.br'] },
  { nome: 'Apple', imitado: 'apple', dominios: ['apple.com', 'icloud.com'] },
  { nome: 'iCloud', imitado: 'icloud', dominios: ['icloud.com', 'apple.com'] },
  { nome: 'PayPal', imitado: 'paypal', dominios: ['paypal.com', 'paypal.com.br'] },
  { nome: 'Itaú', imitado: 'itau', dominios: ['itau.com.br', 'itau.com', 'itaucard.com.br'] },
  { nome: 'Bradesco', imitado: 'bradesco', dominios: ['bradesco.com.br'] },
  { nome: 'Nubank', imitado: 'nubank', dominios: ['nubank.com.br', 'nu.com.br'] },
  { nome: 'Caixa', imitado: 'caixa', dominios: ['caixa.gov.br'] },
  { nome: 'Santander', imitado: 'santander', dominios: ['santander.com.br', 'santander.com'] },
  { nome: 'Mercado Pago', imitado: 'mercadopago', dominios: ['mercadopago.com.br', 'mercadopago.com'] },
  { nome: 'Mercado Bitcoin', imitado: 'mercadobitcoin', dominios: ['mercadobitcoin.com.br'] },
  { nome: 'Binance', imitado: 'binance', dominios: ['binance.com'] },
  { nome: 'Coinbase', imitado: 'coinbase', dominios: ['coinbase.com'] },
  { nome: 'MetaMask', imitado: 'metamask', dominios: ['metamask.io'] },
  { nome: 'WhatsApp', imitado: 'whatsapp', dominios: ['whatsapp.com', 'whatsapp.net', 'wa.me'] },
  { nome: 'Instagram', imitado: 'instagram', dominios: ['instagram.com'] },
  { nome: 'Facebook', imitado: 'facebook', dominios: ['facebook.com', 'fb.com', 'meta.com'] },
  { nome: 'Amazon', imitado: 'amazon', dominios: ['amazon.com', 'amazon.com.br', 'amazonaws.com'] },
  { nome: 'Netflix', imitado: 'netflix', dominios: ['netflix.com'] },
];

/** E-mail gratuito: qualquer pessoa cria um em minutos. Empresa de verdade escreve do próprio domínio. */
export const WEBMAIL_GRATUITO = new Set([
  'gmail.com', 'googlemail.com', 'outlook.com', 'outlook.com.br', 'hotmail.com', 'hotmail.com.br', 'live.com', 'msn.com',
  'yahoo.com', 'yahoo.com.br', 'icloud.com', 'me.com', 'proton.me', 'protonmail.com', 'aol.com', 'gmx.com', 'zoho.com',
  'yandex.com', 'mail.com', 'bol.com.br', 'uol.com.br', 'terra.com.br', 'ig.com.br', 'tutanota.com', 'tuta.io',
]);

/** Palavras de cargo ou setor: no nome de um Gmail, pedem cuidado (pequenas empresas também usam Gmail). */
export const CARGOS = new Set([
  'suporte', 'atendimento', 'financeiro', 'cobranca', 'cobrança', 'diretoria', 'diretor', 'diretora', 'ceo', 'cfo', 'rh', 'juridico',
  'jurídico', 'compliance', 'seguranca', 'segurança', 'ouvidoria', 'sac', 'gerente', 'gerencia', 'gerência', 'tesouraria', 'contas',
  'pagamentos', 'fornecedor', 'fornecedores', 'helpdesk', 'ti', 'administrativo', 'comercial',
]);

/**
 * Palavras que uma EMPRESA põe no nome ou no endereço ("suporte.lina", "Lina Atendimento", "Microsoft Security").
 * Se o nome tem a marca e só palavras assim, ele diz ser a empresa. "ana.paula.lina" e "Lina Souza" são pessoas.
 */
export const PALAVRAS_INSTITUCIONAIS = new Set([
  ...CARGOS,
  'oficial', 'official', 'equipe', 'time', 'team', 'support', 'security', 'service', 'services', 'account', 'accounts', 'alert',
  'alerts', 'alerta', 'alertas', 'aviso', 'avisos', 'noreply', 'no', 'reply', 'naoresponda', 'nao', 'responda', 'info', 'contato',
  'central', 'cliente', 'clientes', 'app', 'online', 'brasil', 'br', 'global', 'notificacao', 'notificacoes', 'billing', 'help', 'ajuda',
  'atend', 'seguro', 'segura', 'premium', 'vip', 'bonus', 'premios', 'promo', 'pagamento', 'conta', 'comunicados', 'comunicado',
  'investimentos', 'invest', 'digital', 'mail', 'email', 'news', 'newsletter', 'verificacao', 'verify', 'login', 'acesso', 'cadastro',
]);

/**
 * Endereços onde QUALQUER pessoa publica conteúdo (formulários, arquivos, páginas): golpistas hospedam páginas falsas
 * ali. Um link para eles nunca é "neutro", mesmo sendo de uma marca conhecida.
 */
export const HOSPEDAGEM_DE_TERCEIROS = new Set([
  'docs.google.com', 'drive.google.com', 'sites.google.com', 'forms.gle', 'script.google.com', 'storage.googleapis.com',
  'firebasestorage.googleapis.com', 'googleusercontent.com', 'onedrive.live.com', '1drv.ms', 'sharepoint.com', 'forms.office.com',
  'amazonaws.com', 'github.io', 'web.app', 'firebaseapp.com', 'blogspot.com', 'wixsite.com', 'notion.site', 'canva.site',
  'pages.dev', 'vercel.app', 'netlify.app', 'glitch.me', 'weebly.com', 'jimdo.com', 'typeform.com', 'bit.ly',
]);
