# Falha 05 · Limite de requisições ausente no login e contornável na redefinição de senha

| | |
| --- | --- |
| **Gravidade** | Alta |
| **Onde** | `server.ts`: rotas `POST /rest/user/login` e `POST /rest/user/reset-password` |
| **Versão examinada** | OWASP Juice Shop v20.5.0 (commit `ab1f993`) |
| **Correção** | [`correcoes/05-limite-de-requisicoes.patch`](../correcoes/05-limite-de-requisicoes.patch) |
| **Teste** | [`testes/limite.test.mjs`](../testes/limite.test.mjs) |

## O que um invasor consegue

- **Login:** testar senhas sem parar (força bruta, ou senhas vazadas de outros sites) até acertar. Não há freio nenhum.
- **Redefinição de senha:** chutar a resposta da pergunta de segurança sem parar. O limite existe, mas é o próprio invasor quem diz qual "IP" está sendo contado.

## Causa

```ts
app.enable('trust proxy')
app.use('/rest/user/reset-password', rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 100,
  keyGenerator ({ headers, ip }) { return headers['X-Forwarded-For'] ?? ip }
}))
```

O código parece ter um furo no `keyGenerator`, mas esse furo não funciona: o Node guarda os cabeçalhos em minúsculas, então `headers['X-Forwarded-For']` está sempre vazio. **O furo real é a linha de cima:** `trust proxy` ligado sem restrição faz o Express tirar o IP do cabeçalho `X-Forwarded-For`, que o cliente escolhe. Trocando o cabeçalho a cada tentativa, cada uma conta como um "IP" novo.

E o login simplesmente não tem limite.

## Reprodução na nossa cópia (01/12/2026, `127.0.0.1:3000`)

| Tentativas | Resultado |
| --- | --- |
| 15 senhas erradas no login de `jim@juice-sh.op` | 15 × `401`: nenhum bloqueio |
| 110 respostas erradas na redefinição de senha, trocando o `X-Forwarded-For` a cada pedido | 110 × `401`: nenhum bloqueio |
| 110 respostas erradas na redefinição, com o **mesmo** `X-Forwarded-For` | 100 × `401` e 10 × `429`: o limite existe, mas a chave dele é escolhida pelo cliente |

## Correção

1. **O IP vem da conexão.** `trust proxy` fica desligado. Atrás de um proxy de verdade, configura-se quantos saltos confiar (`TRUST_PROXY_HOPS`), nunca "qualquer cabeçalho".
2. **Redefinição de senha:** o mesmo limite (100 em 5 minutos), agora contado pelo IP real.
3. **Login com freio:** 10 tentativas **erradas** em 5 minutos, por IP **e** por conta, levam a `429` ("Muitas tentativas de login. Espere alguns minutos"). Quem acerta a senha não é contado, e as outras contas não são afetadas.

## Prova (mesmos testes nas duas versões)

| Teste | Original | Corrigida |
| --- | --- | --- |
| Força bruta no login é freada (bloqueio até a 11ª tentativa) | falha | passa |
| Trocar o `X-Forwarded-For` não fura o freio do login | falha | passa |
| Trocar o `X-Forwarded-For` não fura o limite da redefinição de senha | falha | passa |
| O freio é por conta: o admin continua entrando normalmente | passa | passa |

## Limites desta defesa

Limite de requisições é **uma camada**, não uma garantia contra negação de serviço: um ataque distribuído, vindo de muitos IPs reais, passa por ela. Ela também não substitui senhas fortes nem um segundo fator. Falta ainda um teste de carga (k6 ou Locust) antes e depois, que está na Etapa 7 do roteiro.
