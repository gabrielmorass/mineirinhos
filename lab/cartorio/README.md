# Cartório: o sistema que escreve na blockchain

Sistema de treino **montado pelo time** para o laboratório. Ele cobre a parte do enunciado que o OWASP Juice Shop não tem: **a rotina que grava na rede de teste**.

> "Os registros na blockchain são difíceis de adulterar, mas quem escreve neles é um sistema comum (…). Se alguém entra nesse sistema, não precisa quebrar a blockchain: basta fazer o sistema escrever a mentira." (enunciado do desafio 10)

É também a peça da empresa no nosso próprio produto: é por um sistema assim que a Lina publicaria os comunicados oficiais.

## O que ele faz

1. O admin entra (`POST /login`).
2. Publica um comunicado oficial em PDF (`POST /painel/comunicados`).
3. O sistema calcula o hash SHA-256 do documento e o **grava numa cadeia de teste local**. Cada bloco guarda o hash do anterior e é assinado com Ed25519: mudar um bloco quebra todos os seguintes.
4. Qualquer pessoa lê a cadeia (`GET /cadeia`). Na versão corrigida, também a confere (`GET /cadeia/verificar`).

A cadeia é **local e simulada**: não usa a Sepolia nem rede pública nenhuma. Assim não precisamos de chave com saldo, e tudo roda em segundos, inclusive no CI. Só Node.js 24 (`http`, `node:sqlite`, `crypto`), **sem dependências**.

## Monitoramento e sobrecarga (versão corrigida)

A versão corrigida também **registra tentativas suspeitas** (SQL injection, força bruta, pico de requisições, tentativa de gravar na cadeia, upload recusado), sem guardar senha nem token. Quando passa de um limite, abre um **incidente**, que aparece no painel do admin (`GET /painel/incidentes`) e é enviado ao webhook `ALERTA_WEBHOOK` (Discord/Slack). Contra sobrecarga, há limite por IP antes de qualquer conta cara. O teste de carga, com gráficos, está em [lab/carga/](../carga/).

## Duas versões lado a lado

| Pasta | O que é |
| --- | --- |
| [`original/servidor.mjs`](original/servidor.mjs) | A versão com **falhas plantadas de propósito**, marcadas no código com `FALHA PLANTADA` |
| [`corrigido/servidor.mjs`](corrigido/servidor.mjs) | A versão corrigida. O diff entre as duas pastas é a própria correção |
| [`testes/cartorio.test.mjs`](testes/cartorio.test.mjs) | Os mesmos 17 testes contra as duas versões |
| [`demo.mjs`](demo.mjs) | Os ataques lado a lado, para o vídeo |

## Falhas, prova e correção

Resultados na nossa cópia local, em 01/12/2026.

| # | Falha | Gravidade | Ataque na versão original | Correção |
| --- | --- | --- | --- | --- |
| **C2** | **Gravação na cadeia sem checar quem pede** | Crítica | Sem login nenhum, `POST /cadeia/gravar` com `"emitidoPor": "admin@cartorio.test"` grava um bloco "oficial" falso: **a cadeia grava a mentira** | Não existe mais gravação avulsa. Só o admin grava, e só ao publicar um comunicado. Quem emitiu vem da sessão, não do pedido |
| **C1** | SQL injection no login | Crítica | `' OR 1=1--` no e-mail entra como **admin** | Consulta parametrizada |
| **C3** | Upload aceita qualquer arquivo e qualquer nome | Alta | Um "comunicado" HTML com `<script>` é aceito e servido como página. O nome `../fora-da-pasta.pdf` grava fora da pasta de arquivos | Só PDF de verdade (conferido pelos primeiros bytes, `%PDF-`), até 2 MB. Nome gerado pelo servidor. Entregue como download (`attachment`, `nosniff`) |
| **C4** | Login sem limite de tentativas | Alta | 15 senhas erradas seguidas, nenhum bloqueio | 10 erros em 5 minutos por IP e por conta levam a `429`. Quem acerta não é contado |
| **C5** | Painel sem controle de acesso, senhas em texto puro | Alta | A **atendente** abre `/painel/usuarios` e vê `admin@cartorio.test / admin123` | Só o admin vê a lista, sem senha. Senhas com scrypt e sal, conferidas em tempo constante |

Também corrigidos, sem número próprio: **a chave que assina os blocos estava no código** (agora vem de `CARTORIO_CHAVE`, ou um par novo a cada execução); **as sessões nunca expiravam** (agora 60 minutos); **o erro interno era devolvido a quem pediu** (agora uma mensagem genérica, com o detalhe só no log); e faltavam **cabeçalhos de segurança e limite de tamanho do pedido**.

## Prova (mesmos testes nas duas versões)

| | Testes de segurança | Testes de funcionamento (login do admin, publicar comunicado, admin continua entrando) |
| --- | --- | --- |
| Original | **13 falham** | 4 passam |
| Corrigida | 13 passam | 4 passam |

## Como rodar

Na raiz do repositório, com Node.js 24:

```bash
PORT=4000 node lab/cartorio/original/servidor.mjs    # original, só em 127.0.0.1
PORT=4001 node lab/cartorio/corrigido/servidor.mjs   # corrigida

CARTORIO_URL=http://127.0.0.1:4000 node --test lab/cartorio/testes/*.test.mjs   # 13 falham
CARTORIO_URL=http://127.0.0.1:4001 node --test lab/cartorio/testes/*.test.mjs   # 17 passam
node lab/cartorio/demo.mjs                                                      # lado a lado
```

O CI faz o mesmo a cada push.

## Limites

- A cadeia é local, para demonstração. Numa versão real, o hash iria para um contrato de registro na rede de teste (Etapa 7.1 do roteiro), e o servidor assinaria com uma chave guardada num cofre.
- As senhas `admin123` e `atendente123` são de treino, iguais nas duas versões, para os testes compararem as duas. Na versão corrigida elas podem vir de `CARTORIO_SENHA_ADMIN` e `CARTORIO_SENHA_ATENDENTE`.
