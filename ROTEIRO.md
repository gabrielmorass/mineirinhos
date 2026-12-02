# Roteiro do projeto

Passo a passo do que falta fazer, em ordem. Marque `[x]` ao concluir e faça commit junto com o código.
Cada etapa diz **o que fazer**, **onde** e **como saber que terminou**.

## Princípios (valem para todas as etapas)

1. **"Oficial" só vem do registro assinado.** Heurísticas, NLP e IA graduam o risco, mas nunca dizem "oficial".
2. **Laboratório: só a nossa cópia.** Nunca testar o sistema de outro time nem o da organização.
3. **Nenhum segredo no git.** Chaves em `keys/`, configurações em `.env` (ambos ignorados).
4. **Toda correção tem teste.** O teste falha antes da correção e passa depois.
5. **Casos novos primeiro.** Golpe ou falso positivo novo entra em `extension/test/fixtures/casos.ts` antes de mexer na regra.
6. **Textos para o investidor em português**, no tom da Lina: chamar atenção sem assustar e sempre dizer o que fazer.

## Comandos úteis

```bash
cd extension
npm install
npm test            # testes
npm run typecheck   # tipos
npm run build       # gera extension/dist (carregar no Chrome)
npm run sign        # assina o registro depois de editar registry/registry.source.json
```

Carregar no Chrome: `chrome://extensions` → Modo do desenvolvedor → Carregar sem compactação → `extension/dist`.

---

## Etapa 0 · Base (concluída)

- [x] Repositório privado, CI no GitHub Actions
- [x] Registro assinado com Ed25519 e chave pública embutida
- [x] Verificação de link, carteira, perfil, código de comunicado e mensagem colada
- [x] Heurísticas de domínio parecido, truques de URL e textos de golpe
- [x] Selo no ícone, menu do botão direito e popup
- [x] 26 casos de demonstração com 0 falso positivo e 0 falso negativo

## Etapa 1 · Nível fácil: protocolo e revisão (entregáveis de texto)

- [x] `docs/protocolo-investidor.md`: como o investidor confere em 10 segundos (página "Isto é oficial?", selo, código de sessão, comunicado assinado)
- [x] `docs/resposta-30-minutos.md`: roteiro da empresa minuto a minuto, com responsável por etapa (base: o documento da proposta)
- [x] `docs/mensagens-falsas.md`: 5 mensagens falsas classificadas, cada uma com o veredito da extensão e o motivo
- [x] `lab/revisao-inicial.md`: revisão do sistema vulnerável **sem código**, dizendo onde parece frágil e por quê (fazer logo depois da Etapa 3.1)

**Pronto quando:** os quatro arquivos existem e as 5 mensagens também estão em `casos.ts`, com os testes passando.

## Etapa 2 · Extensão: completar a experiência

- [x] 2.1 Ícones (16, 32, 48 e 128 px) em `extension/static/icons/` e no `manifest.json`
- [ ] 2.2 Testar a extensão carregada no Chrome: selo, popup, menu do botão direito. Anotar e corrigir bugs
- [ ] 2.3 Content script para o **WhatsApp Web** e o **Gmail**: ler a mensagem aberta, verificar os links e mostrar um aviso discreto ao lado. Permissões só para esses domínios
- [x] 2.4 Aviso na página ao abrir um domínio de **perigo** (faixa no topo, com o botão "Sair daqui"). **Feita:** `src/ui/faixa.ts` (só em perigo; "Sair daqui" leva para a página "Isto é oficial?" explicando o endereço). Testada no `npm run e2e`
- [ ] 2.5 Lista de bloqueio dinâmica: itens maliciosos reportados entram no registro como entradas de perigo (exige um novo tipo no registro, com teste)

**Pronto quando:** a demo funciona no navegador sem precisar colar nada à mão.

## Etapa 3 · Laboratório de segurança (nível médio: pelo menos 3 falhas)

- [x] 3.1 Subir a nossa cópia do **OWASP Juice Shop** em `lab/sistema/` (Docker). Decisão de 30/11: o pacote da organização não foi encontrado e o guia permite uma aplicação de treino documentada como substituta. Registrar em `lab/README.md` como subir
- [x] 3.1b **Cartório** (`lab/cartorio/`): sistema escrito pelo time que grava comunicados numa cadeia de teste local, com 5 falhas plantadas (C1 a C5) e corrigidas; versões `original/` e `corrigido/` lado a lado, 14 testes no CI. Decisão de 01/12, depois que a organização confirmou que o laboratório é montado pela equipe
- [ ] 3.2 Varredura: OWASP ZAP contra a nossa cópia, gitleaks no código, revisão manual de login, painel, upload, banco e rotina que grava na rede de teste
- [ ] 3.3 Para cada falha, criar `lab/falhas/NN-nome.md` com gravidade, prova na nossa cópia (requisição e print), impacto e correção. **Feitas: 01 (SQLi no login), 02 (SQLi na busca), 03 (segredos no código), 04 (saldo sem validação), 05 (limite de requisições) e 06 (senhas)**
- [ ] 3.4 Para cada falha: escrever um teste que **falha**, corrigir e mostrar o teste **passando** (commits separados ajudam na apresentação). **Feitas: 01 a 06, no CI (job `laboratorio`). Correções em `lab/correcoes/*.patch`, imagem montada por `lab/construir.mjs`**
- [ ] 3.5 Defesas de base: limite de requisições, validação de entrada com esquema, segredos em `.env`, senhas com bcrypt ou argon2, sessões com cookie `HttpOnly`/`Secure`/`SameSite` e expiração. **Feito:** limite de requisições (falha 05), validação de entrada (falha 04), segredos em `.env` (falha 03). senhas com scrypt e token sem segredos (falha 06; scrypt no lugar de bcrypt porque já vem no Node). **Falta:** cookies de sessão `HttpOnly`/`Secure`/`SameSite`
- [ ] 3.6 `lab/RELATORIO.md`: falhas ordenadas por gravidade, com link para o commit e o teste de cada uma

**Pronto quando:** pelo menos 3 falhas estão corrigidas com testes no CI. No nível difícil, todas.

## Etapa 4 · API do registro e página "Isto é oficial?" (nível médio)

- [ ] 4.1 Criar `api/` com um serviço pequeno (Node com Fastify ou Hono) que serve o `registry.signed.json` e `GET /verificar?q=` usando o mesmo `extension/src/core` (mover o core para um pacote compartilhado se ficar mais simples)
- [x] 4.2 Página web "Isto é oficial?" com um campo para colar e a mesma resposta da extensão. Feita como página estática (`extension/web/` + `src/web.ts`, saída em `extension/dist-web/`): roda no navegador, sem servidor. Falta publicar
- [ ] 4.3 Código de sessão (TOTP de 6 dígitos): o "app" mostra o código e a página confere. O segredo fica em `.env`
- [ ] 4.4 Configurar `REGISTRY_URL` em `extension/src/config.ts` para buscar o registro na API (ele continua sendo verificado pela assinatura)
- [ ] 4.5 A API recebe as mesmas defesas do laboratório: limite de requisições, validação e cabeçalhos de segurança

**Pronto quando:** um link, uma carteira ou um código colado na página dá o mesmo veredito da extensão, e há testes da API.

## Etapa 5 · NLP (segunda camada)

- [x] 5.1 Trazer o modelo do projeto antigo e documentar em `nlp/README.md` como ele foi treinado. **Feito em 01/12: analisado e descartado** (80% de repetições, 0 moldes com os dois rótulos, fora do domínio). As etapas 5.2 a 5.5 ficam fora desta entrega
- [ ] 5.2 Montar o dataset de golpes financeiros e cripto brasileiros (200 a 500 exemplos) e mensagens legítimas parecidas. Separar o conjunto de teste antes de treinar
- [ ] 5.3 Retreinar e reportar precisão, revocação, taxa de falsos positivos e matriz de confusão em `nlp/RESULTADOS.md`
- [ ] 5.4 Expor o modelo pela API (`POST /analisar-texto`) e usar na extensão **só para mensagens que não estão no registro**
- [ ] 5.5 Garantir com teste que nenhuma pontuação do modelo transforma algo em "oficial"

**Pronto quando:** a extensão mostra o motivo do modelo junto das heurísticas e as métricas estão documentadas.

## Etapa 6 · Camada da carteira com a Lina (nível difícil)

- [ ] 6.1 Contratos de teste em `wallet/contracts/`: um ERC-20, um NFT e um contrato "drainer" de exemplo, publicados na rede de teste (Sepolia)
- [x] 6.2 Script injetado que envolve o `window.ethereum` e intercepta `eth_sendTransaction`, `eth_signTypedData_v4` e `personal_sign`. **Feita:** `src/inpage.ts` (mundo MAIN) + `src/ponte.ts` (tela da Lina em shadow root fechado); cancelar devolve o erro 4001. Teste de ponta a ponta no Chrome: `npm run e2e` (8 conferências)
- [x] 6.3 Decodificação: função, parâmetros e contrato. Feita sem viem, com um decodificador próprio em `extension/src/core/wallet/abi.ts` (as funções que importam só têm argumentos fixos); seletores conferidos por Keccak-256 nos testes
- [x] 6.4 Regras de risco com testes: aprovação ilimitada, `setApprovalForAll`, `Permit`/`Permit2`, destinatário fora do registro, contrato novo. Falta só "contrato novo", que exige consultar a idade do contrato na rede (hoje: contrato desconhecido = atenção)
- [x] 6.5 Simulação com `eth_call` ou um fork no Anvil: saldo e permissões antes e depois. **Feita com `eth_call` pela carteira da própria pessoa** (`src/core/wallet/simulate.ts`): antes lido da rede, depois calculado; `eth_call` da transação avisa se ela falharia. O estado passa pela página, então só explica e nunca baixa o risco
- [x] 6.6 Tela da Lina antes da carteira abrir: resumo em 1 ou 2 frases, risco (baixo, atenção, perigo), botões Continuar e Cancelar. **Feita** na extensão (antes da carteira abrir) e na página pública (seção "Antes de assinar")
- [x] 6.7 Casos de transação legítimos e maliciosos com taxa de falsos positivos. **Feita:** `test/fixtures/transacoes.ts`, 9 legítimos e 12 maliciosos, 1 falso positivo aceito (11%) e 0 falso negativo

**Pronto quando:** uma aprovação ilimitada para um endereço desconhecido é barrada com explicação em português, e uma transferência legítima passa sem alarme.

## Etapa 7 · Nível difícil: ir além

- [ ] 7.1 Hash dos comunicados oficiais publicado em um contrato de registro na rede de teste, verificável por qualquer pessoa
- [x] 7.2 Teste de carga (k6 ou Locust) na nossa cópia e na API, antes e depois do limite de requisições, com gráfico. **Feito no cartório** (`lab/carga/`, sem k6/Locust: gerador próprio em Node); gráficos em `lab/carga/resultados/`
- [x] 7.3 Registro de tentativas suspeitas (SQLi, força bruta, picos) com alerta de incidente (Discord, Slack ou e-mail). **Feito no cartório:** `suspeitas.log`, incidentes no painel do admin e webhook Discord/Slack com novas tentativas
- [ ] 7.4 Todas as falhas do laboratório corrigidas e cobertas por testes

## Etapa 8 · Demo e apresentação

- [x] 8.1 Roteiro da demo em `docs/demo.md`: um caso legítimo, um golpe de link, um falso assessor, uma aprovação ilimitada, uma falha do laboratório antes e depois, e o incidente simulado de 30 minutos. **Feito.** O incidente fica só no roteiro (a lista de bloqueio dinâmica não existe ainda); `lab/demo.mjs` mostra o antes/depois do laboratório
- [ ] 8.2 Tabela final de métricas: acertos, erros e taxa de falsos positivos de cada camada
- [ ] 8.3 Slides com a frase-guia: "a criptografia diz o que é oficial; as heurísticas ajudam a desconfiar do resto; a Lina explica o que você está prestes a assinar"
- [ ] 8.4 Ensaio cronometrado

---

## Entrega (Manual do Participante e guia do desafio 10)

**Prazo: sexta, 04/12/2026, às 23h59**, na aba "Meu projeto" de hacklabglina.com/times. Premiação: 07/12, 17h, IME-USP.

- [ ] Resumo do projeto (até 1.500 caracteres)
- [ ] Vídeo pitch de até 3 minutos, com link público
- [ ] **Repositório público** no GitHub, com README: como reproduzir, testes, limitações, fontes, dependências e **uso de IA**. Antes de abrir o repositório, rodar o gitleaks no histórico
- [ ] **Link público da solução**: tem que abrir no navegador sem login e sem baixar nada. A extensão sozinha não atende; a página "Isto é oficial?" publicada atende
- [ ] Detalhes do projeto e declaração de uso de IA (ferramentas usadas e o que a IA fez)

Banca: impacto, criatividade, validação, relevância e apresentação, 20 pontos cada.

Pedidos do guia que ainda não cobrimos:

- [x] Registro com assinatura inválida ou vencido: a página diz "não consigo confirmar" e desativa a verificação (conferido com registro adulterado). Falta: teste de cache desatualizado
- [x] No veredito oficial, mostrar a versão e a validade do registro
- [x] "Não reconhecido" não é "golpe comprovado": usar o texto "Não reconhecido neste registro; confirme pelo canal oficial" quando não houver sinal de golpe
- Roteiro de 30 min: incluir canal de aviso e preservação de evidência. Não enviar mensagens reais na simulação

## Perguntas em aberto

- ~~Repositório vulnerável~~: a organização confirmou em 01/12 que não fornece sistema. Laboratório montado pelo time: OWASP Juice Shop + cartório próprio (`lab/README.md`)
- **Dados "oficiais":** o guia pede dados sintéticos (`.example`, carteiras de teste). Mantemos os nossos fictícios
- **Chave privada do registro:** quem guarda `keys/registry-private.pem`?
