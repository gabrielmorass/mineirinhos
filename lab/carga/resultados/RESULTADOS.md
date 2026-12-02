# Teste de sobrecarga do cartório: resultados

Gerado por [`carga.mjs`](../carga.mjs) em 01/12/2026, 13:13:02, 8 s por cenário de ataque, tudo em `127.0.0.1` (só a nossa cópia).

![Senhas testadas por segundo](senhas.svg)

![Tempo de resposta p95](latencia.svg)

| Versão | Cenário | Cliente legítimo atendido | p50 | p95 | Ataque (pedidos/s · respostas) |
| --- | --- | --- | --- | --- | --- |
| Original | Sem ataque | 100% (28/28) | 2 ms | 4 ms | — |
| Original | Enxurrada de logins | 100% (78/78) | 3 ms | 5 ms | 20542/s · 401: 164333 |
| Original | Corpos gigantes | 100% (51/51) | 57 ms | 62 ms | 33/s · 401: 260 |
| Corrigido sem limite por IP | Sem ataque | 100% (28/28) | 3 ms | 5 ms | — |
| Corrigido sem limite por IP | Enxurrada de logins | 100% (77/77) | 1 ms | 1 ms | 142/s · 401: 1135 |
| Corrigido sem limite por IP | Corpos gigantes | 100% (74/74) | 2 ms | 4 ms | 3/s · 400: 12, tempo: 12 |
| Corrigido | Sem ataque | 100% (28/28) | 2 ms | 5 ms | — |
| Corrigido | Enxurrada de logins | 100% (76/76) | 4 ms | 5 ms | 16850/s · 401: 60, 429: 134737 |
| Corrigido | Corpos gigantes | 100% (73/73) | 8 ms | 17 ms | 387/s · 429: 3091, erro: 2 |

Cenários de ataque: **Enxurrada de logins**: 64 conexões em paralelo tentando logins, cada um com um e-mail diferente (foge do freio por conta); **Corpos gigantes**: 6 conexões em paralelo enviando pedidos de 8 MB.

## Alertas de incidente recebidos (webhook)

- **Corrigido sem limite por IP** · `forca-bruta`: 20 evento(s) de forca-bruta em 60 s; o último veio de 127.0.0.1
- **Corrigido** · `pico-de-requisicoes`: 50 evento(s) de pico-de-requisicoes em 10 s; o último veio de 127.0.0.1
- **Corrigido** · `forca-bruta`: 20 evento(s) de forca-bruta em 60 s; o último veio de 127.0.0.1
