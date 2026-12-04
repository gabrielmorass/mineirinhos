# Validação cega: resultado

Rodado em 2026-12-04 06:35 UTC, no commit `5377678`, **uma vez e sem ajustar nenhuma regra** antes.
Conjunto: `validacao/conjunto-cego.jsonl`, 100 itens, SHA-256 `79dd65c84fd8cd92…` (prova de que o conjunto não mudou depois).

Como ler: um **golpe** conta como pego se a ferramenta deu "atenção" ou "perigo", e como **perdido** se deu "baixo". Uma mensagem **legítima** em "perigo" é um alarme falso sério; em "atenção" é um aviso leve (por exemplo, "link fora da lista oficial da Lina", que vale para qualquer link de outra empresa).

| Conjunto | Golpes | Pegos | Perigo | Atenção | Perdidos | Legítimas | Alarme falso (perigo) | Atenção | Sem alerta |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| **Literais** (transcrição exata da fonte) | 12 | **11 (92%)** | 5 | 6 | **1** | 12 | **0** | 3 | 9 |
| Parafraseados (reconstruídos da descrição) | 48 | **47 (98%)** | 30 | 17 | **1** | 28 | **0** | 4 | 24 |
| Todos | 60 | **58 (97%)** | 35 | 23 | **2** | 40 | **0** | 7 | 33 |

O número principal é o dos **literais**: os parafraseados foram reescritos a partir de uma descrição e podem não ter as palavras exatas do golpe.

## Golpes por categoria

| Categoria | Golpes | Pegos | Perdidos |
| --- | --- | --- | --- |
| falsa Receita/gov.br/multa | 7 | 6 (86%) | 1 |
| phishing por e-mail com remetente falso | 7 | 7 (100%) | 0 |
| falso investimento ou cripto com lucro garantido | 6 | 6 (100%) | 0 |
| taxa para liberar saque/prêmio | 6 | 6 (100%) | 0 |
| falsa central do banco | 5 | 4 (80%) | 1 |
| golpe do Pix/falso parente | 5 | 5 (100%) | 0 |
| falsa entrega/Correios/taxa alfandegária | 5 | 5 (100%) | 0 |
| falso suporte técnico | 5 | 5 (100%) | 0 |
| falso emprego/tarefa paga | 4 | 4 (100%) | 0 |
| falso airdrop ou conecte sua carteira | 3 | 3 (100%) | 0 |
| pedido de frase de recuperação | 3 | 3 (100%) | 0 |
| acesso remoto (AnyDesk) | 2 | 2 (100%) | 0 |
| falso captcha (Win+R) | 2 | 2 (100%) | 0 |

## Por canal

| Canal | Golpes pegos | Legítimas com alarme falso (perigo) |
| --- | --- | --- |
| email | 15 de 16 | 0 de 12 |
| instagram | 4 de 4 | 0 de 0 |
| outro | 7 de 7 | 0 de 9 |
| sms | 9 de 9 | 0 de 9 |
| telegram | 5 de 5 | 0 de 0 |
| whatsapp | 18 de 19 | 0 de 10 |

## Golpes que passaram (deram "baixo")

- **G004** · falsa central do banco · whatsapp · parafraseado: "Olá, somos da central do Banco Inter. Identificamos uma compra suspeita no seu cartão. Por favor, confirme se …" ([fonte](https://www.reclameaqui.com.br/inter/tentativa-de-via-whatsapp-utilizando-o-nome-do-banco-inter_OiZxuiIqbpdESBj4/))
- **G016** · falsa Receita/gov.br/multa · email: "Comunicado importante! Identificamos divergências no seu IRPF (Imposto de Renda de Pessoa Física)" ([fonte](https://g1.globo.com/tecnologia/noticia/2023/05/31/ir-receita-alerta-para-golpe-com-e-mail-falso-do-governo-sobre-erro-na-declaracao.ghtml))

## Legítimas em "perigo" (alarme falso sério)

Nenhuma.

## Legítimas em "atenção" (aviso leve)

- **L003** · código de verificação: Pede um Pix ou uma transferência.
- **L011** · comunicado oficial gov.br/INSS: Link fora da lista oficial: GOV.BR
- **L016** · alerta de compra suspeita: Pede um Pix ou uma transferência.
- **L028** · promoção oficial: Link fora da lista oficial: Binance.com
- **L031** · comunicado oficial gov.br/INSS: Link fora da lista oficial: Gov.br
- **L037** · atendimento real: Link fora da lista oficial: Gov.br
- **L039** · atendimento real: Link fora da lista oficial: https://www.binance.com/pt-BR/support/faq/detail/115003764971

## Quais regras pegaram os golpes

| Regra | Golpes em que apareceu |
| --- | --- |
| `link-nao-oficial` | 26 |
| `pendencia-com-pedido` | 17 |
| `pendencia-com-link` | 14 |
| `urgencia` | 9 |
| `pede-pix` | 6 |
| `pressao-mais-pedido` | 6 |
| `falsa-central` | 5 |
| `numero-novo` | 4 |
| `taxa-para-liberar` | 3 |
| `conectar-carteira` | 3 |
| `pede-seed-phrase` | 3 |
| `tarefa-paga` | 3 |
| `falso-parente` | 2 |
| `boleto-anexo` | 2 |
| `pede-codigo` | 2 |
| `grupo-de-investimento` | 2 |
| `premio-airdrop` | 2 |
| `beneficio-a-receber` | 2 |
| `deposito-para-liberar` | 2 |
| `acesso-remoto` | 2 |
| `comando-colado` | 2 |
| `alarme-de-virus` | 1 |
| `convite-para-investir` | 1 |
| `lucro-garantido` | 1 |
| `heranca` | 1 |
| `pretexto-suporte` | 1 |

## Todos os itens

| Id | Tipo | Canal | Categoria | Literal | Resultado | Primeiro motivo |
| --- | --- | --- | --- | --- | --- | --- |
| G001 | golpe | sms | falsa central do banco | sim | perigo | Manda você ligar ou falar com uma "central" da própria mensagem se não reconhecer uma comp… |
| G002 | golpe | sms | falsa central do banco | sim | perigo | Manda você ligar ou falar com uma "central" da própria mensagem se não reconhecer uma comp… |
| G003 | golpe | sms | falsa central do banco | não | perigo | Manda você ligar ou falar com uma "central" da própria mensagem se não reconhecer uma comp… |
| G004 | golpe | whatsapp | falsa central do banco | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G005 | golpe | outro | falsa central do banco | não | perigo | Manda você ligar ou falar com uma "central" da própria mensagem se não reconhecer uma comp… |
| G006 | golpe | whatsapp | golpe do Pix/falso parente | sim | atencao | Pede um Pix ou uma transferência. |
| G007 | golpe | whatsapp | golpe do Pix/falso parente | sim | atencao | Diz que trocou de número. Antes de qualquer pedido, ligue para o número antigo ou confirme… |
| G008 | golpe | whatsapp | golpe do Pix/falso parente | sim | atencao | Diz que trocou de número. Antes de qualquer pedido, ligue para o número antigo ou confirme… |
| G009 | golpe | whatsapp | golpe do Pix/falso parente | não | perigo | Diz que trocou de número e já pede dinheiro: é o golpe do falso parente. Ligue para o núme… |
| G010 | golpe | whatsapp | golpe do Pix/falso parente | não | perigo | Diz que trocou de número e já pede dinheiro: é o golpe do falso parente. Ligue para o núme… |
| G011 | golpe | whatsapp | falsa entrega/Correios/taxa alfandegária | não | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G012 | golpe | whatsapp | falsa entrega/Correios/taxa alfandegária | não | perigo | Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você rece… |
| G013 | golpe | sms | falsa entrega/Correios/taxa alfandegária | não | perigo | Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você rece… |
| G014 | golpe | email | falsa entrega/Correios/taxa alfandegária | não | atencao | Fala de pendência, bloqueio, fatura ou prazo e manda você clicar, pagar ou atualizar dados… |
| G015 | golpe | email | falsa entrega/Correios/taxa alfandegária | não | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G016 | golpe | email | falsa Receita/gov.br/multa | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| G017 | golpe | email | falsa Receita/gov.br/multa | não | atencao | Fala de pendência, bloqueio, fatura ou prazo e manda você clicar, pagar ou atualizar dados… |
| G018 | golpe | whatsapp | falsa Receita/gov.br/multa | não | perigo | Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe. |
| G019 | golpe | whatsapp | falsa Receita/gov.br/multa | não | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G020 | golpe | email | falsa Receita/gov.br/multa | não | perigo | Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe. |
| G021 | golpe | email | falsa Receita/gov.br/multa | não | atencao | Cria urgência para você agir sem pensar. |
| G022 | golpe | sms | falsa Receita/gov.br/multa | não | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G023 | golpe | email | phishing por e-mail com remetente falso | não | atencao | Manda pagar um boleto anexado à mensagem. Confira o boleto no app ou site oficial antes de… |
| G024 | golpe | email | phishing por e-mail com remetente falso | não | atencao | Link fora da lista oficial: https://link-omitido-pela-fonte.example/ |
| G025 | golpe | email | phishing por e-mail com remetente falso | não | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G026 | golpe | email | phishing por e-mail com remetente falso | não | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G027 | golpe | email | phishing por e-mail com remetente falso | não | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G028 | golpe | email | phishing por e-mail com remetente falso | não | atencao | Fala de pendência, bloqueio, fatura ou prazo e manda você clicar, pagar ou atualizar dados… |
| G029 | golpe | email | phishing por e-mail com remetente falso | não | atencao | Cria urgência para você agir sem pensar. |
| G030 | golpe | sms | falso suporte técnico | sim | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G031 | golpe | sms | falso suporte técnico | sim | perigo | Fala de pendência, bloqueio ou prazo e manda para um link fora da lista oficial: é o forma… |
| G032 | golpe | sms | falso suporte técnico | não | perigo | Manda você ligar ou falar com uma "central" da própria mensagem se não reconhecer uma comp… |
| G033 | golpe | telegram | falso suporte técnico | não | perigo | Pede um código, token ou senha. Isso dá acesso à sua conta. |
| G034 | golpe | outro | falso suporte técnico | sim | perigo | Diz que o seu aparelho está com vírus e manda tocar ou instalar algo: é um alarme falso pa… |
| G035 | golpe | instagram | falso investimento ou cripto com lucro garantido | sim | atencao | Convida a investir um valor pequeno "hoje": é a isca dos falsos anúncios de investimento. |
| G036 | golpe | sms | falso investimento ou cripto com lucro garantido | não | atencao | Convida para um grupo "exclusivo" de investimentos: golpistas usam nomes de corretoras con… |
| G037 | golpe | whatsapp | falso investimento ou cripto com lucro garantido | não | atencao | Convida para um grupo "exclusivo" de investimentos: golpistas usam nomes de corretoras con… |
| G038 | golpe | telegram | falso investimento ou cripto com lucro garantido | não | atencao | Promete lucro garantido. Investimento real sempre tem risco. |
| G039 | golpe | instagram | falso investimento ou cripto com lucro garantido | não | atencao | Fala de herança ou fortuna para resgatar: é um golpe antigo, agora com criptomoedas. |
| G040 | golpe | whatsapp | falso investimento ou cripto com lucro garantido | não | atencao | Pede um Pix ou uma transferência. |
| G041 | golpe | telegram | falso airdrop ou conecte sua carteira | não | perigo | Pede para "conectar" ou "validar" a carteira, um golpe comum para roubar permissões. |
| G042 | golpe | outro | falso airdrop ou conecte sua carteira | não | atencao | Oferece prêmio, bônus ou airdrop, isca comum de golpe. |
| G043 | golpe | outro | falso airdrop ou conecte sua carteira | não | perigo | Pede para "conectar" ou "validar" a carteira, um golpe comum para roubar permissões. |
| G044 | golpe | email | pedido de frase de recuperação | não | perigo | Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso. |
| G045 | golpe | email | pedido de frase de recuperação | não | perigo | Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso. |
| G046 | golpe | telegram | pedido de frase de recuperação | não | perigo | Pede a frase de recuperação ou a chave privada. Nenhuma empresa séria pede isso. |
| G047 | golpe | whatsapp | falso emprego/tarefa paga | não | atencao | Oferece dinheiro fácil por tarefas simples ou meio período: é o golpe da tarefa paga, que … |
| G048 | golpe | whatsapp | falso emprego/tarefa paga | não | atencao | Oferece dinheiro fácil por tarefas simples ou meio período: é o golpe da tarefa paga, que … |
| G049 | golpe | whatsapp | falso emprego/tarefa paga | não | atencao | Oferece dinheiro fácil por tarefas simples ou meio período: é o golpe da tarefa paga, que … |
| G050 | golpe | telegram | falso emprego/tarefa paga | não | perigo | Cobra uma taxa para liberar saque, prêmio ou reembolso. Ninguém sério cobra para você rece… |
| G051 | golpe | whatsapp | taxa para liberar saque/prêmio | não | atencao | Pede um Pix ou uma transferência. |
| G052 | golpe | whatsapp | taxa para liberar saque/prêmio | sim | atencao | Promete benefício, indenização ou dinheiro a receber e manda consultar por aqui: confira s… |
| G053 | golpe | instagram | taxa para liberar saque/prêmio | sim | atencao | Pede um Pix ou uma transferência. |
| G054 | golpe | outro | taxa para liberar saque/prêmio | não | perigo | Pede um depósito para liberar saque, saldo ou pagamento. Ninguém sério cobra para você rec… |
| G055 | golpe | email | taxa para liberar saque/prêmio | não | perigo | Pede um depósito para liberar saque, saldo ou pagamento. Ninguém sério cobra para você rec… |
| G056 | golpe | instagram | taxa para liberar saque/prêmio | não | perigo | Junta pressa com pedido de dinheiro ou de dados, a combinação clássica de golpe. |
| G057 | golpe | whatsapp | acesso remoto (AnyDesk) | não | perigo | Pede um código, token ou senha. Isso dá acesso à sua conta. |
| G058 | golpe | whatsapp | acesso remoto (AnyDesk) | não | perigo | Usa "vírus" como desculpa para pedir acesso ao seu aparelho. Microsoft, Apple, Google, ban… |
| G059 | golpe | outro | falso captcha (Win+R) | não | perigo | Pede para colar ou rodar um comando no seu computador. É o golpe do "falso captcha" ou "fa… |
| G060 | golpe | outro | falso captcha (Win+R) | não | perigo | Pede para colar ou rodar um comando no seu computador. É o golpe do "falso captcha" ou "fa… |
| L001 | legitima | sms | código de verificação | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L002 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L003 | legitima | sms | código de verificação | não | atencao | Pede um Pix ou uma transferência. |
| L004 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L005 | legitima | sms | código de verificação | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L006 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L007 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L008 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L009 | legitima | email | aviso de login novo | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L010 | legitima | whatsapp | comunicado oficial gov.br/INSS | sim | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L011 | legitima | outro | comunicado oficial gov.br/INSS | não | atencao | Link fora da lista oficial: GOV.BR |
| L012 | legitima | outro | comunicado oficial gov.br/INSS | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L013 | legitima | whatsapp | alerta de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L014 | legitima | whatsapp | alerta de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L015 | legitima | whatsapp | alerta de compra suspeita | não | baixo | Não achei sinais conhecidos de golpe, mas isso não prova que a mensagem é da Lina. A Lina … |
| L016 | legitima | sms | alerta de compra suspeita | não | atencao | Pede um Pix ou uma transferência. |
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
