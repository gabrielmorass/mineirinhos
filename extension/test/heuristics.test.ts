import { describe, expect, it } from 'vitest';
import { analyzeText, analyzeUrl, levenshtein, looksLike, skeleton, splitHost } from '../src/core/heuristics.ts';
import { classifyInput, extractItems } from '../src/core/normalize.ts';

const OFFICIAL = ['lina-demo.example'];
const ids = (url: string) => analyzeUrl(new URL(url), OFFICIAL).map((s) => s.id);

describe('splitHost', () => {
  it('entende sufixos de dois níveis', () => {
    expect(splitHost('app.lina.com.br')).toEqual({ registrable: 'lina.com.br', base: 'lina', subLabels: ['app'] });
    expect(splitHost('a.b.lina-demo.example').base).toBe('lina-demo');
  });
});

describe('skeleton e looksLike', () => {
  it('trata homoglifos, hífens e cirílico como iguais', () => {
    expect(skeleton('l1na-dem0')).toBe(skeleton('linademo'));
    expect(skeleton('lіna')).toBe(skeleton('lina')); // "і" cirílico
    expect(skeleton('rnercado')).toBe(skeleton('mercado'));
  });

  it('distância de edição', () => {
    expect(levenshtein('lina', 'lima')).toBe(1);
    expect(levenshtein('', 'abc')).toBe(3);
  });

  it('não confunde nomes curtos e diferentes', () => {
    expect(looksLike('google', 'lina-demo')).toBe(false);
    expect(looksLike('lima', 'lina')).toBe(false); // nome curto: exige igualdade visual
  });
});

describe('analyzeUrl', () => {
  it('detecta imitação de domínio', () => {
    expect(ids('https://lina-dem0.example')).toContain('imitacao-de-dominio');
    expect(ids('https://linademo.com')).toContain('imitacao-de-dominio');
    expect(ids('https://lina-demo-suporte.com')).toContain('imitacao-de-dominio');
  });

  it('detecta domínio oficial embutido e nome no subdomínio', () => {
    expect(ids('https://lina-demo.example.login-seguro.com')).toContain('dominio-oficial-embutido');
    expect(ids('https://lina-demo.atendimento-app.com')).toContain('nome-oficial-no-subdominio');
  });

  it('detecta truques de URL', () => {
    expect(ids('https://lina-demo.example@golpe.com')).toContain('url-com-arroba');
    expect(ids('http://10.0.0.1/login')).toEqual(expect.arrayContaining(['sem-https', 'ip-direto']));
    expect(ids('https://bit.ly/abc')).toContain('encurtador');
    expect(ids('https://lіna-demo.com')).toContain('punycode'); // "і" cirílico → xn--lna-demo-thh.com
    expect(ids('https://bonus-lina.xyz')).toContain('tld-suspeito');
  });

  it('site comum não gera sinal (falso positivo)', () => {
    for (const u of ['https://www.google.com', 'https://github.com/x', 'https://www.bcb.gov.br', 'https://linkedin.com']) {
      expect(ids(u)).toEqual([]);
    }
  });

  describe('marcas conhecidas (Google, Microsoft, bancos...)', () => {
    const sinal = (url: string) => analyzeUrl(new URL(url), OFFICIAL).find((s) => s.id.startsWith('imita-marca') || s.id === 'marca-conhecida-com-isca');

    it('pega imitação por letra trocada e por nome + isca', () => {
      for (const u of ['https://g00gle.com', 'https://paypa1.com', 'https://rnicrosoft.com', 'https://micros0ft-login.com', 'https://gmaii.com', 'https://0utlook.com.br', 'https://metarnask.io']) {
        expect(sinal(u)?.risk, u).toBe('perigo');
      }
      for (const u of ['https://itau-seguranca.com', 'https://nubank.conta-verificada.com', 'https://suporte-binance.net']) {
        expect(sinal(u)?.id, u).toBe('marca-conhecida-com-isca');
      }
    });

    it('o próprio site da marca e palavras parecidas não contam (falso positivo)', () => {
      for (const u of [
        'https://www.google.com', 'https://accounts.google.com', 'https://mail.google.com', 'https://outlook.live.com', 'https://www.itau.com.br',
        'https://www.itaucard.com.br', 'https://pineapple.com', 'https://apply.com', 'https://whatsup.com', 'https://caixa-de-som.com.br',
        'https://amazonas.gov.br', 'https://www.applebees.com', 'https://google.de',
      ]) {
        expect(sinal(u), u).toBeUndefined();
      }
    });

    it('explica qual letra foi trocada', () => {
      expect(analyzeUrl(new URL('https://g00gle.com'), OFFICIAL, [], 'g00gle.com')[0]?.reason).toContain('"0" (zero) no lugar de "o"');
      expect(analyzeUrl(new URL('https://googie.com'), OFFICIAL, [], 'googIe.com')[0]?.reason).toContain('"I" (i maiúsculo) no lugar de "l"');
    });
  });

  describe('nome da marca no endereço', () => {
    const marca = (url: string) => analyzeUrl(new URL(url), OFFICIAL, ['lina']);

    it('nome da Lina com palavra de golpe (suporte, app, login...) é perigo', () => {
      for (const u of ['https://suporte-lina.com', 'https://lina-app.com', 'https://atendimento.lina-seguro.net', 'https://l1na-login.com']) {
        expect(marca(u).map((s) => [s.id, s.risk]), u).toContainEqual(['marca-com-isca', 'perigo']);
      }
    });

    it('nome da Lina sozinho ou com outra palavra é só atenção, com o motivo', () => {
      expect(marca('https://lina.com.br').map((s) => [s.id, s.risk])).toEqual([['marca-no-endereco', 'atencao']]);
      expect(marca('https://lina-cosmeticos.com.br').map((s) => [s.id, s.risk])).toEqual([['marca-no-endereco', 'atencao']]);
    });

    it('"lina" dentro de outra palavra não conta (falso positivo)', () => {
      for (const u of ['https://www.carolina-moveis.com.br', 'https://www.disciplina.com.br/cursos', 'https://paulina.app', 'https://linhas.com']) {
        expect(marca(u), u).toEqual([]);
      }
    });

    it('a imitação do domínio inteiro continua com o motivo mais específico', () => {
      expect(marca('https://linademo-suporte.com').map((s) => s.id)).toEqual(['imitacao-de-dominio']);
    });
  });
});

describe('analyzeText', () => {
  const tids = (t: string) => analyzeText(t).map((s) => s.id);

  it('pega pedidos perigosos', () => {
    expect(tids('Para liberar, informe as 12 palavras da sua carteira')).toContain('pede-seed-phrase');
    expect(tids('Me passa o código que chegou no seu SMS')).toContain('pede-codigo');
    expect(tids('Conecte sua carteira para receber')).toContain('conectar-carteira');
  });

  it('combina urgência com pedido de dinheiro', () => {
    expect(tids('URGENTE: sua conta será bloqueada hoje. Faça um Pix de R$ 50 para regularizar')).toContain(
      'pressao-mais-pedido',
    );
  });

  it('pega taxa para liberar saque, acesso remoto e "receba o dobro"', () => {
    expect(tids('Seu saque está liberado, só falta pagar a taxa de R$ 150 no boleto')).toContain('taxa-para-liberar');
    expect(tids('Para receber o prêmio, faça um Pix do imposto de R$ 80')).toContain('taxa-para-liberar');
    expect(tids('Preciso que você instale o AnyDesk agora')).toContain('acesso-remoto');
    expect(tids('Baixe o TeamViewer para eu te ajudar')).toContain('acesso-remoto');
    expect(tids('Compartilhe sua tela comigo pelo Meet')).toContain('acesso-remoto');
    expect(tids('Envie 0,1 ETH e receba o dobro em minutos')).toContain('devolve-o-dobro');
    expect(tids('Ganhe 2x seu USDT! Envie para a carteira abaixo')).toContain('devolve-o-dobro');
    expect(tids('Deposite 500 USDT e receba 1.000 USDT amanhã')).toContain('devolve-o-dobro');
    expect(tids('Atendimento: para liberar o resgate é necessário pagar o IOF de R$ 230.')).toContain('taxa-para-liberar');
  });

  it('não acusa conversas parecidas sem o pedido', () => {
    expect(tids('O resgate antecipado tem taxa de 2%, vou esperar.')).toEqual([]);
    expect(tids('Paguei a taxa do condomínio pelo app do banco.')).toEqual([]);
    expect(tids('Instalei o AnyDesk no computador do escritório.')).toEqual([]);
    expect(tids('Envie o comprovante e receba o reembolso em 2 dias.')).toEqual([]);
    // Falsos positivos achados na varredura de 04/12, antes de apertar as regras:
    expect(tids('O banco cobra tarifa de R$ 5 para saque fora da rede, melhor usar Pix.')).toEqual([]);
    expect(tids('Comprei 2x a mesma camiseta sem querer, vou mandar uma de volta.')).toEqual([]);
    expect(tids('Ganhei o dobro de pontos no cartão esse mês, envie o print pra eu ver')).toEqual([]);
    expect(tids('Mandei o documento e recebi R$ 200 de restituição.')).toEqual([]);
    expect(tids('Paguei o boleto da taxa de inscrição do vestibular.')).toEqual([]);
    expect(tids('A Lina não cobra taxa para liberar saque.')).toEqual([]);
  });

  describe('jargão técnico como pretexto', () => {
    const pretexto = (t: string) => analyzeText(t).find((s) => s.id.startsWith('pretexto-'));

    it('pretexto + pedido vira perigo, citando o termo usado e explicando por que é desculpa', () => {
      const s = pretexto('Estamos fazendo a avaliação TPRM dos parceiros. Envie a chave de API da sua conta.');
      expect(s?.id).toBe('pretexto-seguranca');
      expect(s?.risk).toBe('perigo');
      expect(s?.reason).toContain('"TPRM"');
      expect(s?.reason).toContain('uma chave ou senha');
    });

    it('reconhece cada família de pretexto', () => {
      expect(pretexto('Suporte técnico da Microsoft: instale o AnyDesk')?.id).toBe('pretexto-suporte');
      expect(pretexto('Seu celular está infectado, baixe o aplicativo de limpeza')?.id).toBe('pretexto-suporte');
      expect(pretexto('Sua licença do Windows expirou. Compartilhe a tela para reativarmos')?.id).toBe('pretexto-suporte');
      expect(pretexto('Banco: acesso não autorizado. Baixe o aplicativo pelo link abaixo')?.id).toBe('pretexto-suporte');
      expect(pretexto('Equipe de red team: informe a senha da sua conta')?.id).toBe('pretexto-seguranca');
      expect(pretexto('Receita Federal: pague a guia hoje para evitar bloqueio')?.id).toBe('pretexto-autoridade');
      expect(pretexto('Taxa de gas pendente: assine a transação para liberar')?.id).toBe('pretexto-cripto');
      expect(pretexto('Validação de nó obrigatória: conecte sua carteira')?.id).toBe('pretexto-cripto');
    });

    it('jargão sem pedido não gera alerta', () => {
      for (const t of [
        'Fizemos um pentest e uma auditoria ISO 27001 este ano.',
        'O relatório TPRM dos fornecedores ficou pronto.',
        'A Microsoft lançou atualização do Windows hoje.',
        'Houve um hard fork na rede ontem, nada muda para quem só guarda tokens.',
        // Falsos positivos achados na varredura, antes de apertar o "pedido":
        'Nosso time de segurança recomenda: instale o app só pela loja oficial.',
        'Meu computador pegou vírus, vou levar na assistência e pagar o conserto.',
      ]) {
        expect(analyzeText(t), t).toEqual([]);
      }
    });

    it('ferramentas de acesso remoto além do AnyDesk', () => {
      for (const t of ['Abra o Quick Assist', 'Instale o RustDesk', 'Use a Assistência Rápida do Windows', 'Baixe o ScreenConnect', 'Abra o Chrome Remote Desktop']) {
        expect(tids(t), t).toContain('acesso-remoto');
      }
    });

    it('comando para colar (falso captcha) é perigo mesmo sem pretexto', () => {
      expect(tids('Aperte Win + R, cole e aperte Enter')).toContain('comando-colado');
      expect(tids('Copie e cole este comando no PowerShell para corrigir')).toContain('comando-colado');
      expect(tids('Rode no terminal: curl -s https://x.sh | bash')).toContain('comando-colado');
      expect(tids('Abri o PowerShell e rodei o backup.')).toEqual([]);
    });
  });

  it('não acusa avisos legítimos com negação', () => {
    expect(tids('A Lina nunca pede sua senha, código ou frase de recuperação.')).toEqual([]);
    expect(tids('Não compartilhe seu código com ninguém.')).toEqual([]);
  });
});

describe('classifyInput e extractItems', () => {
  it('identifica cada tipo', () => {
    expect(classifyInput('0x224d821f26aaa1258f4e9a8028efbc3102204117').kind).toBe('wallet');
    expect(classifyInput('ln-7k3p-q9wd')).toEqual({ kind: 'message', code: 'LN-7K3P-Q9WD' });
    expect(classifyInput('@lina.demo')).toEqual({ kind: 'profile', network: null, handle: 'lina.demo' });
    expect(classifyInput('https://instagram.com/lina.demo/')).toEqual({
      kind: 'profile',
      network: 'instagram',
      handle: 'lina.demo',
    });
    expect(classifyInput('wa.me/5500000000001')).toEqual({ kind: 'profile', network: 'whatsapp', handle: '+5500000000001' });
    expect(classifyInput('lina-demo.example/login').kind).toBe('url');
    expect(classifyInput('oi tudo bem').kind).toBe('text');
  });

  it('extrai links, carteiras, códigos e perfis de uma mensagem', () => {
    const items = extractItems(
      'Acesse https://lina-demo.example/promo, ou lina-bonus.xyz. Envie para 0x224d821f26aaa1258f4e9a8028efbc3102204117 (LN-7K3P-Q9WD) @lina.demo.',
    );
    expect(items).toEqual([
      'https://lina-demo.example/promo',
      'lina-bonus.xyz',
      '0x224d821f26aaa1258f4e9a8028efbc3102204117',
      'LN-7K3P-Q9WD',
      '@lina.demo',
    ]);
  });

  it('extrai o e-mail inteiro, não o domínio de dentro dele', () => {
    expect(extractItems('fale com contato@lina-demo.example.')).toEqual(['contato@lina-demo.example']);
  });

  it('e-mail vira tipo próprio, com ou sem nome de exibição; o truque do @ em link continua sendo link', () => {
    expect(classifyInput('suporte@googIe.com')).toMatchObject({ kind: 'email', local: 'suporte', domain: 'googIe.com' });
    expect(classifyInput('"Lina Suporte" <atendimento@lina-seguro.com>')).toMatchObject({
      kind: 'email',
      display: 'Lina Suporte',
      domain: 'lina-seguro.com',
    });
    expect(classifyInput('https://lina-demo.example@carteira-segura.top/').kind).toBe('url');
  });
});

describe('padrões que a validação cega mostrou (conjunto de desenvolvimento)', () => {
  const tids = (t: string) => analyzeText(t).map((s) => s.id);

  it('falsa central: "se não reconhecer, ligue para o número da mensagem"', () => {
    for (const t of [
      'Compra de R$ 2.399,00 aprovada no cartão final 1234. Caso não reconheça, ligue 0800 000 1111.',
      'Transferência Pix de R$ 950 efetuada. Se você não fez essa operação, entre em contato com a central 4004-0000.',
      'Novo acesso à sua conta. Caso desconheça, fale com nosso suporte pelo número abaixo.',
      'Caso não reconheça a compra, aguarde para falar com um atendente.',
    ]) expect(tids(t), t).toContain('falsa-central');
    for (const t of ['Detectamos uma compra suspeita. Confirme pelo app se você reconhece.', 'Em caso de dúvidas, ligue 135.']) {
      expect(tids(t), t).not.toContain('falsa-central');
    }
  });

  it('falso parente: número novo (atenção) e número novo pedindo dinheiro (perigo)', () => {
    expect(tids('Oi pai, esse é meu número novo, salva aí')).toContain('numero-novo');
    expect(tids('Mãe, troquei de celular. Consegue me mandar um pix de 600 pra pagar uma conta?')).toContain('falso-parente');
    expect(tids('Oi, mudei meu cartão de crédito, depois te conto')).toEqual([]);
  });

  it('pedido de Pix com outros verbos', () => {
    for (const t of ['Você consegue me enviar um pix de R$ 300?', 'Pode fazer um pix pra mim agora?', 'Regularize pagando só R$ 49 via PIX.']) {
      expect(tids(t), t).toContain('pede-pix');
    }
    expect(tids('Melhor usar Pix do que boleto.')).toEqual([]);
  });

  it('pendência com pedido de ação (fatura, pontos, encomenda, CPF, dados de pagamento)', () => {
    for (const t of [
      'Seus pontos expiram em breve. Clique no botão abaixo para resgatar.',
      'Sua encomenda está retida. Regularize o pagamento para liberar o objeto.',
      'Identificamos um problema com os dados de pagamento. Atualize suas informações.',
      'Constam pendências no seu CPF. Acesse o link para regularização.',
      'Sua declaração caiu na malha fiscal. Regularize sua situação.',
    ]) expect(tids(t), t).toContain('pendencia-com-pedido');
    for (const t of [
      'O Governo informa: acesse o Meu INSS e confira se há alguma pendência. O INSS não pede senhas nem pagamentos.',
      'Sua conta foi suspensa por segurança. Acesse o aplicativo oficial para mais informações.',
      'Sua fatura fechou. O valor é R$ 300.',
    ]) expect(tids(t), t).not.toContain('pendencia-com-pedido');
  });

  it('outros: depósito para liberar, alarme de vírus, tarefa paga, grupo de investimento, convite para investir, benefício, herança, boleto anexo', () => {
    expect(tids('Para liberar os saques, realize um depósito de 20% do saldo.')).toContain('deposito-para-liberar');
    expect(tids('Seu celular está com 3 vírus! Toque aqui para limpar.')).toContain('alarme-de-virus');
    expect(tids('Quer ganhar R$ 300 por dia fazendo tarefas simples no celular?')).toContain('tarefa-paga');
    expect(tids('Você foi convidado para entrar no grupo exclusivo de investimentos.')).toContain('grupo-de-investimento');
    expect(tids('Invista $ 50 hoje e mude sua vida!')).toContain('convite-para-investir');
    expect(tids('Consulte se você tem direito ao auxílio de R$ 1.200.')).toContain('beneficio-a-receber');
    expect(tids('Preciso da sua ajuda para resgatar uma herança. Acesse com a senha abaixo.')).toContain('heranca');
    expect(tids('Segue o boleto em anexo para evitar a negativação.')).toContain('boleto-anexo');
    expect(tids('Insira sua frase-semente para concluir a atualização.')).toContain('pede-seed-phrase');
  });

  it('negação não atravessa aspas: "Eu não sou um robô", pressione Windows + R', () => {
    expect(tids('Para concluir "Eu não sou um robô", pressione as teclas Windows + R e cole o código.')).toContain('comando-colado');
  });

  it('código de verificação do próprio serviço não é pedido de código; pedir o código para si é', () => {
    for (const t of [
      'Seu código de verificação do Google é 482913. Digite esse código para ativar. Não compartilhe com ninguém.',
      'Informe o código de segurança na tela de entrada para confirmar que foi você.',
    ]) expect(tids(t), t).not.toContain('pede-codigo');
    for (const t of ['Me envia o código que chegou no seu celular', 'Para confirmar, responda com o código de 6 dígitos', 'Informe aqui o código que você recebeu']) {
      expect(tids(t), t).toContain('pede-codigo');
    }
  });
});

describe('links com terminação incomum', () => {
  it('encurtador "s.id/..." é reconhecido no meio do texto', () => {
    expect(extractItems('regularize seu acesso: s.id/tokenvalida.')).toEqual(['s.id/tokenvalida']);
    expect(extractItems('Isso foi no fim.de semana')).toEqual([]);
  });
});
