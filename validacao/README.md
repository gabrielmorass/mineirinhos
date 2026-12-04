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
- 45 itens sem data de publicação da fonte.

### Conferência das fontes (antes da medição)
1. **Todas as 94 URLs de fonte existem**: nenhuma deu 404. 75 abrem normalmente; 16 dão 403 (Reclame Aqui e Vivo bloqueiam acesso automático); 3 não responderam a tempo.
2. **Itens literais conferidos automaticamente** (`npm run validacao:fontes`): o script baixa a fonte e procura trechos de 5 palavras da mensagem no texto da página. **15 dos 24 literais foram encontrados** (89% a 100% dos trechos).
3. **Conferência à mão** dos 9 literais que o script não conseguiu ler: _(time: G001, G002, G008, G030, G031, L027, L039 em sites que bloqueiam acesso automático; L026 e L033 em páginas montadas por JavaScript. Para cada um, anotar "confere" ou "não confere")_.

### Itens retirados antes da medição
_(nenhum, ou a lista com o motivo; decidido ANTES de rodar `npm run validacao`)_
