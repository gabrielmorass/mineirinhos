# Validação cega

Os testes do projeto (`extension/test/fixtures/casos.ts`) foram escritos por nós, junto com as regras. Eles provam que nada regrediu, mas não provam que a ferramenta acerta no mundo real: as regras foram ajustadas até passarem neles.

Esta pasta mede a ferramenta com mensagens que **quem escreveu as regras não escolheu**.

## Método

1. **Coleta por quem não viu as regras.** O conjunto foi coletado pelo Gemini (Google), em modo de pesquisa na web, com o prompt de [prompt-gemini.md](prompt-gemini.md). O prompt não menciona nenhuma regra do detector e proíbe inventar mensagens: cada item traz a URL da fonte e diz se o texto é transcrição literal (`"literal": true`) ou reconstrução a partir de uma descrição.
2. **Conferência por amostragem.** Alguém do time abre a fonte de pelo menos 10 itens e confere se a mensagem está lá. Itens que não conferem saem do conjunto antes da medição (e a saída fica registrada abaixo).
3. **Uma medição, sem ajuste.** `npm run validacao` roda a ferramenta uma vez e grava [RESULTADO.md](RESULTADO.md), com o hash SHA-256 do conjunto e o commit usado. Nenhuma regra é alterada antes disso.
4. **Correções depois, com o "antes e depois".** Golpes que passaram e alarmes falsos podem virar regras novas, mas a medição original fica publicada. Cada correção posterior é medida de novo e mostrada ao lado da primeira.

O número principal é o dos itens **literais**. Os parafraseados foram reescritos a partir de uma descrição e podem não ter as palavras exatas do golpe.

## O que esta medição testa (e o que não testa)

Os golpes reais imitam Nubank, Itaú, Correios, Binance, Receita, não a Lina (a empresa fictícia da demonstração). Por isso a medição testa a **camada genérica**: regras de texto, links, e-mail, imitação de marcas conhecidas. Ela não testa o registro assinado da Lina, que é determinístico e tem testes próprios.

"Pego" quer dizer que a ferramenta deu "atenção" ou "perigo". Uma legítima em "atenção" costuma ser o aviso "link fora da lista oficial da Lina", que vale para qualquer link de outra empresa; uma legítima em "perigo" é um alarme falso sério.

## Arquivos

| Arquivo | O que é |
| --- | --- |
| [prompt-gemini.md](prompt-gemini.md) | O prompt usado na coleta, sem alterações |
| `conjunto-cego.jsonl` | O conjunto, um item por linha. Links e e-mails de golpe ficam **desarmados** (`hxxps://`, `[.]`, `[@]`): nada aqui é clicável. O script os rearma só para a análise |
| [RESULTADO.md](RESULTADO.md) | A medição: tabelas, golpes que passaram, alarmes falsos e todos os itens |
| `RESULTADO.json` | O mesmo resultado, para comparar medições |

## Como rodar

```bash
cd extension
npm run validacao                      # validacao/conjunto-cego.jsonl → validacao/RESULTADO.md
npm run validacao -- outro.jsonl saida.md
```

Precisa de Node.js 24 (no Node 22, use `node --experimental-strip-types scripts/validacao-cega.ts`).

## Registro

### Coleta
Gemini, em 04/12/2026, com o prompt desta pasta: 100 itens (60 golpes, 40 legítimas), 13 categorias de golpe, nenhum item com mais de 5 por fonte, nenhuma duplicata, nenhuma menção à Lina. SHA-256 de `conjunto-cego.jsonl`: `79dd65c84fd8cd92…`.

**Limites do conjunto, registrados antes da medição:**
- só **24 itens são literais** (12 golpes, 12 legítimas); os outros 76 foram reconstruídos a partir de descrições;
- só **6 dos 60 golpes têm link** (o prompt pedia 15): as matérias costumam apagar os links;
- vários golpes literais são só a **primeira mensagem** do golpe, sem o pedido (ex.: "Oi, mãe! Esse é meu número novo, pode salvar"). São reais, mas nenhum detector de texto tem como saber que é golpe só por elas;
- **20 golpes trazem `[LINK]` no lugar do endereço**: a fonte confirmou que havia um link, mas não o divulgou. A ferramenta não vê esses links (não há endereço para conferir), então esses golpes chegam a ela sem uma das pistas mais fortes. Só 6 golpes têm o endereço real (desarmado);
- 45 itens sem data de publicação da fonte.

**Ressalvas que o próprio Gemini registrou** (resumo do comentário dele após os dados):
- só G014 e G017 mostram o endereço completo do remetente; portais e o Reclame Aqui costumam mascará-lo;
- datas: nos itens da página da Vivo (G001, G002, G030, G031, L027), o ano 2023 foi inferido de um exemplo da própria página; vários itens de centrais de ajuda e do Reclame Aqui não têm data;
- baseados em relato de consumidor no Reclame Aqui (sem confirmação independente): G004, G032, G037, G038, G048, G049, G050, L003, L008, L014, L016, L017, L018, L020, L021, L025;
- L003 e L020 são notificações legítimas das plataformas, disparadas por ação indevida de terceiros;
- L038 e L040 são modelos publicados por fornecedores de software, não mensagens capturadas de uma caixa de entrada;
- G035 e G053 vêm de anúncios patrocinados checados pelo g1; L028 é um banner da Binance num portal; L023, L024, L026 e L029 vêm de portais de milhas que divulgam campanhas oficiais;
- não encontrou conversas cotidianas reais entre pessoas em fontes confiáveis (só dramatizações, descartadas); usou L033 e L035 (fórum do Google) no lugar.

### Conferência das fontes (antes da medição)
1. **Todas as 94 URLs de fonte existem**: nenhuma deu 404. 75 abrem normalmente; 16 dão 403 (Reclame Aqui e Vivo bloqueiam acesso automático); 3 não responderam a tempo.
2. **Itens literais conferidos automaticamente** (`npm run validacao:fontes`): o script baixa a fonte e procura trechos de 5 palavras da mensagem no texto da página. **15 dos 24 literais foram encontrados** (89% a 100% dos trechos).
3. **Conferência à mão** dos 9 literais que o script não conseguiu ler: _(time: G001, G002, G008, G030, G031, L027, L039 em sites que bloqueiam acesso automático; L026 e L033 em páginas montadas por JavaScript. Para cada um, anotar "confere" ou "não confere")_.

### Itens retirados antes da medição
Nenhum. A conferência à mão dos 9 literais não foi feita antes da medição; o critério foi decidido **antes** de ver o resultado: publicar os números com todos os literais (24), marcando que 9 não foram conferidos à mão.

### Resultado (04/12/2026, commit `7da0829`, regras sem nenhum ajuste)

| | Golpes pegos | Alarmes falsos sérios (perigo) |
| --- | --- | --- |
| **Literais** | **1 de 12 (8%)** | 0 de 12 |
| Todos os 100 | 20 de 60 (33%) | 3 de 40 |

Os nossos casos de teste davam "0 falso negativo em 70 casos" porque as regras foram ajustadas a eles. Diante de golpes reais, a camada genérica perdeu a maioria. O detalhe item por item está em [RESULTADO.md](RESULTADO.md).

**O que a medição mostrou:** a falsa central do banco ("caso desconheça, ligue 0800") e o phishing por e-mail sem link visível passavam inteiros; "você consegue me enviar um pix?" escapava da regra de Pix (que esperava "envie"); a regra de negação apagava o pedido do falso captcha ("Eu não sou um robô", pressione Windows + R); e códigos de verificação legítimos ("digite este código… não compartilhe") eram acusados de pedir código.

### Correções feitas a partir dele (commit `e8bb580`)

Regras novas por padrão de golpe, não por frase: falsa central ("caso não reconheça, ligue"), número novo e falso parente, pendência com pedido de ação e com link de fora, depósito para liberar saque, alarme de vírus, tarefa paga, grupo e convite de investimento, benefício a receber, herança, boleto anexo; Pix com outros verbos; negação que não atravessa aspas; e o código de verificação do próprio serviço deixou de ser acusado. Cada uma com teste e com frases legítimas parecidas que não podem virar alerta.

| No conjunto de desenvolvimento | Antes | Depois |
| --- | --- | --- |
| Golpes literais pegos | 1 de 12 | 11 de 12 |
| Todos os golpes pegos | 20 de 60 | 58 de 60 |
| Alarmes falsos sérios | 3 de 40 | 0 de 40 |

Depois, o ruído do amarelo: link para o site de uma marca conhecida (exceto onde qualquer um publica, como Forms e Drive), para o site de quem mandou o e-mail ou para um endereço `.gov.br` deixou de ser motivo de alerta, e "pagamento via Pix efetuado" deixou de contar como pedido de Pix. Legítimas em "atenção" no conjunto de desenvolvimento: de 7 para 0, sem perder nenhum golpe.

**O "depois" não é medição cega:** as regras foram corrigidas olhando para este conjunto ([RESULTADO-desenvolvimento.md](RESULTADO-desenvolvimento.md)). Ele também conta o `[LINK]` omitido pela fonte como um link desconhecido, o que a primeira medição não fazia. O número que vale é o do segundo conjunto cego.

**Daqui em diante, este conjunto vira conjunto de desenvolvimento:** as correções são feitas olhando para ele, então ele não serve mais para provar nada sozinho. A nova medição honesta usa um **segundo conjunto cego**, coletado depois das correções, de fontes diferentes ([prompt-gemini-2.md](prompt-gemini-2.md)).

### Segundo conjunto, tentativa 1: descartada

Coletada pelo Gemini em 04/12/2026 com a primeira versão de [prompt-gemini-2.md](prompt-gemini-2.md). **Descartada na auditoria, antes de qualquer medição** (a ferramenta não rodou sobre ela). Arquivos em [descartado/](descartado/).

- **39 das 90 URLs de fonte respondem 404** (página inexistente), quase todas com caminho de matéria específica (data e título no endereço). Controle: endereços reais dos mesmos sites (g1, TechTudo, UOL, blog do Nubank, Agência Brasil) respondem 200 no mesmo teste. Outras 23 bloqueiam acesso automático (403).
- **Nenhum item literal** (o prompt pedia pelo menos 45). Várias "transcrições" trazem marcadores como `0800-XXX-XXXX`.
- **As 40 legítimas citam páginas iniciais ou centrais de ajuda** (`amazon.com.br/`, `voegol.com.br/`, `faq.whatsapp.com/`), onde a mensagem citada não poderia estar.
- Uma fonte diferente para cada um dos 90 itens, padrão incomum numa pesquisa real.

Conclusão: as mensagens não têm origem verificável e não servem como medição cega. O prompt foi endurecido (versão 2): modo Deep Research obrigatório, menos itens aceitos, página inicial proibida como fonte e um `trecho_da_fonte` copiado da página, que `npm run validacao:fontes` procura automaticamente.

### Segundo conjunto, tentativa 2: registro antes da medição

Coletada pelo Gemini (Deep Research ligado) em 04/12/2026 com a versão 2 de [prompt-gemini-2.md](prompt-gemini-2.md): 64 itens (29 golpes, 35 legítimas), 38 marcados como literais. Arquivo bruto: [descartado/conjunto-cego-2-bruto.jsonl](descartado/conjunto-cego-2-bruto.jsonl) (SHA-256 `7c3c08c2ddb721d7…`).

**Conferência das fontes** (`npm run validacao:fontes`, resultado em [descartado/conjunto-cego-2-fontes.txt](descartado/conjunto-cego-2-fontes.txt)): nenhuma página inexistente, nenhuma página inicial; 54 itens com a página e o trecho confirmados automaticamente; 8 em sites que bloqueiam acesso automático (Reclame Aqui e um 429); 2 com o trecho não encontrado.

**Decisões, tomadas e registradas antes de rodar a ferramenta** (este texto entra num commit anterior ao da medição):
1. **G129 sai.** A página só descreve o golpe ("uma compra… como R$ 3.890 nas Lojas Americanas"); o SMS dado como literal, com `0800 123 4567`, não está nela. Foi montado a partir da descrição.
2. **L133 fica.** O trecho está na página, que carrega o texto por JavaScript (a busca simples não o via).
3. **G110 deixa de contar como literal.** A fonte (Reclame Aqui) bloqueia acesso automático e não foi conferida; o item continua no conjunto, como parafraseado.
4. **Marcadores de link dos modelos** (`[link]`, `[Link do WhatsApp]`, `[link para pagamento]`…) passam a ser tratados como o `[LINK]` do primeiro conjunto: um link desconhecido neutro. Conferido que o resultado do primeiro conjunto não muda com isso.
5. **O número principal continua sendo o dos literais conferidos:** 11 golpes e 25 legítimas.

**Limites, registrados antes da medição:**
- **20 das 25 legítimas literais são modelos de mensagem de cobrança** publicados por empresas de pagamento (InfinitePay, Cobmais, Stone, Moveo, Neofin, ToExceed), com marcadores como `[Nome]` e `[Valor]`, e não mensagens capturadas de uma caixa de entrada. As legítimas ficam concentradas em cobrança (20 de 35).
- **Vários golpes literais são exemplos ilustrativos** de páginas educativas (G119 a G123), não capturas de uma vítima; G119 usa domínio e telefone fictícios.
- **Muitos itens parafraseados são descrições** da mensagem ("Falso atendente pede que o cliente instale um programa…"), não a mensagem. Um detector de texto não tem como acertar por elas; por isso ficam fora do número principal.
- Nenhum golpe de pedido de frase de recuperação; uma única falsa entrega, um único airdrop e um único falso captcha.

Conjunto medido: [conjunto-cego-2.jsonl](conjunto-cego-2.jsonl), 63 itens (28 golpes, 35 legítimas), SHA-256 `8f922558b2c15efb…`.

### Segundo conjunto: resultado (uma medição)

[RESULTADO-2.md](RESULTADO-2.md). Comparado com o primeiro conjunto (que era 1 de 12 nos literais):

| | Golpes literais pegos | Legítimas literais em perigo | Legítimas literais em atenção |
| --- | --- | --- | --- |
| Primeiro conjunto (antes das correções) | 1 de 12 (8%) | 0 de 12 | — |
| **Segundo conjunto** | **6 de 11 (55%)** | **5 de 25** | 11 de 25 |

- **Golpes literais perdidos (5):** G120, G121 e G122 são frases soltas de páginas educativas ("Transferência via Pix confirmada. Reconhece esta transação?" é também o texto de um alerta real de banco). Os dois perdidos de verdade: G104 (anúncio "verifique se seus dados foram expostos", pede só o CPF) e G108 (e-mail "confirme sua identidade para manter o acesso", cujo botão de link não aparece no texto).
- **Alarmes falsos sérios (5):** todos modelos de cobrança com link (L103, L104, L107, L108, L119). Para a camada genérica, "fatura em aberto, regularize pelo link" de uma empresa que a pessoa não configurou tem exatamente o formato do phishing de cobrança. Esse resultado depende da decisão 4 (marcadores de link tratados como link): sem link, esses modelos não chegariam a perigo. Com a empresa configurada, o link dela seria oficial.
- **Parafraseados:** 5 de 17 golpes. A maioria é descrição da mensagem, não a mensagem (ver os limites acima).

**Decisão do time sobre os alarmes falsos de cobrança:** manter. Uma cobrança com pendência e link de uma empresa que a pessoa não configurou continua em "perigo", do mesmo jeito que o falso positivo da carteira foi aceito de propósito: na dúvida, o aviso forte. Quem resolve isso é a empresa publicar a configuração dela, que torna o link oficial.

### Segundo conjunto: correções depois da medição (não é mais medição cega)

Corrigidas as duas falhas de verdade, com regras gerais e testes ([extension/test/conjunto2.test.ts](../extension/test/conjunto2.test.ts)):
- **"Confirme sua conta para não perder o acesso"** (G108): ameaça de cortar o acesso + pedido de confirmar conta ou dados + link ou botão → perigo, mesmo sem o endereço do link no texto (o link desse golpe vem num botão, que some quando se copia o texto). Não vale quando a mensagem manda confirmar pelo app.
- **Dinheiro em troca de consultar o CPF** (G104): promessa de dinheiro ou indenização + "basta o seu CPF" → atenção.

| | Golpes literais pegos | Legítimas literais em perigo | Legítimas em atenção (todas) |
| --- | --- | --- | --- |
| Segundo conjunto, medição cega | 6 de 11 | 5 de 25 | 12 de 35 |
| **Depois das correções** ([RESULTADO-2-desenvolvimento.md](RESULTADO-2-desenvolvimento.md)) | **8 de 11** | 5 de 25 (os mesmos modelos de cobrança, mantidos de propósito) | 12 de 35 |

Os 3 golpes literais que continuam passando são as frases soltas de páginas educativas. Nenhum alarme falso novo, nem no primeiro conjunto (58 de 60 golpes, 0 legítima em perigo ou atenção) nem nas varreduras de mensagens comuns. Como estas correções usaram o segundo conjunto, ele passa a ser de desenvolvimento, como o primeiro: a próxima medição honesta precisa de um terceiro conjunto.

