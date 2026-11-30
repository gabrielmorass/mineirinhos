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

  it('não extrai domínio de dentro de e-mail', () => {
    expect(extractItems('fale com contato@lina-demo.example')).toEqual([]);
  });
});
