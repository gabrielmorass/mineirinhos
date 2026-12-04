import { describe, expect, it } from 'vitest';
import { adulterar, assinar, codificarLink, decodificarLink, ErroDoFormulario, exemplosDoRegistro, formularioDe, impressaoDigital, montarPayload, problemasDaConfiguracaoRecebida, type FormularioRegistro } from '../src/core/meuRegistro.ts';
import { REGISTRY_PUBLIC_KEY } from '../src/core/publicKey.ts';
import { verifySignedRegistry } from '../src/core/registry.ts';
import { verify } from '../src/core/verify.ts';

const AGORA = new Date('2026-12-04T12:00:00Z');
const BANCO_AZUL: FormularioRegistro = {
  empresa: 'Banco Azul',
  artigo: 'o',
  sites: 'https://www.BancoAzul.com.br/login\nbancoazul.app\n',
  carteiras: '0x1234567890abcdef1234567890ABCDEF12345678',
  perfis: 'https://instagram.com/bancoazul\nx.com/bancoazuloficial',
};

async function registroPronto() {
  const { doc, chavePublica } = await assinar(montarPayload(BANCO_AZUL, AGORA));
  const r = await verifySignedRegistry(doc, chavePublica, AGORA);
  if (!r.ok) throw new Error(r.reason);
  return { doc, chavePublica, registry: r.registry };
}

describe('montar o registro a partir do formulário', () => {
  it('normaliza sites, carteiras e perfis', () => {
    const p = montarPayload(BANCO_AZUL, AGORA);
    expect(p.issuer).toBe('Banco Azul (teste)');
    expect(p.artigo).toBe('o');
    expect(p.entries.map((e) => [e.type, e.value])).toEqual([
      ['domain', 'bancoazul.com.br'],
      ['domain', 'bancoazul.app'],
      ['wallet', '0x1234567890abcdef1234567890abcdef12345678'],
      ['profile', 'instagram:@bancoazul'],
      ['profile', 'x:@bancoazuloficial'],
    ]);
    expect(Date.parse(p.expiresAt) - Date.parse(p.issuedAt)).toBe(30 * 86_400_000);
  });

  it('aponta todos os problemas de uma vez, em português', () => {
    let erro: unknown;
    try {
      montarPayload({ empresa: 'B', artigo: 'a', sites: 'isso não é site', carteiras: '0x123', perfis: '@semrede' }, AGORA);
    } catch (e) {
      erro = e;
    }
    expect(erro).toBeInstanceOf(ErroDoFormulario);
    const problemas = (erro as ErroDoFormulario).problemas;
    expect(problemas).toHaveLength(4);
    expect(problemas.join(' ')).toMatch(/nome da empresa/);
    expect(problemas.join(' ')).toMatch(/"isso não é site"/);
    expect(problemas.join(' ')).toMatch(/"0x123"/);
    expect(problemas.join(' ')).toMatch(/"@semrede".*link do perfil/);
  });

  it('exige pelo menos um item oficial', () => {
    expect(() => montarPayload({ empresa: 'Banco Azul', artigo: 'o', sites: '', carteiras: '', perfis: '' }, AGORA)).toThrow(ErroDoFormulario);
  });
});

describe('assinar, conferir e adulterar', () => {
  it('a assinatura feita no navegador confere com a chave gerada junto', async () => {
    const { registry } = await registroPronto();
    expect(registry.nome).toBe('Banco Azul');
    expect(registry.da()).toBe('do Banco Azul');
    expect(registry.a(true)).toBe('O Banco Azul');
    expect(registry.brandNames()).toEqual(['Banco Azul', 'BancoAzul']);
  });

  it('um caractere a mais (o site do golpista) quebra a assinatura', async () => {
    const { doc, chavePublica } = await registroPronto();
    const r = await verifySignedRegistry(adulterar(doc), chavePublica, AGORA);
    expect(r).toEqual({ ok: false, reason: 'assinatura não confere' });
  });

  it('a chave da extensão não aceita um registro feito na página (é o que impede o golpista de criar o "dele")', async () => {
    const { doc } = await registroPronto();
    expect((await verifySignedRegistry(doc, REGISTRY_PUBLIC_KEY, AGORA)).ok).toBe(false);
  });
});

describe('a ferramenta usando o registro da pessoa', () => {
  it('oficial, imitação e mensagens falam da empresa certa, com o artigo certo', async () => {
    const { registry } = await registroPronto();
    expect(verify('https://app.bancoazul.com.br', registry).status).toBe('oficial');
    const imitacao = verify('https://bancoazul-suporte.com', registry);
    expect(imitacao.risk).toBe('perigo');
    expect(imitacao.message).toContain('do Banco Azul');
    expect(imitacao.message).not.toContain('Lina');
    expect(verify('0x9999999999999999999999999999999999999999', registry).message).toContain('não é do Banco Azul');
  });

  it('os exemplos gerados a partir da configuração dão o resultado esperado', async () => {
    const { registry } = await registroPronto();
    const exemplos = exemplosDoRegistro(registry);
    const resultado = Object.fromEntries(exemplos.map((e) => [e.rotulo, verify(e.entrada, registry)]));
    expect(Object.keys(resultado)).toEqual(['Seu site', 'Site imitando o seu', 'Sua carteira', 'Perfil imitando o seu', 'Mensagem falsa em seu nome', 'E-mail falso em seu nome']);
    expect(resultado['Seu site']?.status).toBe('oficial');
    expect(resultado['Sua carteira']?.status).toBe('oficial');
    for (const rotulo of ['Site imitando o seu', 'Perfil imitando o seu', 'Mensagem falsa em seu nome', 'E-mail falso em seu nome']) {
      expect(resultado[rotulo]?.risk, rotulo).toBe('perigo');
    }
  });

  it('empresa de uma palavra só, com artigo feminino', async () => {
    const { doc, chavePublica } = await assinar(montarPayload({ empresa: 'Corretora', artigo: 'a', sites: 'corretora.example', carteiras: '', perfis: '' }, AGORA));
    const r = await verifySignedRegistry(doc, chavePublica, AGORA);
    if (!r.ok) throw new Error(r.reason);
    expect(verify('https://c0rretora.example', r.registry).message).toContain('da Corretora');
    for (const e of exemplosDoRegistro(r.registry)) {
      const v = verify(e.entrada, r.registry);
      expect(e.rotulo === 'Seu site' ? v.status : v.risk, e.rotulo).toBe(e.rotulo === 'Seu site' ? 'oficial' : 'perigo');
    }
  });
});

describe('compartilhar a configuração por link', () => {
  it('o link leva a configuração assinada inteira e volta igual', async () => {
    const { doc, chavePublica } = await registroPronto();
    const link = codificarLink(doc, chavePublica);
    expect(link).toMatch(/^config=[A-Za-z0-9_-]+$/); // vai depois do "#": nada é enviado ao servidor
    expect(decodificarLink(`#${link}`)).toEqual({ doc, chavePublica });
  });

  it('link quebrado ou que não é de configuração: nada', () => {
    for (const h of ['', '#', '#config=', '#config=!!!', '#outra=abc', `#config=${'A'.repeat(40_000)}`]) {
      expect(decodificarLink(h), h.slice(0, 20)).toBeNull();
    }
  });

  it('link com a configuração alterada no caminho: a assinatura denuncia', async () => {
    const { doc, chavePublica } = await registroPronto();
    const recebido = decodificarLink(`#${codificarLink(adulterar(doc), chavePublica)}`);
    expect(recebido).not.toBeNull();
    expect((await verifySignedRegistry(recebido!.doc, recebido!.chavePublica, AGORA)).ok).toBe(false);
  });

  it('impressão digital curta da chave, para o colega conferir com quem mandou', async () => {
    const a = await registroPronto();
    const b = await registroPronto();
    const ia = await impressaoDigital(a.chavePublica);
    expect(ia).toMatch(/^[0-9A-F]{4}( [0-9A-F]{4}){3}$/);
    expect(await impressaoDigital(a.chavePublica)).toBe(ia);
    expect(await impressaoDigital(b.chavePublica)).not.toBe(ia);
  });
});

describe('quem recebe o link vê a configuração no formulário', () => {
  it('formularioDe devolve um formulário que gera a mesma configuração', async () => {
    const { registry } = await registroPronto();
    const f = formularioDe(registry);
    expect(f).toMatchObject({ empresa: 'Banco Azul', artigo: 'o' });
    const original = montarPayload(BANCO_AZUL, AGORA).entries.map((e) => [e.type, e.value]);
    expect(montarPayload(f, AGORA).entries.map((e) => [e.type, e.value])).toEqual(original);
  });
});

describe('configuração recebida montada à mão (sem passar pelo formulário)', () => {
  const montadaAMao = (dominios: string[]) => ({
    version: 1 as const,
    issuer: 'Empresa Falsa (teste)',
    issuedAt: AGORA.toISOString(),
    expiresAt: new Date(AGORA.getTime() + 86_400_000).toISOString(),
    entries: dominios.map((value) => ({ type: 'domain' as const, value, label: 'Site oficial', status: 'active' as const, since: AGORA.toISOString(), includeSubdomains: true })),
  });

  it('sufixo público (com.br, co.uk, gov.br) nunca é oficial: a assinatura até confere, mas o registro é recusado', async () => {
    for (const sufixo of ['com.br', 'co.uk', 'gov.br', 'net.br', 'com.au']) {
      const { doc, chavePublica } = await assinar(montadaAMao(['empresa.example', sufixo]));
      const r = await verifySignedRegistry(doc, chavePublica, AGORA);
      expect(r.ok, sufixo).toBe(false);
      expect(r.ok ? '' : r.reason, sufixo).toMatch(/sufixo/);
    }
  });

  it('domínio de outra empresa é apontado como problema, e nada vira oficial por ele', async () => {
    // "usuario.github.io" é o site do próprio usuário (github.io é sufixo público, como com.br): não é problema.
    const { doc, chavePublica } = await assinar(montadaAMao(['empresa.example', 'gmail.com', 'accounts.google.com', 'usuario.github.io']));
    const r = await verifySignedRegistry(doc, chavePublica, AGORA);
    if (!r.ok) throw new Error(r.reason);
    const problemas = problemasDaConfiguracaoRecebida(r.registry);
    expect(problemas).toHaveLength(2);
    expect(problemas.join(' ')).not.toMatch(/github/);
    expect(problemas.join(' ')).toMatch(/gmail\.com/);
    expect(problemasDaConfiguracaoRecebida((await registroPronto()).registry)).toEqual([]);
  });

  it('o formulário usa a mesma regra', () => {
    expect(() => montarPayload({ ...BANCO_AZUL, sites: 'com.br' }, AGORA)).toThrow(ErroDoFormulario);
    expect(() => montarPayload({ ...BANCO_AZUL, sites: 'github.io' }, AGORA)).toThrow(ErroDoFormulario);
  });
});
