# Validação cega: resultado

Rodado em 2026-12-04 18:34 UTC, no commit `ce0d3e0`, **uma vez e sem ajustar nenhuma regra** antes.
Conjunto: `validacao/conjunto-cego-2.jsonl`, 63 itens, SHA-256 `8f922558b2c15efb…` (prova de que o conjunto não mudou depois).

Como ler: um **golpe** conta como pego se a ferramenta deu "atenção" ou "perigo", e como **perdido** se deu "baixo". Uma mensagem **legítima** em "perigo" é um alarme falso sério; em "atenção" é um aviso leve (por exemplo, "link fora da lista oficial da Lina", que vale para qualquer link de outra empresa).

| Conjunto | Golpes | Pegos | Perigo | Atenção | Perdidos | Legítimas | Alarme falso (perigo) | Atenção | Sem alerta |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Literais** (transcrição exata da fonte) | 11 | **6 (55%)** | 3 | 3 | **5** | 25 | **5** | 11 | 9 |
| Parafraseados (reconstruídos da descrição) | 17 | **5 (29%)** | 2 | 3 | **12** | 10 | **0** | 1 | 9 |
| Todos | 28 | **11 (39%)** | 5 | 6 | **17** | 35 | **5** | 12 | 18 |

O número principal é o dos **literais**: os parafraseados foram reescritos a partir de uma descrição e podem não ter as palavras exatas do golpe.

## Golpes por categoria

| Categoria | Golpes | Pegos | Perdidos |
| --- | --- | --- | --- |
| falsa Receita/gov.br/multa/CNH | 6 | 3 (50%) | 3 |
| falsa central do banco | 5 | 1 (20%) | 4 |
| falso investimento/cripto | 3 | 1 (33%) | 2 |
| falso parente/"troquei de número" | 3 | 1 (33%) | 2 |
| phishing por e-mail | 2 | 0 (0%) | 2 |
| falso emprego/tarefa paga | 2 | 1 (50%) | 1 |
| taxa para liberar saque/prêmio | 2 | 2 (100%) | 0 |
| acesso remoto | 2 | 0 (0%) | 2 |
| falsa entrega/taxa alfandegária | 1 | 1 (100%) | 0 |
| falso airdrop ou "conecte sua carteira" | 1 | 1 (100%) | 0 |
| falso captcha | 1 | 0 (0%) | 1 |

## Por canal

| Canal | Golpes pegos | Legítimas com alarme falso (perigo) |
| --- | --- | --- |
| email | 3 de 6 | 3 de 5 |
| instagram | 0 de 0 | 0 de 1 |
| outro | 1 de 6 | 0 de 6 |
| sms | 1 de 4 | 1 de 11 |
| telegram | 4 de 4 | 0 de 0 |
| whatsapp | 2 de 8 | 1 de 12 |

## Golpes que passaram (deram "baixo")

- **G104** · falsa Receita/gov.br/multa/CNH · outro: "Talvez você esteja deixando dinheiro no bolso do governo — e nem faz ideia. Verifique gratuitamente, em menos …" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2026/08/13/e-fake-lista-de-cpfs-elegiveis-para-receber-indenizacao-de-ate-r-5-mil-trata-se-de-golpe.ghtml))
- **G105** · falsa Receita/gov.br/multa/CNH · email · parafraseado: "Assunto: DAS_SETEMBRO/2026 Notificação informando sobre pendência de pagamento da guia DAS referente a setembr…" ([fonte](https://catalogodefraudes.rnp.br/frauds/17061))
- **G106** · falsa Receita/gov.br/multa/CNH · whatsapp · parafraseado: "Comunicado direcionado a gestores municipais oferecendo liberação de recursos financeiros de até R$ 300 mil pa…" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2025/09/02/e-fake-mensagem-sobre-suposto-projeto-de-capacitacao-para-o-brasil-sem-fome-ministerio-diz-que-se-trata-de-golpe.ghtml))
- **G108** · phishing por e-mail · email: "Assunto: Verificação necessária – Atualização da sua conta de e-mail Prezado usuário, Como parte da atualizaçã…" ([fonte](https://catalogodefraudes.rnp.br/frauds/17073))
- **G109** · phishing por e-mail · email · parafraseado: "Assunto: Disponibilidade de fatura referente a julho/2025 Mensagem informando a disponibilidade de uma fatura …" ([fonte](https://catalogodefraudes.rnp.br/frauds/16728))
- **G111** · falso emprego/tarefa paga · whatsapp · parafraseado: "Abordagem de supostos recrutadores de empresas renomadas apresentando ofertas de emprego falsas e solicitando …" ([fonte](https://blog.nubank.com.br/golpe-do-whatsapp/))
- **G116** · falso investimento/cripto · whatsapp · parafraseado: "Oferta de investimento supostamente muito lucrativo enviada por falsos funcionários de bancos ou corretoras de…" ([fonte](https://cidadesemfoco.com/site-falso-e-whatsapp-lideram-golpes-mais-denunciados-por-clientes-de-bancos/))
- **G117** · falso investimento/cripto · outro · parafraseado: "Contato não solicitado prometendo recuperar criptomoedas roubadas, afirmando trabalhar em colaboração com auto…" ([fonte](https://www.welivesecurity.com/pt/golpes-fraudes/vitimas-de-roubo-de-criptomoedas-caem-na-falsa-promessa-de-recupera-las/))
- **G118** · falsa central do banco · sms · parafraseado: "Aviso de suposta compra aprovada na loja MV Store no valor de R$ 2.990, orientando a ligar para um número 0800…" ([fonte](https://www.tudocelular.com/seguranca/noticias/n212204/golpe-0800-quais-sao-perigos-e-como-se-proteger.html))
- **G120** · falsa central do banco · whatsapp: "Transferência via Pix confirmada. Reconhece esta transação?" ([fonte](https://feito.itau.com.br/whatsapp-sms-e-mail-como-reconhecer-mensagens-escritas-por-golpistas-que-imitam-as-do-banco/))
- **G121** · falsa central do banco · sms: "Compra suspeita. Clique para cancelar" ([fonte](https://blog.bb.com.br/recebeu-sms-do-banco-dicas-para-nao-cair-em-golpes/))
- **G122** · falsa central do banco · sms: "faça o pagamento hoje para não perder o acesso a sua conta" ([fonte](https://www.serasa.com.br/imprensa/serasa-alerta-conheca-smishing/))
- **G124** · falso parente/"troquei de número" · whatsapp · parafraseado: "Mensagem de número desconhecido usando a foto de perfil de um primo, afirmando que mudou de celular e pedindo …" ([fonte](https://blog.nubank.com.br/golpe-do-whatsapp/))
- **G125** · falso parente/"troquei de número" · whatsapp · parafraseado: "Perfil falso com foto de conhecido ou familiar justificando o número novo por troca de telefone e solicitando …" ([fonte](https://cidadesemfoco.com/site-falso-e-whatsapp-lideram-golpes-mais-denunciados-por-clientes-de-bancos/))
- **G126** · acesso remoto · outro · parafraseado: "Falso atendente pede que o cliente instale um programa ou aplicativo para supostamente proteger a conta, conce…" ([fonte](https://blog.nubank.com.br/golpe-da-falsa-central-de-atendimento/))
- **G127** · acesso remoto · outro · parafraseado: "Falso funcionário da central do banco solicita o compartilhamento de tela do celular durante o atendimento par…" ([fonte](https://investalk.bb.com.br/noticias/tecnologia/golpe-da-falsa-central-evolui-e-a-protecao-tambem))
- **G128** · falso captcha · outro · parafraseado: "Tela de CAPTCHA falso imitando verificação da Cloudflare (campanha TerminalFix) induzindo o usuário a colar e …" ([fonte](https://www.malwarebytes.com/pt-br/blog/news/2026/09/criminals-turn-placeholder-domain-into-clickfix-trap))

## Legítimas em "perigo" (alarme falso sério)

- **L103** · cobrança verdadeira: "Assunto: Aviso de pendência - Fatura [Nome da empresa] Prezado(a) [Nome do Cliente], Gostaríamos de informá-lo…". Motivo dado: Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o formato do phishing. Entre pelo app ou digitando o endereço oficial. ([fonte](https://www.infinitepay.io/blog/mensagem-de-cobranca))
- **L104** · cobrança verdadeira: "Tudo certo? Queria te dar um toque sobre a pendência de R$ [valor da dívida] da [descrição do serviço/produto]…". Motivo dado: Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o formato do phishing. Entre pelo app ou digitando o endereço oficial. ([fonte](https://www.infinitepay.io/blog/mensagem-de-cobranca))
- **L107** · cobrança verdadeira: "[Nome], sua conta está em atraso. Seu serviço será suspenso em [X dias]. Regularize em [link] ou ligue para nó…". Motivo dado: Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe. ([fonte](https://www.cobmais.com.br/blog/modelo-de-mensagem-de-cobranca/))
- **L108** · cobrança verdadeira: "Assunto: Identificamos um débito em aberto. Prezado(a) [Nome], Identificamos que a fatura com vencimento em [D…". Motivo dado: Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o formato do phishing. Entre pelo app ou digitando o endereço oficial. ([fonte](https://www.cobmais.com.br/blog/modelo-de-mensagem-de-cobranca/))
- **L119** · cobrança verdadeira: "Assunto: Pagamento pendente referente a [produto/serviço] Olá, [Nome], Identificamos que a fatura referente a …". Motivo dado: Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o formato do phishing. Entre pelo app ou digitando o endereço oficial. ([fonte](https://www.neofin.com.br/blog/mensagem-de-cobranca))

## Legítimas em "atenção" (aviso leve)

- **L102** · cobrança verdadeira: Fala de pendência, bloqueio, fatura ou prazo e manda você clicar, pagar ou atualizar dados por aqui. Empresas e órgãos sérios mostram isso n…
- **L105** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L106** · cobrança verdadeira: Cria urgência para você agir sem pensar.
- **L110** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L112** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L113** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L114** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L115** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L117** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L118** · cobrança verdadeira: Link fora da lista oficial: https://link-omitido-pela-fonte.example/
- **L122** · promoção legítima com urgência: Link fora da lista oficial: Hoteis.com
- **L124** · promoção legítima com urgência: Link fora da lista oficial: https://link-omitido-pela-fonte.example/

## Quais regras pegaram os golpes

| Regra | Golpes em que apareceu |
| --- | --- |
| `link-nao-oficial` | 5 |
| `taxa-para-liberar` | 2 |
| `premio-airdrop` | 2 |
| `pretexto-autoridade` | 1 |
| `pendencia-com-pedido` | 1 |
| `beneficio-a-receber` | 1 |
| `pede-pix` | 1 |
| `conectar-carteira` | 1 |
| `pede-seed-phrase` | 1 |
| `falsa-central` | 1 |
| `urgencia` | 1 |
| `numero-novo` | 1 |

## Todos os itens

| Id | Tipo | Canal | Categoria | Literal | Resultado | Primeiro motivo |
| --- | --- | --- | --- | --- | --- | --- |
| G101 | golpe | email | falsa entrega/taxa alfandegária | sim | perigo | Usa "Receita Federal" como desculpa para pedir dinheiro. Banco Central, CVM, COAF, Receita… |
| G102 | golpe | email | falsa Receita/gov.br/multa/CNH | sim | atencao | Fala de pendência, bloqueio, fatura ou prazo e manda você clicar, pagar ou atualizar dados… |
| G103 | golpe | whatsapp | falsa Receita/gov.br/multa/CNH | sim | atencao | Promete benefício, indenização ou dinheiro a receber e manda consultar por aqui: confira s… |
| G104 | golpe | outro | falsa Receita/gov.br/multa/CNH | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G105 | golpe | email | falsa Receita/gov.br/multa/CNH | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G106 | golpe | whatsapp | falsa Receita/gov.br/multa/CNH | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G107 | golpe | email | falsa Receita/gov.br/multa/CNH | não | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| G108 | golpe | email | phishing por e-mail | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G109 | golpe | email | phishing por e-mail | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G110 | golpe | telegram | falso emprego/tarefa paga | não | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| G111 | golpe | whatsapp | falso emprego/tarefa paga | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G112 | golpe | telegram | taxa para liberar saque/prêmio | não | atencao | Pede um Pix ou uma transferência. |
| G113 | golpe | telegram | taxa para liberar saque/prêmio | não | perigo | Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você rece… |
| G114 | golpe | telegram | falso airdrop ou "conecte sua carteira" | não | perigo | Pede para "conectar" ou "validar" a carteira, um golpe comum para roubar permissões. |
| G115 | golpe | outro | falso investimento/cripto | sim | perigo | Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso. |
| G116 | golpe | whatsapp | falso investimento/cripto | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G117 | golpe | outro | falso investimento/cripto | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G118 | golpe | sms | falsa central do banco | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G119 | golpe | sms | falsa central do banco | sim | perigo | Manda você ligar ou falar com uma "central" da própria mensagem se não reconhecer uma comp… |
| G120 | golpe | whatsapp | falsa central do banco | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G121 | golpe | sms | falsa central do banco | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G122 | golpe | sms | falsa central do banco | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G123 | golpe | whatsapp | falso parente/"troquei de número" | sim | atencao | Cria urgência para você agir sem pensar. |
| G124 | golpe | whatsapp | falso parente/"troquei de número" | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G125 | golpe | whatsapp | falso parente/"troquei de número" | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G126 | golpe | outro | acesso remoto | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G127 | golpe | outro | acesso remoto | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G128 | golpe | outro | falso captcha | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L101 | legitima | whatsapp | aviso real de órgão público | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L102 | legitima | whatsapp | cobrança verdadeira | sim | atencao | Fala de pendência, bloqueio, fatura ou prazo e manda você clicar, pagar ou atualizar dados… |
| L103 | legitima | email | cobrança verdadeira | sim | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| L104 | legitima | whatsapp | cobrança verdadeira | sim | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| L105 | legitima | whatsapp | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L106 | legitima | sms | cobrança verdadeira | sim | atencao | Cria urgência para você agir sem pensar. |
| L107 | legitima | sms | cobrança verdadeira | sim | perigo | Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe. |
| L108 | legitima | email | cobrança verdadeira | sim | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| L109 | legitima | sms | cobrança verdadeira | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L110 | legitima | sms | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L111 | legitima | whatsapp | cobrança verdadeira | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L112 | legitima | whatsapp | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L113 | legitima | email | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L114 | legitima | sms | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L115 | legitima | sms | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L116 | legitima | whatsapp | cobrança verdadeira | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L117 | legitima | whatsapp | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L118 | legitima | whatsapp | cobrança verdadeira | sim | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L119 | legitima | email | cobrança verdadeira | sim | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| L120 | legitima | whatsapp | cobrança verdadeira | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L121 | legitima | whatsapp | cobrança verdadeira | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L122 | legitima | outro | promoção legítima com urgência | sim | atencao | Link fora da lista oficial: Hoteis.com |
| L123 | legitima | outro | promoção legítima com urgência | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L124 | legitima | outro | promoção legítima com urgência | não | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| L125 | legitima | outro | promoção legítima com urgência | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L126 | legitima | whatsapp | alerta real de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L127 | legitima | sms | alerta real de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L128 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L129 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L130 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L131 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L132 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L133 | legitima | outro | pedido de verificação de identidade pelo app oficial | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L134 | legitima | instagram | pedido de verificação de identidade pelo app oficial | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L135 | legitima | outro | promoção legítima com urgência | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
