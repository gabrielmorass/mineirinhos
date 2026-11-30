import type { Verdict } from './core/verify.ts';

export type Message = { type: 'verify'; input: string } | { type: 'info' };

export interface RegistryInfo {
  issuer: string;
  issuedAt: string;
  expiresAt: string;
  entries: number;
}

export type Response =
  | { ok: true; verdict: Verdict }
  | { ok: true; info: RegistryInfo }
  | { ok: false; error: string };
