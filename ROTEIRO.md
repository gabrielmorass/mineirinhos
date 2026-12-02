# Roteiro do projeto

Plano de trabalho do time Mineirinhos para o desafio 10 do Hacklab Glina 2026, com a situação de cada etapa.
Marque `[x]` ao concluir e faça commit junto com o código.

## Situação em 02/12/2026

**Pronto e no ar.** O que a banca vai ver está pronto, testado e publicado:

| Parte | Onde ver | Situação |
| --- | --- | --- |
| Página pública "Isto é oficial?" (sem login, sem instalar nada) | https://gabrielmorass.github.io/mineirinhos/ | No ar, republicada a cada push |
| Extensão: selo, faixa de aviso, popup, botão direito, a Lina antes da carteira (com simulação do antes e depois) | `extension/` | Pronta. Testada num Chrome real (`npm run e2e`, 13 conferências) e com a MetaMask 13.59 |
| Documentos do nível fácil (protocolo, resposta em 30 minutos, 5 mensagens falsas, revisão sem código) | `docs/` e `lab/revisao-inicial.md` | Prontos |
| Laboratório: 11 falhas corrigidas com testes, em dois sistemas (cartório próprio + OWASP Juice Shop) | `lab/` | Pronto, no CI |
| Teste de sobrecarga e alerta de incidente | `lab/carga/` | Pronto, no CI |
| README de entrega, roteiro do vídeo, textos do formulário | `README.md`, `docs/demo.md`, `docs/formulario-entrega.md` | Prontos |

**Falta para a entrega (sexta, 04/12, às 23h59):**

- [ ] Gravar o vídeo de até 3 minutos seguindo [docs/demo.md](docs/demo.md) e publicar com acesso público
- [ ] No README: trocar o "_a publicar_" pelo link do vídeo e completar a linha "(Time: completar com quem revisou o quê.)" na seção de uso de IA
- [ ] Preencher a aba "Meu projeto" em hacklabglina.com/times com os textos de [docs/formulario-entrega.md](docs/formulario-entrega.md) (resumo, detalhes, uso de IA e os links) e conferir o selo "Projeto enviado"
- [ ] (Opcional) Ensaiar o vídeo com o cronômetro e, se der, mostrar numa mentoria individual antes de entregar

**Como conferir tudo em 2 minutos:** siga a seção "Como testar em 2 minutos" do [README](README.md).

## Princípios (valem para todas as etapas)

1. **"Oficial" só vem do registro assinado.** Heurísticas graduam o risco, mas nunca dizem "oficial".
2. **Laboratório: só a nossa cópia.** Nunca testar o sistema de outro time, da organização ou de terceiros.
3. **Nenhum segredo no git.** Chaves em `keys/`, configurações em `.env` (ambos ignorados). O gitleaks roda no CI.
4. **Toda correção tem teste.** O teste falha antes da correção e passa depois.
5. **Casos novos primeiro.** Golpe ou falso positivo novo entra em `extension/test/fixtures/casos.ts` antes de mexer na regra.
6. **Textos para o investidor em português**, no tom da Lina: chamar atenção sem assustar e sempre dizer o que fazer.

## Comandos úteis

```bash
cd extension
npm ci
npm test            # testes (registro, heurísticas, carteira, simulação)
npm run typecheck   # tipos
npm run build       # gera extension/dist (extensão) e extension/dist-web (página pública)
npm run e2e         # Chrome de verdade com a extensão carregada
npm run sign        # assina o registro depois de editar registry/registry.source.json (precisa da chave em keys/)
```

Carregar no Chrome: `chrome://extensions` → Modo do desenvolvedor → Carregar sem compactação → `extension/dist`.

Laboratório: ver [lab/cartorio/README.md](lab/cartorio/README.md) (só Node), [lab/RELATORIO.md](lab/RELATORIO.md) (Juice Shop, com Docker) e [lab/carga/README.md](lab/carga/README.md) (sobrecarga).

---

## Etapa 0 · Base (concluída)

- [x] Repositório no GitHub (hoje público), CI no GitHub Actions
- [x] Registro assinado com Ed25519 e chave pública embutida
- [x] Verificação de link, carteira, perfil, código de comunicado e mensagem colada
- [x] Heurísticas de domínio parecido, truques de URL e textos de golpe
- [x] Selo no ícone, menu do botão direito e popup

## Etapa 1 · Nível fácil: protocolo e revisão (concluída)

- [x] `docs/protocolo-investidor.md`: como o investidor confere em 10 segundos
- [x] `docs/resposta-30-minutos.md`: roteiro da empresa minuto a minuto, com responsável por etapa
- [x] `docs/mensagens-falsas.md`: 5 mensagens falsas classificadas, todas em "perigo", também em `casos.ts`
- [x] `lab/revisao-inicial.md`: revisão do sistema vulnerável sem código

## Etapa 2 · Extensão

- [x] 2.1 Ícones (16, 32, 48 e 128 px)
- [x] 2.2 Testar a extensão carregada no Chrome. **Feito:** teste automático num Chrome real (`npm run e2e`, 13 conferências, também no CI) e teste manual com a MetaMask 13.59 na dapp de teste oficial (prints no README)
- [ ] 2.3 Ler mensagens abertas no WhatsApp Web e no Gmail. **Fora desta entrega**
- [x] 2.4 Faixa de aviso ao abrir um site de perigo, com o botão "Sair daqui" (`src/ui/faixa.ts`)
- [ ] 2.5 Lista de bloqueio dinâmica (golpe reportado vira alerta para todos). **Fora desta entrega**

## Etapa 3 · Laboratório de segurança (nível médio cumprido, com folga)

A organização confirmou em 01/12 que não fornece sistema: o laboratório é montado pela equipe.

- [x] 3.1 Nossa cópia do **OWASP Juice Shop** v20.5.0 (Docker, só em `127.0.0.1`), documentada em `lab/README.md`
- [x] 3.1b **Cartório** (`lab/cartorio/`): sistema escrito pelo time que publica comunicados e grava o hash numa cadeia de teste local. 5 falhas plantadas e corrigidas (C1 a C5); versões `original/` e `corrigido/` lado a lado; 17 testes no CI
- [ ] 3.2 Varredura. **Parcial:** revisão manual do código e gitleaks feitos (gitleaks no CI); o OWASP ZAP não foi rodado
- [x] 3.3 Um documento por falha, com gravidade, prova na nossa cópia, impacto e correção: `lab/falhas/01` a `06` (Juice Shop) e `lab/cartorio/README.md` (C1 a C5)
- [x] 3.4 Teste que falha antes e passa depois, para cada falha. O CI exige as duas coisas (job `laboratorio`)
- [x] 3.5 Defesas de base: limite de requisições, validação de entrada, segredos em `.env`, senhas com scrypt, sessões que expiram (no cartório). Observação: usamos scrypt, que já vem no Node, no lugar de bcrypt ou argon2; as sessões vão no cabeçalho `Authorization`, não em cookie
- [x] 3.6 `lab/RELATORIO.md`: falhas ordenadas por gravidade, com link para o teste de cada uma

## Etapa 4 · Página "Isto é oficial?" e registro publicado

- [ ] 4.1 API própria (Fastify ou Hono). **Substituída:** a página roda no navegador e o registro assinado é publicado como arquivo no GitHub Pages
- [x] 4.2 Página pública "Isto é oficial?", com a mesma resposta da extensão, **publicada**
- [ ] 4.3 Código de sessão (TOTP de 6 dígitos). **Fora desta entrega** (está no protocolo como proposta)
- [x] 4.4 `REGISTRY_URL` aponta para o registro publicado. A extensão busca a cada 10 minutos, confere a assinatura e nunca aceita um registro mais antigo (com testes)
- [ ] 4.5 Defesas da API. **Não se aplica:** não há API própria

## Etapa 5 · NLP (segunda camada)

- [x] 5.1 Modelo do projeto antigo **analisado e descartado** (`nlp/README.md`): 80% de repetições no dataset, nenhum molde com os dois rótulos (o modelo decorava frases) e fora do domínio do desafio
- [ ] 5.2 a 5.5 Novo dataset, treino e integração. **Fora desta entrega.** A segunda camada usa heurísticas testadas

## Etapa 6 · Camada da carteira com a Lina (concluída, exceto contratos na Sepolia)

- [ ] 6.1 Contratos de teste publicados na Sepolia. **Fora desta entrega** (a demo usa uma carteira falsa e a dapp de teste da MetaMask)
- [x] 6.2 Script que envolve o `window.ethereum` e mostra a Lina antes da carteira; Cancelar devolve o erro 4001
- [x] 6.3 Decodificação própria (`src/core/wallet/abi.ts`), com seletores conferidos por Keccak-256 nos testes
- [x] 6.4 Regras de risco: aprovação ilimitada, `setApprovalForAll`, `Permit`/`Permit2`, `eth_sign`, destino fora do registro. Falta só "contrato novo" (exige consultar a rede)
- [x] 6.5 Simulação do antes e depois com `eth_call`, pela carteira da própria pessoa, e aviso quando a transação falharia
- [x] 6.6 Tela da Lina: resumo, risco, Continuar e Cancelar, na extensão e na página pública
- [x] 6.7 21 casos de transação: 9 legítimos e 12 maliciosos, 1 falso positivo aceito e 0 falso negativo

## Etapa 7 · Nível difícil: ir além

- [ ] 7.1 Hash dos comunicados num contrato na rede de teste pública. **Parcial:** o cartório grava o hash numa cadeia assinada **local**, que qualquer um confere
- [x] 7.2 Teste de sobrecarga, antes e depois do limite de requisições, com gráfico (`lab/carga/`)
- [x] 7.3 Registro de tentativas suspeitas com alerta de incidente por webhook (Discord/Slack), no cartório
- [ ] 7.4 Todas as falhas corrigidas. **Não:** 11 corrigidas; as demais estão mapeadas na revisão inicial

## Etapa 8 · Demo e apresentação

- [x] 8.1 Roteiro do vídeo em `docs/demo.md`, com `node lab/cartorio/demo.mjs` e `node lab/demo.mjs` mostrando o antes e depois
- [x] 8.2 Tabela final de métricas de cada camada (seção "Testes e métricas" do README)
- [ ] 8.3 Slides. **Opcional:** o vídeo e o README já contam a história com a frase-guia
- [ ] 8.4 Ensaio cronometrado do vídeo

---

## Entrega (Manual do Participante e guia do desafio 10)

**Prazo: sexta, 04/12/2026, às 23h59**, na aba "Meu projeto" de hacklabglina.com/times. Premiação: 07/12, 17h, IME-USP.

- [ ] Resumo do projeto (até 1.500 caracteres). **Texto pronto** em `docs/formulario-entrega.md`; falta colar
- [ ] Vídeo pitch de até 3 minutos, com link público
- [x] Repositório público no GitHub, com README (como reproduzir, testes, limitações, fontes, dependências e uso de IA), histórico conferido pelo gitleaks
- [x] Link público da solução: https://gabrielmorass.github.io/mineirinhos/
- [ ] Detalhes do projeto e declaração de uso de IA. **Textos prontos**; falta colar e completar quem revisou o quê

Banca: impacto, criatividade, validação, relevância e apresentação, 20 pontos cada.

Pedidos do guia do desafio, todos atendidos:

- [x] Registro com assinatura inválida ou vencido: "não consigo confirmar", sem selo
- [x] Cache não segura informação desatualizada: o registro publicado é buscado a cada 10 minutos, e um vencido sai da disputa (com testes)
- [x] No veredito oficial, a versão e a validade do registro aparecem
- [x] "Não reconhecido neste registro; confirme pelo canal oficial", sem afirmar golpe quando não há sinal
- [x] Roteiro de 30 minutos com responsáveis, canais de aviso e registro de evidências

## Perguntas em aberto

- **Chave privada do registro (`keys/registry-private.pem`):** quem guarda? Ela não está na máquina onde o projeto foi desenvolvido. Sem ela, ninguém consegue assinar um registro novo (por exemplo, para revogar um item ao vivo). O registro atual vale até 28/02/2027, então isso não afeta a entrega
- ~~Repositório vulnerável~~: resolvido. A organização não fornece sistema; montamos o laboratório (Juice Shop + cartório próprio)
- ~~Dados "oficiais"~~: resolvido. Usamos dados fictícios (`.example`, carteiras de teste), como o guia pede
