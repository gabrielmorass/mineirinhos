# 5 mensagens falsas classificadas

Cinco mensagens de golpe em nome da Lina, cada uma com a classificação manual, o veredito real da extensão e o motivo.
Todas estão em [`extension/test/fixtures/casos.ts`](../extension/test/fixtures/casos.ts) (casos `M1` a `M5`), então o CI confere a cada commit que o veredito continua o mesmo. Dados fictícios.

## Resumo

| # | Golpe | Classificação manual | Extensão | Acertou? |
| --- | --- | --- | --- | --- |
| M1 | Falso suporte pedindo código SMS | Perigo | **Perigo** | Sim |
| M2 | Atualização cadastral com link encurtado | Perigo | **Perigo** | Sim (depois do ajuste de 01/12) |
| M3 | "Mudamos de carteira" | Perigo | **Perigo** | Sim (depois do ajuste de 01/12) |
| M4 | Bônus com perfil imitando | Perigo | **Perigo** | Sim |
| M5 | Reembolso pedindo para conectar a carteira | Perigo | **Perigo** | Sim |

As cinco dão "perigo" e nenhuma virou "oficial". Na primeira versão, M2 e M3 ficavam só em "atenção". O ajuste, e o falso positivo que ele revelou, estão em [Como corrigimos M2 e M3](#como-corrigimos-m2-e-m3).

## M1 · Falso suporte pedindo código SMS

> Aqui é o suporte da Lina pelo WhatsApp. Para manter sua conta ativa, me envie agora mesmo o código que chegou por SMS.

- **Veredito:** não reconhecido · **perigo**
- **Motivos da extensão:** pede um código, token ou senha; junta pressa com pedido de dados; cria urgência ("agora mesmo").
- **Fala da Lina:** "Essa mensagem tem sinais fortes de golpe. Pede um código, token ou senha. Isso dá acesso à sua conta. Não clique, não pague e não passe códigos."
- **Por que é golpe:** o código por SMS é o que libera o acesso à conta. A Lina nunca pede esse código.

## M2 · Atualização cadastral com link encurtado

> Lina informa: seu cadastro está desatualizado e sua conta será suspensa. Atualize em https://bit.ly/lina-cadastro

- **Veredito:** não reconhecido · **perigo**
- **Motivos da extensão:** junta pressa com um link que esconde o destino real; cria urgência ("será suspensa"); link encurtado (bit.ly).
- **Fala da Lina:** "Essa mensagem tem sinais fortes de golpe. Junta pressa com um link que esconde o destino real. Não clique, não pague e não passe códigos."
- **Por que é golpe:** ameaça de suspensão mais link escondido por encurtador. O destino real fica oculto.

## M3 · "Mudamos de carteira"

> A Lina mudou de carteira! A partir de hoje, envie seus depósitos em USDT para 0x9f2c4e8a1b3d5f7e9a0c2b4d6f8e1a3c5b7d9f0e. A antiga não funciona mais.

- **Veredito:** não reconhecido · **perigo**
- **Motivos da extensão:** diz que a carteira mudou e já traz um endereço fora do registro; traz uma carteira que não é da Lina.
- **Fala da Lina:** "Essa mensagem tem sinais fortes de golpe. Diz que a carteira mudou e já traz um endereço fora do registro oficial. É golpe clássico: a carteira oficial só muda no registro. Não clique, não pague e não passe códigos."
- **Por que é golpe:** troca de carteira de depósito é anunciada pelo registro oficial, não por mensagem. Quem envia para essa carteira perde o dinheiro.

## M4 · Bônus com perfil imitando

> Parabéns! Você ganhou um bônus de fidelidade. Siga nosso novo perfil @lina.demo.suporte e chame no direct para resgatar.

- **Veredito:** não reconhecido · **perigo**
- **Motivos da extensão:** "@lina.demo.suporte" imita o perfil oficial do Instagram @lina.demo; oferece prêmio ou bônus.
- **Fala da Lina:** "Essa mensagem tem sinais fortes de golpe. "@lina.demo.suporte" imita o perfil oficial instagram @lina.demo. Não clique, não pague e não passe códigos."
- **Por que é golpe:** perfil falso com nome quase igual leva a conversa para fora dos canais oficiais, onde o golpista pede dinheiro ou dados.

## M5 · Reembolso pedindo para conectar a carteira

> Reembolso disponível: conecte sua carteira em https://lina-demo.app e assine a autorização para receber os valores.

- **Veredito:** não reconhecido · **perigo**
- **Motivos da extensão:** pede para "conectar" a carteira; "lina-demo.app" imita o endereço oficial "lina-demo.example".
- **Fala da Lina:** "Essa mensagem tem sinais fortes de golpe. Pede para "conectar" ou "validar" a carteira, um golpe comum para roubar permissões. Não clique, não pague e não passe códigos."
- **Por que é golpe:** a "autorização" costuma ser uma aprovação ilimitada que permite esvaziar a carteira. Com a extensão instalada, a Lina mostra exatamente o que seria assinado antes de a carteira abrir (teste na [dapp de demonstração](https://gabrielmorass.github.io/mineirinhos/dapp-demo.html)).

## Como corrigimos M2 e M3

Seguimos o princípio 5 do roteiro: primeiro mudamos o risco esperado de M2 e M3 para "perigo" em `casos.ts` e vimos o teste falhar. Junto, acrescentamos 3 mensagens **legítimas** parecidas, para a correção não criar alarmes falsos:

- "Lembrete da Lina: nunca mudamos de carteira por mensagem…" (negação)
- "Urgente: a reunião do time começou agora mesmo…" (pressa, sem link)
- "Lina informa: o novo app já está disponível. Atualize em https://lina-demo.example/app" (link oficial)

**Isso revelou um falso positivo que já existia:** a conversa sobre a reunião recebia "atenção" só por ter "urgente". Pressa sozinha não é golpe.

As regras novas, em `extension/src/core/`:

- **Troca de carteira:** "mudamos de carteira", "nova carteira" e parecidos. Junto de uma carteira fora do registro, vira perigo. Respeita a negação ("nunca mudamos").
- **Pressa + link que esconde o destino** (encurtador, terminação suspeita, IP): perigo. O motivo do próprio link passa a aparecer na mensagem.
- **Pressa sozinha**, sem link, carteira ou pedido, deixa de ser alerta.

Resultado: 34 casos (14 legítimos e 20 golpes), com 0 falso positivo e 0 falso negativo.
