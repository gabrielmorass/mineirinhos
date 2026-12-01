# Falha 02 · SQL injection na busca de produtos

| | |
| --- | --- |
| **Gravidade** | Crítica |
| **Onde** | `routes/search.ts`, rota `GET /rest/products/search?q=` |
| **Versão examinada** | OWASP Juice Shop v20.5.0 (commit `ab1f993`) |
| **Correção** | [`correcoes/02-busca-sqli.patch`](../correcoes/02-busca-sqli.patch) |
| **Teste** | [`testes/sqli.test.mjs`](../testes/sqli.test.mjs), bloco "falha 02" |

## O que um invasor consegue

**Sem login nenhum**, ler qualquer tabela do banco: e-mails e hashes de senha de todos os usuários, e a estrutura inteira do banco. Como as senhas estão em MD5 sem sal, os hashes vazados são quebrados rapidamente. Isso abre a porta para entrar nas contas, inclusive na do administrador.

## Causa

O termo pesquisado é colado dentro do SQL:

```ts
models.sequelize.query(`SELECT * FROM Products WHERE ((name LIKE '%${criteria}%' OR description LIKE '%${criteria}%') …`)
```

Com `'))` o invasor fecha a condição. Com `UNION SELECT` ele junta ao resultado as linhas de outra tabela.

## Reprodução na nossa cópia (30/11/2026, `127.0.0.1:3000`)

```http
GET /rest/products/search?q=qwert')) UNION SELECT id, email, password, '4', '5', '6', '7', '8', '9', '10' FROM Users--
```

(com o parâmetro codificado na URL)

Resultado: `HTTP 200` com **25 linhas da tabela `Users`**. Cada linha traz o e-mail no campo `name` e o hash MD5 da senha no campo `description`. Exemplo: `admin@juice-sh.op · 0192023a…`.

Como chegamos às 10 colunas: a primeira tentativa com 9 colunas devolveu o erro `SQLITE_ERROR: SELECTs to the left and right of UNION do not have the same number of result columns`, exposto na página. O erro vazado ensinou o invasor a ajustar o ataque.

Controle: `GET /rest/products/search?q=apple` devolve 3 produtos ("Apple Juice (1000ml)", "Apple Pomace", "Pineapple Juice (1000ml)").

## Correção

O termo vira texto, mesmo que venha repetido na URL (`?q=a&q=b`), é limitado a 200 caracteres e vai como parâmetro:

```ts
let criteria = req.query.q === 'undefined' ? '' : String(req.query.q ?? '')
criteria = criteria.substring(0, 200)
models.sequelize.query('SELECT * FROM Products WHERE ((name LIKE :pattern OR description LIKE :pattern) AND deletedAt IS NULL) ORDER BY name', {
  replacements: { pattern: `%${criteria}%` }
})
```

## Prova (mesmos testes nas duas versões)

| Teste | Original | Corrigida |
| --- | --- | --- |
| UNION não lê a tabela de usuários | falha | passa |
| Não dá para ler a estrutura do banco (`sqlite_master`) | falha | passa |
| Aspas na busca não quebram a consulta nem vazam o erro do banco | falha | passa |
| Busca normal continua funcionando | passa | passa |

Como reproduzir: ver [`RELATORIO.md`](../RELATORIO.md#como-reproduzir).
