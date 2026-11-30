import { describe, expect, it } from 'vitest';
import { base64ToBytes, bytesToBase64, canonicalize } from '../src/core/canonical.ts';

describe('canonicalize', () => {
  it('ordena chaves em qualquer nível e não depende da ordem de inserção', () => {
    const a = { b: 1, a: { d: [3, { z: 1, y: 2 }], c: 'x' } };
    const b = { a: { c: 'x', d: [3, { y: 2, z: 1 }] }, b: 1 };
    expect(canonicalize(a)).toBe(canonicalize(b));
    expect(canonicalize(a)).toBe('{"a":{"c":"x","d":[3,{"y":2,"z":1}]},"b":1}');
  });

  it('ignora chaves undefined e recusa valores que não são JSON', () => {
    expect(canonicalize({ a: 1, b: undefined })).toBe('{"a":1}');
    expect(() => canonicalize(Number.NaN)).toThrow();
    expect(() => canonicalize(undefined)).toThrow();
  });

  it('preserva acentos', () => {
    expect(canonicalize({ t: 'manutenção' })).toBe('{"t":"manutenção"}');
  });
});

describe('base64', () => {
  it('ida e volta', () => {
    const bytes = new Uint8Array([0, 1, 2, 250, 255]);
    expect(base64ToBytes(bytesToBase64(bytes))).toEqual(bytes);
  });
});
