# Falha 04 · Saldo da carteira aceita qualquer valor

| | |
| --- | --- |
| **Gravidade** | Alta |
| **Onde** | `routes/wallet.ts`, rota `PUT /rest/wallet/balance` (recarga da carteira) |
| **Versão examinada** | OWASP Juice Shop v20.5.0 (commit `ab1f993`) |
| **Correção** | [`correcoes/04-saldo-sem-validacao.patch`](../correcoes/04-saldo-sem-validacao.patch) |
| **Teste** | [`testes/carteira.test.mjs`](../testes/carteira.test.mjs) |

## O que um invasor consegue

**Criar saldo do nada.** Qualquer cliente com um cartão cadastrado manda o valor que quiser, e o sistema grava. É o caso mais direto do risco do enunciado: o sistema que escreve num registro financeiro escrevendo o que o atacante pede.

## Causa

O valor da recarga vai direto para o banco, sem validação no servidor:

```ts
await WalletModel.increment({ balance: req.body.balance }, { where: { UserId: req.body.UserId } })
res.status(200).json({ status: 'success', data: req.body.balance })
```

Dois detalhes agravam:

- **A tela de recarga já limitava o valor entre 10 e 1.000, mas só no navegador** (`wallet.component.ts`). Quem chama a API direto pula essa regra. Validação no cliente é conforto, não proteção.
- O modelo declara `isInt`, mas o `increment` do banco não passa por essa validação.

## Reprodução na nossa cópia (30/11/2026, `127.0.0.1:3000`)

Com uma conta de teste nova (cadastro, login e um cartão de teste):

| Pedido `PUT /rest/wallet/balance` | Resposta | Saldo depois |
| --- | --- | --- |
| `{"balance": 1000000000, "paymentId": 7}` | `200 success` | **1 bilhão**, sem pagar nada |
| `{"balance": -500, …}` | `200 success` | diminuiu 500: recarga negativa vira débito |
| `{"balance": "7e3", …}` (texto) | `200 success` | +7.000: o texto virou número |
| `{"balance": "abc", …}` | `200 success` | não mudou, mas a resposta **mente** que deu certo |

## Correção

Validação no servidor, antes de tocar no banco: só **número de verdade** (não texto), **inteiro**, **de 1 a 1.000** por recarga, o mesmo teto que a tela já mostrava. Fora disso: `400`, com a mensagem do motivo.

```ts
function recargaValida (valor: unknown): valor is number {
  return typeof valor === 'number' && Number.isSafeInteger(valor) && valor >= 1 && valor <= RECARGA_MAXIMA
}
```

A tela do próprio Juice Shop continua funcionando, porque manda o valor como número.

## Prova (mesmos testes nas duas versões)

Cada teste cria a sua própria conta descartável na nossa cópia.

| Teste | Original | Corrigida |
| --- | --- | --- |
| Recarga absurda (1 bilhão) é recusada | falha | passa |
| Recarga negativa não vira débito | falha | passa |
| Texto que parece número (`"7e3"`) é recusado | falha | passa |
| Valor inválido (`"abc"`) é recusado, sem responder "success" | falha | passa |
| Valor quebrado (10,5) é recusado | falha | passa |
| Recarga legítima (100) continua funcionando | passa | passa |

## Ainda frágil, fora do escopo desta correção

Num sistema real, a recarga só deveria valer depois de o pagamento ser **confirmado** pelo meio de pagamento. Aqui, ter um cartão cadastrado basta. Também falta um limite por período (por exemplo, por dia).
