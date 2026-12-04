# Relatório de qualidade

Bateria completa rodada em **04/12/2026**, a partir de uma instalação limpa (`npm ci`), sobre o commit `241e822`. Testes, cobertura, e2e e acessibilidade foram repetidos no mesmo dia depois da caixa de e-mail de demonstração (versão 0.3.0): os números abaixo são os dessa repetição.

Ambiente: Arch Linux, Intel Core i7-1355U, Node.js 22.23, Google Chrome 158. Os tempos são desta máquina; em outra, mudam na proporção.

## Resumo

| Área | Resultado |
| --- | --- |
| Tipos (TypeScript estrito) | **0 erros** |
| Testes automatizados | **306 de 306** passam, em 19 arquivos |
| Cobertura do núcleo (`src/core`: regras, assinatura, carteira, e-mail) | **95% das linhas**, 83% dos desvios, 94% das funções |
| Teste no Chrome real com a extensão (`npm run e2e`) | **32 de 32** conferências |
| Acessibilidade (`npm run acessibilidade`, temas claro e escuro) | **0 problemas** de contraste, nome acessível e foco |
| Detecção nos casos de teste | 70 casos (28 legítimos, 42 golpes): **0 falso positivo, 0 falso negativo** |
| Carteira | 21 pedidos (9 legítimos, 12 maliciosos): **0 falso negativo**, 1 falso positivo aceito de propósito |
| Validação cega, segundo conjunto | **6 de 11** golpes literais pegos às cegas; 8 de 11 depois das correções |
| Tempo de uma verificação | mediana **0,1 ms**, 95% abaixo de **0,4 ms**, máximo **1 ms** |
| Entradas hostis (até 200 KB, feitas para travar as regras) | **nenhuma trava nem erro**; pior caso **61 ms** |
| Fuzz (3.000 mensagens aleatórias + 78 pedidos de carteira com lixo) | **0 erros** |
| Segredos (gitleaks, histórico inteiro e arquivos atuais) | **nenhum** |
| Vulnerabilidades nas dependências (`npm audit`) | **0** (a extensão não tem dependência em produção) |
| Laboratório · cartório | original: **13 de 17 testes falham** (as falhas existem); corrigido: **17 de 17 passam** |
| Tamanho da extensão | 217 KB descompactada, **72 KB** no `.zip` |

## Detalhes

### Testes e cobertura

`npm run cobertura` mede quais linhas do código os testes executam.

| Parte | Linhas | Desvios | Funções |
| --- | --- | --- | --- |
| Núcleo (`src/core`) | 95,5% (1.124/1.177) | 83,0% (1.179/1.421) | 93,8% (273/291) |
| Interface e cola do navegador (popup, página, background, telas) | 6,6% | 9,3% | 11,3% |

A interface quase não aparece na cobertura porque não roda em testes de unidade: ela depende do navegador. Quem a testa é o `npm run e2e`, que abre o Chrome com a extensão e confere o fluxo de verdade (32 conferências), e o `npm run acessibilidade`. Os arquivos do núcleo com menos cobertura são `meuRegistro.ts` (86%, mensagens de erro do formulário) e `wallet/simulate.ts` (91%, respostas raras da carteira).

### Detecção

| Conjunto | O que mede | Resultado |
| --- | --- | --- |
| Casos de teste (`test/fixtures/casos.ts`) | 70 entradas escritas por nós junto com as regras | 0 erro (prova que nada regrediu, não que acerta no mundo real) |
| Carteira (`test/fixtures/transacoes.ts`) | 21 pedidos de assinatura | 0 golpe deixado passar; 1 legítimo em atenção, de propósito |
| Validação cega, 1º conjunto | 100 mensagens reais; usado para corrigir as regras | Medição cega: 1 de 12 literais. Hoje (desenvolvimento): 58 de 60 golpes, 0 alarme falso |
| Validação cega, 2º conjunto | 63 mensagens reais de fontes novas, conferidas na página de origem | Medição cega: **6 de 11** literais, 5 alarmes falsos (modelos de cobrança com link, mantidos de propósito). Hoje: 8 de 11 |

Detalhes e método em [validacao/README.md](../validacao/README.md).

### Desempenho

`npm run qualidade`: cada uma das 233 entradas reais (casos de teste e os dois conjuntos cegos; mediana de 145 caracteres, a maior com 1.216) é analisada 50 vezes.

| | Mediana | 95% das entradas | Pior |
| --- | --- | --- | --- |
| Verificar uma mensagem, link ou endereço | 0,10 ms | 0,39 ms | 0,96 ms |
| Analisar um pedido de assinatura da carteira | 0,05 ms | — | 0,16 ms |
| Conferir a assinatura Ed25519 da configuração | 4,7 ms a 6,1 ms (uma vez, ao carregar) | | |

Ou seja: a análise em si é instantânea. O que a pessoa percebe na tela da Lina é a leitura da carteira (simulação e histórico), que depende da rede.

### Robustez

Regras feitas de expressões regulares podem travar com textos construídos para isso (o "ReDoS"). Como a extensão analisa e-mails e mensagens de qualquer pessoa, testamos entradas hostis:

| Entrada | Tamanho | Tempo |
| --- | --- | --- |
| 100 mil caracteres aleatórios (unicode) | 98 KB | 27 ms |
| Palavras que as regras procuram, repetidas | 202 KB | 61 ms |
| 5 mil URLs numa mensagem | 156 KB | 52 ms |
| Domínio com 20 mil rótulos | 39 KB | 46 ms |
| 5 mil e-mails | 112 KB | 36 ms |
| Homóglifos misturados (cirílico que imita latino) | 88 KB | 33 ms |
| "não " repetido 20 mil vezes antes de um pedido | 78 KB | 26 ms |
| 2 mil carteiras | 84 KB | 23 ms |
| Mais 10 casos (parênteses, "0x", "@", quebras de linha, cabeçalhos de e-mail) | até 190 KB | todos abaixo de 40 ms |

Nenhuma entrada travou ou deu erro. E o tempo cresce em linha reta com o tamanho (`scripts/qualidade/escala.ts`): de 100 KB para 1 MB, de cerca de 35 ms para cerca de 0,35 s, em todos os tipos de texto. Um e-mail de 1 MB (muito acima do normal) é analisado em um terço de segundo, no service worker, sem travar a página. A caixa de texto da página aceita até 100 mil caracteres.

No fuzz, 3.000 mensagens montadas ao acaso com pedaços que as regras procuram (links parecidos, carteiras, homóglifos, caracteres invisíveis, emojis, cabeçalhos) e 78 pedidos de carteira com parâmetros inválidos (nulos, objetos vazios, calldata cortada, 100 mil dígitos hexadecimais): **nenhum erro**.

### Segurança do repositório

- **gitleaks** no histórico inteiro e nos arquivos atuais: nenhum segredo. Os alertas revisados estão em [.gitleaksignore](../.gitleaksignore), com o motivo (hashes de treino do laboratório e o endereço público do token de teste).
- **npm audit**: 0 vulnerabilidades. A extensão não tem nenhuma dependência em produção; as de desenvolvimento são TypeScript, esbuild, Vitest e os tipos.

## O que esta bateria não cobriu

- **Laboratório do Juice Shop** (11 falhas): roda no CI a cada push (job `laboratorio`, com Docker), não foi repetido nesta máquina.
- **Teste de sobrecarga do cartório**: também só no CI.
- **MetaMask real**: conferido à mão em 01/12/2026 ([README](../README.md#interceptação-com-a-metamask)); o e2e usa uma carteira simulada.
- **Leitor de tela de verdade**: a auditoria de acessibilidade é automática.

## Como reproduzir

```bash
cd extension
npm ci
npm run typecheck
npm run cobertura        # testes com cobertura
npm run build
npm run e2e              # Chrome 137+ (CHROME_PATH se não achar)
npm run acessibilidade
npm run qualidade        # detecção, desempenho, entradas hostis e fuzz
npm run validacao -- ../validacao/conjunto-cego-2.jsonl saida.md
npm audit
```
