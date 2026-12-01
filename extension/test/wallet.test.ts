import { describe, expect, it } from 'vitest';
import { decodeCall, encodeCall, KNOWN_FUNCTIONS, MAX_UINT256, parseQuantity } from '../src/core/wallet/abi.ts';
import { analyzeWalletRequest } from '../src/core/wallet/analyze.ts';
import { formatUnits } from '../src/core/wallet/tokens.ts';
import { CASOS_TX, DESCONHECIDA, DRAINER, EU, OFICIAL, USDC } from './fixtures/transacoes.ts';
import { demoRegistry } from './fixtures/registro.ts';

const reg = demoRegistry();

// ---------- Keccak-256 (só para conferir os seletores; o código da extensão usa a tabela pronta) ----------
const RC = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n, 0x000000000000808bn, 0x0000000080000001n,
  0x8000000080008081n, 0x8000000000008009n, 0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n, 0x8000000000008002n, 0x8000000000000080n,
  0x000000000000800an, 0x800000008000000an, 0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];
const ROT = [0, 1, 62, 28, 27, 36, 44, 6, 55, 20, 3, 10, 43, 25, 39, 41, 45, 15, 21, 8, 18, 2, 61, 56, 14];
const M = (1n << 64n) - 1n;
const rotl = (x: bigint, n: number) => (n === 0 ? x : ((x << BigInt(n)) | (x >> BigInt(64 - n))) & M);

function keccak256(text: string): string {
  const rate = 136;
  const bytes = [...new TextEncoder().encode(text)];
  bytes.push(0x01);
  while (bytes.length % rate !== 0) bytes.push(0);
  bytes[bytes.length - 1]! |= 0x80;
  const s: bigint[] = new Array(25).fill(0n);
  for (let off = 0; off < bytes.length; off += rate) {
    for (let i = 0; i < rate / 8; i++) {
      let lane = 0n;
      for (let b = 7; b >= 0; b--) lane = (lane << 8n) | BigInt(bytes[off + i * 8 + b]!);
      s[i] = s[i]! ^ lane;
    }
    for (let round = 0; round < 24; round++) {
      const c = [0, 1, 2, 3, 4].map((x) => s[x]! ^ s[x + 5]! ^ s[x + 10]! ^ s[x + 15]! ^ s[x + 20]!);
      for (let x = 0; x < 5; x++) {
        const d = c[(x + 4) % 5]! ^ rotl(c[(x + 1) % 5]!, 1);
        for (let y = 0; y < 25; y += 5) s[x + y] = s[x + y]! ^ d;
      }
      const b: bigint[] = new Array(25).fill(0n);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) b[y + 5 * ((2 * x + 3 * y) % 5)] = rotl(s[x + 5 * y]!, ROT[x + 5 * y]!);
      for (let x = 0; x < 5; x++) for (let y = 0; y < 5; y++) s[x + 5 * y] = b[x + 5 * y]! ^ (~b[((x + 1) % 5) + 5 * y]! & M & b[((x + 2) % 5) + 5 * y]!);
      s[0] = s[0]! ^ RC[round]!;
    }
  }
  let out = '';
  for (let i = 0; i < 4; i++) for (let b = 0; b < 8; b++) out += Number((s[i]! >> BigInt(8 * b)) & 0xffn).toString(16).padStart(2, '0');
  return out;
}

describe('decodificação', () => {
  it('keccak256 confere com o vetor conhecido', () => {
    expect(keccak256('')).toBe('c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470');
  });

  it.each(Object.entries(KNOWN_FUNCTIONS))('seletor %s = keccak256(assinatura)[0..4]', (selector, fn) => {
    expect('0x' + keccak256(fn.signature).slice(0, 8)).toBe(selector);
  });

  it('lê endereço, valor e booleano', () => {
    const call = decodeCall(encodeCall('approve(address,uint256)', [DRAINER, MAX_UINT256]))!;
    expect(call.fn.name).toBe('approve');
    expect(call.args).toEqual([
      { name: 'spender', type: 'address', value: DRAINER },
      { name: 'amount', type: 'uint256', value: MAX_UINT256 },
    ]);
    expect(decodeCall(encodeCall('setApprovalForAll(address,bool)', [DRAINER, true]))!.args[1]!.value).toBe(true);
  });

  it('seletor desconhecido devolve null; dados curtos ou endereço com lixo dão erro', () => {
    expect(decodeCall('0xdeadbeef')).toBeNull();
    expect(() => decodeCall('0x095ea7b3' + '00'.repeat(10))).toThrow();
    expect(() => decodeCall('0x095ea7b3' + 'ff'.repeat(32) + '00'.repeat(32))).toThrow(/endereço inválido/);
  });

  it('quantidades e formatação brasileira', () => {
    expect(parseQuantity('0x2386f26fc10000')).toBe(10n ** 16n);
    expect(parseQuantity(undefined)).toBe(0n);
    expect(() => parseQuantity('abc')).toThrow();
    expect(formatUnits(50_000_000n, 6)).toBe('50');
    expect(formatUnits(1_234_500n, 6)).toBe('1,2345');
    expect(formatUnits(10n ** 16n, 18)).toBe('0,01');
    expect(formatUnits(1_500_000_000_000n, 6)).toBe('1.500.000');
  });
});

describe('casos de transação', () => {
  it.each(CASOS_TX)('$nome', (caso) => {
    const v = analyzeWalletRequest(caso.pedido, reg);
    expect(v.risk).toBe(caso.risco);
    expect(v.summary.length).toBeGreaterThan(20);
    if (v.risk !== 'baixo') expect(v.reasons.length).toBeGreaterThan(0);
  });

  it('métricas: nenhum legítimo vira alerta e nenhum malicioso passa como seguro', () => {
    const legit = CASOS_TX.filter((c) => c.legitimo);
    const malic = CASOS_TX.filter((c) => !c.legitimo);
    const fp = legit.filter((c) => analyzeWalletRequest(c.pedido, reg).risk !== 'baixo');
    const fn = malic.filter((c) => analyzeWalletRequest(c.pedido, reg).risk === 'baixo');
    console.info(
      `[métricas carteira] ${legit.length} legítimos, ${malic.length} maliciosos · ` +
        `falsos positivos: ${fp.length} (${((100 * fp.length) / legit.length).toFixed(1)}%) · falsos negativos: ${fn.length}`,
    );
    // Único falso positivo aceito, de propósito: destino fora do registro sempre pede para conferir o endereço.
    // Qualquer falso positivo novo faz o teste falhar.
    expect(fp.map((c) => c.nome)).toEqual(['transferência para um amigo, num site qualquer (falso positivo aceito)']);
    expect(fn.map((c) => c.nome)).toEqual([]);
  });
});

describe('a fala da Lina', () => {
  it('aprovação ilimitada para desconhecido: diz "todo o seu USDC" e manda cancelar', () => {
    const v = analyzeWalletRequest(
      { method: 'eth_sendTransaction', params: [{ from: EU, to: USDC, data: encodeCall('approve(address,uint256)', [DRAINER, MAX_UINT256]) }] },
      reg,
    );
    expect(v.title).toBe('Aprovação ilimitada');
    expect(v.summary).toContain('todo o seu USDC');
    expect(v.summary).toContain('cancele');
  });

  it('depósito na carteira oficial: valor legível e "Tudo certo"', () => {
    const v = analyzeWalletRequest(
      { method: 'eth_sendTransaction', params: [{ from: EU, to: USDC, data: encodeCall('transfer(address,uint256)', [OFICIAL, 50_000_000n]) }] },
      reg,
    );
    expect(v.summary).toBe('Você vai enviar 50 USDC para a carteira oficial da Lina (Carteira de depósito). Tudo certo.');
  });

  it('só chama de "oficial" o que está no registro assinado', () => {
    for (const caso of CASOS_TX) {
      const v = analyzeWalletRequest(caso.pedido, reg);
      if (v.summary.includes('carteira oficial')) {
        // dentro da calldata o endereço aparece sem o "0x"
        const mencionaOficial = JSON.stringify(caso.pedido).toLowerCase().includes(OFICIAL.slice(2));
        expect(mencionaOficial, caso.nome).toBe(true);
      }
    }
    const v = analyzeWalletRequest(
      { method: 'eth_sendTransaction', origin: 'https://app.lina-demo.example', params: [{ from: EU, to: DESCONHECIDA, value: '0x1' }] },
      reg,
    );
    expect(v.summary).not.toContain('oficial da Lina');
    expect(v.risk).toBe('atencao');
  });

  it('pedido malformado não quebra: vira perigo com explicação', () => {
    const v = analyzeWalletRequest({ method: 'eth_sendTransaction', params: [{ to: USDC, data: '0x095ea7b3zz', value: 'x' }] }, reg);
    expect(v.risk).toBe('perigo');
  });
});

describe('simulação: antes e depois na carteira', async () => {
  const { planejarSimulacao, calcularEfeitos, SELETOR } = await import('../src/core/wallet/simulate.ts');
  const pad = (a: string) => a.toLowerCase().replace(/^0x/, '').padStart(64, '0');
  const tx = (to: string, data: string, value = '0x0') => [{ from: EU, to, data, value }];
  const hex = (n: bigint) => '0x' + n.toString(16);

  it.each(Object.entries({ balanceOf: 'balanceOf(address)', allowance: 'allowance(address,address)', isApprovedForAll: 'isApprovedForAll(address,address)' }))(
    'seletor de leitura %s confere com keccak256',
    (nome, assinatura) => {
      expect(SELETOR[nome as keyof typeof SELETOR]).toBe('0x' + keccak256(assinatura).slice(0, 8));
    },
  );

  it('aprovação ilimitada: lê a permissão atual e mostra 0 → todo o seu USDC', () => {
    const params = tx(USDC, encodeCall('approve(address,uint256)', [DRAINER, MAX_UINT256]));
    const plano = planejarSimulacao('eth_sendTransaction', params);
    expect(plano.leituras).toEqual([{ id: 'allowance', metodo: 'eth_call', params: [{ to: USDC, data: SELETOR.allowance + pad(EU) + pad(DRAINER) }, 'latest'] }]);
    const [e] = calcularEfeitos('eth_sendTransaction', params, { respostas: { allowance: '0x0' } });
    expect(e).toMatchObject({ antes: '0 USDC', depois: 'todo o seu USDC (sem limite)' });
  });

  it('transferência: saldo 500 → 450 USDC; e avisa quando o saldo não dá', () => {
    const params = tx(USDC, encodeCall('transfer(address,uint256)', [OFICIAL, 50_000_000n]));
    expect(calcularEfeitos('eth_sendTransaction', params, { respostas: { saldo: hex(500_000_000n) } })[0]).toMatchObject({ antes: '500 USDC', depois: '450 USDC' });
    expect(calcularEfeitos('eth_sendTransaction', params, { respostas: { saldo: hex(10_000_000n) } })[0]?.depois).toMatch(/saldo insuficiente/);
  });

  it('setApprovalForAll: "não pode mover" → "pode mover todos os seus itens"', () => {
    const params = tx('0x24ad114c76db42198473658f1a6bd4e8463823cd', encodeCall('setApprovalForAll(address,bool)', [DRAINER, true]));
    expect(calcularEfeitos('eth_sendTransaction', params, { respostas: { todos: '0x' + '0'.repeat(64) } })[0]).toMatchObject({
      antes: 'não pode mover seus itens',
      depois: 'pode mover todos os seus itens',
    });
  });

  it('envio de ETH: 1 → 0,99 ETH (sem contar a taxa)', () => {
    const params = tx(OFICIAL, '0x', '0x2386f26fc10000');
    expect(calcularEfeitos('eth_sendTransaction', params, { respostas: { eth: hex(10n ** 18n) } })[0]).toMatchObject({ antes: '1 ETH', depois: '0,99 ETH' });
  });

  it('Permit: lê a permissão no contrato do token e mostra 0 → 25 USDC', () => {
    const td = JSON.stringify({ domain: { verifyingContract: USDC }, primaryType: 'Permit', message: { owner: EU, spender: OFICIAL, value: '25000000' } });
    expect(calcularEfeitos('eth_signTypedData_v4', [EU, td], { respostas: { allowance: '0x0' } })[0]).toMatchObject({ antes: '0 USDC', depois: '25 USDC' });
  });

  it('sem resposta da carteira: nenhum efeito, sem quebrar', () => {
    const params = tx(USDC, encodeCall('approve(address,uint256)', [DRAINER, 1n]));
    expect(calcularEfeitos('eth_sendTransaction', params, { respostas: {} })).toEqual([]);
    expect(calcularEfeitos('eth_sendTransaction', params, undefined)).toEqual([]);
  });

  it('estado forjado pela página não baixa o risco', () => {
    const v = analyzeWalletRequest(
      {
        method: 'eth_sendTransaction',
        params: tx(USDC, encodeCall('approve(address,uint256)', [DRAINER, MAX_UINT256])),
        // a página diz que a permissão "já era ilimitada" e que "deu tudo certo"
        estado: { respostas: { allowance: hex(MAX_UINT256) }, simulacao: { ok: true } },
      },
      reg,
    );
    expect(v.risk).toBe('perigo');
  });

  it('simulação que falharia sobe o risco para atenção, com o motivo', () => {
    const v = analyzeWalletRequest(
      {
        method: 'eth_sendTransaction',
        params: tx(USDC, encodeCall('transfer(address,uint256)', [OFICIAL, 900_000_000n])),
        estado: { respostas: { saldo: hex(500_000_000n) }, simulacao: { ok: false, motivo: 'execution reverted: saldo insuficiente' } },
      },
      reg,
    );
    expect(v.risk).toBe('atencao');
    expect(v.reasons.map((r) => r.reason).join(' ')).toMatch(/falharia.*saldo insuficiente/);
    expect(v.efeitos[0]?.depois).toMatch(/saldo insuficiente/);
    // a fala não pode dizer "Tudo certo" quando a simulação prevê falha
    expect(v.summary).not.toMatch(/Tudo certo/);
    expect(v.summary).toMatch(/falharia/);
  });

  it('estado com lixo é ignorado', () => {
    const v = analyzeWalletRequest(
      { method: 'eth_sendTransaction', params: tx(USDC, encodeCall('approve(address,uint256)', [DRAINER, 5n])), estado: { respostas: { allowance: '<img src=x>' } } as never },
      reg,
    );
    expect(v.efeitos).toEqual([]);
  });
});
