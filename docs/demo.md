# Roteiro do vídeo pitch (3 minutos)

Para quem grava. O limite é **3:00**. As falas somam cerca de 400 palavras: dá para falar sem correr. Cada bloco mostra uma coisa funcionando, nunca só slides.

Os 5 critérios da banca (20 pontos cada) e onde o vídeo responde a cada um:

| Critério | Onde aparece |
| --- | --- |
| Impacto | Abertura (o problema) e o golpe da aprovação ilimitada |
| Criatividade | A Lina explicando a assinatura antes de a carteira abrir |
| Validação | Laboratório antes/depois, a validação cega (mensagens reais coletadas por quem não viu as regras) e os erros que ela achou |
| Relevância | Cada bloco é um item do enunciado do desafio 10 |
| Apresentação | Frase-guia no começo e no fim, um exemplo por ideia |

## Antes de gravar (checklist)

- [ ] **Chrome 137 ou mais novo** (`chrome://settings/help`). Num Chrome mais antigo a extensão nem carrega: o registro é assinado com Ed25519, que só funciona sem flag a partir do 137
- [ ] `cd extension && npm ci && npm run build`
- [ ] Extensão carregada no Chrome a partir de `extension/dist` (Modo do desenvolvedor → Carregar sem compactação)
- [ ] Página pública aberta: o link publicado, ou `npx serve extension/dist-web` (use a porta que ele mostrar no lugar de `PORTA` abaixo)
- [ ] Cartório no ar: `PORT=4000 node lab/cartorio/original/servidor.mjs` e `PORT=4001 node lab/cartorio/corrigido/servidor.mjs`, com `node lab/cartorio/demo.mjs` testado uma vez
- [ ] Laboratório no ar, original na porta 3000 e corrigido na 3001 (passo a passo em [lab/RELATORIO.md](../lab/RELATORIO.md#como-reproduzir)), com `node lab/demo.mjs` testado uma vez
- [ ] Aba com o último CI verde no GitHub (job `laboratorio`)
- [ ] Zoom do navegador em 125% e do terminal em fonte grande. Notificações desligadas
- [ ] Nada real na tela: só dados `.example`, carteiras de teste e a nossa cópia local

Links prontos (troque `PAGINA` pelo endereço da página):

| Momento | Link |
| --- | --- |
| Site oficial | `PAGINA/?q=https://lina-demo.example` |
| Site imitando | `PAGINA/?q=https://lina-dem0.example/login` |
| Falso assessor | Botão "Falso assessor" na página |
| E-mail com remetente falsificado (DMARC) | Botão "E-mail com remetente falsificado" na página |
| Golpe copiando um código oficial (reserva) | `PAGINA/?q=Comunicado%20LN-7K3P-Q9WD%3A%20para%20evitar%20bloqueio%2C%20conecte%20sua%20carteira%20em%20https%3A%2F%2Flina-demo.example.app-seguro.com` |
| Dapp de demonstração | `PAGINA/dapp-demo.html` |

## O roteiro

| Tempo | Na tela | Fala |
| --- | --- | --- |
| **0:00 – 0:20** · O problema | Uma mensagem de "assessor da Lina" pedindo Pix, no celular ou em print | "Golpista não precisa invadir nada: basta parecer oficial. Perfil falso, PDF com logo, áudio feito por IA. E na carteira cripto é pior: a pessoa assina uma permissão sem saber que está entregando tudo. Nós somos os Mineirinhos, e a nossa resposta tem uma regra: **a criptografia diz o que é oficial; as heurísticas ajudam a desconfiar do resto; a Lina explica o que você está prestes a assinar.**" |
| **0:20 – 0:45** · Oficial ou não, em 10 segundos | Página "Isto é oficial?": `?q=https://lina-demo.example` (verde) e depois `?q=https://lina-dem0.example/login` (vermelho) | "O investidor cola o link. Verde só aparece se o item está num registro **assinado digitalmente** pela empresa: nem um servidor invadido consegue forjar. Aqui, um zero no lugar do 'o'. A Lina avisa: imita o endereço oficial, feche a página. Funciona no navegador, sem login e sem instalar nada." |
| **0:45 – 1:05** · Mensagem e e-mail colados | Botão "Falso assessor" e depois o botão "E-mail com remetente falsificado" | "Dá para colar a mensagem inteira. Falso assessor com urgência e Pix: perigo, com o motivo em português. E e-mail: o remetente diz ser da Lina, com o endereço certo. Mas, se você colar o 'Mostrar original' do Gmail, a ferramenta lê o que o servidor registrou: o DMARC falhou, alguém se passou pela Lina. Uma mensagem nunca se prova sozinha." |
| **1:05 – 1:50** · A Lina antes da assinatura | Dapp de demonstração com a extensão: "Resgatar bônus (approve ilimitado)" → tela da Lina → Cancelar. O registro mostra "cancelado (código 4001)". Depois "Depositar 50 USDC na Lina" → Continuar | "Agora o golpe moderno. O site pede para 'resgatar um bônus'. Antes de a carteira abrir, a extensão lê o pedido, pergunta à carteira como está a sua conta e a Lina traduz: hoje esse endereço pode gastar zero; se você assinar, **todo o seu USDC, sem limite e sem prazo**. Cancelar devolve ao site a mesma recusa da carteira. E quando está tudo certo, ela não atrapalha: depósito de 50 USDC na carteira oficial, risco baixo, um clique. Pegamos aprovação ilimitada, setApprovalForAll, Permit e assinatura cega." |
| **1:50 – 2:30** · O sistema que escreve na blockchain | Terminal: `node lab/cartorio/demo.mjs` (cartório original × corrigido), depois `node lab/demo.mjs` (Juice Shop). Por fim, a aba do CI verde | "O outro lado: o sistema que grava na blockchain. Se alguém invade, não precisa quebrar a blockchain: basta fazer o sistema escrever a mentira. Montamos esse sistema, um cartório que publica comunicados e grava o hash numa cadeia de teste. Na versão original, **sem login, a cadeia gravou um comunicado oficial falso em nome do admin**. Também entramos como admin sem senha e vimos as senhas em texto puro. No Juice Shop, tomamos a carteira do NFT oficial **só lendo o código público**. Corrigimos 11 falhas nos dois sistemas. O mesmo teste falha no original e passa no corrigido, e o CI exige as duas coisas a cada commit." |
| **2:30 – 2:50** · Números e resposta | README, tabela "Testes e métricas". Depois `docs/resposta-30-minutos.md` | "Medimos tudo, inclusive os erros. Casos escritos por nós provam pouco, então outra IA, que nunca viu as nossas regras, coletou mensagens reais de golpe com a fonte de cada uma. A ferramenta pegou **[X de Y]**; as que passaram estão no README, com a correção e o antes e depois. Na carteira, há um falso positivo assumido: preferimos pedir para conferir o endereço a deixar passar o golpe do 'mudamos de carteira'. E se um golpe escapar, a empresa tem um roteiro de 30 minutos: conter, avisar, derrubar e cuidar de quem caiu." |
| **2:50 – 3:00** · Fecho | Página pública com o link e o nome do time | "A criptografia diz o que é oficial; as heurísticas ajudam a desconfiar do resto; a Lina explica o que você está prestes a assinar. Mineirinhos. O link está na descrição." |

> **[X de Y]**: preencher com o número dos itens **literais** de [validacao/RESULTADO.md](../validacao/RESULTADO.md) depois da medição. Não grave este bloco antes disso.

## Se faltar tempo

Corte nesta ordem: o bloco da mensagem colada (0:45), depois os números (2:30). Nunca corte a Lina na carteira nem o antes/depois do laboratório: são as provas mais fortes.

## Como mostrar a faixa de aviso (opcional, se sobrar tempo)

Os domínios `.example` não existem na internet. Para abrir `lina-dem0.example` no vídeo, use um Chrome separado que aponta esse nome para a página local:

1. `npx serve extension/dist-web -l 8080`
2. Abra um Chrome à parte (PowerShell):
   `& "C:\Program Files\Google\Chrome\Application\chrome.exe" --user-data-dir="$env:TEMP\chrome-demo" --host-resolver-rules="MAP lina-dem0.example 127.0.0.1"`
3. Nesse Chrome, carregue a extensão (`extension/dist`) e abra `http://lina-dem0.example:8080/`. A faixa vermelha aparece no topo.

Se preferir, o `npm run e2e -- prints` salva um print da faixa em `prints/e2e-3-faixa-site-falso.png`.

## O que **não** mostrar

- O incidente de 30 minutos "ao vivo", com um link entrando na lista de bloqueio: a lista dinâmica (Etapa 2.5) ainda não existe. Mostrar só o roteiro, como acima.
- Revogar uma entrada do registro: exige a chave privada, que não está nesta máquina.
- Qualquer site, carteira ou sistema real, nem da Glina nem de terceiros.
