# Mineirinhos · É oficial?

Solução do grupo **Mineirinhos** para o desafio de verificação de comunicações e segurança do sistema que grava na blockchain.

> A criptografia diz o que é oficial; a IA ajuda a desconfiar do resto; a Lina explica o que você está prestes a assinar.

## Estrutura

| Pasta | O que tem | Status |
| --- | --- | --- |
| [`extension/`](extension/) | Extensão de navegador (Chrome, Manifest V3): selo, verificação, heurísticas | Em desenvolvimento |
| `api/` | Serviço que publica o registro assinado e a página "Isto é oficial?" | A fazer |
| `lab/` | Nossa cópia do sistema vulnerável, relatório, correções e testes | A fazer |
| `wallet/` | Decodificação e simulação de transações (camada 3) | A fazer |
| [`docs/`](docs/) | Proposta, protocolo e roteiro de resposta | Em andamento |

## As três camadas

1. **Registro assinado:** a única fonte de "oficial". A empresa assina com Ed25519 e a chave pública vai embutida na extensão. Nem um servidor invadido consegue forjar um "oficial".
2. **Heurísticas + NLP:** só analisam o que **não** está no registro. Graduam o risco (baixo, atenção, perigo), mas nunca dizem "oficial".
3. **Carteira:** intercepta o pedido de assinatura, decodifica e explica em português (a fazer).

## Rodando a extensão

Pré-requisito: Node.js 24 ou mais novo.

```bash
cd extension
npm install
npm test          # testes automatizados
npm run build     # gera extension/dist/
```

No Chrome: `chrome://extensions` → ative o **Modo do desenvolvedor** → **Carregar sem compactação** → escolha `extension/dist`.

Para testar, abra o popup e cole os exemplos de [`extension/test/fixtures/casos.ts`](extension/test/fixtures/casos.ts). Todos os dados são fictícios: os domínios `.example` são reservados e não abrem nenhum site.

## Registro e chaves

- Itens oficiais: [`extension/registry/registry.source.json`](extension/registry/registry.source.json)
- Depois de editar: `npm run sign`, que gera `extension/static/registry.signed.json`
- A chave privada fica em `keys/registry-private.pem`, **fora do git**. Só quem tem a chave consegue assinar. Para gerar uma nova: `npm run keygen -- --force` (isso troca a chave pública embutida e exige assinar de novo).

## Regras do time

- **Laboratório:** testamos **só a nossa cópia** do sistema vulnerável. Nunca a de outro time nem a da organização.
- Nenhum segredo no código. Use `.env` (fora do git).
- Todo bug corrigido ganha um teste que falha antes e passa depois.
- Caso novo de golpe ou de falso positivo: adicione em `casos.ts` antes de mexer na regra.
