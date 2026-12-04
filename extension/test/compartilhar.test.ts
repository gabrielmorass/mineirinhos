import { describe, expect, it } from 'vitest';
import { textoCompartilhado } from '../src/compartilhar.ts';

const p = (q: Record<string, string>) => new URLSearchParams(q);

describe('texto recebido pelo "Compartilhar" do celular', () => {
  it('WhatsApp: a mensagem chega em "text"', () => {
    expect(textoCompartilhado(p({ text: 'Sua conta será bloqueada. Acesse https://golpe.example' }))).toBe('Sua conta será bloqueada. Acesse https://golpe.example');
  });

  it('junta título, texto e link sem repetir o que já está no texto', () => {
    expect(textoCompartilhado(p({ title: 'Aviso', text: 'Pague a taxa', url: 'https://golpe.example/x' }))).toBe('Aviso\nPague a taxa\nhttps://golpe.example/x');
    expect(textoCompartilhado(p({ title: 'Pague a taxa', text: 'Pague a taxa em https://golpe.example/x', url: 'https://golpe.example/x' }))).toBe(
      'Pague a taxa em https://golpe.example/x',
    );
  });

  it('só o link (compartilhado de um navegador)', () => {
    expect(textoCompartilhado(p({ url: 'https://golpe.example/x' }))).toBe('https://golpe.example/x');
  });

  it('nada compartilhado: vazio (a página abre normal)', () => {
    expect(textoCompartilhado(p({}))).toBe('');
    expect(textoCompartilhado(p({ text: '   ', q: 'outra coisa' }))).toBe('');
  });

  it('corta textos enormes', () => {
    expect(textoCompartilhado(p({ text: 'a'.repeat(200_000) })).length).toBe(100_000);
  });
});
