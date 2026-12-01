/** Métodos da carteira (EIP-1193) que a Lina analisa antes de a carteira abrir. */
export const ANALYZED_METHODS = [
  'eth_sendTransaction',
  'eth_signTransaction',
  'eth_signTypedData_v4',
  'eth_signTypedData_v3',
  'personal_sign',
  'eth_sign',
] as const;

export function isAnalyzedMethod(method: unknown): boolean {
  return typeof method === 'string' && (ANALYZED_METHODS as readonly string[]).includes(method);
}
