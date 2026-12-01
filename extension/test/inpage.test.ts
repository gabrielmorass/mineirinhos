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
