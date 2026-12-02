# Relatório do laboratório

**Sistemas:** o [cartório](cartorio/), escrito pelo time, e o OWASP Juice Shop v20.5.0, nossa cópia local (ver [README](README.md)).
**Situação em 01/12/2026:** 11 falhas corrigidas e provadas com testes no CI, em dois sistemas: o **cartório** (escrito pelo time, 5 falhas) e o **OWASP Juice Shop** (6 falhas). O nível médio pede pelo menos 3. A organização confirmou em 01/12 que o laboratório deve ser montado pela própria equipe.

## Cartório: o sistema que grava na cadeia

Escrito pelo time, com falhas plantadas de propósito. Detalhes, provas e correções em [cartorio/README.md](cartorio/README.md).

| # | Falha | Gravidade | O que um invasor consegue | Teste |
| --- | --- | --- | --- | --- |
| C2 | Gravação na cadeia sem checar quem pede | Crítica | Sem login, gravar um comunicado "oficial" falso em nome do admin | [`cartorio.test.mjs`](cartorio/testes/cartorio.test.mjs) |
| C1 | SQL injection no login | Crítica | Entrar como admin sem senha | idem |
| C3 | Upload de qualquer arquivo e nome | Alta | HTML com script como "comunicado"; gravar fora da pasta | idem |
| C4 | Login sem limite de tentativas | Alta | Força bruta sem freio | idem |
| C5 | Painel sem controle de acesso, senhas em texto puro | Alta | A atendente vê todos os usuários e as senhas | idem |

Original: 13 testes falham. Corrigido: 17 passam. Lado a lado: `node lab/cartorio/demo.mjs`.

**Teste de sobrecarga e alerta:** [carga/README.md](carga/README.md). Sob ataque, o cartório corrigido atendeu 100% do cliente legítimo (p95 de até 17 ms), reduziu as senhas testadas de 20.542 para 7,5 por segundo e disparou os alertas de incidente.

## Juice Shop: falhas por gravidade

| # | Falha | Gravidade | O que um invasor consegue | Situação | Teste |
| --- | --- | --- | --- | --- | --- |
| 01 | [SQL injection no login](falhas/01-login-sqli.md) | Crítica | Entrar como admin sem senha | Corrigida | [`sqli.test.mjs`](testes/sqli.test.mjs) |
| 02 | [SQL injection na busca](falhas/02-busca-sqli.md) | Crítica | Ler e-mails e hashes de senha de todos, sem login | Corrigida | [`sqli.test.mjs`](testes/sqli.test.mjs) |
| 03 | [Segredos no código](falhas/03-segredos-no-codigo.md) | Crítica | Forjar sessão de admin e tomar a carteira do NFT oficial só lendo o código público | Corrigida | [`segredos.test.mjs`](testes/segredos.test.mjs) |
| 04 | [Saldo da carteira sem validação](falhas/04-saldo-sem-validacao.md) | Alta | Criar saldo do nada (1 bilhão), recarga negativa, texto virando número | Corrigida | [`carteira.test.mjs`](testes/carteira.test.mjs) |
| 05 | [Limite de requisições](falhas/05-limite-de-requisicoes.md) | Alta | Força bruta no login sem freio; limite da redefinição de senha furado trocando o `X-Forwarded-For` | Corrigida | [`limite.test.mjs`](testes/limite.test.mjs) |
| 06 | [Senhas em MD5 e hash no token](falhas/06-senhas.md) | Alta | Ler o hash da senha (e o segredo do 2FA) dentro do token de sessão; MD5 sem sal quebrado numa busca | Corrigida | [`senhas.test.mjs`](testes/senhas.test.mjs) |

Ainda abertas, da [revisão inicial](revisao-inicial.md): cadastro como admin (alta, a confirmar), upload de arquivos (alta) e arquivos expostos (média).

Pendências anotadas:

- O tratador de erros genérico mostra detalhes internos (mensagens do banco) para quem está de fora.
- A biblioteca de sessão é antiga e não fixa o algoritmo do token (risco de troca de algoritmo).
- Outra chave escrita no código: a do HMAC, em `lib/insecurity.ts`.

## Como reproduzir

Cartório: ver [cartorio/README.md](cartorio/README.md#como-rodar) (só Node, sem Docker). Abaixo, o Juice Shop.

Pré-requisitos: Docker e Node.js 24. Na raiz do repositório:

```bash
# código-fonte da versão examinada (fica fora do git)
git clone --depth 1 --branch v20.5.0 https://github.com/juice-shop/juice-shop.git lab/sistema/juice-shop
(cd extension && npm ci)                       # traz o esbuild usado na montagem

# original na porta 3000, corrigida na 3001 (as duas só em 127.0.0.1)
docker run -d --name juice-original  -p 127.0.0.1:3000:3000 bkimminich/juice-shop:v20.5.0
node lab/construir.mjs                         # aplica lab/correcoes/*.patch → mineirinhos/juice-shop:corrigido
docker run -d --name juice-corrigido -p 127.0.0.1:3001:3000 mineirinhos/juice-shop:corrigido

# mesmos testes nas duas versões
JUICE_URL=http://127.0.0.1:3000 JUICE_CONTAINER=juice-original  node --test lab/testes/*.test.mjs   # falhas aparecem
JUICE_URL=http://127.0.0.1:3001 JUICE_CONTAINER=juice-corrigido node --test lab/testes/*.test.mjs   # tudo passa
```

Para ver os ataques lado a lado (usado no vídeo): `node lab/demo.mjs`.

O CI faz o mesmo a cada push e exige as duas coisas: os testes **falham** na original (prova de que detectam a falha) e **passam** na corrigida.

### Como a imagem corrigida é montada

[`construir.mjs`](construir.mjs) pega os arquivos originais da tag `v20.5.0`, aplica os patches de [`correcoes/`](correcoes/) e transpila só os arquivos alterados. Depois monta uma imagem a partir da original, fixada pelo digest, com esses arquivos por cima. Assim o repositório guarda só o que mudamos, e cada correção pode ser lida como um diff.

Limitação: os arquivos alterados são transpilados sem a checagem de tipos do projeto Juice Shop. A checagem de comportamento fica com os testes.

## Uso de ferramentas

Revisão manual do código e testes próprios com `node:test`. O OWASP ZAP e o gitleaks (este já usado no nosso próprio repositório) entram na varredura das próximas falhas.
