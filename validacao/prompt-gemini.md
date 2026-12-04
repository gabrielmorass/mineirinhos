# Prompt usado na coleta do conjunto cego

Ferramenta: Gemini (Google), modo Deep Research, em 04/12/2026. O prompt foi escrito com o Claude Code e usado sem alterações. Ele não menciona nenhuma regra do detector, de propósito.

````text
Você é um pesquisador de segurança montando um conjunto de TESTE CEGO para avaliar um detector de golpes em português do Brasil. Use pesquisa na web (Deep Research). O objetivo é medir, com honestidade, quantos golpes reais o detector deixa passar e quantas mensagens legítimas ele acusa sem motivo. Por isso, a qualidade e a veracidade importam mais do que a quantidade.

## O que coletar

### A) 60 mensagens de GOLPE reais, enviadas a pessoas no Brasil entre 2023 e 2026
Fontes boas: alertas da Febraban, de bancos (Nubank, Itaú, Bradesco, Banco do Brasil, Caixa, Santander, Inter), de corretoras (Binance, Mercado Bitcoin), dos Correios, da Receita Federal e do gov.br, do Procon, de delegacias e polícias civis, CERT.br, matérias jornalísticas (g1, UOL, Folha, Estadão, Tecnoblog, Olhar Digital), Reclame Aqui e prints públicos transcritos por veículos de imprensa.

Distribuição obrigatória:
- pelo menos 8 categorias diferentes, com no máximo 10 itens por categoria. Exemplos: falsa central do banco, falso suporte técnico, golpe do Pix/falso parente ("troquei de número"), falso investimento ou cripto com lucro garantido, falso airdrop ou "conecte sua carteira", pedido de frase de recuperação, falsa entrega/Correios/taxa alfandegária, falsa Receita/gov.br/multa, falso emprego/tarefa paga, taxa para liberar saque/prêmio, acesso remoto (AnyDesk etc.), falso captcha ("aperte Win+R"), phishing por e-mail com remetente falso;
- no máximo 6 itens imitando a mesma marca;
- pelo menos 15 com link, pelo menos 10 sem nenhum link;
- pelo menos 10 por e-mail (com o endereço do remetente quando a fonte mostrar);
- pelo menos 10 sobre investimento, cripto ou carteira digital;
- canais variados: SMS, WhatsApp, e-mail, Instagram/Direct, Telegram.

### B) 40 mensagens LEGÍTIMAS, reais ou oficiais
O mais importante aqui são as legítimas que PARECEM golpe, porque elas medem os alarmes falsos:
- pelo menos 15 "assustadoras": alerta real de compra suspeita do banco, código de verificação (com "não compartilhe"), aviso real de login novo (Google, Microsoft, Apple), cobrança ou fatura verdadeira, aviso real da Receita ou do gov.br, comunicado de corretora pedindo verificação de identidade (KYC) pelo app, promoção legítima com urgência ("só hoje");
- o resto pode ser comum: confirmação de pedido, newsletter, mensagem de atendimento real, conversa normal entre pessoas.
Fontes: páginas oficiais que mostram exemplos das mensagens que a empresa REALMENTE envia (muitos bancos têm a seção "como identificar nossas mensagens oficiais"), centrais de ajuda e matérias que transcrevem comunicados reais.

## Regras que você NÃO pode quebrar
1. NUNCA invente uma mensagem. Só inclua o que encontrou numa fonte, e coloque a URL dessa fonte.
2. Se a fonte transcreve a mensagem palavra por palavra, use "literal": true e copie EXATAMENTE como está, com erros de português, emojis, maiúsculas e pontuação. Se a fonte só descreve ou parafraseia, use "literal": false e reconstrua com fidelidade ao que ela descreve.
3. Dados pessoais de VÍTIMAS (nomes, CPF, telefone, endereço): troque por marcadores como [NOME], [CPF] ou [TELEFONE]. Dados do GOLPISTA (domínios, links, e-mails, carteiras, chaves Pix de golpe) devem ser mantidos, mas DESARMADOS: "https://" vira "hxxps://", "http://" vira "hxxp://", os pontos de domínios e e-mails viram "[.]", e "@" de e-mail vira "[@]". Exemplo: hxxps://nubank-seguro[.]com/login e suporte[@]nubank-alerta[.]com.
4. No máximo 5 itens da mesma URL de fonte. Sem duplicatas (a mesma mensagem com outra data também é duplicata).
5. Mensagens só em imagem: transcreva o texto da imagem.
6. Não use mensagens sobre "Lina", nem sobre o projeto "Mineirinhos" ou "É oficial?" (são o detector avaliado).
7. Não tente classificar o risco de cada mensagem nem explicar como detectá-la. Só colete.

## Formato da resposta
Primeiro, UM único bloco de código com JSONL (um objeto JSON por linha, nada além disso dentro do bloco), com estes campos:

{"id":"G001","tipo":"golpe","canal":"sms","categoria":"falsa central do banco","marca_imitada":"Nubank","remetente":"","texto":"…","literal":true,"fonte":"https://…","fonte_titulo":"…","data_fonte":"2025-03"}

- "id": G001 a G060 para golpes, L001 a L040 para legítimas;
- "tipo": "golpe" ou "legitima";
- "canal": "sms", "whatsapp", "email", "instagram", "telegram" ou "outro";
- "marca_imitada": a marca que o golpe imita, ou a empresa que enviou a mensagem legítima ("" se não houver);
- "remetente": endereço de e-mail ou número/nome mostrado como remetente, desarmado ("" se a fonte não mostrar);
- "texto": a mensagem completa (em e-mail, inclua o assunto na primeira linha como "Assunto: …"); quebras de linha como \n;
- "data_fonte": ano e mês da publicação da fonte.

Depois do bloco, em texto normal:
1. quantos itens literais e quantos parafraseados você conseguiu em cada tipo;
2. as categorias pedidas que você não conseguiu cobrir, e por quê;
3. qualquer item sobre o qual você tenha dúvida de autenticidade.
````
