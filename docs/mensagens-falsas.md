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

## Golpes que ainda passavam (04/12/2026)

Testamos a ferramenta com golpes que não estavam nos casos. Seis passavam, alguns com **"não encontrei sinais de golpe"**:

| Golpe | Antes | Depois |
| --- | --- | --- |
| "Seu saque está liberado, só falta pagar a taxa de R$ 150 no boleto" | baixo | perigo |
| "Sou da Lina. Para liberar seu saque pague a taxa via Pix" | atenção | perigo |
| "Gerente da Lina: instale o AnyDesk para eu resolver" | baixo | perigo |
| "Ganhe o dobro! Envie 100 USDT e receba 200" | atenção | perigo |
| "Lina: transferimos sua conta, acesse lina-app.com e faça login" | atenção | perigo |
| `suporte-lina.com`, `lina-app.com` | atenção, sem motivo | perigo, com o motivo |

Regras novas, com os casos escritos antes:

- **Taxa para liberar:** taxa, imposto ou tarifa **e** saque, prêmio ou reembolso **e** um pedido de pagamento ("pague", "falta pagar o", "faça um Pix"). Uma só não basta: "o resgate antecipado tem taxa de 2%" é conversa normal.
- **Acesso remoto:** pedir para instalar ou abrir AnyDesk, TeamViewer e parecidos, ou para compartilhar a tela. "Instalei o AnyDesk no escritório" não conta.
- **Receba o dobro:** "envie… e receba o dobro / 200 USDT", só com verbos no imperativo. "Mandei e recebi R$ 200" não conta.
- **Fala em nome da Lina:** a mensagem fala **como** a Lina ("Lina:", "Suporte Lina", "sou da Lina", "a Lina mudou…") e manda para um link, uma carteira ou um Pix fora do registro. Só citar a Lina ("viu que a Lina lançou o app?") não conta.
- **Nome da Lina no endereço:** "lina" como palavra inteira do domínio. Junto de uma isca (suporte, app, login, seguro, bônus…) é perigo; sozinho ou com outra palavra ("lina-cosmeticos") é só atenção, com o motivo. "carolina" e "disciplina" não contam. O nome vem do emissor do registro assinado.

**A varredura achou falsos positivos nas próprias regras novas**, antes de elas entrarem: "o banco cobra tarifa para saque, melhor usar Pix", "comprei 2x a mesma camiseta, vou mandar uma de volta" e "ganhei o dobro de pontos, envie o print" davam perigo. Viraram testes, e as regras foram apertadas até passarem.

Resultado: 44 casos (17 legítimos e 27 golpes), com 0 falso positivo e 0 falso negativo. Os testes das heurísticas também guardam as frases parecidas que não podem virar alerta, incluindo as três acima.

## Jargão técnico como pretexto (04/12/2026)

Golpes contra quem entende um pouco de tecnologia não pedem "a sua senha" de forma direta. Eles usam um **pretexto técnico ou de autoridade** para o pedido parecer rotina. A raiz do golpe não é a palavra, é a estrutura:

> **pretexto** (suporte da Microsoft, pentest, auditoria TPRM, KYC, Banco Central, "carteira dessincronizada") **+ pedido** (acesso ao aparelho, chave ou senha, dinheiro, assinatura na carteira, comando no computador)

Por isso a regra exige as duas partes. Jargão sozinho é informação ("a Lina passou por um pentest em novembro"); pedido sozinho já é tratado pelas outras regras. Quando as duas aparecem juntas, a Lina diz qual termo foi usado e **por que ele é desculpa**, por exemplo:

> Usa "TPRM" como desculpa para pedir uma chave ou senha. Pentest, auditoria, KYC e avaliação de fornecedores (TPRM) são feitos entre empresas, por contrato. Ninguém de verdade pede a um cliente acesso, códigos, chaves ou dinheiro por mensagem para isso.

| Família de pretexto | Exemplos de termo | Por que é desculpa |
| --- | --- | --- |
| Suporte técnico | Microsoft, Apple, "vírus", "acesso não autorizado", "WhatsApp clonado", "licença do Windows expirou" | Empresas, bancos e operadoras não avisam por mensagem pedindo para você agir |
| Segurança corporativa | pentest, red team, auditoria, TPRM, due diligence, compliance, KYC, AML, LGPD, ISO 27001 | É feito entre empresas, por contrato, nunca pedindo acesso ou chave ao cliente |
| Autoridade | Banco Central, CVM, COAF, Receita, intimação, processo judicial | Órgãos não cobram nem pedem códigos por mensagem |
| Cripto técnico | "dessincronizada", "validação de nó", "migração do contrato", whitelist, "taxa de gas para liberar" | Carteira não dessincroniza e contrato não migra com a sua assinatura |

Também entraram o **falso captcha** ("aperte Win + R e cole o comando"), que é perigo mesmo sem pretexto, e mais ferramentas de acesso remoto (Quick Assist/Assistência Rápida, RustDesk, ScreenConnect, Chrome Remote Desktop…).

Dois ajustes vieram da varredura com conversas comuns:

- **A negação parava só no ponto final.** O falso captcha diz "você **não** é um robô: aperte Win + R", e o pedido era lido como negado. Agora a negação para também em ":" e ";".
- **O pedido estava frouxo.** "Nosso time de segurança recomenda: instale o app só pela loja oficial" e "meu computador pegou vírus, vou pagar o conserto" davam perigo. Agora "instalar" só conta para programa, APK ou extensão, ou para app "pelo link", e "pagar" só conta como ordem ("pague", "é necessário pagar"). As duas frases viraram testes.

Resultado: 57 casos (23 legítimos e 34 golpes), com 0 falso positivo e 0 falso negativo.


## Verificação de e-mail (04/12/2026)

Antes, um e-mail colado era tratado como link: `suporte@googIe.com` dava "o link usa um @ para disfarçar o destino" (motivo errado), e `contato@lina-demo.example` dava **"Site oficial · Pode seguir"**, promessa demais para um campo "De" que qualquer um falsifica. Agora e-mail é um tipo próprio:

| O que a Lina confere | Exemplo | Resultado |
| --- | --- | --- |
| Domínio imitando a Lina ou uma marca conhecida, explicando a letra trocada | `suporte@googIe.com` → *em "googIe", "I" (i maiúsculo) no lugar de "l"* | perigo |
| Webmail gratuito fingindo ser empresa | `suporte.lina@gmail.com`, `Microsoft Security <…@outlook.com>` | perigo |
| Só um cargo num webmail (pequena empresa também faz) | `Financeiro <pagamentos…@gmail.com>` | atenção |
| Nome de exibição de uma marca, endereço de outra | `Nubank <seguranca@nubank-alerta.com>` | perigo |
| Resposta indo para outro domínio | `From: …@lina-demo.example` + `Reply-To: …@protonmail.com` | perigo |
| **DMARC do "Mostrar original"** | `dmarc=fail header.from=lina-demo.example` | perigo: o remetente foi falsificado |
| Domínio da Lina sem o original | `contato@lina-demo.example` | oficial, **com o aviso de que o remetente pode ser falsificado** e o caminho para colar o original |

O DMARC é a única prova de verdade sobre o remetente. Por isso:

- **Só vale o primeiro `Authentication-Results`**, que é o do servidor que recebeu o e-mail. Os de baixo vieram junto com a mensagem e podem ser forjados pelo golpista (há teste para isso).
- **Um "pass" nunca baixa o risco.** Um e-mail confirmado que pede a frase de recuperação continua em perigo.
- As linhas técnicas do cabeçalho (`mx.google.com`, `DKIM-Signature`…) servem só para o DMARC e não são lidas como links da mensagem.

**Falsos positivos que a varredura achou antes de entrar:**

- "Meu e-mail novo é ana.paula.lina@gmail.com" dava perigo: Lina também é nome de gente. Agora o nome só "diz ser a marca" quando é a marca mais palavras institucionais ("suporte.lina", "Lina Atendimento"); "Lina Souza" é uma pessoa.
- "Uma letra de diferença" foi descartado para marcas conhecidas: `finance.yahoo.com` estaria a uma letra de `binance`. Ficaram só a troca visual (0/o, I/l, rn/m, letras de outro alfabeto) e o nome junto de uma isca.

**Um achado à parte:** o manifesto pedia Chrome 120, mas a assinatura Ed25519 do registro só é conferida sem flag a partir do Chrome 137. Num Chrome 120 a 136, a extensão nunca confirmava nada. O mínimo subiu para 137, e a página agora diz "seu navegador está desatualizado" em vez de um erro técnico.

Resultado: 70 casos (28 legítimos e 42 golpes), com 0 falso positivo e 0 falso negativo.
