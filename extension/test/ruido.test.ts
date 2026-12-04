import { describe, expect, it } from 'vitest';
import { verify } from '../src/core/verify.ts';
import { demoRegistry } from './fixtures/registro.ts';

const reg = demoRegistry();
const risco = (t: string) => verify(t, reg).risk;

describe('menos amarelo: links que não são motivo de alerta', () => {
  it('link para o site de uma marca conhecida, numa conversa comum', () => {
    expect(risco('Olha esse vídeo: https://www.youtube.com/watch?v=abc123')).toBe('baixo');
    expect(risco('Alerta de segurança: novo login. Se não foi você, confira em https://myaccount.google.com/notifications')).toBe('baixo');
  });

  it('link para o site do próprio remetente do e-mail', () => {
    expect(risco('De: Loja Exemplo <news@lojaexemplo.com.br>\nAssunto: Ofertas\n\nBlack Friday: 30% em tudo. Veja em https://www.lojaexemplo.com.br/ofertas')).toBe('baixo');
    expect(risco('From: GitHub <noreply@github.com>\nSubject: Nova chave\n\nSe não foi você, veja https://github.com/settings/keys')).toBe('baixo');
  });

  it('continua amarelo: site onde qualquer um publica (Forms, Drive, Sites, GitHub Pages), link de outro domínio, site desconhecido', () => {
    for (const t of [
      'Preencha o cadastro: https://docs.google.com/forms/d/e/1FAIpQ/viewform',
      'Baixe o arquivo: https://drive.google.com/file/d/abc',
      'Veja: https://fulano.github.io/promo',
      'De: Loja Exemplo <news@lojaexemplo.com.br>\n\nVeja em https://outra-loja.example/ofertas',
      'Olha isso: https://tecnoblog.net/noticia',
    ]) expect(risco(t), t).toBe('atencao');
  });

  it('as regras fortes continuam: pendência com link do próprio remetente desconhecido ainda é perigo', () => {
    expect(risco('De: Central <aviso@regulariza-cpf.example>\n\nSeu CPF tem pendências. Acesse o link para regularizar: https://regulariza-cpf.example/cpf')).toBe('perigo');
    expect(risco('De: Suporte Lina <suporte.lina@gmail.com>\n\nVeja o vídeo https://www.youtube.com/watch?v=x')).toBe('perigo');
  });
});

describe('ruídos achados no conjunto de desenvolvimento', () => {
  it('"conta Gov.br" e links .gov.br não são motivo de alerta; imitação continua', () => {
    expect(risco('Você autenticou no Gov.br. Abra o Meu SUS Digital para entrar no app.')).toBe('baixo');
    expect(risco('Consulte em https://www.gov.br/receitafederal')).toBe('baixo');
    expect(risco('Regularize em https://gov-br.example/cpf')).not.toBe('baixo');
  });
  it('aviso do banco "pagamento via Pix efetuado" e "valide a chave Pix" não acusam pedido de Pix', () => {
    expect(verify('Bradesco informa: pagamento via PIX no valor de R$ 3.992,00 efetuado em 26/03.', reg).signals.map((s) => s.id)).not.toContain('pede-pix');
    expect(verify('Nubank: use 123456 para validar a chave pix. Nunca compartilhe.', reg).signals.map((s) => s.id)).not.toContain('pede-pix');
  });
});
