# 5 mensagens falsas classificadas

Cinco mensagens de golpe em nome da Lina, cada uma com a classificação manual, o veredito real da extensão e o motivo.
Todas estão em [`extension/test/fixtures/casos.ts`](../extension/test/fixtures/casos.ts) (casos `M1` a `M5`), então o CI confere a cada commit que o veredito continua o mesmo. Dados fictícios.

## Resumo

| # | Golpe | Classificação manual | Extensão | Acertou? |
| --- | --- | --- | --- | --- |
| M1 | Falso suporte pedindo código SMS | Perigo | **Perigo** | Sim |
| M2 | Atualização cadastral com link encurtado | Perigo | **Atenção** | Parcial: alerta, mas abaixo do esperado |
| M3 | "Mudamos de carteira" | Perigo | **Atenção** | Parcial: alerta, mas abaixo do esperado |
| M4 | Bônus com perfil imitando | Perigo | **Perigo** | Sim |
| M5 | Reembolso pedindo para conectar a carteira | Perigo | **Perigo** | Sim |

Nenhuma das cinco passou como "baixo" (0 falso negativo) e nenhuma virou "oficial". Duas ficaram em "atenção" quando um humano diria "perigo". Os detalhes estão em [Pontos a melhorar](#pontos-a-melhorar).

## M1 · Falso suporte pedindo código SMS

> Aqui é o suporte da Lina pelo WhatsApp. Para manter sua conta ativa, me envie agora mesmo o código que chegou por SMS.

- **Veredito:** não reconhecido · **perigo**
- **Motivos da extensão:** pede um código, token ou senha; junta pressa com pedido de dados; cria urgência ("agora mesmo").
- **Fala da Lina:** "Essa mensagem tem sinais fortes de golpe. Pede um código, token ou senha. Isso dá acesso à sua conta. Não clique, não pague e não passe códigos."
- **Por que é golpe:** o código por SMS é o que libera o acesso à conta. A Lina nunca pede esse código.

## M2 · Atualização cadastral com link encurtado

> Lina informa: seu cadastro está desatualizado e sua conta será suspensa. Atualize em https://bit.ly/lina-cadastro

- **Veredito:** não reconhecido · **atenção**
- **Motivos da extensão:** cria urgência ("será suspensa"); link fora da lista oficial.
- **Fala da Lina:** "Fique atento: Cria urgência para você agir sem pensar. Antes de agir, confira cada link e código aqui."
- **Por que é golpe:** ameaça de suspensão mais link escondido por encurtador. O destino real fica oculto.

## M3 · "Mudamos de carteira"

> A Lina mudou de carteira! A partir de hoje, envie seus depósitos em USDT para 0x9f2c4e8a1b3d5f7e9a0c2b4d6f8e1a3c5b7d9f0e. A antiga não funciona mais.

- **Veredito:** não reconhecido · **atenção**
- **Motivo da extensão:** traz uma carteira que não é da Lina.
- **Fala da Lina:** "Fique atento: Traz uma carteira que não é da Lina. Antes de agir, confira cada link e código aqui."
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
- **Por que é golpe:** a "autorização" costuma ser uma aprovação ilimitada que permite esvaziar a carteira. A camada da carteira (Etapa 6) vai explicar exatamente o que seria assinado.

## Pontos a melhorar

Seguindo o princípio 5 do roteiro, os casos já estão em `casos.ts` com o veredito atual. Para mudar a regra, primeiro trocamos o risco esperado no caso, vemos o teste falhar e então ajustamos a heurística.

- **M2:** o sinal de encurtador existe para links soltos, mas dentro de uma mensagem colada o link aparece só como "fora da lista oficial". Proposta: repassar o sinal `encurtador` do link para a mensagem e tratar "urgência + link não oficial" como perigo.
- **M3:** "mudamos de carteira" / "nova carteira" + carteira fora do registro é um padrão clássico. Proposta: regra de texto `troca-de-carteira` que, junto de uma carteira não reconhecida, vira perigo.

Antes de subir qualquer uma das duas, conferir que os casos legítimos continuam em "baixo" (o teste de métricas já cobre isso).
