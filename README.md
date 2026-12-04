# Mineirinhos · É oficial?

Solução do time **Mineirinhos** para o desafio 10 do Hacklab Glina 2026, **"Não caia no golpe nem deixe invadir"**.

> A criptografia diz o que é oficial; as heurísticas ajudam a desconfiar do resto; a Lina explica o que você está prestes a assinar.

Golpistas se passam pela sua empresa: site parecido, perfil falso, carteira trocada, e-mail com o nome dela. Com o **É oficial?**, a própria empresa diz no que confiar: cria e **assina** a configuração dela (sites, perfis, carteiras e golpes já denunciados) e repassa para a equipe e os clientes por um link ou pelo próprio site. A partir daí, a extensão confere tudo contra essa configuração: avisa no site falso, no e-mail do Gmail, na mensagem colada e, antes de qualquer assinatura na carteira, a Lina explica em português o que vai sair, para quem e com que risco. A resposta sobre o que é oficial vem de uma **assinatura digital**, não de um palpite; para o resto, as heurísticas ajudam a desconfiar.

Em paralelo, montamos o laboratório de segurança, inclusive um sistema que grava comunicados numa cadeia de teste, e encontramos, provamos e corrigimos 11 falhas, com testes que provam que cada porta fechou.

## Links

| | |
| --- | --- |
| Página pública "Isto é oficial?" (sem login, sem instalar nada) | https://gabrielmorass.github.io/mineirinhos/ |
| Dapp de demonstração (a extensão barrando golpes na carteira) | https://gabrielmorass.github.io/mineirinhos/dapp-demo.html |
| Caixa de e-mail de demonstração (golpes e e-mails comuns; com a extensão, os golpes ganham aviso) | https://gabrielmorass.github.io/mineirinhos/caixa-de-entrada.html |
| Banco Azul, empresa fictícia: site oficial, que publica a configuração assinada | https://bancoazul-demo.github.io/ |
| Site **falso** que imita o Banco Azul ("0" no lugar do "o"), para ver a faixa de aviso | https://banc0azul-demo.github.io/ |
| Vídeo pitch (3 min) | _a publicar_ |
| Repositório | https://github.com/gabrielmorass/mineirinhos |

Todos os dados são **fictícios**: os domínios `.example` são reservados (RFC 2606), as carteiras são de teste e nada é enviado para uma rede real.

## Como testar em 2 minutos

1. Abra a [página pública](https://gabrielmorass.github.io/mineirinhos/). Em **Isto é oficial?**, aba **Exemplo pronto: Lina** (a empresa fictícia da demonstração), clique em **Site oficial** (verde) e em **Site imitando** (vermelho, com o motivo).
2. Clique em **Falso assessor**: a mensagem inteira é analisada, com os motivos em português. Depois, em **E-mail com remetente falsificado**: a página lê o DMARC do "Mostrar original" e mostra que o remetente foi falsificado.
3. Na seção **Antes de assinar**, clique em **Aprovação ilimitada** e depois em **Depósito de 50 USDC na Lina**: a Lina explica cada pedido de assinatura.
4. Com a extensão instalada (baixe o `.zip` na seção **Instale a extensão** da página), abra a [dapp de demonstração](https://gabrielmorass.github.io/mineirinhos/dapp-demo.html) e peça "Resgatar bônus": a Lina aparece **antes** da carteira.
5. **Como uma empresa usa:** na seção **A sua parte: diga no que confiar**, clique em **Preencher com um exemplo** e em **Assinar a configuração**. A página gera o **link para a equipe** e a impressão digital da chave. Baixe também a **chave da empresa**: com ela, as próximas atualizações saem com a mesma impressão digital. Abra o link numa janela anônima, como um colega: ele vê a empresa, os itens oficiais e a mesma impressão digital, aceita, e passa a conferir tudo contra a configuração do "Banco Azul". Clique também em **Ver o que acontece se alguém adulterar**: a assinatura quebra e a ferramenta se recusa a confirmar. Detalhes em [Como uma empresa adota](#como-uma-empresa-adota).
6. Laboratório: o [cartório](lab/cartorio/README.md) mostra o sistema que grava na cadeia "escrevendo a mentira" e a correção; o [relatório](lab/RELATORIO.md) tem as 11 falhas com prova e correção. No [CI](https://github.com/gabrielmorass/mineirinhos/actions), o job `laboratorio` mostra os testes falhando no original e passando no corrigido.

## O que entregamos

| Pedido do desafio | Onde está | Situação |
| --- | --- | --- |
| Protocolo de verificação do investidor | [docs/protocolo-investidor.md](docs/protocolo-investidor.md) | Pronto |
| Resposta da empresa nos primeiros 30 minutos | [docs/resposta-30-minutos.md](docs/resposta-30-minutos.md) | Pronto |
| 5 mensagens falsas classificadas | [docs/mensagens-falsas.md](docs/mensagens-falsas.md) | Pronto |
| Revisão do sistema vulnerável, sem código | [lab/revisao-inicial.md](lab/revisao-inicial.md) | Pronto |
| Serviço que diz "oficial" ou "não reconhecido" contra um registro assinado | Extensão e página pública | Pronto |
| Laboratório: pelo menos 3 falhas demonstradas, corrigidas e testadas | [lab/RELATORIO.md](lab/RELATORIO.md) | 11 falhas (5 críticas, 6 altas) em dois sistemas, com testes no CI |
| Decodificação de transações, risco (baixo, atenção, perigo) e resumo da Lina | [extension/src/core/wallet/](extension/src/core/wallet/) | Pronto |
| Interceptar a assinatura antes de a carteira abrir | [extension/src/inpage.ts](extension/src/inpage.ts) | Pronto, com teste no Chrome |
| Casos legítimos e maliciosos, com taxa de falsos positivos | [Testes e métricas](#testes-e-métricas) | Pronto |

Nível avançado do enunciado:

| Pedido | Situação |
| --- | --- |
| Simulação da transação (saldo e permissões antes e depois) | **Feito** para as funções conhecidas (`approve`, `transfer`, `setApprovalForAll`, envio de ETH, `Permit`), com leituras reais pela carteira e aviso quando a transação falharia |
| Assinatura verificável dos comunicados oficiais | **Feito em parte:** os comunicados entram no registro assinado (código e resumo oficiais), e o cartório grava o hash de cada PDF numa cadeia assinada que qualquer um confere. Não publicamos numa rede de teste pública |
| Testes automatizados das heurísticas e contra falsos positivos | **Feito** (seção [Testes e métricas](#testes-e-métricas)) |
| Defesas de base: limite de requisições, validação de entrada, segredos fora do código, senhas e sessões | **Feito** nos dois sistemas do laboratório |
| Teste de sobrecarga (negação de serviço) e monitoramento com alerta de incidente | **Feito no cartório** ([lab/carga](lab/carga/README.md)): serviço de pé sob ataque, registro de tentativas suspeitas e alerta por webhook (Discord/Slack). Medido numa máquina só, não contra ataque distribuído |
| Todas as falhas do sistema corrigidas | **Não:** 11 corrigidas; as restantes estão mapeadas na [revisão inicial](lab/revisao-inicial.md) |

## Como funciona

1. **Registro assinado (a única fonte de "oficial").** A empresa lista domínios, carteiras, perfis e códigos de comunicado num registro assinado com Ed25519 e o publica junto com a página. A chave pública vai embutida na extensão e na página. Nem um servidor invadido consegue forjar um "oficial". Se a assinatura falhar ou o registro estiver vencido, a resposta é "não consigo confirmar", nunca um selo.
2. **Heurísticas (desconfiar do resto).** Só analisam o que **não** está no registro: domínio parecido (`lina-dem0`), domínio oficial embutido (`lina-demo.example.app-seguro.com`), truque do `@` na URL, nome da Lina junto de uma isca (`suporte-lina.com`), perfil imitando, pedido de código ou de frase de recuperação, urgência junto com Pix, taxa para liberar saque, acesso remoto (AnyDesk), "envie e receba o dobro", comando para colar no computador (falso captcha) e mensagem que fala em nome da Lina mas manda para um link ou carteira de fora. **Jargão técnico como pretexto:** "suporte da Microsoft", "pentest", "auditoria TPRM", "KYC", "Banco Central" ou "carteira dessincronizada" junto de um pedido (acesso, chave, dinheiro, assinatura, comando) vira perigo, e a Lina explica por que aquele termo é desculpa. Jargão sem pedido não gera alerta. Elas graduam o risco, mas nunca dizem "oficial".
3. **E-mail.** Cole um endereço, um `Nome <endereço>` ou o e-mail inteiro. A extensão confere o domínio contra a Lina e contra marcas conhecidas, explicando a letra trocada (`googIe` usa um I maiúsculo no lugar do l). Também pega webmail gratuito fingindo ser empresa (`suporte.lina@gmail.com`), nome de exibição de uma marca com endereço de outra, e resposta indo para outro domínio. Se a pessoa colar o **"Mostrar original"** do Gmail, a página lê o **DMARC** do servidor que recebeu o e-mail e diz se o remetente foi falsificado. Domínio da Lina no remetente nunca vira "pode seguir", porque o campo "De" se falsifica.
4. **Faixa de aviso.** Ao abrir um site em perigo (que imita a Lina ou foi desativado), uma faixa vermelha aparece no topo da página, com o motivo e o botão **Sair daqui**. A pessoa nem precisa abrir o popup.
5. **Lina na carteira.** A extensão envolve o `window.ethereum`. Quando um site pede uma assinatura, a extensão decodifica o pedido (`approve`, `setApprovalForAll`, `Permit`/`Permit2`, `eth_sign`, entre outros), classifica o risco e mostra a explicação **antes de a carteira abrir**. Ela também pergunta à própria carteira como está a conta e mostra o **antes e depois** ("Quanto 0xebbe…47ab pode gastar do seu USDC: 0 → todo o seu USDC"). Se a simulação com `eth_call` indicar que a transação falharia, a Lina avisa antes de a pessoa pagar a taxa. "Cancelar" devolve ao site o erro padrão de recusa (4001).

Tudo roda no navegador da pessoa: o que ela cola ou assina não é enviado para servidor nenhum.

## Como reproduzir

Pré-requisitos: Node.js 24. Para o Juice Shop: Docker. Para a extensão e o teste de ponta a ponta: Google Chrome **137 ou mais novo** (é a versão que confere assinaturas Ed25519 sem flag; num Chrome mais antigo, rode o e2e com `E2E_ED25519_FLAG=1`).

### Extensão e página pública

```bash
cd extension
npm ci
npm run typecheck
npm test            # testes do registro, das heurísticas e da carteira
npm run build       # dist/ (extensão) e dist-web/ (página pública + dapp de demonstração)
npm run e2e         # Chrome de verdade com a extensão (32 conferências): Lina antes da carteira, faixa de aviso,
                    # configuração da empresa e link para a equipe, empresa adicionada pelo próprio site (HTTPS local,
                    # certificado gerado com openssl; sem openssl essa parte é pulada), Gmail e ataques à extensão
npm run validacao   # validação cega: mede validacao/conjunto-cego.jsonl uma vez (ou: -- outro.jsonl saida.md)
npm run validacao:fontes   # confere as fontes do conjunto: a página existe, não é a inicial, o trecho está nela (acessa a internet)
npm run acessibilidade     # contraste, nomes e teclado no Chrome real, temas claro e escuro (depois do build)
npm run cobertura          # testes com cobertura de código
npm run qualidade          # detecção, tempo de cada verificação, entradas hostis e fuzz
```

- **Extensão:** sem compilar, baixe o `.zip` na seção **Extensão** da [página pública](https://gabrielmorass.github.io/mineirinhos/#extensao) (gerado a cada publicação). Compilando: `chrome://extensions` → ative o **Modo do desenvolvedor** → **Carregar sem compactação** → `extension/dist`.
- **Página pública:** qualquer servidor estático na pasta `extension/dist-web` (por exemplo, `npx serve extension/dist-web`). Para ver a interceptação, abra `dapp-demo.html` com a extensão instalada.

### Laboratório

- **Cartório** (só Node, sem Docker): [lab/cartorio/README.md](lab/cartorio/README.md#como-rodar). Sobe a versão original e a corrigida, roda os mesmos testes nas duas e `node lab/cartorio/demo.mjs` mostra os ataques lado a lado.
- **Juice Shop:** [lab/RELATORIO.md](lab/RELATORIO.md#como-reproduzir). Sobe o original e a nossa versão corrigida, só em `127.0.0.1`, e roda os mesmos testes contra as duas. `node lab/demo.mjs` mostra os ataques lado a lado.

## Testes e métricas

Tudo roda no CI do GitHub a cada push. O **[relatório de qualidade](docs/QUALIDADE.md)** junta a bateria completa de 04/12/2026, a partir de uma instalação limpa:

| | |
| --- | --- |
| Testes | **306 de 306**; cobertura do núcleo (regras, assinatura, carteira, e-mail): **95% das linhas** |
| Chrome real com a extensão | **32 de 32** conferências; acessibilidade: **0 problemas** nos temas claro e escuro |
| Tempo de uma verificação | mediana **0,1 ms**, pior caso **1 ms** (233 entradas reais) |
| Robustez | 18 entradas hostis de até 200 KB e 3.000 mensagens aleatórias: **nenhuma trava nem erro**; pior caso 61 ms, e o tempo cresce em linha reta (1 MB em cerca de 0,35 s) |
| Segurança do repositório | gitleaks: **nenhum segredo**; npm audit: **0 vulnerabilidades** (a extensão não tem dependência em produção) |

Por camada:

| Camada | O que é testado | Resultado |
| --- | --- | --- |
| Registro assinado | Assinatura válida, adulteração, chave errada, registro vencido ou "do futuro", entrada revogada; registro publicado (mais novo vence, versão antiga recusada, cache não segura registro vencido) | Recusa todos os casos inválidos. É determinístico: se errar, é bug |
| Verificação + heurísticas | 70 casos: 28 legítimos e 42 maliciosos (links, e-mails, carteiras, perfis, códigos, mensagens, taxa para liberar saque, acesso remoto, "receba o dobro", jargão técnico como pretexto, falso captcha, remetente falsificado) | **0 falso positivo, 0 falso negativo** |
| **Validação cega** (100 mensagens reais coletadas por quem não viu as regras, [validacao/](validacao/)) | Uma medição, sem ajuste prévio | Literais: **1 de 12 golpes pegos (8%)**, 0 alarme falso sério em 12 legítimas. Todos: 20 de 60 golpes, 3 alarmes falsos em 40. Depois das correções feitas a partir dele (não é mais medição cega): 58 de 60 golpes e 0 alarme falso sério. |
| **Validação cega, segundo conjunto** (63 mensagens de fontes novas, conferidas automaticamente na página de origem) | Uma medição, depois das correções do primeiro, com as regras registradas antes | Literais: **6 de 11 golpes pegos (55%)**; 3 dos 5 perdidos são frases soltas de páginas educativas ("Compra suspeita. Clique para cancelar"). **5 alarmes falsos sérios em 25 legítimas**, todos modelos de cobrança com link ("sua fatura está em aberto, regularize em [link]"): para a camada genérica, cobrança de empresa desconhecida com link tem o mesmo formato do phishing. **Mantido de propósito:** cobrança com pendência e link de uma empresa que a pessoa não configurou continua em perigo ("antes prevenir"); a saída é a empresa publicar a configuração dela. Todos: 11 de 28 golpes ([RESULTADO-2.md](validacao/RESULTADO-2.md)). Depois de corrigir as duas falhas de verdade (não é mais medição cega): 8 de 11 golpes literais, sem nenhum alarme falso novo |
| Carteira (Lina) | 21 pedidos de assinatura: 9 legítimos e 12 maliciosos | **1 falso positivo (11%)**, aceito de propósito, e **0 falso negativo** |
| Configuração da empresa, link para a equipe e extensão | 35 testes: várias configurações ao mesmo tempo (Lina + empresas), carteira reconhecendo a carteira da empresa, quem pode gravar empresas, sufixo público e domínio de outra empresa recusados, formulário com erros em português, assinatura no navegador, adulteração, link que volta igual, link quebrado ou alterado no caminho, impressão digital, a chave da extensão recusando a configuração da página, exemplos gerados, artigo ("do Banco Azul") | Tudo passa |
| Interceptação, simulação e faixa de aviso | 14 testes da interceptação (inclusive a API antiga `send`/`sendAsync`) + 11 da simulação + 32 conferências num Chrome real (`npm run e2e`): configuração da empresa, chave da empresa reaproveitada, iframe vazio, colega abrindo o link, extensão usando a configuração, golpe denunciado, empresa adicionada pelo próprio site (HTTPS local), Gmail, a caixa de e-mail de demonstração, e um site tentando responder no lugar da extensão | Tudo passa |
| Acessibilidade | `npm run acessibilidade`: página (3 estados), importação, popup, tela da Lina (perigo e pedido comum), faixa e aviso do Gmail, nos temas claro e escuro | **0 problemas** de contraste (WCAG AA), nome acessível e foco visível. Na primeira rodada, todos os botões no tema escuro e as etiquetas verdes no claro estavam abaixo do mínimo, e a faixa vermelha não mostrava o foco: corrigidos |
| Interceptação com carteira real | MetaMask 13.59 na [dapp de teste oficial da MetaMask](https://metamask.github.io/test-dapp/), em 01/12/2026 | A Lina aparece **antes** da MetaMask: transação (atenção) e Permit (perigo). [Prints](#interceptação-com-a-metamask) |
| Laboratório · cartório | 17 testes contra o original e o corrigido | Original: **13 falham** (as falhas existem). Corrigido: **17 passam** |
| Sobrecarga e alerta (cartório) | Enxurrada de logins e pedidos de 8 MB, com um cliente legítimo medindo o serviço ([lab/carga](lab/carga/README.md)) | Corrigido: **100% atendido**, p95 até 17 ms; senhas testadas pelo atacante: **20.542/s → 7,5/s**; alertas de incidente entregues ao webhook |
| Laboratório · Juice Shop | 27 testes contra o original e o corrigido | Original: **18 falham**. Corrigido: **27 passam** |

**O falso positivo da carteira:** uma transferência para a carteira de um amigo recebe "atenção" ("confira o endereço"), porque o destino não está no registro. Preferimos esse aviso a deixar passar o golpe do "a Lina mudou de carteira".

**Um erro que os testes acharam e corrigimos:** na primeira versão, 2 das 5 mensagens falsas ficavam só em "atenção" (link encurtado e "mudamos de carteira"). Ao corrigir, os casos legítimos novos revelaram um falso positivo antigo: "urgente" sozinho, numa conversa comum, gerava alerta. Detalhes em [docs/mensagens-falsas.md](docs/mensagens-falsas.md#como-corrigimos-m2-e-m3).

**Golpes que ainda passavam (04/12):** testamos golpes fora dos casos e seis passavam, entre eles "seu saque está liberado, só falta pagar a taxa", com **"não encontrei sinais de golpe"**. Viraram casos de teste e regras novas. A varredura também achou 3 falsos positivos nas próprias regras novas ("comprei 2x a mesma camiseta…"), corrigidos antes de entrar. O mesmo processo valeu para os golpes com jargão técnico (falso pentest, falsa auditoria TPRM, falso Banco Central), em que a varredura achou e eliminou mais 2 falsos positivos, e para a verificação de e-mail, em que "ana.paula.lina@gmail.com" (uma pessoa chamada Lina) dava perigo até a regra exigir que o nome seja só a marca mais palavras institucionais. Detalhes em [docs/mensagens-falsas.md](docs/mensagens-falsas.md#golpes-que-ainda-passavam-04122026).

## Interceptação com a MetaMask

Teste manual com a MetaMask 13.59 (versão oficial) na dapp de teste da própria MetaMask. Em ambos os casos, a tela da Lina apareceu antes da carteira.

| Envio de transação para endereço desconhecido: **atenção** | Assinatura Permit (sem gás) para endereço desconhecido: **perigo** |
| --- | --- |
| ![Lina antes da MetaMask numa transação](docs/evidencias/metamask-transferencia-atencao.png) | ![Lina antes da MetaMask num Permit](docs/evidencias/metamask-permit-perigo.png) |

## Laboratório de segurança

A organização não fornece sistema: **o laboratório é montado pela equipe** (confirmado em 01/12/2026). O nosso tem duas partes, detalhadas em [lab/README.md](lab/README.md):

- **[Cartório](lab/cartorio/)**, escrito pelo time: o sistema que **publica comunicados oficiais e grava o hash numa cadeia de teste local**. É a parte central do enunciado ("basta fazer o sistema escrever a mentira").
- **OWASP Juice Shop v20.5.0**, aplicação de treino citada no guia do desafio, para login, painel, upload e banco de dados.

**Cartório** (escrito pelo time, falhas plantadas e corrigidas):

| # | Falha | Gravidade | O que um invasor consegue |
| --- | --- | --- | --- |
| C2 | Gravação na cadeia sem checar quem pede | Crítica | **Sem login, gravar na cadeia um comunicado "oficial" falso em nome do admin** |
| C1 | SQL injection no login | Crítica | Entrar como admin sem senha |
| C3 | Upload de qualquer arquivo e qualquer nome | Alta | Publicar HTML com script como "comunicado"; gravar fora da pasta com `../` |
| C4 | Login sem limite de tentativas | Alta | Força bruta sem freio |
| C5 | Painel sem controle de acesso | Alta | A atendente vê todos os usuários, com senha em texto puro |

**OWASP Juice Shop** (nossa cópia):

| # | Falha | Gravidade | O que um invasor consegue |
| --- | --- | --- | --- |
| 01 | [SQL injection no login](lab/falhas/01-login-sqli.md) | Crítica | Entrar como administrador sem senha |
| 02 | [SQL injection na busca](lab/falhas/02-busca-sqli.md) | Crítica | Ler e-mails e hashes de senha de todos, sem login |
| 03 | [Segredos no código](lab/falhas/03-segredos-no-codigo.md) | Crítica | Forjar sessão de admin e tomar a carteira do NFT oficial só lendo o código público |
| 04 | [Saldo da carteira sem validação](lab/falhas/04-saldo-sem-validacao.md) | Alta | Criar saldo do nada: uma recarga de 1 bilhão, sem pagar |
| 05 | [Limite de requisições](lab/falhas/05-limite-de-requisicoes.md) | Alta | Força bruta no login sem freio; limite da redefinição de senha furado com um cabeçalho falso |
| 06 | [Senhas em MD5 e hash no token](lab/falhas/06-senhas.md) | Alta | Ler o hash da senha e o segredo do 2FA dentro do token de sessão |

No cartório, a correção é o diff entre [`original/`](lab/cartorio/original/) e [`corrigido/`](lab/cartorio/corrigido/). No Juice Shop, cada correção é um patch pequeno em [lab/correcoes/](lab/correcoes/). Nos dois, o CI exige que os testes **falhem** no original e **passem** no corrigido. **Só testamos a nossa cópia local**, nunca sistemas da Glina ou de terceiros.

## Limitações

- **Sem modelo de NLP na segunda camada.** Analisamos o modelo do nosso projeto anterior e o descartamos: o dataset tinha 80% de repetições, e nenhum molde de frase aparecia nos dois rótulos, então o modelo decorava frases em vez de aprender golpes. Além disso, quase não cobria o domínio do desafio. A análise completa está em [nlp/README.md](nlp/README.md). A segunda camada é feita por heurísticas explicáveis e testadas.
- **Dados de demonstração.** O registro, as carteiras e os tokens são fictícios. Num uso real, a empresa publicaria o próprio registro assinado.
- **"Não reconhecido" não é "golpe comprovado".** Significa só que o item não está no registro. A extensão diz isso com essas palavras.
- **A interceptação é proteção de interface.** Ela roda dentro da página, como as extensões de segurança de carteira do mercado. Até 04/12 havia três caminhos para passar por fora da Lina, todos fechados com testes:
  - **a API antiga** (`send`, `sendAsync`) e **o método interno `_rpcRequest` da MetaMask**, por onde os outros passam: agora também passam pela Lina;
  - **o site responder "continuar" no lugar da extensão:** a página e a extensão conversavam por `window.postMessage`, que o site enxerga. Agora as duas metades da extensão trocam entre si, antes de qualquer código do site rodar, um elemento que nunca fica no documento, e falam só por ele. O teste no Chrome instala esse ataque numa página e confere que o site não vê nenhum pedido;
  - **iframe vazio:** o site criava um `about:blank`, pegava a carteira injetada lá dentro e pedia a assinatura por ela, sem a Lina (achado na revisão de segurança; o teste no Chrome falhava antes da correção). Agora a proteção roda também nesses iframes;
  - **o tempo limite:** se a extensão não responder em 1,5 s, o pedido não segue mais em silêncio: um aviso do próprio navegador pergunta à pessoa (a referência a esse aviso é guardada antes de o site carregar).

  O que continua fora do alcance: caminhos internos de **outras** carteiras (cobrimos os da MetaMask) e um site que rode código antes da extensão, o que o navegador não permite em páginas comuns. A carteira continua sendo a última palavra.
- **E-mail no Gmail.** Com a extensão, o e-mail aberto no Gmail é conferido sozinho: o remetente (nome e endereço), o texto e os endereços reais dos links, inclusive os escondidos atrás de "clique aqui". Só perigo vira aviso, em cima da mensagem, com o motivo (atenção apareceria em toda newsletter). Depende dos marcadores que o Gmail usa há anos no remetente e no corpo; se o Gmail mudar, o aviso simplesmente não aparece, sem quebrar nada. Outros webmails (Outlook, Yahoo) continuam pelo caminho de colar o e-mail. Sem o "Mostrar original", não há como provar o remetente: a ferramenta avisa e ensina o caminho; só vale o primeiro `Authentication-Results` (o do servidor que recebeu), e um DMARC "pass" nunca baixa o risco do conteúdo. A lista de marcas conhecidas é curta (Google, Microsoft, bancos, corretoras) e só detecta letra trocada ou marca junto de isca, não "uma letra de diferença" (`finance` está a uma letra de `binance`).
- **Chrome 137 ou mais novo.** A assinatura Ed25519 do registro só é conferida sem flag a partir dessa versão. Num navegador mais antigo, a página diz que o navegador está desatualizado e não mostra selo nenhum.
- **Permissão ampla.** Para proteger a carteira em qualquer site, a extensão precisa de acesso a todos os sites `http` e `https`. Nada sai da máquina: a análise é local.
- **Simulação limitada às funções conhecidas.** O antes e depois (saldo e permissões) vem de leituras reais feitas pela carteira da pessoa, e o depois é calculado para `approve`, `transfer`, `setApprovalForAll`, envio de ETH e `Permit`. Efeitos de contratos arbitrários não são rastreados. Como esses dados passam pela página, eles explicam, mas nunca baixam o risco. A Lina também pergunta à carteira se quem vai receber a permissão ou o dinheiro **já fez alguma transação**: carteira nova, sem histórico, é o padrão de golpe e sobe o risco. A idade exata de um contrato exigiria um serviço de indexação da rede, que não usamos.
- **Laboratório além do mínimo, mas não completo.** 11 falhas corrigidas em dois sistemas. A cadeia do cartório é local e simulada, não a Sepolia. Outras estão mapeadas na [revisão inicial](lab/revisao-inicial.md) e no relatório.
- **O registro é publicado como arquivo estático** (GitHub Pages), não por uma API própria. A extensão busca o publicado a cada 10 minutos e só o aceita se a assinatura conferir e se ele não for mais antigo que o atual. A empresa também lista nele os **golpes conhecidos em nome dela** (sites, carteiras e perfis falsos): eles viram perigo com "golpe denunciado pela empresa", e a lista é assinada, então ninguém inclui nem tira nada sem a chave. Uma configuração não consegue denunciar o domínio inteiro de outra empresa, e o oficial de outra configuração vence a denúncia.

## Dependências

- **Extensão e página:** nenhuma dependência em execução. Para desenvolver: TypeScript, esbuild e vitest (ver [extension/package.json](extension/package.json)).
- **Laboratório:** o cartório usa só Node.js 24 (`http`, `node:sqlite`, `crypto`). O Juice Shop usa Docker (v20.5.0, licença MIT, imagem fixada por digest). Os testes usam `node:test`.
- **Teste de ponta a ponta:** Google Chrome, controlado pelo protocolo de depuração do próprio Chrome, sem bibliotecas extras.

## Fontes

- [Guia do desafio 10 do Hacklab Glina](https://hacklabglina.com/) (revisão de 28/10/2026)
- [OWASP Juice Shop](https://owasp.org/projects/juice-shop), aplicação de treino usada no laboratório
- [EIP-1193](https://eips.ethereum.org/EIPS/eip-1193) (provedor de carteira), [EIP-6963](https://eips.ethereum.org/EIPS/eip-6963) (vários provedores), [EIP-2612](https://eips.ethereum.org/EIPS/eip-2612) (Permit) e [Permit2](https://github.com/Uniswap/permit2)
- [BIP-39](https://github.com/bitcoin/bips/blob/master/bip-0039.mediawiki) e [BIP-32](https://github.com/bitcoin/bips/blob/master/bip-0032.mediawiki), usados para provar a falha 03
- [RFC 8032](https://www.rfc-editor.org/rfc/rfc8032) (Ed25519) e [RFC 2606](https://www.rfc-editor.org/rfc/rfc2606) (domínios `.example`)

## Uso de IA

O edital pede que as ferramentas e as contribuições de IA sejam documentadas.

- **Ferramenta:** Claude Code (Anthropic), usado como assistente de programação no editor.
- **Gemini (Google):** coletou, em modo de pesquisa na web, o conjunto de mensagens reais da [validação cega](validacao/). O prompt está registrado em [validacao/prompt-gemini.md](validacao/prompt-gemini.md) e não menciona nenhuma regra do detector: quem coletou não viu as regras.
- **O que a IA fez:** escreveu a maior parte do código e dos testes, dos documentos (protocolo, roteiro de 30 minutos, mensagens classificadas, revisão e relatório do laboratório) e deste README. Também rodou as provas na nossa cópia local do laboratório.
- **O que o time fez:** definiu a proposta, as três camadas e as prioridades; escolheu montar o laboratório com o Juice Shop e um cartório próprio; aprovou cada etapa antes de ela ir para o repositório. _(Time: completar com quem revisou o quê.)_
- **Como controlamos o resultado:** toda regra tem teste. Cada falha do laboratório tem um teste que falha antes e passa depois. O CI roda tudo a cada push. O gitleaks confere se nenhum segredo entrou no repositório.

## Estrutura

| Pasta | O que tem |
| --- | --- |
| [extension/](extension/) | Extensão (Chrome, Manifest V3), página pública, dapp de demonstração e testes |
| [lab/](lab/) | Laboratório: cartório (original e corrigido), Juice Shop (revisão, falhas, correções), testes e relatório |
| [docs/](docs/) | Proposta, protocolo do investidor, resposta em 30 minutos e mensagens falsas |
| [validacao/](validacao/) | Validação cega: mensagens reais coletadas por quem não viu as regras, o prompt da coleta e o resultado |
| [nlp/](nlp/) | Análise do modelo de NLP antigo e por que ele foi descartado |
| [ROTEIRO.md](ROTEIRO.md) | Plano de trabalho, etapa por etapa |

## Como uma empresa adota

A Lina é uma empresa fictícia. Tudo o que é dela está num único arquivo, assinado; nada de "Lina" fica escrito no código que decide: o nome e o artigo ("a Lina", "o Banco Azul") vêm do registro, e as mensagens se adaptam a ele.

**Na demonstração (como está hoje):**
- itens oficiais em [extension/registry/registry.source.json](extension/registry/registry.source.json): domínios, carteiras, perfis, códigos de comunicado e o nome da empresa (o artigo é opcional; sem ele, "a");
- `npm run sign` assina com a chave privada (em `keys/`, **fora do git**) e gera `extension/static/registry.signed.json`, publicado junto com a página;
- a chave pública fica embutida na extensão ([src/core/publicKey.ts](extension/src/core/publicKey.ts)). Só quem tem a chave privada consegue produzir um registro que a extensão aceite.

**Uma empresa de verdade** faria o mesmo com a própria chave: gera o par (`npm run keygen`) e guarda a privada num cofre; lista o que é oficial; assina e publica o registro no próprio site. Para revogar um item, publica uma versão nova: a extensão nunca volta para uma versão mais antiga, e um registro vencido deixa de valer.

**Na página, sem instalar nada:**
0. **A chave da empresa:** na primeira assinatura, a página cria a chave e oferece o arquivo dela para a empresa guardar. Nas atualizações (por exemplo, para denunciar um golpe novo), a empresa carrega o mesmo arquivo: a impressão digital não muda e quem adicionou a empresa recebe a atualização sozinho. Se já existe uma configuração e a chave não foi carregada, a página avisa que assinar vai criar uma chave nova, e o que isso causa, antes de seguir. A chave privada não fica guardada no navegador (só na memória enquanto a página está aberta), porque o endereço da página é compartilhado com outras páginas do mesmo usuário no GitHub Pages.
1. **A empresa diz no que confiar:** na seção **Configurar**, lista os sites, as redes sociais e as carteiras oficiais. A página gera a chave **no navegador**, assina a configuração e entrega um **link para a equipe** e a **impressão digital** da chave (ex.: `D4DF FEB6 9BFF A69D`).
2. **A equipe recebe o link** por um canal interno. A configuração vai dentro do link, depois do `#`, e o navegador não manda essa parte a servidor nenhum.
3. **Quem abre o link decide se confia:** a página confere a assinatura e mostra a empresa, os itens oficiais e a impressão digital, com o aviso de aceitar só o que veio por um canal interno e com o mesmo código que quem mandou vê. Link alterado no caminho é recusado.
4. **A empresa também lista os golpes conhecidos em nome dela** (sites, carteiras e perfis falsos): na página e na extensão, eles aparecem como "Golpe denunciado pelo Banco Azul", com a data, e a faixa vermelha aparece no site denunciado.
5. **Todos conferem contra a mesma configuração**, com exemplos de golpe gerados a partir dela ("Site imitando o seu", "E-mail falso em seu nome").

O botão **Ver o que acontece se alguém adulterar** inclui o site do golpista como "oficial": a assinatura não confere e a ferramenta se recusa a confirmar qualquer coisa. O formulário não aceita o domínio de outra empresa (gmail.com, instagram.com…), que tornaria "oficial" tudo o que passa por ele.

**Por que a confiança está em de onde veio o link:** qualquer pessoa pode assinar uma configuração, inclusive um golpista. A assinatura prova que ninguém mexeu nela depois, não quem a fez. Por isso o aceite é da pessoa, com a impressão digital para conferir com quem mandou.

**Na extensão (a configuração vale enquanto a pessoa navega):**
1. Na página, depois de assinar ou de aceitar um link, o botão **Adicionar à minha extensão** abre a **tela de importação da própria extensão**. Pelo popup também dá: **Adicionar empresa** e colar o link.
2. A tela confere a assinatura e o conteúdo e mostra a empresa, os itens oficiais e a impressão digital. **Só o clique da pessoa nessa tela grava a configuração.** Um site, no máximo, pede para abrir a tela (um pedido a cada 5 segundos); gravar e remover só são aceitos de páginas da própria extensão, nunca de um site nem do content script que roda nele.
3. A partir daí, **o selo do ícone, a faixa de aviso, o popup, o botão direito e a Lina na carteira** conferem contra todas as configurações aceitas e contra a Lina (o exemplo, sempre ativo). Oficial em qualquer uma é oficial, falando da empresa dona; senão vale o maior risco, e a imitação de cada empresa é pega pela configuração dela. Na carteira, explica a configuração que reconhece o pedido (a carteira ou o site são dela).
4. O popup lista as empresas aceitas, com a impressão digital e a validade, e o botão **Remover**. Configuração vencida para de valer e aparece como "venceu: peça a atual". Uma configuração nova da mesma empresa com outra chave é avisada em destaque, porque pode ser alguém se passando por ela.
5. Toda configuração é conferida de novo ao entrar e ao carregar: um sufixo como `com.br` nunca é oficial, e domínio de outra empresa (gmail.com, instagram.com, github.io…) faz a configuração ser recusada. Um link montado à mão, sem passar pelo formulário, não escapa dessas regras.

**A chave provada pelo domínio da empresa:** na página, depois de assinar, a empresa baixa o arquivo da configuração e o publica no próprio site, em `https://<site>/.well-known/e-oficial.json`. Na extensão, qualquer pessoa adiciona a empresa **digitando só o domínio que já conhece**: a extensão busca o arquivo lá, confere a assinatura e **exige que o próprio domínio digitado esteja entre os oficiais da configuração**. Um golpista não publica nada no domínio do banco, e a configuração que ele publica no site dele é recusada, porque o domínio dele não é um dos oficiais. É o mesmo princípio do cadeado do HTTPS: a confiança vem de quem controla o domínio. Empresas adicionadas assim se atualizam sozinhas a partir do site (a cada 6 horas, só com a mesma chave e uma versão mais nova): um golpe denunciado chega a todos sem reenviar link. Se o site passar a publicar outra chave, a extensão não troca sozinha: avisa no popup. O link continua existindo para uso interno, com a impressão digital para conferir.

Contas de cliente com várias configurações num servidor nosso exigiriam login e banco de dados: mais um sistema para proteger, exatamente o tipo que o laboratório mostra sendo invadido. Preferimos que cada empresa publique o próprio registro e o investidor confira no navegador dele.
