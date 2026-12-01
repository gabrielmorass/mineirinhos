# Resposta da empresa nos primeiros 30 minutos

**Objetivo:** depois do primeiro aviso de golpe, nenhum outro investidor cai no mesmo golpe.
O aviso pode vir da extensão, do monitoramento ou de um investidor. O relógio começa no minuto em que o aviso chega.

Base: a seção "Resposta da empresa nos primeiros 30 minutos" da proposta do time.

## Papéis

| Papel | Quem faz | Decide sobre |
| --- | --- | --- |
| Plantão de segurança | Comanda o incidente do início ao fim | Gravidade, contenção, encerramento |
| Segurança | Executa bloqueio, revogação e pedidos de derrubada | Detalhes técnicos |
| Comunicação | Escreve e dispara os avisos | Texto e canais |
| Atendimento | Fala com quem já interagiu com o golpe | Orientação às vítimas |
| Jurídico | Avalia comunicação a órgãos (CVM, ANPD) | Obrigações legais |
| Guardião da chave | Quem guarda a chave privada do registro e roda a assinatura | Assinar revogações e bloqueios |

> Pergunta em aberto do ROTEIRO: quem é o guardião da chave. Sem ele de plantão, a contenção do minuto 5–10 não acontece.

## Minuto a minuto

| Minuto | Etapa | Ação | Responsável | Pronto quando |
| --- | --- | --- | --- | --- |
| 0–5 | Triagem | Conferir o item no verificador; abrir o incidente; definir gravidade (tabela abaixo) | Plantão de segurança | Incidente aberto com gravidade e itens (domínios, perfis, carteiras, códigos) |
| 5–10 | Contenção | Incluir domínio, perfil e carteira na lista de bloqueio. Se um canal oficial foi invadido, **revogar** a entrada no registro, assinar e publicar | Segurança + guardião da chave | Registro assinado publicado; a extensão de um terceiro já mostra "perigo" ou "desativado" |
| 10–15 | Aviso aos clientes | Banner no app, push e e-mail: "isto NÃO é nosso", link da página de verificação e o que fazer | Comunicação | Aviso no ar em todos os canais |
| 15–20 | Derrubada | Denúncia ao registrador do domínio, à hospedagem e às plataformas (Meta, WhatsApp, Google Safe Browsing) | Segurança | Protocolos de denúncia anotados no incidente |
| 20–25 | Vítimas | Contato com quem interagiu: revogar aprovações (revoke.cash), MED do Pix, boletim de ocorrência | Atendimento | Cada vítima conhecida foi contatada |
| 25–30 | Registro | Linha do tempo, evidências e indicadores (domínios, carteiras, hashes). Decidir comunicação à CVM/ANPD se houver dados vazados | Segurança + Jurídico | Relatório inicial salvo e decisão registrada |

## Gravidade

| Gravidade | Exemplo | Muda o quê |
| --- | --- | --- |
| Crítica | Canal oficial invadido (perfil, domínio ou carteira do registro) | Revogação imediata no registro; aviso em todos os canais |
| Alta | Golpe ativo com vítimas ou pedindo seed phrase, Pix ou conexão de carteira | Bloqueio + aviso + derrubada |
| Média | Domínio ou perfil imitando, ainda sem vítimas | Bloqueio + derrubada; aviso só se espalhar |
| Baixa | Tentativa isolada, já fora do ar | Registro do incidente |

## Como a contenção funciona no nosso sistema

- **Revogar um canal oficial invadido (funciona hoje):** em `extension/registry/registry.source.json`, mudar a entrada para `"status": "revoked"` e preencher `revokedAt`; rodar `npm run sign` e dar push na `main`. O GitHub Pages publica o novo registro, e cada extensão o busca em até 10 minutos, confere a assinatura e passa a mostrar "desativado" com a data. A página pública muda na hora.
- **Bloquear um item de golpe que nunca foi oficial:** precisa de uma lista de bloqueio dentro do registro, que **ainda não implementamos**. Hoje as heurísticas já marcam domínios parecidos e textos de golpe, mas não um domínio qualquer.
- **Chegar à extensão sem atualização manual (funciona hoje):** a extensão busca o registro publicado (`REGISTRY_URL`). Ele só vale se a assinatura conferir, e a extensão nunca troca por um registro mais antigo que o atual. Tem testes em `extension/test/registryLoader.test.ts`.

## Modelos de mensagem

**Aviso aos clientes (minuto 10–15)**

> Atenção: está circulando uma mensagem falsa em nome da Lina pedindo [o que pede]. **Isto não é nosso.** A Lina nunca pede senha, código, frase de recuperação ou Pix para "regularizar" sua conta. Na dúvida, cole o link ou o código em "Isto é oficial?" antes de agir. Se você já clicou ou enviou algo, fale com a gente pelo app.

**Contato com vítima (minuto 20–25)**

> Olá, aqui é a Lina pelo [canal oficial]. Vimos que você pode ter recebido uma mensagem falsa em nosso nome. Vamos resolver juntos: 1) não envie mais nada; 2) se aprovou algo na carteira, revogue em revoke.cash; 3) se fez Pix, peça o MED ao seu banco hoje; 4) registre um boletim de ocorrência. Estamos aqui para ajudar.

## Na demo

O caminho de revogação (assinar e publicar) já funciona. A simulação completa, com um link de golpe entrando numa lista de bloqueio, depende da lista de bloqueio, que ainda não existe.
