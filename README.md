# Mineirinhos · É oficial?

Solução do time **Mineirinhos** para o desafio 10 do Hacklab Glina 2026, **"Não caia no golpe nem deixe invadir"**.

> A criptografia diz o que é oficial; as heurísticas ajudam a desconfiar do resto; a Lina explica o que você está prestes a assinar.

O investidor confere em segundos se um link, uma carteira, um perfil ou um comunicado é oficial. A resposta vem de um **registro assinado**, não de um palpite. Antes de qualquer assinatura na carteira, a Lina explica em português o que vai sair, para quem e com que risco. Em paralelo, montamos o laboratório de segurança, inclusive um sistema que grava comunicados numa cadeia de teste, e encontramos, provamos e corrigimos 11 falhas, com testes que provam que cada porta fechou.

## Links

| | |
| --- | --- |
| Página pública "Isto é oficial?" (sem login, sem instalar nada) | https://gabrielmorass.github.io/mineirinhos/ |
| Dapp de demonstração (a extensão barrando golpes na carteira) | https://gabrielmorass.github.io/mineirinhos/dapp-demo.html |
| Vídeo pitch (3 min) | _a publicar_ |
| Repositório | https://github.com/gabrielmorass/mineirinhos |

Todos os dados são **fictícios**: os domínios `.example` são reservados (RFC 2606), as carteiras são de teste e nada é enviado para uma rede real.

## Como testar em 2 minutos

1. Abra a [página pública](https://gabrielmorass.github.io/mineirinhos/) e clique em **Site oficial** (verde) e em **Site imitando** (vermelho, com o motivo).
2. Clique em **Falso assessor**: a mensagem inteira é analisada, com os motivos em português.
3. Na seção **Antes de assinar**, clique em **Aprovação ilimitada** e depois em **Depósito de 50 USDC na Lina**: a Lina explica cada pedido de assinatura.
4. Com a extensão instalada ([como instalar](#extensão-e-página-pública)), abra a [dapp de demonstração](https://gabrielmorass.github.io/mineirinhos/dapp-demo.html) e peça "Resgatar bônus": a Lina aparece **antes** da carteira.
5. Laboratório: o [cartório](lab/cartorio/README.md) mostra o sistema que grava na cadeia "escrevendo a mentira" e a correção; o [relatório](lab/RELATORIO.md) tem as 11 falhas com prova e correção. No [CI](https://github.com/gabrielmorass/mineirinhos/actions), o job `laboratorio` mostra os testes falhando no original e passando no corrigido.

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
2. **Heurísticas (desconfiar do resto).** Só analisam o que **não** está no registro: domínio parecido (`lina-dem0`), domínio oficial embutido (`lina-demo.example.app-seguro.com`), truque do `@` na URL, perfil imitando, pedido de código ou de frase de recuperação, urgência junto com Pix. Elas graduam o risco, mas nunca dizem "oficial".
3. **Faixa de aviso.** Ao abrir um site em perigo (que imita a Lina ou foi desativado), uma faixa vermelha aparece no topo da página, com o motivo e o botão **Sair daqui**. A pessoa nem precisa abrir o popup.
4. **Lina na carteira.** A extensão envolve o `window.ethereum`. Quando um site pede uma assinatura, a extensão decodifica o pedido (`approve`, `setApprovalForAll`, `Permit`/`Permit2`, `eth_sign`, entre outros), classifica o risco e mostra a explicação **antes de a carteira abrir**. Ela também pergunta à própria carteira como está a conta e mostra o **antes e depois** ("Quanto 0xebbe…47ab pode gastar do seu USDC: 0 → todo o seu USDC"). Se a simulação com `eth_call` indicar que a transação falharia, a Lina avisa antes de a pessoa pagar a taxa. "Cancelar" devolve ao site o erro padrão de recusa (4001).

Tudo roda no navegador da pessoa: o que ela cola ou assina não é enviado para servidor nenhum.

## Como reproduzir

Pré-requisitos: Node.js 24. Para o Juice Shop: Docker. Para o teste de ponta a ponta: Google Chrome.

### Extensão e página pública

```bash
cd extension
npm ci
npm run typecheck
npm test            # testes do registro, das heurísticas e da carteira
npm run build       # dist/ (extensão) e dist-web/ (página pública + dapp de demonstração)
npm run e2e         # Chrome de verdade com a extensão: tela da Lina, cancelar (4001) e continuar
```

- **Extensão:** `chrome://extensions` → ative o **Modo do desenvolvedor** → **Carregar sem compactação** → `extension/dist`.
- **Página pública:** qualquer servidor estático na pasta `extension/dist-web` (por exemplo, `npx serve extension/dist-web`). Para ver a interceptação, abra `dapp-demo.html` com a extensão instalada.

### Laboratório

- **Cartório** (só Node, sem Docker): [lab/cartorio/README.md](lab/cartorio/README.md#como-rodar). Sobe a versão original e a corrigida, roda os mesmos testes nas duas e `node lab/cartorio/demo.mjs` mostra os ataques lado a lado.
- **Juice Shop:** [lab/RELATORIO.md](lab/RELATORIO.md#como-reproduzir). Sobe o original e a nossa versão corrigida, só em `127.0.0.1`, e roda os mesmos testes contra as duas. `node lab/demo.mjs` mostra os ataques lado a lado.

## Testes e métricas

Tudo roda no CI do GitHub a cada push.

| Camada | O que é testado | Resultado |
| --- | --- | --- |
| Registro assinado | Assinatura válida, adulteração, chave errada, registro vencido ou "do futuro", entrada revogada; registro publicado (mais novo vence, versão antiga recusada, cache não segura registro vencido) | Recusa todos os casos inválidos. É determinístico: se errar, é bug |
| Verificação + heurísticas | 34 casos: 14 legítimos e 20 maliciosos (links, carteiras, perfis, códigos, mensagens) | **0 falso positivo, 0 falso negativo** |
| Carteira (Lina) | 21 pedidos de assinatura: 9 legítimos e 12 maliciosos | **1 falso positivo (11%)**, aceito de propósito, e **0 falso negativo** |
| Interceptação, simulação e faixa de aviso | 5 testes da interceptação + 11 da simulação + 13 conferências num Chrome real (`npm run e2e`) | Tudo passa |
| Interceptação com carteira real | MetaMask 13.59 na [dapp de teste oficial da MetaMask](https://metamask.github.io/test-dapp/), em 01/12/2026 | A Lina aparece **antes** da MetaMask: transação (atenção) e Permit (perigo). [Prints](#interceptação-com-a-metamask) |
| Laboratório · cartório | 17 testes contra o original e o corrigido | Original: **13 falham** (as falhas existem). Corrigido: **17 passam** |
| Sobrecarga e alerta (cartório) | Enxurrada de logins e pedidos de 8 MB, com um cliente legítimo medindo o serviço ([lab/carga](lab/carga/README.md)) | Corrigido: **100% atendido**, p95 até 17 ms; senhas testadas pelo atacante: **20.542/s → 7,5/s**; alertas de incidente entregues ao webhook |
| Laboratório · Juice Shop | 27 testes contra o original e o corrigido | Original: **18 falham**. Corrigido: **27 passam** |

**O falso positivo da carteira:** uma transferência para a carteira de um amigo recebe "atenção" ("confira o endereço"), porque o destino não está no registro. Preferimos esse aviso a deixar passar o golpe do "a Lina mudou de carteira".

**Um erro que os testes acharam e corrigimos:** na primeira versão, 2 das 5 mensagens falsas ficavam só em "atenção" (link encurtado e "mudamos de carteira"). Ao corrigir, os casos legítimos novos revelaram um falso positivo antigo: "urgente" sozinho, numa conversa comum, gerava alerta. Detalhes em [docs/mensagens-falsas.md](docs/mensagens-falsas.md#como-corrigimos-m2-e-m3).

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
- **A interceptação é proteção de interface.** Ela roda dentro da página, como as extensões de segurança de carteira do mercado. Um site malicioso sofisticado pode tentar falar com a carteira por outro caminho. A carteira continua sendo a última palavra.
- **Permissão ampla.** Para proteger a carteira em qualquer site, a extensão precisa de acesso a todos os sites `http` e `https`. Nada sai da máquina: a análise é local.
- **Simulação limitada às funções conhecidas.** O antes e depois (saldo e permissões) vem de leituras reais feitas pela carteira da pessoa, e o depois é calculado para `approve`, `transfer`, `setApprovalForAll`, envio de ETH e `Permit`. Efeitos de contratos arbitrários não são rastreados. Como esses dados passam pela página, eles explicam, mas nunca baixam o risco. A idade do contrato também não é consultada.
- **Laboratório além do mínimo, mas não completo.** 11 falhas corrigidas em dois sistemas. A cadeia do cartório é local e simulada, não a Sepolia. Outras estão mapeadas na [revisão inicial](lab/revisao-inicial.md) e no relatório.
- **O registro é publicado como arquivo estático** (GitHub Pages), não por uma API própria. A extensão busca o publicado a cada 10 minutos e só o aceita se a assinatura conferir e se ele não for mais antigo que o atual. Uma lista de bloqueio para golpes reportados ainda não existe.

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
- **O que a IA fez:** escreveu a maior parte do código e dos testes, dos documentos (protocolo, roteiro de 30 minutos, mensagens classificadas, revisão e relatório do laboratório) e deste README. Também rodou as provas na nossa cópia local do laboratório.
- **O que o time fez:** definiu a proposta, as três camadas e as prioridades; escolheu montar o laboratório com o Juice Shop e um cartório próprio; aprovou cada etapa antes de ela ir para o repositório. _(Time: completar com quem revisou o quê.)_
- **Como controlamos o resultado:** toda regra tem teste. Cada falha do laboratório tem um teste que falha antes e passa depois. O CI roda tudo a cada push. O gitleaks confere se nenhum segredo entrou no repositório.

## Estrutura

| Pasta | O que tem |
| --- | --- |
| [extension/](extension/) | Extensão (Chrome, Manifest V3), página pública, dapp de demonstração e testes |
| [lab/](lab/) | Laboratório: cartório (original e corrigido), Juice Shop (revisão, falhas, correções), testes e relatório |
| [docs/](docs/) | Proposta, protocolo do investidor, resposta em 30 minutos e mensagens falsas |
| [nlp/](nlp/) | Análise do modelo de NLP antigo e por que ele foi descartado |
| [ROTEIRO.md](ROTEIRO.md) | Plano de trabalho, etapa por etapa |

## Registro e chaves

- Itens oficiais: [extension/registry/registry.source.json](extension/registry/registry.source.json). Depois de editar: `npm run sign`, que gera `extension/static/registry.signed.json`.
- A chave privada fica em `keys/registry-private.pem`, **fora do git**. Só quem tem a chave consegue assinar.
