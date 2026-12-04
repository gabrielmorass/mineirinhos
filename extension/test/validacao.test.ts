import { describe, expect, it } from 'vitest';
import { lerConjunto, montarEntrada, rearmar, type ItemCego } from '../scripts/validacao/conjunto.ts';

const item = (extra: Partial<ItemCego>): ItemCego => ({
  id: 'G001', tipo: 'golpe', canal: 'sms', categoria: 'x', marca_imitada: '', remetente: '', texto: 'oi',
  literal: true, fonte: 'https://exemplo.example', fonte_titulo: '', data_fonte: '', ...extra,
});

describe('validação cega: leitura do conjunto', () => {
  it('rearma links e e-mails desarmados', () => {
    expect(rearmar('Acesse hxxps://nubank-seguro[.]com/login agora')).toBe('Acesse https://nubank-seguro.com/login agora');
    expect(rearmar('hxxp://a[.]b[.]com')).toBe('http://a.b.com');
    expect(rearmar('suporte[@]nubank-alerta[.]com')).toBe('suporte@nubank-alerta.com');
    expect(rearmar('x(.)com e y[dot]com e z[at]w(.)com')).toBe('x.com e y.com e z@w.com');
  });

  it('lê o bloco colado do Gemini, com cercas e linhas em branco, e aponta o que não deu para ler', () => {
    const { itens, problemas } = lerConjunto([
      '```json',
      JSON.stringify(item({ id: 'G001' })),
      '',
      '{quebrado',
      JSON.stringify(item({ id: 'G001' })),
      JSON.stringify({ ...item({ id: 'L001' }), tipo: 'outro' }),
      JSON.stringify(item({ id: 'L002', tipo: 'legitima', fonte: '' })),
      '```',
    ].join('\n'));
    expect(itens.map((i) => i.id)).toEqual(['G001', 'L002']);
    expect(problemas.map((p) => p.motivo)).toEqual([
      'JSON inválido',
      'id repetido (G001)',
      'L001: tipo deve ser "golpe" ou "legitima"',
      'L002: sem URL de fonte (item mantido, mas conferir)',
    ]);
  });

  it('e-mail com remetente vira o cabeçalho "De:", como quando se copia um e-mail', () => {
    expect(montarEntrada(item({ canal: 'email', remetente: 'Nubank <seguranca[@]nubank-alerta[.]com>', texto: 'Assunto: Compra\\nClique aqui' }))).toBe(
      'De: Nubank <seguranca@nubank-alerta.com>\nAssunto: Compra\nClique aqui',
    );
    expect(montarEntrada(item({ canal: 'sms', remetente: '29090', texto: 'Oi' }))).toBe('Oi');
  });
});

describe('validação cega: link omitido pela fonte', () => {
  it('as variações de marcador de link dos modelos também viram o link neutro', () => {
    expect(montarEntrada(item({ texto: 'Pague: [link para pagamento]. Dúvidas: [Link do WhatsApp]. Ou [link]' }))).toBe(
      'Pague: https://link-omitido-pela-fonte.example/. Dúvidas: https://link-omitido-pela-fonte.example/. Ou https://link-omitido-pela-fonte.example/',
    );
    expect(montarEntrada(item({ texto: 'Olá [Nome], fatura de R$ [valor]' }))).toBe('Olá [Nome], fatura de R$ [valor]');
  });

  it('"[LINK]" vira um link desconhecido neutro (a mensagem real tinha um link)', () => {
    expect(montarEntrada(item({ texto: 'Acesse o link: [LINK]' }))).toBe('Acesse o link: https://link-omitido-pela-fonte.example/');
  });
});
