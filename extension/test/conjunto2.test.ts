import { describe, expect, it } from 'vitest';
import { verify } from '../src/core/verify.ts';
import { demoRegistry } from './fixtures/registro.ts';

const reg = demoRegistry();
const risco = (t: string) => verify(t, reg).risk;

// As duas falhas de verdade do segundo conjunto cego (validacao/README.md), com variações e os falsos alarmes a evitar.
describe('"confirme sua conta para não perder o acesso", com o link num botão', () => {
  it('pega mesmo sem o endereço do link no texto', () => {
    expect(risco('Assunto: Verificação necessária – Atualização da sua conta de e-mail\n\nPrezado usuário,\n\nComo parte da atualização das configurações de segurança do seu serviço de e-mail, é necessário confirmar sua identidade para manter o acesso total à sua conta e evitar qualquer interrupção.\n\nVocê pode realizar a verificação da sua conta clicando no link seguro abaixo:\n\n[Confirmar minha conta]')).toBe('perigo');
    expect(risco('Sua caixa de correio será desativada. Valide sua conta no botão abaixo para continuar recebendo mensagens.')).toBe('perigo');
    expect(risco('Para evitar o bloqueio do seu acesso, confirme seus dados clicando aqui.')).toBe('perigo');
  });
  it('não confunde com a verificação legítima no app nem com o aviso de login', () => {
    expect(risco('Para continuar, confirme que é você: abra o app do Google no seu celular e toque em Sim, sou eu.')).toBe('baixo');
    expect(risco('Novo login na sua conta. Se foi você, não precisa fazer nada. Se não foi, altere sua senha pelo aplicativo.')).toBe('baixo');
    expect(risco('Confirme sua presença na reunião de amanhã para manter a sala reservada.')).toBe('baixo');
  });
});

describe('promessa de dinheiro em troca de consultar o CPF', () => {
  it('pega o anúncio que só pede o CPF', () => {
    expect(risco('Talvez você esteja deixando dinheiro no bolso do governo — e nem faz ideia. Verifique gratuitamente, em menos de 30 segundos, se seus dados foram expostos e se há medidas cabíveis. A consulta pede apenas seu CPF. Sem custo inicial e sem compromisso')).not.toBe('baixo');
    expect(risco('Descubra se você tem dinheiro para receber: basta informar seu CPF.')).not.toBe('baixo');
  });
  it('CPF em contexto comum não vira alerta', () => {
    expect(risco('Na hora de pagar, informe seu CPF para a nota fiscal.')).toBe('baixo');
    expect(risco('Seu cadastro foi concluído. CPF e e-mail confirmados.')).toBe('baixo');
  });
});
