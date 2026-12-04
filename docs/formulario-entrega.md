# Textos para o formulário "Meu projeto"

Para copiar e colar em hacklabglina.com/times → **Meu projeto**. Prazo: **sexta, 04/12/2026, às 23h59**. Qualquer pessoa do time pode preencher. Salve e confira se aparece o selo "Projeto enviado".

## Links

| Campo | Valor |
| --- | --- |
| Link para o vídeo pitch | _(link público do vídeo, até 3 minutos)_ |
| Link para o repositório público | https://github.com/gabrielmorass/mineirinhos |
| Link da solução | https://gabrielmorass.github.io/mineirinhos/ |

## Resumo do projeto (1.481 de 1.500 caracteres)

```text
Golpista não precisa invadir nada: basta parecer oficial. E na carteira cripto a pessoa assina uma permissão sem saber que está entregando tudo. Nossa resposta tem três camadas.

1) Registro assinado: a empresa lista sites, carteiras, perfis e códigos de comunicado num registro assinado com Ed25519. Só ele diz "oficial". O investidor cola um link, e-mail, carteira ou mensagem na página "Isto é oficial?" ou na extensão e tem a resposta em segundos. Assinatura inválida ou registro vencido: "não consigo confirmar", nunca um selo.

2) Heurísticas: desconfiam do resto e explicam o porquê. Domínio que imita o oficial (apontando a letra trocada), taxa para liberar saque, pedido de AnyDesk, jargão técnico usado como pretexto ("pentest", "Banco Central") e e-mail com remetente falsificado, lendo o DMARC do "Mostrar original". Graduam o risco, nunca dizem "oficial".

3) Lina na carteira: antes de a carteira abrir, a extensão decodifica o pedido e a Lina explica em português o que sai, para quem, com que risco e como fica o saldo depois.

No laboratório, montado por nós, corrigimos 11 falhas em dois sistemas: um cartório nosso, que grava comunicados numa cadeia de teste e, sem login, aceitava gravar um comunicado falso (a "mentira"), e o OWASP Juice Shop. Cada teste falha no original e passa no corrigido.

Validação cega: mensagens reais de golpe, coletadas por quem não viu as regras; publicamos acertos e erros. Inclui protocolo do investidor e resposta em 30 minutos.
```

## Detalhes do projeto

Se o campo tiver limite, corte primeiro "Próximos passos" e depois "Tecnologia".

```text
DESAFIO 10 · Não caia no golpe nem deixe invadir

COMO TESTAR EM 2 MINUTOS (sem login, sem instalar nada)
1. Abra https://gabrielmorass.github.io/mineirinhos/
2. Clique em "Site oficial" (verde) e em "Site imitando" (vermelho, com o motivo).
3. Clique em "Falso assessor": a mensagem inteira é analisada.
   Depois, em "E-mail com remetente falsificado": a página lê o DMARC do "Mostrar original" e mostra que o remetente foi falsificado.
4. Na seção "Antes de assinar", clique em "Aprovação ilimitada" e em "Depósito de 50 USDC na Lina": a Lina explica cada pedido.
Com a extensão instalada (repositório → extension/dist), a dapp de demonstração mostra a Lina aparecendo ANTES da carteira: https://gabrielmorass.github.io/mineirinhos/dapp-demo.html
Todos os dados são fictícios (domínios .example, carteiras de teste).

O QUE ENTREGAMOS, POR NÍVEL
Fácil: protocolo do investidor, roteiro de resposta em 30 minutos, 5 mensagens falsas classificadas e revisão do sistema vulnerável sem código (pasta docs/ e lab/revisao-inicial.md).
Médio: serviço que responde "oficial" ou "não reconhecido" contra um registro assinado (página e extensão) e laboratório com 11 falhas (5 críticas e 6 altas), em dois sistemas, demonstradas, corrigidas e testadas (lab/RELATORIO.md).
Difícil (parte): teste de sobrecarga com o serviço de pé e alerta de incidente por webhook (cartório), decodificação de transações com risco baixo/atenção/perigo e resumo da Lina, simulação do antes e depois na carteira (saldo e permissões lidos da rede; aviso quando a transação falharia), interceptação antes da carteira, heurísticas contra phishing e testes contra falsos positivos.

VALIDAÇÃO
- Validação cega: [preencher com o resultado de validacao/RESULTADO.md: golpes reais pegos e alarmes falsos, só itens literais].
- Verificação + heurísticas: 70 casos (28 legítimos, 42 golpes, incluindo engenharia social com jargão técnico, como falso pentest, falsa auditoria TPRM e falso captcha, e e-mails com remetente falsificado, lidos pelo DMARC do "Mostrar original"): 0 falso positivo, 0 falso negativo.
- Carteira: 21 pedidos (9 legítimos, 12 golpes): 1 falso positivo assumido (transferência para um amigo pede para conferir o endereço), 0 falso negativo.
- Extensão num Chrome real (npm run e2e): a tela da Lina aparece antes da carteira; cancelar devolve ao site a recusa padrão (4001).
- Sobrecarga: sob ataque, o cartório corrigido atendeu 100% do cliente legítimo (p95 até 17 ms), reduziu as senhas testadas pelo atacante de 20.542 para 7,5 por segundo e disparou alertas de incidente por webhook.
- Laboratório: no cartório, 13 de 17 testes falham no original e os 17 passam no corrigido; no Juice Shop, 18 de 27 falham no original e os 27 passam no corrigido. O CI exige as duas coisas a cada commit.
- Erros que os testes acharam: na primeira versão, 2 das 5 mensagens falsas ficavam só em "atenção". Corrigimos com casos novos primeiro, o que revelou e eliminou um falso positivo antigo. Depois, golpes fora dos casos (taxa para liberar saque, AnyDesk, "receba o dobro") passavam e viraram regras novas, com 3 falsos positivos achados e corrigidos antes de entrar (detalhado em docs/mensagens-falsas.md).

POR QUE CONFIAR NO "OFICIAL"
O registro é assinado com Ed25519 e a chave pública vai embutida na extensão e na página. Nem um servidor invadido consegue forjar um "oficial". Mensagem colada nunca vira "oficial": a gente confere cada link, carteira e código dentro dela. As heurísticas nunca promovem nada a oficial.

LABORATÓRIO
A organização confirmou que não fornece sistema: o laboratório é montado pela equipe. O nosso tem duas partes, testadas só na nossa cópia local. (1) Um cartório escrito por nós, o sistema que publica comunicados e grava o hash numa cadeia de teste local, com 5 falhas plantadas e corrigidas: a principal é que, sem login, qualquer pessoa gravava na cadeia um comunicado "oficial" falso em nome do admin. (2) O OWASP Juice Shop v20.5.0, com 6 falhas corrigidas: SQL injection no login (entrar como admin sem senha), SQL injection na busca (vazar todas as contas), segredos no código (forjar sessão de admin e tomar a carteira do NFT oficial lendo só o código público), saldo da carteira sem validação, limite de requisições furado e senhas em MD5 dentro do token. Cada correção vem com um teste que falha antes e passa depois.

LIMITAÇÕES
Dados de demonstração; a interceptação é proteção de interface (como as extensões de segurança de carteira do mercado); a extensão pede acesso a todos os sites para proteger a carteira em qualquer lugar, mas nada sai da máquina; a simulação de saldo e permissões cobre as funções conhecidas (approve, transfer, setApprovalForAll, Permit, envio de ETH), não contratos arbitrários.

TECNOLOGIA
TypeScript, extensão Chrome (Manifest V3), sem dependências em execução. Ed25519 pela Web Crypto. Decodificação de transações própria, com seletores conferidos por Keccak-256 nos testes. Laboratório com Docker e testes em node:test. CI no GitHub Actions; página publicada no GitHub Pages.

PRÓXIMOS PASSOS
Lista de bloqueio dinâmica (golpe reportado vira alerta para todos), API que publica o registro, simulação de contratos arbitrários (trace) e as demais falhas do laboratório.
```

## Uso de IA

```text
Ferramenta: Claude Code (Anthropic), usado como assistente de programação no editor.

O que a IA fez: escreveu a maior parte do código e dos testes, dos documentos (protocolo, roteiro de 30 minutos, mensagens classificadas, revisão e relatório do laboratório) e do README. Também rodou as provas na nossa cópia local do laboratório.

O que o time fez: definiu a proposta, as três camadas e as prioridades; escolheu montar o laboratório com o Juice Shop e um cartório próprio; aprovou cada etapa antes de ela ir para o repositório. [Time: completar com quem revisou o quê.]

Como controlamos o resultado: toda regra tem teste; cada falha do laboratório tem um teste que falha antes e passa depois; o CI roda tudo a cada push; o gitleaks confere que nenhum segredo entrou no repositório.
```
