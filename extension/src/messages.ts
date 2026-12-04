import type { SignedRegistry } from './core/registry.ts';
import type { Verdict } from './core/verify.ts';
import type { WalletRequest, WalletVerdict } from './core/wallet/analyze.ts';

export type Message =
  | { type: 'verify'; input: string }
  | { type: 'info' }
  | { type: 'wallet'; request: WalletRequest }
  | { type: 'sair' }
  // Configuração de empresa (Fase 2). Só páginas da própria extensão gravam ou removem.
  | { type: 'importar'; doc: SignedRegistry; chavePublica: string; dominio?: string }
  | { type: 'remover'; chavePublica: string }
  // Um site (a página "É oficial?") só pode PEDIR para abrir a tela de importação; o aceite é da pessoa, lá.
  | { type: 'abrir-importacao'; link: string };

export interface RegistryInfo {
  issuer: string;
  issuedAt: string;
  expiresAt: string;
  entries: number;
}

export interface EmpresaInfo {
  nome: string;
  chavePublica: string;
  impressao: string;
  itens: number;
  expiresAt: string;
  ativa: boolean;
  motivo?: string;
  /** Confirmada pelo site da empresa (a configuração foi achada neste domínio). */
  dominio?: string;
  alerta?: string;
}

export type Response =
  | { ok: true; verdict: Verdict }
  | { ok: true; info: RegistryInfo; empresas: EmpresaInfo[] }
  | { ok: true; wallet: WalletVerdict }
  | { ok: true; importada: string; substituiu?: string }
  | { ok: true; removida: true }
  | { ok: false; error: string };
