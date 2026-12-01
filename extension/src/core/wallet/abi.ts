/**
 * Decodificação mínima de chamadas de contrato (calldata) para as funções que importam ao investidor.
 * Todas têm só argumentos de tamanho fixo (address, uint256, bool): cada um ocupa 32 bytes.
 * Sem dependências: fácil de auditar e de testar.
 */

export const MAX_UINT256 = (1n << 256n) - 1n;

export type AbiType = 'address' | 'uint256' | 'bool';

export interface FunctionSpec {
  name: string;
  /** Assinatura canônica, ex.: "approve(address,uint256)". */
  signature: string;
  params: { name: string; type: AbiType }[];
}

export type DecodedArg = { name: string; type: 'address'; value: string } | { name: string; type: 'uint256'; value: bigint } | { name: string; type: 'bool'; value: boolean };

export interface DecodedCall {
  selector: string;
  fn: FunctionSpec;
  args: DecodedArg[];
}

/** Seletor = 4 primeiros bytes do keccak256 da assinatura (valores conhecidos, conferidos nos testes). */
export const KNOWN_FUNCTIONS: Record<string, FunctionSpec> = {
  '0xa9059cbb': { name: 'transfer', signature: 'transfer(address,uint256)', params: [{ name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }] },
  '0x095ea7b3': { name: 'approve', signature: 'approve(address,uint256)', params: [{ name: 'spender', type: 'address' }, { name: 'amount', type: 'uint256' }] },
  '0x39509351': { name: 'increaseAllowance', signature: 'increaseAllowance(address,uint256)', params: [{ name: 'spender', type: 'address' }, { name: 'addedValue', type: 'uint256' }] },
  '0x23b872dd': {
    name: 'transferFrom',
    signature: 'transferFrom(address,address,uint256)',
    params: [{ name: 'from', type: 'address' }, { name: 'to', type: 'address' }, { name: 'amount', type: 'uint256' }],
  },
  '0xa22cb465': { name: 'setApprovalForAll', signature: 'setApprovalForAll(address,bool)', params: [{ name: 'operator', type: 'address' }, { name: 'approved', type: 'bool' }] },
  '0x42842e0e': {
    name: 'safeTransferFrom',
    signature: 'safeTransferFrom(address,address,uint256)',
    params: [{ name: 'from', type: 'address' }, { name: 'to', type: 'address' }, { name: 'tokenId', type: 'uint256' }],
  },
};

const HEX_RE = /^0x[0-9a-fA-F]*$/;

export function isHex(x: unknown): x is string {
  return typeof x === 'string' && HEX_RE.test(x) && x.length % 2 === 0;
}

/** Quantidade em hexadecimal ("0x2386f26fc10000") ou decimal, como as carteiras mandam. */
export function parseQuantity(x: unknown): bigint {
  if (x === undefined || x === null || x === '' || x === '0x') return 0n;
  if (typeof x === 'number' && Number.isSafeInteger(x) && x >= 0) return BigInt(x);
  if (typeof x === 'string' && /^0x[0-9a-fA-F]+$/.test(x)) return BigInt(x);
  if (typeof x === 'string' && /^\d+$/.test(x)) return BigInt(x);
  throw new Error('quantidade inválida');
}

/** Lê os argumentos de uma chamada conhecida. Devolve null se o seletor não for conhecido. */
export function decodeCall(data: string): DecodedCall | null {
  if (!isHex(data) || data.length < 10) return null;
  const selector = data.slice(0, 10).toLowerCase();
  const fn = KNOWN_FUNCTIONS[selector];
  if (!fn) return null;
  const body = data.slice(10);
  if (body.length < fn.params.length * 64) throw new Error(`dados curtos demais para ${fn.signature}`);

  const args = fn.params.map((p, i): DecodedArg => {
    const word = body.slice(i * 64, (i + 1) * 64);
    const n = BigInt('0x' + word);
    switch (p.type) {
      case 'address':
        if (n >> 160n !== 0n) throw new Error(`endereço inválido em ${p.name}`);
        return { name: p.name, type: 'address', value: '0x' + word.slice(24).toLowerCase() };
      case 'bool':
        if (n > 1n) throw new Error(`booleano inválido em ${p.name}`);
        return { name: p.name, type: 'bool', value: n === 1n };
      case 'uint256':
        return { name: p.name, type: 'uint256', value: n };
    }
  });
  return { selector, fn, args };
}

/** Monta calldata (usado nos testes e nos exemplos da demonstração). */
export function encodeCall(signature: string, values: (string | bigint | boolean)[]): string {
  const entry = Object.entries(KNOWN_FUNCTIONS).find(([, f]) => f.signature === signature);
  if (!entry) throw new Error(`função desconhecida: ${signature}`);
  const [selector, fn] = entry;
  const words = fn.params.map((p, i) => {
    const v = values[i];
    if (p.type === 'address') return String(v).toLowerCase().replace(/^0x/, '').padStart(64, '0');
    if (p.type === 'bool') return (v ? '1' : '0').padStart(64, '0');
    return BigInt(v as bigint).toString(16).padStart(64, '0');
  });
  return selector + words.join('');
}

export function arg(call: DecodedCall, name: string, type: 'address'): string;
export function arg(call: DecodedCall, name: string, type: 'uint256'): bigint;
export function arg(call: DecodedCall, name: string, type: 'bool'): boolean;
export function arg(call: DecodedCall, name: string, type: AbiType): string | bigint | boolean {
  const a = call.args.find((x) => x.name === name);
  if (!a || a.type !== type) throw new Error(`argumento ${name} ausente`);
  return a.value;
}
