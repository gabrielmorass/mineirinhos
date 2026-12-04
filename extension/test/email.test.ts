import { describe, expect, it } from 'vitest';
import { analyzeEmailAuth } from '../src/core/email.ts';
import { verify } from '../src/core/verify.ts';
import { demoRegistry } from './fixtures/registro.ts';

const reg = demoRegistry();
const ids = (entrada: string) => verify(entrada, reg).signals.map((s) => s.id);

describe('endereço de e-mail', () => {
  it('domínio oficial: diz que o domínio é da Lina, sem prometer que o remetente é verdadeiro', () => {
    const v = verify('contato@lina-demo.example', reg);
    expect(v.kind).toBe('email');
    expect(v.status).toBe('oficial');
    expect(v.message).toContain('pode ser falsificado');
    expect(v.message).toContain('Mostrar original');
    expect(v.message).not.toMatch(/pode seguir/i);
  });

  it('e-mail pessoal comum não acusa nada, só diz que não é da Lina', () => {
    const v = verify('Carolina Souza <carolina.souza@gmail.com>', reg);
    expect(v.signals).toEqual([]);
    expect(v.message).toContain('lina-demo.example');
  });

  it('webmail gratuito: marca no endereço ou no nome é perigo; só um cargo é atenção', () => {
    expect(ids('suporte.lina@gmail.com')).toContain('webmail-fingindo-empresa');
    expect(ids('Lina Atendimento <atend2026@hotmail.com>')).toContain('webmail-fingindo-empresa');
    expect(ids('Microsoft Security <alerta.seguranca@outlook.com>')).toContain('webmail-fingindo-empresa');
    const cargo = verify('Financeiro <pagamentos.fornecedor@gmail.com>', reg);
    expect(cargo.risk).toBe('atencao');
    expect(cargo.signals.map((s) => s.id)).toEqual(['webmail-com-cargo']);
  });

  it('pessoa chamada Lina não é "a Lina" (falso positivo achado na varredura)', () => {
    for (const e of ['ana.paula.lina@gmail.com', 'Lina Souza <lina.souza@gmail.com>', 'Paulo Itau Ramos <paulo.ramos@outlook.com>']) {
      expect(verify(e, reg).signals, e).toEqual([]);
    }
    expect(verify('Oi, meu e-mail novo é ana.paula.lina@gmail.com, salva aí!', reg).risk).toBe('baixo');
  });

  it('nome de exibição de uma marca com o endereço de outra', () => {
    expect(ids('PayPal <service@paypa1-billing.com>')).toContain('nome-de-exibicao-falso');
    expect(ids('Lina <noreply@avisos-clientes.com>')).toContain('nome-de-exibicao-falso');
    expect(ids('Google <no-reply@accounts.google.com>')).not.toContain('nome-de-exibicao-falso');
  });

  it('o I maiúsculo do e-mail é explicado', () => {
    expect(verify('suporte@googIe.com', reg).signals[0]?.reason).toContain('"I" (i maiúsculo) no lugar de "l"');
  });
});

describe('e-mail colado inteiro', () => {
  it('responder-para em outro domínio, com remetente da Lina, é perigo', () => {
    const v = verify('From: Lina <comunicados@lina-demo.example>\nReply-To: lina.financeiro@protonmail.com\n\nSegue o boleto.', reg);
    expect(v.risk).toBe('perigo');
    expect(v.signals[0]?.id).toBe('responder-para-outro-dominio');
    expect(v.title).toBe('E-mail analisado');
  });

  it('com o DMARC colado, o cartão do remetente reflete o resultado (sem pedir de novo o "Mostrar original")', () => {
    const falhou = verify('Authentication-Results: mx.google.com; dmarc=fail header.from=lina-demo.example\nFrom: Lina <comunicados@lina-demo.example>\n\nOlá.', reg);
    const remetente = falhou.details?.[0];
    expect(remetente?.kind).toBe('email');
    expect(remetente?.risk).toBe('perigo');
    expect(remetente?.message).toContain('DMARC falhou');
    expect(remetente?.message).not.toContain('Mostrar original');
    const passou = verify('Authentication-Results: mx.google.com; dmarc=pass header.from=lina-demo.example\nFrom: Lina <comunicados@lina-demo.example>\n\nOlá.', reg);
    expect(passou.details?.[0]?.message).toContain('confirmado pelo servidor');
  });

  it('domínio com o nome da Lina e "atualizacao" é perigo', () => {
    expect(verify('https://lina-atualizacao.com', reg).risk).toBe('perigo');
  });

  it('DMARC confirmado e domínio da Lina: diz que o remetente foi confirmado', () => {
    const v = verify('Authentication-Results: mx.google.com; dmarc=pass header.from=lina-demo.example\nFrom: Lina <comunicados@lina-demo.example>\n\nManutenção no domingo.', reg);
    expect(v.risk).toBe('baixo');
    expect(v.message).toContain('DMARC');
  });

  it('DMARC confirmado nunca baixa o risco: o texto continua sendo analisado', () => {
    const v = verify('Authentication-Results: mx.google.com; dmarc=pass header.from=lina-demo.example\nFrom: Lina <comunicados@lina-demo.example>\n\nInforme sua frase de recuperação para validar a conta.', reg);
    expect(v.risk).toBe('perigo');
  });

  it('remetente da Lina sem DMARC confirmado, com a verificação colada, é atenção', () => {
    const v = verify('Authentication-Results: mx.google.com; spf=softfail; dmarc=none header.from=lina-demo.example\nFrom: Lina <comunicados@lina-demo.example>\n\nOlá!', reg);
    expect(v.risk).toBe('atencao');
    expect(v.signals.map((s) => s.id)).toContain('remetente-nao-confirmado');
  });
});

describe('analyzeEmailAuth (cabeçalhos de "Mostrar original")', () => {
  it('lê o Authentication-Results, inclusive dobrado em várias linhas', () => {
    const r = analyzeEmailAuth('Authentication-Results: mx.google.com;\n   dkim=pass header.i=@x.com;\n   spf=fail smtp.mailfrom=x.com;\n   dmarc=fail (p=NONE) header.from=x.com');
    expect(r).toMatchObject({ dmarc: 'fail', spf: 'fail', dkim: 'pass', headerFrom: 'x.com' });
  });

  it('lê o resumo do Gmail ("DMARC: \'FAIL\'")', () => {
    expect(analyzeEmailAuth("SPF: PASS com o IP 203.0.113.9\nDKIM: 'PASS' com o domínio x.com\nDMARC: 'FAIL'").dmarc).toBe('fail');
  });

  it('só vale o PRIMEIRO Authentication-Results (o do servidor que recebeu); um "pass" forjado mais abaixo é ignorado', () => {
    const r = analyzeEmailAuth('Authentication-Results: mx.google.com; dmarc=fail header.from=lina-demo.example\nAuthentication-Results: golpe.example; dmarc=pass');
    expect(r.dmarc).toBe('fail');
  });

  it('sem cabeçalho de verificação, não inventa resultado', () => {
    expect(analyzeEmailAuth('From: a@b.com\n\nOi')).toEqual({});
  });
});
