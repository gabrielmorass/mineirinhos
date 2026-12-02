# Teste de sobrecarga e alerta de incidente (cartório)

Pedido do nível difícil do desafio 10: *"teste de sobrecarga na própria cópia (negação de serviço) com o serviço se mantendo de pé, limite de requisições e registro de tentativas suspeitas com alerta de incidente"*.

**Resultado:** o cartório corrigido ficou de pé nos dois ataques: o cliente legítimo foi 100% atendido, com p95 de até 17 ms. O ataque que testava senhas sem parar (20.542 por segundo na versão original) caiu para **7,5 por segundo**. E o servidor **avisou**: os alertas de "pico de requisições" e "força bruta" chegaram ao webhook durante o ataque.

![Senhas testadas por segundo](resultados/senhas.svg)

![Tempo de resposta p95](resultados/latencia.svg)

Números completos e alertas recebidos: [resultados/RESULTADOS.md](resultados/RESULTADOS.md).

## Como o teste funciona

[`carga.mjs`](carga.mjs) sobe três versões do cartório, só em `127.0.0.1`, e ataca cada uma:

| Versão | O que é |
| --- | --- |
| Original | Sem nenhuma defesa |
| Corrigido sem limite por IP | Todas as correções, mas com `LIMITE_POR_IP=0`, para medir o que o limite acrescenta |
| Corrigido | Completo |

| Cenário | Ataque, a partir de `127.0.0.1` |
| --- | --- |
| Sem ataque | Referência |
| Enxurrada de logins | 64 conexões em paralelo, cada tentativa com um e-mail diferente, para fugir do freio por conta |
| Corpos gigantes | 6 conexões em paralelo enviando pedidos de 8 MB |

Durante cada ataque, um **cliente legítimo**, de outro endereço (`127.0.0.2`), consulta a cadeia a cada 100 ms. O que importa é se ele continua sendo atendido, e em quanto tempo. Um receptor local faz o papel do Discord/Slack e guarda os alertas que chegam.

```bash
node lab/carga/carga.mjs            # 8 s por cenário; DURACAO_S=5 encurta
```

O script termina com erro se o corrigido não atender pelo menos 95% do cliente legítimo, com p95 até 1 s, ou se não disparar o alerta de pico. O CI roda o teste a cada push e guarda os gráficos como artefato.

## O que o servidor corrigido faz

| Camada | Como |
| --- | --- |
| Limite por IP | 300 pedidos a cada 10 s, e 60 tentativas de login por minuto. Conferido **antes** de ler o corpo ou de calcular o scrypt |
| Resposta barata ao excesso | `429` com `Retry-After`. Pedido pequeno: descarta o corpo e mantém a conexão. Pedido grande: fecha na hora |
| Limite de tamanho | O corpo do pedido para de ser lido em 3 MB |
| Registro de tentativas suspeitas | SQL injection, força bruta, pico de requisições, tentativa de gravar na cadeia, upload recusado. Vai para `suspeitas.log`, **sem senha nem token** (só tipo, IP, rota e um trecho curto). Num pico, guarda os primeiros eventos e depois 1 a cada 100 |
| Alerta de incidente | Quando um tipo passa do limite (1 SQL injection, 1 tentativa de gravação, 20 erros de login por minuto, 50 pedidos barrados em 10 s), o incidente aparece no painel do admin (`GET /painel/incidentes`) e vai para o webhook `ALERTA_WEBHOOK`, no formato Discord/Slack. Um alerta por tipo a cada 5 minutos, com novas tentativas se o webhook falhar |

## O que o teste nos ensinou

1. **O hash forte de senha travava o servidor inteiro.** Na primeira medição, o corrigido sem limite por IP teve p95 de **1.708 ms** para o cliente legítimo durante a enxurrada de logins. A causa era o `scryptSync`: o scrypt é lento de propósito, e a versão síncrona congela tudo enquanto calcula. Trocamos pelo `scrypt` assíncrono, que roda em outra thread, e o p95 caiu para **1 ms**. Uma defesa contra vazamento de senha virava uma porta de negação de serviço.
2. **O limite por IP ainda faz muita diferença.** Mesmo com o scrypt assíncrono, sem o limite o atacante testou 142 senhas por segundo, e com o limite, 7,5. Com 20 mil tentativas por segundo, a versão original quebraria qualquer senha fraca em minutos.
3. **Um erro nosso no teste, registrado com honestidade:** os primeiros alertas não chegavam ao receptor. Não era sobrecarga: a porta escolhida, 4190, está na lista de portas que o `fetch` bloqueia por segurança ("bad port"). Trocamos para 4199.

## Limites

- **Uma máquina só.** Atacante, servidor e cliente legítimo dividem o mesmo computador. Num ataque real, o atacante tem a própria máquina, e a rede é o gargalo.
- **Limite por IP é uma camada, não uma garantia.** Um ataque distribuído, vindo de muitos IPs reais, passa por ele. Contra isso entram uma CDN ou um serviço anti-DDoS na frente do servidor, como o próprio guia do desafio alerta.
- **Na versão original, nada caiu.** Os ataques testados não derrubaram o servidor. O risco dela é outro: deixar testar senhas sem limite e não avisar ninguém.
