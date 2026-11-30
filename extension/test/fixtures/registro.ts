import { readFileSync } from 'node:fs';
import { Registry, type RegistryPayload } from '../../src/core/registry.ts';

/** O mesmo registro de demonstração que a extensão usa, sem precisar da chave. */
export function demoPayload(): RegistryPayload {
  const source = JSON.parse(readFileSync(new URL('../../registry/registry.source.json', import.meta.url), 'utf8'));
  return {
    version: 1,
    issuer: source.issuer,
    issuedAt: '2026-11-30T00:00:00Z',
    expiresAt: '2027-02-28T00:00:00Z',
    entries: source.entries,
  };
}

export function demoRegistry(): Registry {
  return new Registry(demoPayload());
}
