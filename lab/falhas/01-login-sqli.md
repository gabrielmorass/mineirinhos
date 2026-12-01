# Falha 01 · SQL injection no login

| | |
| --- | --- |
| **Gravidade** | Crítica |
| **Onde** | `routes/login.ts`, rota `POST /rest/user/login` |
| **Versão examinada** | OWASP Juice Shop v20.5.0 (commit `ab1f993`) |
| **Correção** | [`correcoes/01-login-sqli.patch`](../correcoes/01-login-sqli.patch) |
| **Teste** | [`testes/sqli.test.mjs`](../testes/sqli.test.mjs), bloco "falha 01" |

## O que um invasor consegue

Entrar como **qualquer usuário, inclusive o administrador, sem saber a senha**. Com a sessão de admin, ele age no painel em nome da empresa. Num sistema que grava num registro financeiro, isso basta para fazer o sistema "escrever a mentira", sem precisar quebrar a blockchain.

## Causa

A consulta ao banco é montada colando o e-mail digitado dentro do texto do SQL:

```ts
models.sequelize.query(`SELECT * FROM Users WHERE email = '${req.body.email || ''}' AND password = '…'`)
```

Se o e-mail traz uma aspa, ela fecha o texto do SQL, e o resto do campo vira comando. `' OR 1=1--` transforma a pergunta em "algum usuário existe?" e comenta a checagem da senha.

## Reprodução na nossa cópia (30/11/2026, `127.0.0.1:3000`)

```http
POST /rest/user/login
Content-Type: application/json

{"email": "' OR 1=1--", "password": "x"}
```

Resultado: `HTTP 200` com token de sessão. Decodificando o token: e-mail `admin@juice-sh.op`, papel `admin`.

Controle: o mesmo e-mail de admin com senha errada (`"email": "admin@juice-sh.op", "password": "senha-errada"`) recebe `HTTP 401`, como esperado.

Achado lateral: com só uma aspa no e-mail, a resposta de erro mostra a mensagem do SQLite. Isso ajuda o invasor a ajustar o ataque. A correção abaixo elimina esse erro no login, mas o tratador de erros genérico do sistema continua mostrando detalhes internos. Está registrado como pendência.

## Correção

Consulta parametrizada: o SQL é fixo e os valores vão separados. O banco trata o que foi digitado sempre como dado, nunca como comando.

```ts
models.sequelize.query('SELECT * FROM Users WHERE email = :email AND password = :password AND deletedAt IS NULL', {
  replacements: { email: String(req.body.email ?? ''), password: security.hash(String(req.body.password ?? '')) },
  model: UserModel,
  plain: true
})
```

O `String(...)` garante texto mesmo se alguém mandar um objeto JSON no lugar do e-mail.

## Prova (mesmos testes nas duas versões)

| Teste | Original | Corrigida |
| --- | --- | --- |
| SQL no e-mail não entra como ninguém (3 variações) | falha | passa |
| O erro do banco não aparece para quem está de fora | falha | passa |
| Login legítimo continua funcionando | passa | passa |
| Senha errada continua recusada | passa | passa |

Como reproduzir: ver [`RELATORIO.md`](../RELATORIO.md#como-reproduzir).

## Ainda frágil, fora do escopo desta correção

As senhas continuam em MD5 sem sal (suspeita 4 da [revisão inicial](../revisao-inicial.md)) e o login não tem limite de tentativas (suspeita 6).
