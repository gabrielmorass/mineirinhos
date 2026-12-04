# Prompt do segundo conjunto cego

Usado depois das correções feitas a partir do primeiro conjunto, para uma medição honesta de novo. Mesmas regras do [primeiro prompt](prompt-gemini.md), com três mudanças: fontes diferentes das já usadas, mais transcrições literais e os links e remetentes preservados sempre que a fonte mostrar.

**Versão 2 do prompt.** A primeira tentativa com este prompt foi descartada sem medição (ver [README](README.md#segundo-conjunto-tentativa-1-descartada)): 39 das 90 fontes não existiam. Esta versão exige o modo Deep Research ligado, aceita entregar menos itens, proíbe página inicial como fonte e pede um trecho copiado da página (`trecho_da_fonte`) para a conferência automática.

````text
Você é um pesquisador de segurança montando um SEGUNDO conjunto de TESTE CEGO para avaliar um detector de golpes em português do Brasil. Use pesquisa na web (Deep Research): cada item precisa vir de uma página que você ABRIU nesta pesquisa. Qualidade e veracidade importam mais do que quantidade: 30 itens verificáveis valem mais que 90 duvidosos. Se não achar o suficiente, entregue menos e diga quantos faltaram.

## O que coletar
- Até 50 mensagens de GOLPE reais enviadas a pessoas no Brasil entre 2023 e 2026, em pelo menos 8 categorias (máximo de 8 por categoria): falsa central do banco, falso parente/"troquei de número", falso investimento/cripto, falso airdrop ou "conecte sua carteira", pedido de frase de recuperação, falsa entrega/taxa alfandegária, falsa Receita/gov.br/multa/CNH, falso emprego/tarefa paga, taxa para liberar saque/prêmio, acesso remoto, falso captcha, phishing por e-mail.
- Até 40 mensagens LEGÍTIMAS reais, das quais pelo menos 20 "parecem golpe": alerta real de compra suspeita, código de verificação, aviso de login novo, cobrança verdadeira, aviso real de órgão público, pedido de verificação de identidade pelo app oficial, promoção legítima com urgência.

## Prioridades desta coleta
1. TRANSCRIÇÕES LITERAIS: prefira fontes que mostram a mensagem palavra por palavra (prints transcritos, catálogos de fraude, alertas oficiais com o texto exato). Queremos pelo menos 25 golpes e 20 legítimas literais.
2. LINKS E REMETENTES: quando a fonte mostrar o link ou o endereço do remetente, mantenha (desarmado: "https://" vira "hxxps://", "." vira "[.]" e "@" vira "[@]"). Use [LINK] só quando a fonte confirmar que havia um link sem mostrá-lo.
3. FONTES NOVAS: NÃO use nenhuma destas URLs, já usadas no primeiro conjunto: 
- https://ajuda.cakto.com.br/pt-br/articles/175-recebi-o-e-mail-novo-acesso-a-sua-conta-o-que-fazer
- https://arenadodinheiro.com.br/noticias/como-verificar-airdrop-sem-cair-em-golpe/
- https://blog.agibank.com.br/golpe-mao-fantasma/
- https://blog.appmax.com.br/mensagem-automatica-para-cliente/
- https://blog.pagbank.com.br/o-que-e-engenharia-social
- https://blog.reclameaqui.com.br/e-mails-falsos-usam-o-nome-do-reclame-aqui-para-roubar-dados/
- https://blog.reclameaqui.com.br/golpe-da-mao-fantasma/
- https://bpmoney.com.br/economia/urubu-do-pix-entenda-novo-golpe-que-promete-dinheiro-facil-e-rapido/
- https://brasilbitcoin.com.br/blog/golpes-criptomoedas-2026/
- https://canaltech.com.br/seguranca/novo-golpe-no-instagram-promete-heranca-milionaria-saiba-como-se-proteger/
- https://capitaldigital.com.br/gov-br-orienta-56-milhoes-de-usuarios-a-cadastrar-e-mail-para-recuperar-conta-em-caso-de-perda-ou-roubo-do-celular/
- https://catalogodefraudes.rnp.br/frauds/16242
- https://catalogodefraudes.rnp.br/frauds/16452
- https://catalogodefraudes.rnp.br/frauds/16714
- https://catalogodefraudes.rnp.br/frauds/16727
- https://catalogodefraudes.rnp.br/frauds/16741
- https://catalogodefraudes.rnp.br/frauds/16827
- https://catalogodefraudes.rnp.br/frauds/16983
- https://catalogodefraudes.rnp.br/frauds/17060
- https://exame.com/carreira/do-tema-ao-autor-como-encontrar-conteudos-da-exame-no-exame/
- https://faq.whatsapp.com/479314433984258/?locale=pt_BR
- https://feito.itau.com.br/whatsapp-itau-novas-possibilidades-futuro-com-ia/
- https://ficaligeiro.com.br/artigos/golpe-das-tarefas-renda-extra
- https://ficaligeiro.com.br/artigos/golpe-whatsapp-numero-novo
- https://g1.globo.com/fato-ou-fake/noticia/2025/06/07/e-fake-video-que-mostra-pedro-moreira-salles-do-itau-recomendando-link-suspeito-trata-se-de-golpe.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2025/06/10/e-fake-anuncio-que-imita-o-g1-e-divulga-feirao-limpa-nome-da-serasa-com-99percent-de-desconto-trata-se-de-golpe.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2025/08/18/e-fake-mensagem-de-whatsapp-que-se-passa-pelos-correios-e-cobra-taxa-para-liberar-encomenda-trata-se-de-golpe.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2025/09/24/e-fake-golpe-da-taxa-da-encomenda-manda-mensagem-se-passando-por-correios-loggi-e-jadlog.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2025/11/29/e-fake-mensagem-de-whatsapp-que-cobra-pagamento-de-divida-ativa-com-a-uniao-trata-se-de-golpe.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2026/04/01/e-fake-alerta-de-whatsapp-da-receita-federal-que-cobra-divida-de-cpf-e-ameaca-bloquear-pix-e-conta-bancaria-trata-se-de-golpe.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2026/06/02/e-fake-video-alegando-que-caixa-tem-paga-indenizacao-de-ate-r-15-mil-para-cpfs-com-finais-de-0-a-9.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2026/06/17/e-fake-mensagem-que-imita-visual-do-ifood-e-oferece-link-de-raspadinha-da-copa-do-mundo-trata-se-de-golpe.ghtml
- https://g1.globo.com/fato-ou-fake/noticia/2026/11/05/e-fake-mensagem-sobre-auxilio-reconstrucao-2026-golpe-voltou-a-circular.ghtml
- https://g1.globo.com/politica/eleicoes/2024/noticia/2024/09/03/justica-eleitoral-faz-alertas-para-golpes-com-e-mails-falsos-sobre-convocacao-de-mesarios-para-as-eleicoes.ghtml
- https://g1.globo.com/politica/noticia/2024/04/26/veja-seis-golpes-aplicados-por-celular-e-como-evita-los-segundo-federacao-de-bancos.ghtml
- https://g1.globo.com/rs/rio-grande-do-sul/noticia/2024/03/03/falsa-call-center-golpistas-burlam-identificador-de-chamadas-e-se-passam-por-bancos-no-rs-saiba-como-se-proteger.ghtml
- https://g1.globo.com/se/sergipe/noticia/2026/07/09/investidores-de-sergipe-denunciam-golpe-em-plataforma-de-criptomoedas.ghtml
- https://g1.globo.com/sp/sao-jose-do-rio-preto-aracatuba/noticia/2026/07/19/golpe-com-falso-e-mail-de-plataforma-de-vendas-faz-garcom-perder-videogame-anunciado-por-r-25-mil.ghtml
- https://g1.globo.com/tecnologia/noticia/2023/05/31/ir-receita-alerta-para-golpe-com-e-mail-falso-do-governo-sobre-erro-na-declaracao.ghtml
- https://g1.globo.com/tecnologia/noticia/2024/11/22/golpe-da-cnh-como-se-proteger-de-mensagens-falsas-sobre-suspensao-da-carteira-de-motorista.ghtml
- https://g1.globo.com/tecnologia/noticia/2025/05/02/os-golpes-virtuais-que-mais-fazem-os-brasileiros-perder-dinheiro.ghtml
- https://gauchazh.clicrbs.com.br/seguranca/noticia/2026/05/voce-e-humano-entenda-como-criminosos-usam-captchas-falsos-em-golpes-digitais-cmpfkfpg600ml01gzw6hcoudh.html
- https://joaocoelho.adv.br/whatsapp-clonado-pedindo-pix/
- https://kriptobr.com/golpes-com-criptomoedas-como-identificar-e-evitar/
- https://kriptobr.com/golpes-de-phishing-em-cripto/
- https://learn.microsoft.com/pt-br/answers/questions/4582514/n-o-estou-conseguindo-criar-uma-conta-no-outlook
- https://livecoins.com.br/falha-em-novo-recurso-do-telegram-permite-roubo-de-carteiras-de-criptomoedas-alerta-kaspersky/
- https://livecoins.com.br/golpes-criam-grupos-falsos-da-binance-brasil-captando-por-sms-e-instagram/
- https://m.youtube.com/watch?v=TFskajvNp9g
- https://meususdigital.saude.gov.br/publico/perfil/fale-com
- https://ndmais.com.br/cidadania/governo-envia-22-milhoes-de-mensagens-pelo-whatsapp/
- https://pt.wikinews.org/wiki/Variantes_do_ClickFix_se_passam_pelo_reCaptcha,_Cloudflare,_erro_do_Microsoft_Edge_e_outros?dpl_id=95515
- https://support.apple.com/pt-br/102195
- https://support.google.com/accounts/answer/17137073?hl=PT
- https://support.google.com/accounts/thread/147382211/recebi-um-c%C3%B3digo-de-verifica%C3%A7%C3%A3o-do-google-mas-n%C3%A3o-fui-eu-que-pedi?hl=pt-BR
- https://support.google.com/accounts/thread/313483623/c%C3%B3digo-de-verifica%C3%A7%C3%A3o-do-google-g-288826-n%C3%A3o-compartilhe?hl=pt-br
- https://support.google.com/mail/thread/351196029/mensagens-de-c%C3%B3digo-de-verifica%C3%A7%C3%A3o-que-n%C3%A3o-solicitei-em-spam?hl=pt-br
- https://support.google.com/voice/answer/9177797?hl=pt-BR
- https://support.metamask.com/pt-br/stay-safe/safety-in-web3/what-are-metamasks-official-support-channels/
- https://support.microsoft.com/pt-br/accounts-billing/security/what-happens-if-there-s-an-unusual-sign-in-to-your-account
- https://tecnoblog.net/noticias/bradesco-usa-whatsapp-para-avisar-transacoes-suspeitas-do-cartao-de-credito/
- https://tecnoblog.net/noticias/golpe-dos-correios-ja-mostra-nome-completo-cpf-e-endereco-real-da-vitima/
- https://tmc.com.br/brasil/detran-sp-whatsapp-atendimento/
- https://viajanamilha.com.br/promocoes
- https://vivo.com.br/para-voce/ajuda/duvidas/fraude/mensagens-texto
- https://www.amplimed.com.br/blog/mensagem-de-confirmacao-de-consulta/
- https://www.binance.com/pt-BR/square/post/378118819637051
- https://www.gov.br/receitafederal/pt-br/assuntos/noticias/2026/novembro/comunicado-2013-regularizacao-do-envio-de-mensagens-pela-caixa-postal
- https://www.kaspersky.com.br/blog/ledger-vulnerability-phishing-scheme/24172/
- https://www.melhorescartoes.com.br/so-hoje-clube-azul-65-desconto-nov26.html
- https://www.melhoresdestinos.com.br/milhas/azul-fidelidade-esfera-bf-nov26
- https://www.melhoresdestinos.com.br/promocao/mega-promo-latam-passagens-aereas
- https://www.reclameaqui.com.br/anydesk/fui-cobrado-indevidamente-por-renovacao-de-anydesk-que-recusei_fQx6tEeaWP3r8lN9/
- https://www.reclameaqui.com.br/binance-brasil/na-binance-com-autorizacao_RIO5lbjRxZnYXLG6/
- https://www.reclameaqui.com.br/binance-brasil/recebi-e-mail-da-binance-sobre-conta-pix-que-nao-criei_CA9aIXRCJ3261pPn/
- https://www.reclameaqui.com.br/binance-brasil/sms-acesso_ER3ZJR9tRvBOBnUX/
- https://www.reclameaqui.com.br/binance-brasil/tiraram-meu-bitcoin-da-binance-sem-autorizacao-apos_gpX4BhJVkMUPfC2m/
- https://www.reclameaqui.com.br/bradesco/fraude-no-pix-transferencia-nao-autorizada-de-r-3-992-00-da-conta-bradesco_NVd2ktEp_Ewgq_G2/
- https://www.reclameaqui.com.br/empresa/banco-daycoval/conteudos/golpe-do-whatsapp-novo-numero-velho-golpe-como-se-proteger_2r8_vAJhhRghS-h9/
- https://www.reclameaqui.com.br/empresa/recarregue/lista-reclamacoes/
- https://www.reclameaqui.com.br/empresa/tarefa/
- https://www.reclameaqui.com.br/instagram/grupos-de-investimentos-os-no-whatsapp-envolvendo-o-nome-da-binance_XfwZYVjLWip2AfK2/
- https://www.reclameaqui.com.br/inter/tentativa-de-via-whatsapp-utilizando-o-nome-do-banco-inter_OiZxuiIqbpdESBj4/
- https://www.reclameaqui.com.br/mercado-bitcoin/em-investimento-de-bitcoin-via-telegram-com-promessa-de-retorno-e-bloqueio-de-acesso_1MzjTwtOHC5lTeu_
- https://www.reclameaqui.com.br/mercado-bitcoin/fui-enganada-puro-golpeeeeeeeeeeeeeee_33smz-JMPZX6m7Po/
- https://www.reclameaqui.com.br/mercado-pago/conta-suspensa-no-mercado-pago-e-mercado-livre-apos-suspeita-de-golpe-e-co_oZl-7tjWdvT1qqql/
- https://www.reclameaqui.com.br/next-me/minha-conta-do-banco-next-foi-bloqueada-e-nao-desbloquearam-apos-o-prazo_GwuDkQ4kkqv94Nev/
- https://www.reclameaqui.com.br/nubank/recebendo-mensagem-de-codigo-de-verificacao-para-chave-pix_liQiDUVc1zb9mOG3/
- https://www.reclameaqui.com.br/santander/compra-suspeita-aprovada-sem-confirmacao-e-recusa-de-ressarcimento_n41_On3v-MFbuC6s/
- https://www.reclameaqui.com.br/telegram/vitima-de_iYDJo8w9UJxQprDQ/
- https://www.serasa.com.br/limpa-nome-online/blog/saiba-o-que-fazer-ao-receber-uma-cobranca-indevida/
- https://www.thinksafer.com.br/artigos/golpe-do-whatsapp-na-empresa
- https://www.uol.com.br/tilt/noticias/redacao/2026/12/03/ia-aposenta-fila-de-madrugada-e-ja-marca-consulta-no-sus-em-6-estados.ghtm
- https://www.youtube.com/shorts/r8YeblHYmFE

## Regras que você NÃO pode quebrar
1. NUNCA invente uma mensagem nem uma URL. Só inclua o que encontrou numa página aberta nesta pesquisa, com a URL exata dessa página. Não monte URLs de memória.
2. A fonte é a página ESPECÍFICA onde a mensagem aparece (matéria, alerta, post, catálogo). Nunca a página inicial de um site, nem o índice de uma central de ajuda.
3. Em "trecho_da_fonte", copie da página, sem mudar nada, uma frase de pelo menos 8 palavras: a própria mensagem ou a frase que a apresenta. Ela será procurada automaticamente na página; item cujo trecho não estiver lá é descartado.
4. "literal": true só para transcrição palavra por palavra (com erros, emojis e pontuação originais); senão "literal": false.
5. Dados pessoais de VÍTIMAS viram [NOME], [CPF], [TELEFONE]. Dados do GOLPISTA ficam, desarmados.
6. No máximo 4 itens da mesma URL. Sem duplicatas.
7. Não use mensagens sobre "Lina", "Banco Azul", "Mineirinhos" ou "É oficial?".
8. Não classifique o risco nem explique como detectar. Só colete.

## Formato
Um único bloco de código com JSONL, um objeto por linha, com os campos:
{"id":"G101","tipo":"golpe","canal":"sms","categoria":"…","marca_imitada":"…","remetente":"","texto":"…","literal":true,"fonte":"https://…","fonte_titulo":"…","data_fonte":"2025-03","trecho_da_fonte":"…"}
- ids G101–G150 para golpes e L101–L140 para legítimas; canal: sms, whatsapp, email, instagram, telegram ou outro; em e-mail, o assunto na primeira linha como "Assunto: …"; quebras de linha como \n.

Depois do bloco: quantos literais e parafraseados por tipo, categorias não cobertas e itens com dúvida de autenticidade.
````
