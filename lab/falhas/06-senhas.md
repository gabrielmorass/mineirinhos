# Falha 06 · Senhas em MD5 sem sal, e o hash dentro do token de sessão

| | |
| --- | --- |
| **Gravidade** | Alta |
| **Onde** | `models/user.ts` (como a senha é guardada), `routes/login.ts`, `lib/insecurity.ts` (token de sessão), `routes/changePassword.ts` |
| **Versão examinada** | OWASP Juice Shop v20.5.0 (commit `ab1f993`) |
| **Correção** | [`correcoes/06-senhas.patch`](../correcoes/06-senhas.patch) |
| **Teste** | [`testes/senhas.test.mjs`](../testes/senhas.test.mjs) |

## O que um invasor consegue

Descobrir senhas de verdade a partir de qualquer vazamento, e **sem quebrar nada**:

- **O token de sessão leva o hash MD5 da senha e o `totpSecret`**, o segredo que gera os códigos do segundo fator. O token é só base64, não é cifrado. Quem o vê (num log, numa extensão maliciosa, num XSS) lê os dois.
- **A troca de senha devolve o usuário inteiro na resposta**, com o hash da senha nova.
- **No banco, a senha é MD5 sem sal.** MD5 é rápido demais: `0192023a7bbd73250516f069df18b500` é `admin123` e aparece em qualquer busca na internet. Sem sal, duas pessoas com a mesma senha têm o mesmo hash: quebrou uma, quebrou todas.

Somado à falha 02 (que vazava a tabela de usuários), isso transformava um vazamento de banco em senhas na mão do invasor.

## Causa

```ts
// models/user.ts: como a senha é guardada
this.setDataValue('password', security.hash(clearTextPassword))   // hash = MD5

// routes/login.ts: o registro inteiro vai para o token
const authenticatedUser = { data: user, bid: basket.id }
const token = security.authorize(authenticatedUser)
```

## Reprodução na nossa cópia (01/12/2026, `127.0.0.1:3000`)

| O que olhamos | O que aparece |
| --- | --- |
| Conteúdo do token do admin (base64) | `"password":"0192023a7bbd73250516f069df18b500"` (MD5 de `admin123`) e `"totpSecret"` |
| Resposta de `GET /rest/user/change-password` | `{"user":{…,"password":"5ff4548895c2aa0ea7c5e7e5331b8a26",…}}` |
| Banco da nossa cópia (`docker cp` + `node:sqlite`) | Admin: `0192023a7bbd73250516f069df18b500`. Duas contas com a mesma senha: o mesmo hash |

## Correção

1. **scrypt com sal por usuário** (`hashSenha`): no banco, a senha do admin vira `scrypt$16384$8$1$<sal>$<hash>`. O scrypt é lento de propósito e consome memória, o que encarece cada chute. Está na lista da OWASP para guardar senhas, com Argon2id e bcrypt.
2. **Login confere a senha com scrypt em tempo constante** (`verificarSenha`, com `timingSafeEqual`). Quando o e-mail não existe, a conta é feita mesmo assim contra um hash falso, para a resposta não revelar quais e-mails estão cadastrados.
3. **O token sai sem `password` e sem `totpSecret`** (`semSegredos`, aplicado dentro de `authorize`, que cobre todos os pontos que emitem token). O servidor continua com o usuário completo na memória, por isso a troca de senha e o 2FA seguem funcionando.
4. **A troca de senha não devolve mais o hash.**

**Por que scrypt e não bcrypt ou Argon2id?** A correção só troca arquivos JavaScript da imagem. Instalar uma biblioteca nova exigiria reconstruir o Juice Shop inteiro. O scrypt já vem no `crypto` do Node e está entre os algoritmos recomendados pela OWASP.

## Prova (mesmos testes nas duas versões)

| Teste | Original | Corrigida |
| --- | --- | --- |
| O token não carrega o hash da senha nem o segredo do 2FA | falha | passa |
| Trocar a senha não devolve o hash | falha | passa |
| No banco: não é MD5, é scrypt, e a mesma senha gera hashes diferentes (sal) | falha | passa |
| Troca de senha funciona: a nova entra, a antiga não | passa | passa |
| Senha atual errada continua impedindo a troca | passa | passa |
| A tela de status do 2FA continua funcionando | passa | passa |

O teste do banco lê o arquivo SQLite do contêiner (só a nossa cópia), por isso precisa da variável `JUICE_CONTAINER`. O CI a define.

## O que fazer num sistema real, além do patch

- **Migração:** as senhas antigas em MD5 continuariam no banco. O caminho usual é aceitar o MD5 só no próximo login correto, regravar com scrypt na hora e forçar a troca de quem não entrar num prazo.
- **Trocar as senhas expostas:** todo hash que já circulou em tokens deve ser tratado como vazado.

## Ainda frágil, fora do escopo desta correção

- `lib/insecurity.ts` tem **outra chave escrita no código**, a do HMAC (linha 42 da v20.5.0). Ela deveria ir para o `.env`, como na falha 03.
- O ataque de "desafio de senha fraca" do próprio Juice Shop (`admin123`) continua: senha fraca é problema de política de senhas, não de armazenamento.
