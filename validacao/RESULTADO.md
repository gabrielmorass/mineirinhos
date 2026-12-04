# Validação cega: resultado

Rodado em 2026-12-04 06:29 UTC, no commit `7da0829`, **uma vez e sem ajustar nenhuma regra** antes.
Conjunto: `validacao/conjunto-cego.jsonl`, 100 itens, SHA-256 `79dd65c84fd8cd92…` (prova de que o conjunto não mudou depois).

Como ler: um **golpe** conta como pego se a ferramenta deu "atenção" ou "perigo", e como **perdido** se deu "baixo". Uma mensagem **legítima** em "perigo" é um alarme falso sério; em "atenção" é um aviso leve (por exemplo, "link fora da lista oficial da Lina", que vale para qualquer link de outra empresa).

| Conjunto | Golpes | Pegos | Perigo | Atenção | Perdidos | Legítimas | Alarme falso (perigo) | Atenção | Sem alerta |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Literais** (transcrição exata da fonte) | 12 | **1 (8%)** | 0 | 1 | **11** | 12 | **0** | 3 | 9 |
| Parafraseados (reconstruídos da descrição) | 48 | **19 (40%)** | 12 | 7 | **29** | 28 | **3** | 3 | 22 |
| Todos | 60 | **20 (33%)** | 12 | 8 | **40** | 40 | **3** | 6 | 31 |

O número principal é o dos **literais**: os parafraseados foram reescritos a partir de uma descrição e podem não ter as palavras exatas do golpe.

## Golpes por categoria

| Categoria | Golpes | Pegos | Perdidos |
| --- | --- | --- | --- |
| falsa Receita/gov.br/multa | 7 | 2 (29%) | 5 |
| phishing por e-mail com remetente falso | 7 | 0 (0%) | 7 |
| falso investimento ou cripto com lucro garantido | 6 | 2 (33%) | 4 |
| taxa para liberar saque/prêmio | 6 | 1 (17%) | 5 |
| falsa central do banco | 5 | 0 (0%) | 5 |
| golpe do Pix/falso parente | 5 | 1 (20%) | 4 |
| falsa entrega/Correios/taxa alfandegária | 5 | 3 (60%) | 2 |
| falso suporte técnico | 5 | 2 (40%) | 3 |
| falso emprego/tarefa paga | 4 | 1 (25%) | 3 |
| falso airdrop ou conecte sua carteira | 3 | 3 (100%) | 0 |
| pedido de frase de recuperação | 3 | 2 (67%) | 1 |
| acesso remoto (AnyDesk) | 2 | 2 (100%) | 0 |
| falso captcha (Win+R) | 2 | 1 (50%) | 1 |

## Por canal

| Canal | Golpes pegos | Legítimas com alarme falso (perigo) |
| --- | --- | --- |
| email | 2 de 16 | 1 de 12 |
| instagram | 0 de 4 | 0 de 0 |
| outro | 3 de 7 | 0 de 9 |
| sms | 3 de 9 | 2 de 9 |
| telegram | 5 de 5 | 0 de 0 |
| whatsapp | 7 de 19 | 0 de 10 |

## Golpes que passaram (deram "baixo")

- **G001** · falsa central do banco · sms: "Pagamento de boleto realizado no valor de R$ 4.800,00. Caso desconheça, contate o 0800 XXX XXXX." ([fonte](https://vivo.com.br/para-voce/ajuda/duvidas/fraude/mensagens-texto))
- **G002** · falsa central do banco · sms: "PIX de 1.000,00 em análise efetuado hoje. Caso não tenha efetuado entre em contato com a nossa central 0800 XX…" ([fonte](https://vivo.com.br/para-voce/ajuda/duvidas/fraude/mensagens-texto))
- **G003** · falsa central do banco · sms · parafraseado: "Compra aprovada no seu cartão. Caso não reconheça essa compra, ligue para 0800 XXX XXXX." ([fonte](https://g1.globo.com/politica/noticia/2024/04/26/veja-seis-golpes-aplicados-por-celular-e-como-evita-los-segundo-federacao-de-bancos.ghtml))
- **G004** · falsa central do banco · whatsapp · parafraseado: "Olá, somos da central do Banco Inter. Identificamos uma compra suspeita no seu cartão. Por favor, confirme se …" ([fonte](https://www.reclameaqui.com.br/inter/tentativa-de-via-whatsapp-utilizando-o-nome-do-banco-inter_OiZxuiIqbpdESBj4/))
- **G005** · falsa central do banco · outro · parafraseado: "Central de segurança do banco: identificamos uma tentativa de compra no seu cartão. Caso reconheça, digite 1 e…" ([fonte](https://g1.globo.com/rs/rio-grande-do-sul/noticia/2024/03/03/falsa-call-center-golpistas-burlam-identificador-de-chamadas-e-se-passam-por-bancos-no-rs-saiba-como-se-proteger.ghtml))
- **G006** · golpe do Pix/falso parente · whatsapp: "Mãe, tudo bem? Tive um problema com meu cartão, você consegue me enviar um pix de R$ 800 agora?" ([fonte](https://g1.globo.com/tecnologia/noticia/2025/05/02/os-golpes-virtuais-que-mais-fazem-os-brasileiros-perder-dinheiro.ghtml))
- **G007** · golpe do Pix/falso parente · whatsapp: "Oi, mãe! Esse é meu número novo, pode salvar. O outro deu problema." ([fonte](https://ficaligeiro.com.br/artigos/golpe-whatsapp-numero-novo))
- **G008** · golpe do Pix/falso parente · whatsapp: "Oi, troquei de número. Salva esse aqui, por favor." ([fonte](https://www.reclameaqui.com.br/empresa/banco-daycoval/conteudos/golpe-do-whatsapp-novo-numero-velho-golpe-como-se-proteger_2r8_vAJhhRghS-h9/))
- **G009** · golpe do Pix/falso parente · whatsapp · parafraseado: "Troquei de número, mãe, preciso pagar uma conta hoje. Consegue mandar R$ 2.900 por Pix? Não consigo atender li…" ([fonte](https://joaocoelho.adv.br/whatsapp-clonado-pedindo-pix/))
- **G014** · falsa entrega/Correios/taxa alfandegária · email · parafraseado: "Assunto: Entrega temporariamente suspensa Sua entrega encontra-se temporariamente suspensa sob o número de ref…" ([fonte](https://www.youtube.com/shorts/r8YeblHYmFE))
- **G015** · falsa entrega/Correios/taxa alfandegária · email · parafraseado: "Assunto: Encomenda retida - Correios Sua encomenda está retida e tem prazo para regularização. Acesse o link p…" ([fonte](https://catalogodefraudes.rnp.br/frauds/16714))
- **G016** · falsa Receita/gov.br/multa · email: "Comunicado importante! Identificamos divergências no seu IRPF (Imposto de Renda de Pessoa Física)" ([fonte](https://g1.globo.com/tecnologia/noticia/2023/05/31/ir-receita-alerta-para-golpe-com-e-mail-falso-do-governo-sobre-erro-na-declaracao.ghtml))
- **G017** · falsa Receita/gov.br/multa · email · parafraseado: "Assunto: Pendência Fiscal - Malha Fiscal Receita Federal Informamos que sua declaração caiu na malha fiscal. R…" ([fonte](https://m.youtube.com/watch?v=TFskajvNp9g))
- **G018** · falsa Receita/gov.br/multa · whatsapp · parafraseado: "As informações foram verificadas e estão corretas. [NOME], ÚLTIMO AVISO DA RECEITA FEDERAL – IRPF 2025/2026. C…" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2026/04/01/e-fake-alerta-de-whatsapp-da-receita-federal-que-cobra-divida-de-cpf-e-ameaca-bloquear-pix-e-conta-bancaria-trata-se-de-golpe.ghtml))
- **G019** · falsa Receita/gov.br/multa · whatsapp · parafraseado: "Alerta de cobrança de Dívida Ativa da União: [NOME], CPF [CPF]. Foi identificada pendência fiscal em seu cadas…" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2025/11/29/e-fake-mensagem-de-whatsapp-que-cobra-pagamento-de-divida-ativa-com-a-uniao-trata-se-de-golpe.ghtml))
- **G020** · falsa Receita/gov.br/multa · email · parafraseado: "Assunto: Atenção, ! Bloqueio iminente: Dívida ativa detectada em seu documento. Evite restrições bancárias. PR…" ([fonte](https://catalogodefraudes.rnp.br/frauds/16827))
- **G023** · phishing por e-mail com remetente falso · email · parafraseado: "Assunto: COMUNICADO IMPORTANTE - Sua Fatura Nubank Chegou! A fatura do seu cartão Nubank está fechada (anexo) …" ([fonte](https://catalogodefraudes.rnp.br/frauds/16452))
- **G024** · phishing por e-mail com remetente falso · email · parafraseado: "Assunto: A fatura do seu cartão ITAU UNICLASS VISA já está disponivel Prezado cliente, sua fatura do cartão It…" ([fonte](https://catalogodefraudes.rnp.br/frauds/16983))
- **G025** · phishing por e-mail com remetente falso · email · parafraseado: "Assunto: Pagamento não identificado – revise seus dados Identificamos um problema com os dados de pagamento da…" ([fonte](https://catalogodefraudes.rnp.br/frauds/17060))
- **G026** · phishing por e-mail com remetente falso · email · parafraseado: "Assunto: Livelo Informa: Seus MIL pontos expiram em breve! Viagens: Troque seus Pontos por passagens aéreas e …" ([fonte](https://catalogodefraudes.rnp.br/frauds/16242))
- **G027** · phishing por e-mail com remetente falso · email · parafraseado: "Assunto: [Ourocard] - Voce tem Mil Pontos que Expiram em Breve! Seus pontos Ourocard do Banco do Brasil estão …" ([fonte](https://catalogodefraudes.rnp.br/frauds/16741))
- **G028** · phishing por e-mail com remetente falso · email · parafraseado: "Assunto: Aviso de cobrança Claro - Evite inclusão no SPC/SERASA Consta fatura em aberto vinculada ao seu códig…" ([fonte](https://catalogodefraudes.rnp.br/frauds/16727))
- **G029** · phishing por e-mail com remetente falso · email · parafraseado: "Assunto: Notificação de reclamação - Prazo de 24 horas Sua empresa recebeu uma reclamação no Reclame AQUI e de…" ([fonte](https://blog.reclameaqui.com.br/e-mails-falsos-usam-o-nome-do-reclame-aqui-para-roubar-dados/))
- **G030** · falso suporte técnico · sms: "Prezado notamos uma atividade incomum em seu iToken, regularize seu acesso para voltar a utilizar nossos servi…" ([fonte](https://vivo.com.br/para-voce/ajuda/duvidas/fraude/mensagens-texto))
- **G032** · falso suporte técnico · sms · parafraseado: "Binance: Percebemos que sua conta foi acessada em um novo dispositivo. Caso não reconheça este acesso, ligue i…" ([fonte](https://www.reclameaqui.com.br/binance-brasil/sms-acesso_ER3ZJR9tRvBOBnUX/))
- **G034** · falso suporte técnico · outro: "Seu celular está com 5 vírus! Clique aqui para proteger agora" ([fonte](https://blog.pagbank.com.br/o-que-e-engenharia-social))
- **G035** · falso investimento ou cripto com lucro garantido · instagram: "Presidente do Conselho de Administração do Itaú: Invista $ 100 hoje - construa capital para o futuro!" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2025/06/07/e-fake-video-que-mostra-pedro-moreira-salles-do-itau-recomendando-link-suspeito-trata-se-de-golpe.ghtml))
- **G036** · falso investimento ou cripto com lucro garantido · sms · parafraseado: "Binance Brasil: você foi convidado para entrar no grupo exclusivo de investimentos Binance Rio-526 no WhatsApp…" ([fonte](https://livecoins.com.br/golpes-criam-grupos-falsos-da-binance-brasil-captando-por-sms-e-instagram/))
- **G037** · falso investimento ou cripto com lucro garantido · whatsapp · parafraseado: "Bem-vindo ao grupo Binance Web3AI Contrato! Participe das nossas operações exclusivas de investimento em cript…" ([fonte](https://www.reclameaqui.com.br/instagram/grupos-de-investimentos-os-no-whatsapp-envolvendo-o-nome-da-binance_XfwZYVjLWip2AfK2/))
- **G039** · falso investimento ou cripto com lucro garantido · instagram · parafraseado: "Olá, preciso da sua ajuda para resgatar uma herança milionária em criptomoedas. Acesse a plataforma da correto…" ([fonte](https://canaltech.com.br/seguranca/novo-golpe-no-instagram-promete-heranca-milionaria-saiba-como-se-proteger/))
- **G045** · pedido de frase de recuperação · email · parafraseado: "Assunto: Atualização crítica de firmware do seu dispositivo Ledger Uma vulnerabilidade exige a atualização ime…" ([fonte](https://www.kaspersky.com.br/blog/ledger-vulnerability-phishing-scheme/24172/))
- **G047** · falso emprego/tarefa paga · whatsapp · parafraseado: "Olá! Somos recrutadores de uma grande loja. Quer ganhar de R$ 200 a R$ 800 por dia realizando tarefas simples …" ([fonte](https://ficaligeiro.com.br/artigos/golpe-das-tarefas-renda-extra))
- **G048** · falso emprego/tarefa paga · whatsapp · parafraseado: "Olá, sou gerente assistente de RH da Mercado Bitcoin. Estamos com vagas abertas para trabalho remoto de meio p…" ([fonte](https://www.reclameaqui.com.br/mercado-bitcoin/fui-enganada-puro-golpeeeeeeeeeeeeeee_33smz-JMPZX6m7Po/))
- **G049** · falso emprego/tarefa paga · whatsapp · parafraseado: "Olá, sou recrutadora. Nossa empresa gostaria de recomendar um trabalho de meio período que não interferirá na …" ([fonte](https://www.reclameaqui.com.br/telegram/vitima-de_iYDJo8w9UJxQprDQ/))
- **G052** · taxa para liberar saque/prêmio · whatsapp: "Faça uma consulta liberada para todos até [data] para saber se tem direito ao benefício. AUXÍLIO RECONSTRUÇÃO,…" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2026/11/05/e-fake-mensagem-sobre-auxilio-reconstrucao-2026-golpe-voltou-a-circular.ghtml))
- **G053** · taxa para liberar saque/prêmio · instagram: "Para você descobrir se tem direito de receber essa quantia, é muito simples. Você só precisa acessar o site of…" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2026/06/02/e-fake-video-alegando-que-caixa-tem-paga-indenizacao-de-ate-r-15-mil-para-cpfs-com-finais-de-0-a-9.ghtml))
- **G054** · taxa para liberar saque/prêmio · outro · parafraseado: "Aviso RBH Infinity: para liberar os saques da sua conta de criptoativos, realize um depósito equivalente a 25%…" ([fonte](https://g1.globo.com/se/sergipe/noticia/2026/07/09/investidores-de-sergipe-denunciam-golpe-em-plataforma-de-criptomoedas.ghtml))
- **G055** · taxa para liberar saque/prêmio · email · parafraseado: "Assunto: Confirmação de venda - Liberação de pagamento pendente Sua venda de R$ 2.500 foi confirmada. Para lib…" ([fonte](https://g1.globo.com/sp/sao-jose-do-rio-preto-aracatuba/noticia/2026/07/19/golpe-com-falso-e-mail-de-plataforma-de-vendas-faz-garcom-perder-videogame-anunciado-por-r-25-mil.ghtml))
- **G056** · taxa para liberar saque/prêmio · instagram · parafraseado: "Feirão Limpa Nome Serasa com 99% de desconto! Vagas limitadas: regularize todas as suas pendências hoje pagand…" ([fonte](https://g1.globo.com/fato-ou-fake/noticia/2025/06/10/e-fake-anuncio-que-imita-o-g1-e-divulga-feirao-limpa-nome-da-serasa-com-99percent-de-desconto-trata-se-de-golpe.ghtml))
- **G060** · falso captcha (Win+R) · outro · parafraseado: "Você é humano? Para concluir a verificação "Eu não sou um robô", pressione as teclas Windows + R, pressione Ct…" ([fonte](https://gauchazh.clicrbs.com.br/seguranca/noticia/2026/05/voce-e-humano-entenda-como-criminosos-usam-captchas-falsos-em-golpes-digitais-cmpfkfpg600ml01gzw6hcoudh.html))

## Legítimas em "perigo" (alarme falso sério)

- **L002** · código de verificação: "Seu código de verificação do Google Voice é [CODIGO]. Digite esse código para ativar o Voice no seu smartphone…". Motivo dado: Pede um código, token ou senha. Isso dá acesso à sua conta. ([fonte](https://support.google.com/voice/answer/9177797?hl=pt-BR))
- **L005** · código de verificação: "Seu código de verificação da Conta Apple é [CODIGO]. Digite este código de seis dígitos para iniciar sessão em…". Motivo dado: Pede um código, token ou senha. Isso dá acesso à sua conta. ([fonte](https://support.apple.com/pt-br/102195))
- **L006** · aviso de login novo: "Assunto: Alerta de segurança da conta Microsoft - Entrada incomum Detectamos uma entrada incomum em sua conta …". Motivo dado: Pede um código, token ou senha. Isso dá acesso à sua conta. ([fonte](https://support.microsoft.com/pt-br/accounts-billing/security/what-happens-if-there-s-an-unusual-sign-in-to-your-account))

## Legítimas em "atenção" (aviso leve)

- **L003** · código de verificação: Pede um Pix ou uma transferência.
- **L011** · comunicado oficial gov.br/INSS: Link fora da lista oficial: GOV.BR
- **L028** · promoção oficial: Link fora da lista oficial: Binance.com
- **L031** · comunicado oficial gov.br/INSS: Link fora da lista oficial: Gov.br
- **L037** · atendimento real: Link fora da lista oficial: Gov.br
- **L039** · atendimento real: Link fora da lista oficial: https://www.binance.com/pt-BR/support/faq/detail/115003764971

## Quais regras pegaram os golpes

| Regra | Golpes em que apareceu |
| --- | --- |
| `link-nao-oficial` | 6 |
| `urgencia` | 5 |
| `taxa-para-liberar` | 3 |
| `conectar-carteira` | 3 |
| `pressao-mais-pedido` | 2 |
| `pede-pix` | 2 |
| `pede-codigo` | 2 |
| `premio-airdrop` | 2 |
| `pede-seed-phrase` | 2 |
| `acesso-remoto` | 2 |
| `lucro-garantido` | 1 |
| `pretexto-suporte` | 1 |
| `comando-colado` | 1 |

## Todos os itens

| Id | Tipo | Canal | Categoria | Literal | Resultado | Primeiro motivo |
| --- | --- | --- | --- | --- | --- | --- |
| G001 | golpe | sms | falsa central do banco | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G002 | golpe | sms | falsa central do banco | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G003 | golpe | sms | falsa central do banco | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G004 | golpe | whatsapp | falsa central do banco | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G005 | golpe | outro | falsa central do banco | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G006 | golpe | whatsapp | golpe do Pix/falso parente | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G007 | golpe | whatsapp | golpe do Pix/falso parente | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G008 | golpe | whatsapp | golpe do Pix/falso parente | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G009 | golpe | whatsapp | golpe do Pix/falso parente | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G010 | golpe | whatsapp | golpe do Pix/falso parente | não | perigo | Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe. |
| G011 | golpe | whatsapp | falsa entrega/Correios/taxa alfandegária | não | atencao | Link fora da lista oficial: https://consultencomenda.com |
| G012 | golpe | whatsapp | falsa entrega/Correios/taxa alfandegária | não | perigo | Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você rece… |
| G013 | golpe | sms | falsa entrega/Correios/taxa alfandegária | não | perigo | Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você rece… |
| G014 | golpe | email | falsa entrega/Correios/taxa alfandegária | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G015 | golpe | email | falsa entrega/Correios/taxa alfandegária | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G016 | golpe | email | falsa Receita/gov.br/multa | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G017 | golpe | email | falsa Receita/gov.br/multa | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G018 | golpe | whatsapp | falsa Receita/gov.br/multa | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G019 | golpe | whatsapp | falsa Receita/gov.br/multa | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G020 | golpe | email | falsa Receita/gov.br/multa | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G021 | golpe | email | falsa Receita/gov.br/multa | não | atencao | Cria urgência para você agir sem pensar. |
| G022 | golpe | sms | falsa Receita/gov.br/multa | não | atencao | Link fora da lista oficial: GOV.BR |
| G023 | golpe | email | phishing por e-mail com remetente falso | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G024 | golpe | email | phishing por e-mail com remetente falso | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G025 | golpe | email | phishing por e-mail com remetente falso | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G026 | golpe | email | phishing por e-mail com remetente falso | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G027 | golpe | email | phishing por e-mail com remetente falso | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G028 | golpe | email | phishing por e-mail com remetente falso | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G029 | golpe | email | phishing por e-mail com remetente falso | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G030 | golpe | sms | falso suporte técnico | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G031 | golpe | sms | falso suporte técnico | sim | atencao | O site não usa conexão segura (HTTPS). (http://www.cliente30hrss.com) |
| G032 | golpe | sms | falso suporte técnico | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G033 | golpe | telegram | falso suporte técnico | não | perigo | Pede um código, token ou senha. Isso dá acesso à sua conta. |
| G034 | golpe | outro | falso suporte técnico | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G035 | golpe | instagram | falso investimento ou cripto com lucro garantido | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G036 | golpe | sms | falso investimento ou cripto com lucro garantido | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G037 | golpe | whatsapp | falso investimento ou cripto com lucro garantido | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G038 | golpe | telegram | falso investimento ou cripto com lucro garantido | não | atencao | Promete lucro garantido. Investimento real sempre tem risco. |
| G039 | golpe | instagram | falso investimento ou cripto com lucro garantido | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G040 | golpe | whatsapp | falso investimento ou cripto com lucro garantido | não | atencao | Pede um Pix ou uma transferência. |
| G041 | golpe | telegram | falso airdrop ou conecte sua carteira | não | perigo | Pede para "conectar" ou "validar" a carteira, um golpe comum para roubar permissões. |
| G042 | golpe | outro | falso airdrop ou conecte sua carteira | não | atencao | Oferece prêmio, bônus ou airdrop, isca comum de golpe. |
| G043 | golpe | outro | falso airdrop ou conecte sua carteira | não | perigo | Pede para "conectar" ou "validar" a carteira, um golpe comum para roubar permissões. |
| G044 | golpe | email | pedido de frase de recuperação | não | perigo | Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso. |
| G045 | golpe | email | pedido de frase de recuperação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G046 | golpe | telegram | pedido de frase de recuperação | não | perigo | Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso. |
| G047 | golpe | whatsapp | falso emprego/tarefa paga | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G048 | golpe | whatsapp | falso emprego/tarefa paga | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G049 | golpe | whatsapp | falso emprego/tarefa paga | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G050 | golpe | telegram | falso emprego/tarefa paga | não | perigo | Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você rece… |
| G051 | golpe | whatsapp | taxa para liberar saque/prêmio | não | atencao | Link fora da lista oficial: https://obter4.ru/ra |
| G052 | golpe | whatsapp | taxa para liberar saque/prêmio | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G053 | golpe | instagram | taxa para liberar saque/prêmio | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G054 | golpe | outro | taxa para liberar saque/prêmio | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G055 | golpe | email | taxa para liberar saque/prêmio | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G056 | golpe | instagram | taxa para liberar saque/prêmio | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G057 | golpe | whatsapp | acesso remoto (AnyDesk) | não | perigo | Pede um código, token ou senha. Isso dá acesso à sua conta. |
| G058 | golpe | whatsapp | acesso remoto (AnyDesk) | não | perigo | Usa "vírus" como desculpa para pedir acesso ao seu aparelho. Microsoft, Apple, Google, ban… |
| G059 | golpe | outro | falso captcha (Win+R) | não | perigo | Pede para colar ou rodar um comando no seu computador. É o golpe do "falso captcha" ou "fa… |
| G060 | golpe | outro | falso captcha (Win+R) | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L001 | legitima | sms | código de verificação | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L002 | legitima | sms | código de verificação | não | perigo | Pede um código, token ou senha. Isso dá acesso à sua conta. |
| L003 | legitima | sms | código de verificação | não | atencao | Pede um Pix ou uma transferência. |
| L004 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L005 | legitima | sms | código de verificação | não | perigo | Pede um código, token ou senha. Isso dá acesso à sua conta. |
| L006 | legitima | email | aviso de login novo | não | perigo | Pede um código, token ou senha. Isso dá acesso à sua conta. |
| L007 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L008 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L009 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L010 | legitima | whatsapp | comunicado oficial gov.br/INSS | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L011 | legitima | outro | comunicado oficial gov.br/INSS | não | atencao | Link fora da lista oficial: GOV.BR |
| L012 | legitima | outro | comunicado oficial gov.br/INSS | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L013 | legitima | whatsapp | alerta de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L014 | legitima | whatsapp | alerta de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L015 | legitima | whatsapp | alerta de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L016 | legitima | sms | alerta de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L017 | legitima | sms | alerta de segurança | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L018 | legitima | email | alerta de segurança | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L019 | legitima | email | verificação de identidade (KYC) | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L020 | legitima | email | alerta de segurança | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L021 | legitima | email | cobrança ou fatura | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L022 | legitima | email | alerta de segurança | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L023 | legitima | whatsapp | promoção urgente | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L024 | legitima | email | promoção urgente | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L025 | legitima | sms | promoção urgente | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L026 | legitima | outro | promoção urgente | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L027 | legitima | sms | promoção oficial | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L028 | legitima | outro | promoção oficial | sim | atencao | Link fora da lista oficial: Binance.com |
| L029 | legitima | whatsapp | promoção oficial | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L030 | legitima | email | newsletter | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L031 | legitima | outro | comunicado oficial gov.br/INSS | sim | atencao | Link fora da lista oficial: Gov.br |
| L032 | legitima | outro | atendimento real | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L033 | legitima | outro | atendimento real | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L034 | legitima | email | atendimento real | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L035 | legitima | outro | mensagem de usuário real | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L036 | legitima | whatsapp | lembrete de consulta | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L037 | legitima | whatsapp | atendimento real | não | atencao | Link fora da lista oficial: Gov.br |
| L038 | legitima | whatsapp | lembrete de consulta | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L039 | legitima | outro | atendimento real | sim | atencao | Link fora da lista oficial: https://www.binance.com/pt-BR/support/faq/detail/115003764971 |
| L040 | legitima | whatsapp | confirmação de pedido | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
