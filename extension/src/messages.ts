import type { Verdict } from './core/verify.ts';
import type { WalletRequest, WalletVerdict } from './core/wallet/analyze.ts';

export type Message = { type: 'verify'; input: string } | { type: 'info' } | { type: 'wallet'; request: WalletRequest }
  | { type: 'sair' };

export interface RegistryInfo {
  issuer: string;
  issuedAt: string;
  expiresAt: string;
  entries: number;
}

export type Response =
  | { ok: true; verdict: Verdict }
  | { ok: true; info: RegistryInfo }
  | { ok: true; wallet: WalletVerdict }
  | { ok: false; error: string };
