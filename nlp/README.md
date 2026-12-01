# NLP: por que o modelo antigo não entrou

**Decisão (01/12/2026):** o modelo de NLP do nosso projeto anterior **não foi integrado**. Analisamos o dataset de treino e concluímos que as métricas dele não garantiam nada para este desafio. A segunda camada da solução usa **heurísticas explicáveis e testadas** (ver [extension/src/core/heuristics.ts](../extension/src/core/heuristics.ts)).

## Como o modelo antigo foi treinado

- **Dados:** um CSV com 501.680 mensagens em português, colunas `Email Text` e `Email Type` (rótulos "Email seguro" e "E -mail de phishing").
- **Features:** sentimento VADER, contagem de erros ortográficos (`pyspellchecker`), proporção de maiúsculas, pontuação repetida, quantidade de URLs, de dígitos, tamanho da mensagem, palavras-chave de urgência e TF-IDF com 1.000 termos.
- **Modelo:** Naive Bayes multinomial (`scikit-learn`), com 70% para treino e 30% para teste, divisão aleatória estratificada.

## O que a análise mostrou

Medido com [analisar-dataset.mjs](analisar-dataset.mjs) sobre o dataset original. O dataset fica fora do git.

| O que medimos | Resultado |
| --- | --- |
| Mensagens | 501.680 (250.840 de cada rótulo) |
| Textos únicos | 101.238 (**20%**: 80% são repetições exatas) |
| Moldes (a mesma frase, trocando só números, valores, nomes e links) | 8.535 no total, só **1.507 de golpe** |
| Molde mais repetido | "AVISO FINAL: Sua conta será permanentemente encerrada em N horas…", **34.282 vezes** |
| Moldes que aparecem com os dois rótulos | **0** |
| Mensagens sobre frase de recuperação ou chave privada | 2 |
| Mensagens com Pix | 0,5% |
| Mensagens de falso assessor | 20 |
| Mensagens sobre investimento | 0,2% |
| Dados pessoais | nenhum e-mail ou CPF; 40 sequências com formato de telefone |

## Por que isso invalida as métricas

1. **O modelo decorava frases, não aprendia golpes.** Cada molde é sempre golpe ou sempre seguro, e se repete milhares de vezes. Numa divisão aleatória, o mesmo molde cai no treino e no teste: acertar o teste é reconhecer uma frase já vista. A acurácia alta não dizia nada sobre uma mensagem nova.
2. **Vazamento no TF-IDF.** O vocabulário e os pesos eram calculados no dataset inteiro, antes da divisão. O teste já tinha "influenciado" o treino.
3. **Ferramentas de outro idioma.** O VADER e o corretor ortográfico são para inglês. Em português, quase toda palavra vira "erro", e o sentimento perde o sentido.
4. **Fora do domínio do desafio.** O dataset é de phishing de e-mail genérico (entregas, prêmios, "token expirado"). Quase não tem os golpes que o desafio pede: falso assessor, Pix, frase de recuperação, aprovação de carteira.
5. **Escalas misturadas.** Contagens grandes (tamanho da mensagem) entravam junto com valores de 0 a 1 (TF-IDF) num Naive Bayes multinomial, e dominavam o resultado.

Integrar esse modelo daria um número bonito e uma proteção falsa. Preferimos não integrar.

## O que seria preciso para um modelo valer a pena

- **Dados do domínio:** mensagens reais e variadas de golpes financeiros e cripto em português (falso assessor, Pix, seed phrase, airdrop, "conecte sua carteira"), e mensagens legítimas parecidas (comunicados de corretoras, alertas de segurança verdadeiros).
- **Teste separado por molde:** dividir treino e teste por grupo de mensagens parecidas, nunca aleatoriamente, e ajustar o TF-IDF só no treino.
- **Avaliar também nos nossos casos:** as mensagens de [extension/test/fixtures/casos.ts](../extension/test/fixtures/casos.ts) como conjunto de validação do domínio, nunca usadas no treino.
- **Papel limitado:** o modelo seria uma segunda opinião para o que não está no registro. Ele poderia subir o risco, mas **nunca dizer "oficial"**, como as heurísticas.
