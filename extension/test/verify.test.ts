import { describe, expect, it } from 'vitest';
import { badgeFor } from '../src/core/badge.ts';
import { verify } from '../src/core/verify.ts';
import { CASOS } from './fixtures/casos.ts';
import { demoRegistry } from './fixtures/registro.ts';

const reg = demoRegistry();

describe('casos de demonstração', () => {
  it.each(CASOS)('$nome', (caso) => {
    const v = verify(caso.entrada, reg);
    expect({ status: v.status, risco: v.risk }).toEqual({ status: caso.status, risco: caso.risco });
    expect(v.message.length).toBeGreaterThan(10);
  });

  it('métricas: nenhum legítimo vira alerta e nenhum malicioso passa como seguro', () => {
    const legit = CASOS.filter((c) => c.legitimo);
    const malic = CASOS.filter((c) => !c.legitimo);
    const falsosPositivos = legit.filter((c) => verify(c.entrada, reg).risk !== 'baixo');
    const falsosNegativos = malic.filter((c) => verify(c.entrada, reg).risk === 'baixo');
    console.info(
      `[métricas] ${legit.length} legítimos, ${malic.length} maliciosos · ` +
        `falsos positivos: ${falsosPositivos.length} (${((100 * falsosPositivos.length) / legit.length).toFixed(1)}%) · ` +
        `falsos negativos: ${falsosNegativos.length}`,
    );
    expect(falsosPositivos.map((c) => c.nome)).toEqual([]);
    expect(falsosNegativos.map((c) => c.nome)).toEqual([]);
  });
});

describe('regras de segurança do veredito', () => {
  it('uma mensagem colada nunca é "oficial", mesmo com código válido', () => {
    const v = verify('Comunicado LN-7K3P-Q9WD: tudo certo', reg);
    expect(v.status).not.toBe('oficial');
  });

  it('nenhuma heurística transforma algo de fora do registro em oficial', () => {
    for (const entrada of ['https://www.google.com', '0x0000000000000000000000000000000000000001', '@qualquer']) {
      expect(verify(entrada, reg).status).toBe('nao_reconhecido');
    }
  });

  it('"não reconhecido" sem sinais não afirma golpe: pede para confirmar pelo canal oficial', () => {
    const v = verify('https://www.wikipedia.org', reg);
    expect(v.status).toBe('nao_reconhecido');
    expect(v.message).toContain('Não reconhecido neste registro');
    expect(v.message).toContain('confirme pelo canal oficial');
    expect(v.message).not.toMatch(/golpe/i);
  });

  it('quem fala em nome da Lina e manda link ou carteira de fora vira perigo, com esse motivo', () => {
    const v = verify('Suporte Lina: para continuar, acesse https://minha-conta-segura.com', reg);
    expect(v.risk).toBe('perigo');
    expect(v.signals.map((s) => s.id)).toContain('fala-em-nome-da-lina');
  });

  it('citar a Lina com link de jornal não é falar em nome dela (fica em atenção, não em perigo)', () => {
    const v = verify('Viu que a Lina lançou o app novo? Saiu no Tecnoblog: https://tecnoblog.net/noticias/lina-app', reg);
    expect(v.risk).toBe('atencao');
    expect(v.signals.map((s) => s.id)).not.toContain('fala-em-nome-da-lina');
  });

  it('o resumo oficial aparece para o investidor comparar', () => {
    expect(verify('LN-7K3P-Q9WD', reg).message).toContain('Manutenção programada');
  });
});

describe('selo no ícone', () => {
  it('verde no oficial, vermelho no perigo, vazio em site comum', () => {
    expect(badgeFor(verify('https://lina-demo.example', reg)).text).toBe('✓');
    expect(badgeFor(verify('https://lina-dem0.example', reg)).text).toBe('!');
    expect(badgeFor(verify('https://bit.ly/x', reg)).text).toBe('?');
    expect(badgeFor(verify('https://www.wikipedia.org', reg)).text).toBe('');
  });
});

describe('popup: site comum não fica amarelo', () => {
  it('site comum (fora do registro, sem nenhum sinal) usa o cartão neutro', async () => {
    const { ehSiteComum } = await import('../src/core/badge.ts');
    for (const u of ['https://www.wikipedia.org', 'https://github.com/x', 'https://www.google.com']) {
      expect(ehSiteComum(verify(u, reg)), u).toBe(true);
    }
  });

  it('oficial, revogado ou com qualquer sinal continua com o cartão de risco', async () => {
    const { ehSiteComum } = await import('../src/core/badge.ts');
    for (const u of ['https://lina-demo.example', 'https://lina-promo.example', 'https://bit.ly/x', 'https://lina-dem0.example', 'https://suporte-lina.com']) {
      expect(ehSiteComum(verify(u, reg)), u).toBe(false);
    }
    expect(ehSiteComum(verify('Oi, tudo bem?', reg))).toBe(false); // só vale para endereço
  });
});

describe('cor do cartão: verde só para o oficial', () => {
  it('oficial é verde; não reconhecido sem sinais é neutro; atenção e perigo mantêm a cor', async () => {
    const { corDoCartao } = await import('../src/core/badge.ts');
    expect(corDoCartao(verify('https://lina-demo.example', reg)).risco).toBe('baixo');
    expect(corDoCartao(verify('Oi! A reunião de amanhã ficou para as 15h.', reg))).toEqual({ risco: 'neutro', rotulo: 'Sem sinais conhecidos' });
    expect(corDoCartao(verify('https://bit.ly/x', reg)).risco).toBe('atencao');
    expect(corDoCartao(verify('https://lina-dem0.example', reg)).risco).toBe('perigo');
  });
});

describe('mensagem sem sinais', () => {
  it('não diz "sem sinais de golpe" (que soa como "pode confiar"): diz que não prova nada e lembra o que a Lina nunca pede', () => {
    const v = verify('Oi! A reunião de amanhã ficou para as 15h.', reg);
    expect(v.risk).toBe('baixo');
    expect(v.message).not.toMatch(/não encontrei sinais de golpe/i);
    expect(v.message).toContain('não prova');
    expect(v.message).toContain('nunca pede');
  });
});

describe('faixa de aviso dentro da página', () => {
  it('aparece só em endereço de perigo: imitação, revogado e truque do @', async () => {
    const { deveAvisarNaPagina } = await import('../src/core/badge.ts');
    expect(deveAvisarNaPagina(verify('https://lina-dem0.example/login', reg))).toBe(true);
    expect(deveAvisarNaPagina(verify('https://lina-promo.example', reg))).toBe(true);
    expect(deveAvisarNaPagina(verify('https://lina-demo.example@carteira-segura.top/', reg))).toBe(true);
  });

  it('não aparece em site oficial (nem sem HTTPS), em site comum nem em "atenção"', async () => {
    const { deveAvisarNaPagina } = await import('../src/core/badge.ts');
    expect(deveAvisarNaPagina(verify('https://app.lina-demo.example', reg))).toBe(false);
    expect(deveAvisarNaPagina(verify('http://lina-demo.example', reg))).toBe(false);
    expect(deveAvisarNaPagina(verify('https://www.wikipedia.org', reg))).toBe(false);
    expect(deveAvisarNaPagina(verify('https://bit.ly/abc', reg))).toBe(false);
  });
});
