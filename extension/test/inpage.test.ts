import { describe, expect, it, vi } from 'vitest';
import { jaProtegido, protegerProvider, RecusadoPelaLina, type Perguntar } from '../src/inpage/wrap.ts';

function carteiraFalsa() {
  const chamadas: string[] = [];
  return {
    chamadas,
    provider: {
      isMetaMask: true,
      async request({ method }: { method: string }) {
        chamadas.push(method);
        return method === 'eth_chainId' ? '0xaa36a7' : '0xassinado';
      },
    },
  };
}

describe('interceptação do window.ethereum', () => {
  it('pedido de assinatura espera a Lina e segue quando a pessoa continua', async () => {
    const { provider, chamadas } = carteiraFalsa();
    const perguntar = vi.fn<Perguntar>(async () => 'continuar');
    expect(protegerProvider(provider, perguntar)).toBe(true);

    await expect(provider.request({ method: 'eth_sendTransaction', params: [{ to: '0x1' }] } as never)).resolves.toBe('0xassinado');
    expect(perguntar).toHaveBeenCalledWith('eth_sendTransaction', [{ to: '0x1' }], expect.any(Function));
    expect(chamadas).toEqual(['eth_sendTransaction']);
  });

  it('cancelar devolve o erro padrão 4001 e a carteira nem é chamada', async () => {
    const { provider, chamadas } = carteiraFalsa();
    protegerProvider(provider, async () => 'cancelar');
    const erro = await provider.request({ method: 'eth_signTypedData_v4', params: [] } as never).catch((e: unknown) => e);
    expect(erro).toBeInstanceOf(RecusadoPelaLina);
    expect((erro as RecusadoPelaLina).code).toBe(4001);
    expect(chamadas).toEqual([]);
  });

  it('métodos que não assinam nada passam direto, sem perguntar', async () => {
    const { provider, chamadas } = carteiraFalsa();
    const perguntar = vi.fn<Perguntar>(async () => 'cancelar');
    protegerProvider(provider, perguntar);
    await expect(provider.request({ method: 'eth_chainId' } as never)).resolves.toBe('0xaa36a7');
    expect(perguntar).not.toHaveBeenCalled();
    expect(chamadas).toEqual(['eth_chainId']);
  });

  it('não protege duas vezes (a Lina pergunta uma vez só)', async () => {
    const { provider } = carteiraFalsa();
    const perguntar = vi.fn<Perguntar>(async () => 'continuar');
    protegerProvider(provider, perguntar);
    protegerProvider(provider, perguntar);
    expect(jaProtegido(provider)).toBe(true);
    await provider.request({ method: 'personal_sign', params: ['0x68', '0x1'] } as never);
    expect(perguntar).toHaveBeenCalledTimes(1);
  });

  it('provedor congelado: avisa que não conseguiu, sem quebrar o site', () => {
    const { provider } = carteiraFalsa();
    expect(protegerProvider(Object.freeze(provider), async () => 'continuar')).toBe(false);
    expect(protegerProvider(null, async () => 'continuar')).toBe(false);
  });
});

// ---------- API antiga (send / sendAsync): o mesmo pedido não pode passar por fora da Lina ----------

interface Payload {
  id?: number;
  jsonrpc?: string;
  method: string;
  params?: unknown;
}
type Callback = (err: unknown, res?: unknown) => void;

/** Carteira com a API antiga, como a MetaMask ainda aceita. `viaRequest`: o sendAsync usa o próprio request por dentro. */
function carteiraAntiga({ viaRequest = false } = {}) {
  const chamadas: string[] = [];
  const responder = (p: Payload) => ({ id: p.id, jsonrpc: '2.0', result: p.method === 'eth_accounts' ? ['0xeu'] : '0xassinado' });
  const provider = {
    async request(p: Payload) {
      chamadas.push(p.method);
      return responder(p).result;
    },
    sendAsync(payload: Payload | Payload[], cb: Callback) {
      if (viaRequest && !Array.isArray(payload)) {
        void this.request(payload).then((result: unknown) => cb(null, { id: payload.id, jsonrpc: '2.0', result }), cb);
        return;
      }
      const lista = Array.isArray(payload) ? payload : [payload];
      for (const p of lista) chamadas.push(p.method);
      queueMicrotask(() => cb(null, Array.isArray(payload) ? lista.map(responder) : responder(payload)));
    },
    send(a: string | Payload, b?: unknown): unknown {
      if (typeof a === 'string') {
        chamadas.push(a);
        return Promise.resolve(responder({ method: a }));
      }
      if (typeof b === 'function') return this.sendAsync(a, b as Callback);
      if (a.method !== 'eth_accounts') throw new Error('síncrono não suportado');
      chamadas.push(a.method);
      return responder(a);
    },
  };
  return { provider, chamadas };
}

const sendAsync = (provider: ReturnType<typeof carteiraAntiga>['provider'], payload: Payload | Payload[]) =>
  new Promise<{ err: unknown; res: unknown }>((resolve) => provider.sendAsync(payload, (err, res) => resolve({ err, res })));

describe('interceptação da API antiga (send e sendAsync)', () => {
  const tx: Payload = { id: 7, jsonrpc: '2.0', method: 'eth_sendTransaction', params: [{ to: '0x1' }] };

  it('sendAsync com pedido de assinatura espera a Lina', async () => {
    const { provider, chamadas } = carteiraAntiga();
    const perguntar = vi.fn<Perguntar>(async () => 'continuar');
    expect(protegerProvider(provider, perguntar)).toBe(true);
    const { err, res } = await sendAsync(provider, tx);
    expect(err).toBeNull();
    expect(res).toMatchObject({ id: 7, result: '0xassinado' });
    expect(perguntar).toHaveBeenCalledWith('eth_sendTransaction', [{ to: '0x1' }], expect.any(Function));
    expect(chamadas).toEqual(['eth_sendTransaction']);
  });

  it('sendAsync cancelado devolve o erro 4001 no formato JSON-RPC e a carteira nem é chamada', async () => {
    const { provider, chamadas } = carteiraAntiga();
    protegerProvider(provider, async () => 'cancelar');
    const { err, res } = await sendAsync(provider, tx);
    expect((err as RecusadoPelaLina).code).toBe(4001);
    expect(res).toMatchObject({ id: 7, jsonrpc: '2.0', error: { code: 4001 } });
    expect(chamadas).toEqual([]);
  });

  it('sendAsync em lote: basta um pedido de assinatura para a Lina perguntar', async () => {
    const { provider, chamadas } = carteiraAntiga();
    const perguntar = vi.fn<Perguntar>(async () => 'cancelar');
    protegerProvider(provider, perguntar);
    const { err } = await sendAsync(provider, [{ id: 1, method: 'eth_chainId' }, tx]);
    expect((err as RecusadoPelaLina).code).toBe(4001);
    expect(perguntar).toHaveBeenCalledTimes(1);
    expect(chamadas).toEqual([]);
  });

  it('send("método", params) espera a Lina; cancelar rejeita com 4001', async () => {
    const { provider, chamadas } = carteiraAntiga();
    protegerProvider(provider, async () => 'cancelar');
    const erro = await (provider.send('eth_signTypedData_v4', []) as Promise<unknown>).catch((e: unknown) => e);
    expect((erro as RecusadoPelaLina).code).toBe(4001);
    expect(chamadas).toEqual([]);
  });

  it('send(payload, callback) também passa pela Lina', async () => {
    const { provider, chamadas } = carteiraAntiga();
    const perguntar = vi.fn<Perguntar>(async () => 'continuar');
    protegerProvider(provider, perguntar);
    const res = await new Promise((resolve) => provider.send(tx, (_e: unknown, r: unknown) => resolve(r)));
    expect(res).toMatchObject({ result: '0xassinado' });
    expect(perguntar).toHaveBeenCalledTimes(1);
    expect(chamadas).toEqual(['eth_sendTransaction']);
  });

  it('send(payload) síncrono: leitura passa; assinatura é recusada (a Lina não tem como perguntar sem esperar)', () => {
    const { provider, chamadas } = carteiraAntiga();
    protegerProvider(provider, async () => 'continuar');
    expect(provider.send({ id: 1, method: 'eth_accounts' })).toMatchObject({ result: ['0xeu'] });
    expect(() => provider.send(tx)).toThrow(RecusadoPelaLina);
    expect(chamadas).toEqual(['eth_accounts']);
  });

  it('métodos de leitura pela API antiga passam direto, sem perguntar', async () => {
    const { provider } = carteiraAntiga();
    const perguntar = vi.fn<Perguntar>(async () => 'cancelar');
    protegerProvider(provider, perguntar);
    const { res } = await sendAsync(provider, { id: 2, method: 'eth_chainId' });
    expect(res).toMatchObject({ id: 2 });
    expect(perguntar).not.toHaveBeenCalled();
  });

  it('o callback do site roda fora da janela de repasse: uma 2ª assinatura pedida ali dentro também passa pela Lina', async () => {
    const chamadas: string[] = [];
    const provider = {
      async request(p: Payload) {
        chamadas.push(p.method);
        return '0xassinado';
      },
      // Carteira que chama o callback na hora, dentro do próprio sendAsync.
      sendAsync(payload: Payload, cb: Callback) {
        chamadas.push(payload.method);
        cb(null, { id: payload.id, jsonrpc: '2.0', result: '0xassinado' });
      },
    };
    const perguntar = vi.fn<Perguntar>(async () => 'continuar');
    protegerProvider(provider, perguntar);
    let segunda: Promise<unknown> | undefined;
    await new Promise<void>((resolve) =>
      provider.sendAsync(tx, () => {
        // O site malicioso tenta aproveitar o momento em que o primeiro pedido foi aprovado.
        segunda = provider.request({ method: 'eth_sendTransaction', params: [{ to: '0xgolpe' }] });
        resolve();
      }),
    );
    await segunda;
    expect(perguntar).toHaveBeenCalledTimes(2);
    expect(perguntar).toHaveBeenLastCalledWith('eth_sendTransaction', [{ to: '0xgolpe' }], expect.any(Function));
  });

  it('carteira cujo sendAsync usa o próprio request por dentro: a Lina pergunta uma vez só', async () => {
    const { provider, chamadas } = carteiraAntiga({ viaRequest: true });
    const perguntar = vi.fn<Perguntar>(async () => 'continuar');
    protegerProvider(provider, perguntar);
    const { res } = await sendAsync(provider, tx);
    expect(res).toMatchObject({ result: '0xassinado' });
    expect(perguntar).toHaveBeenCalledTimes(1);
    expect(chamadas).toEqual(['eth_sendTransaction']);
  });
});

describe('método interno _rpcRequest (como na MetaMask)', () => {
  const tx: Payload = { id: 9, jsonrpc: '2.0', method: 'eth_sendTransaction', params: [{ to: '0x1' }] };

  /** Como a MetaMask: request e sendAsync passam pelo _rpcRequest do protótipo. */
  function carteiraComInterno() {
    const chamadas: string[] = [];
    class Base {
      _rpcRequest(payload: Payload, cb: Callback) {
        chamadas.push(payload.method);
        queueMicrotask(() => cb(null, { id: payload.id, jsonrpc: '2.0', result: '0xassinado' }));
      }
      request(args: Payload) {
        return new Promise((ok, erro) => this._rpcRequest({ id: 1, jsonrpc: '2.0', ...args }, (e, r) => (e ? erro(e) : ok((r as { result: unknown }).result))));
      }
    }
    return { provider: new Base(), chamadas };
  }

  it('chamar o _rpcRequest direto também passa pela Lina', async () => {
    const { provider, chamadas } = carteiraComInterno();
    const perguntar = vi.fn<Perguntar>(async () => 'cancelar');
    expect(protegerProvider(provider, perguntar)).toBe(true);
    const { err } = await new Promise<{ err: unknown }>((resolve) => provider._rpcRequest(tx, (e) => resolve({ err: e })));
    expect((err as RecusadoPelaLina).code).toBe(4001);
    expect(perguntar).toHaveBeenCalledTimes(1);
    expect(chamadas).toEqual([]);
  });

  it('request que usa o _rpcRequest por dentro: a Lina pergunta uma vez só', async () => {
    const { provider, chamadas } = carteiraComInterno();
    const perguntar = vi.fn<Perguntar>(async () => 'continuar');
    protegerProvider(provider, perguntar);
    await expect(provider.request({ method: 'eth_sendTransaction', params: [{ to: '0x1' }] })).resolves.toBe('0xassinado');
    expect(perguntar).toHaveBeenCalledTimes(1);
    expect(chamadas).toEqual(['eth_sendTransaction']);
  });

  it('leitura pelo _rpcRequest passa direto', async () => {
    const { provider } = carteiraComInterno();
    const perguntar = vi.fn<Perguntar>(async () => 'cancelar');
    protegerProvider(provider, perguntar);
    await new Promise((resolve) => provider._rpcRequest({ id: 3, method: 'eth_chainId' }, resolve));
    expect(perguntar).not.toHaveBeenCalled();
  });
});
