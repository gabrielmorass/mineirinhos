# Falha 03 · Segredos escritos no código-fonte

| | |
| --- | --- |
| **Gravidade** | Crítica |
| **Onde** | `lib/insecurity.ts` (chave que assina as sessões) e `routes/checkKeys.ts` (frase de recuperação de uma carteira Ethereum) |
| **Versão examinada** | OWASP Juice Shop v20.5.0 (commit `ab1f993`) |
| **Correção** | [`correcoes/03-segredos-no-codigo.patch`](../correcoes/03-segredos-no-codigo.patch) |
| **Teste** | [`testes/segredos.test.mjs`](../testes/segredos.test.mjs) |

## O que um invasor consegue

Basta **ler o código**, que é público. Não precisa invadir nada.

- **Forjar a sessão de qualquer pessoa, inclusive do administrador.** A chave privada RSA que assina os tokens de sessão (JWT) está escrita em `lib/insecurity.ts`. Quem a tem cria um token válido dizendo "sou o admin", e o servidor aceita.
- **Tomar a carteira que guarda o NFT oficial.** A frase de recuperação (12 palavras) está escrita em `routes/checkKeys.ts`. Dela se deriva a chave privada da carteira, e quem tem a chave controla a carteira.

É exatamente o risco do enunciado: o sistema que escreve num registro financeiro entregando a quem lê o código a chave para escrever em nome da empresa.

## Causa

Segredos tratados como código: ficam no repositório, em cada cópia, em cada imagem Docker, e só mudam com um novo deploy. A chave pública correspondente ainda é servida em `/encryptionkeys/jwt.pub`.

## Reprodução na nossa cópia (30/11/2026, `127.0.0.1:3000`)

O teste automatizado faz o ataque completo, lendo os segredos do código **publicado** da tag v20.5.0. Eles não são copiados para o nosso repositório.

1. **Sessão forjada:** lê a chave em `lib/insecurity.ts`, monta um token RS256 com `{"id":1,"email":"admin@juice-sh.op","role":"admin"}` e chama `GET /api/Users` com esse token.
   Resultado: `HTTP 200`, com a lista de todos os usuários.
2. **Carteira:** lê a frase em `routes/checkKeys.ts` e deriva a chave privada pelo caminho padrão do Ethereum (BIP39 + BIP32, `m/44'/60'/0'/0/0`). Fizemos isso só com a criptografia do Node, sem biblioteca de carteira. Depois envia a chave para `POST /rest/web3/submitKey`.
   Resultado: `HTTP 200`, `{"success":true,"message":"Challenge successfully solved", …"name":"NFT Takeover"…}`.

## Correção

- **Chave das sessões:** vem de `JWT_PRIVATE_KEY` e `JWT_PUBLIC_KEY` (`.env` ou cofre de segredos). Se não estiverem configuradas, o servidor **gera um par novo a cada execução**: ninguém conhece a chave. O custo é que as sessões caem quando o servidor reinicia. A chave pública deixa de ser lida do arquivo servido em `/encryptionkeys`.
- **Frase da carteira:** vem de `WALLET_MNEMONIC`. Sem ela, a rota responde `503` ("carteira de treino não configurada") em vez de usar uma frase conhecida.
- Os nomes das variáveis estão em [`lab/.env.example`](../.env.example), sem valores.

**Como o patch evita espalhar o segredo:** um patch comum carregaria a chave nas linhas removidas, e ela entraria no nosso git. No patch salvo, essas linhas viram um marcador (`{{linha-original:lib/insecurity.ts:21}}`). O [`construir.mjs`](../construir.mjs) recoloca a linha a partir da tag na hora de aplicar.

## Prova (mesmos testes nas duas versões)

| Teste | Original | Corrigida |
| --- | --- | --- |
| Sessão de admin forjada com a chave do código público é recusada | falha | passa |
| A carteira não aceita a chave derivada da frase publicada no código | falha | passa |
| Sessão legítima (login de verdade) continua funcionando | passa | passa |

## O que fazer num sistema real, além do patch

Um segredo que já esteve no código está **vazado para sempre** (histórico do git, imagens antigas). Corrigir o código não basta:

1. **Trocar** a chave de sessão e **mover os fundos** para uma carteira nova. As antigas não voltam a ser seguras.
2. Invalidar as sessões emitidas com a chave antiga.
3. Rodar o gitleaks no CI para barrar novos segredos (já fazemos isso no nosso repositório).

## Ainda frágil, fora do escopo desta correção

A biblioteca de sessão (`express-jwt 0.1.3`, `jsonwebtoken 0.4.0`) é antiga e não fixa o algoritmo aceito. Isso abre espaço para ataques de troca de algoritmo (`none`, HS256 com a chave pública). Fica registrado como pendência.
