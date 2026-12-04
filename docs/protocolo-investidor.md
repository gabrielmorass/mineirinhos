# Protocolo do investidor: "isto é oficial?" em 10 segundos

Recebeu um link, uma carteira, um perfil, um áudio ou um comunicado em nome da Lina? Antes de clicar, pagar ou passar qualquer dado, confira. São três passos.

1. **Copie** o que recebeu: o link, o endereço da carteira, o @ do perfil, o código do comunicado (ex.: `LN-7K3P-Q9WD`) ou a mensagem inteira.
2. **Cole** no verificador: a página [Isto é oficial?](https://gabrielmorass.github.io/mineirinhos/) (sem login, sem instalar nada) ou o botão da extensão "É oficial?".
3. **Siga** a orientação da Lina que aparece no cartão.

> **Regra de ouro:** só é oficial o que aparece como **Oficial** no verificador. Logo, tom de voz, urgência ou "parece verdadeiro" não provam nada.

## O que a resposta quer dizer

| Resposta | O que significa | O que fazer |
| --- | --- | --- |
| **Oficial** (verde) | O item está no registro da Lina, assinado digitalmente pela empresa | Pode seguir. Em carteiras, confira o endereço inteiro antes de enviar |
| **Não reconhecido · atenção** (amarelo) | Não está no registro. Se houver algo estranho, o motivo aparece embaixo | Não aja ainda. Se disseram que é da Lina, não é: confira pelos canais oficiais |
| **Não é da Lina** (cinza, só no popup) | Um site comum, aberto na navegação, sem nenhum sinal | Nada a fazer. Só não digite dados da Lina ali |
| **Não reconhecido · perigo** (vermelho) | Não está no registro e tem sinais fortes de golpe | Não clique, não pague, não passe códigos. Feche e, se puder, reporte |
| **Desativado / cancelado** (vermelho) | Já foi da Lina, mas foi revogado | Não use mais. Desconsidere as instruções |

Nenhuma análise automática transforma algo em "oficial". Só o registro assinado faz isso. Uma mensagem colada também nunca vira "oficial": o texto não se prova sozinho. O verificador confere os links, carteiras e códigos que estão dentro dela.

## Os jeitos de conferir

| Situação | Como conferir | Contra qual golpe | Situação no projeto |
| --- | --- | --- | --- |
| Está num site | Se o site imita a Lina, uma **faixa vermelha** aparece sozinha no topo, com o botão **Sair daqui**. Além disso, olhe o **selo** no ícone da extensão: `✓` verde só em site oficial; `!` vermelho em perigo; `?` amarelo em sinais de atenção; sem selo em site comum | Site clonado, domínio parecido (`lina-dem0`, `linademo.com.br`) | Pronto |
| Recebeu link, carteira, perfil ou mensagem | Cole no popup da extensão ou selecione o texto e use o botão direito → "Verificar se é oficial" | Link, carteira ou perfil falso; falso assessor | Pronto: na extensão e na página pública |
| Recebeu um comunicado ou PDF | Cole o **código do comunicado** (`LN-XXXX-XXXX`). O verificador mostra o resumo oficial: se a mensagem diz outra coisa, não é nossa | Comunicado falso, inclusive com código real copiado | Pronto |
| Alguém liga ou manda áudio "da Lina" | Peça o **código de sessão**: o app oficial mostra 6 dígitos que mudam a cada 30 s. O atendente fala o código e você confere no app | Voz clonada por IA, falso atendente | Proposto; não implementado nesta entrega |
| Um site pede para você assinar algo na carteira | Com a extensão instalada, a Lina aparece **antes** de a carteira abrir e diz, em português, o que sai, para quem e com que risco. Na dúvida, **Cancelar** | Aprovação ilimitada, `setApprovalForAll`, Permit, assinatura cega | Pronto |

## O que a Lina nunca pede

- Sua frase de recuperação (seed phrase), chave privada ou senha.
- Código recebido por SMS, e-mail ou app.
- Pix ou depósito para "regularizar", "desbloquear" ou "liberar" algo.
- Que você "conecte", "valide" ou "sincronize" a carteira em outro site.

Se alguém pedir qualquer um desses itens em nome da Lina, é golpe, mesmo que o verificador ainda não conheça o link.

## Exemplos rápidos (dados fictícios da demonstração)

| Você colou | Resposta |
| --- | --- |
| `https://lina-demo.example` | Oficial: site e app oficiais da Lina |
| `https://lina-dem0.example/login` | Perigo: imita o endereço oficial |
| `0x224d821f26aaa1258f4e9a8028efbc3102204117` | Oficial: carteira de depósito, rede sepolia |
| `LN-7K3P-Q9WD` | Oficial: mostra o resumo "Manutenção programada do app em 02/12…" |
| `LN-2H8M-X4TR` | Cancelado: desconsidere as instruções |

Mais casos em [`extension/test/fixtures/casos.ts`](../extension/test/fixtures/casos.ts) e em [mensagens-falsas.md](mensagens-falsas.md).

## Já clicou ou enviou algo?

1. Pare: não envie mais nada e não passe mais códigos.
2. Fale com a Lina por um canal oficial conferido no verificador.
3. Se aprovou algo na carteira, revogue a permissão (ex.: revoke.cash).
4. Se fez Pix, peça ao seu banco o MED (Mecanismo Especial de Devolução) o quanto antes.
5. Registre um boletim de ocorrência.
