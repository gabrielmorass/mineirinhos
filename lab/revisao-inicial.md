# Revisão inicial do sistema vulnerável (sem código)

**Sistema:** OWASP Juice Shop v20.5.0, a nossa cópia local (ver [README](README.md)).
**Método:** leitura do código-fonte e do mapa de rotas (`server.ts`). Ainda não exploramos nada. Cada ponto abaixo é uma **suspeita fundamentada** e vira uma prova na nossa cópia na Etapa 3.2.
**Data:** 30/11/2026.

## Resumo

O sistema confia demais no que chega do usuário. Monta consultas ao banco colando o texto digitado, guarda segredos dentro do código, protege telas só no navegador e aceita valores de dinheiro sem conferir. Para um sistema que escreve num registro financeiro, isso basta: ninguém precisa quebrar a blockchain, basta fazer o sistema escrever a mentira.

| # | Área | Onde parece frágil | Por quê | Gravidade estimada |
| --- | --- | --- | --- | --- |
| 1 | Login e banco | A consulta de login junta o e-mail digitado direto no texto do SQL (`routes/login.ts`) | Quem digita um trecho de SQL no e-mail muda a pergunta feita ao banco e pode entrar como outra pessoa, inclusive o administrador, sem senha | Crítica |
| 2 | Banco | A busca de produtos faz o mesmo com o termo pesquisado (`routes/search.ts`) | Uma busca pode ler outras tabelas, como a de usuários com os hashes de senha, sem login nenhum | Crítica |
| 3 | Segredos no código | A chave privada que assina as sessões (JWT) está escrita no código (`lib/insecurity.ts`). A frase de recuperação de uma carteira Ethereum também (`routes/checkKeys.ts`) | Quem lê o código (repositório, imagem Docker, vazamento) consegue forjar uma sessão de qualquer usuário ou controlar a carteira. Segredo no código não se troca sem novo deploy | Crítica |
| 4 | Senhas | As senhas são guardadas com MD5, sem sal (`lib/insecurity.ts`) | MD5 é rápido demais: um hash vazado pela falha 2 é quebrado em segundos com tabelas prontas | Alta |
| 5 | Carteira (registro financeiro) | A rota que adiciona saldo à carteira aceita o valor enviado sem validar (`routes/wallet.ts`) | Valor negativo, gigante ou de outro tipo pode chegar direto ao saldo. É o "sistema que grava no registro" escrevendo o que o atacante quer | Alta |
| 6 | Limite de requisições | O login não tem limite de tentativas. A redefinição de senha tem, mas identifica a pessoa pelo cabeçalho `X-Forwarded-For`, que o próprio cliente escolhe (`server.ts`) | Força bruta no login sem freio. No reset, basta trocar o cabeçalho a cada tentativa para nunca ser bloqueado | Alta |
| 7 | Painel de administração | A tela `/#/administration` é protegida por uma checagem no navegador (`AdminGuard`, no Angular) | Proteção no navegador não é proteção: o que vale é a checagem em cada rota do servidor. Precisamos conferir quais dados do painel a API entrega sem ser admin | Média (a confirmar) |
| 8 | Cadastro | A criação de usuário aceita o campo `role` vindo do cliente, com só uma condição especial no modelo (`models/user.ts`) | Atribuição em massa: quem cria conta pode tentar já nascer administrador | Alta (a confirmar) |
| 9 | Envio de arquivos | O upload aceita ZIP, XML e YAML e processa o conteúdo (`routes/fileUpload.ts`) | Arquivo montado de propósito pode escrever fora da pasta (ZIP com `../`), ler arquivos do servidor (XML com entidade externa) ou travar o processo (YAML) | Alta |
| 10 | Arquivos expostos | `/ftp`, `/encryptionkeys` e `/support/logs` listam o conteúdo das pastas | Backups, chaves públicas e logs de acesso ficam à mostra para quem souber o caminho | Média |
| 11 | Cabeçalhos | CORS aberto para qualquer origem e proteção contra XSS desligada (`server.ts`) | Facilita que um site de golpe use a API em nome do usuário e que scripts injetados rodem | Média |

## Matriz de ameaças pedida pelo guia

| Ameaça | Onde aparece | Suspeitas ligadas |
| --- | --- | --- |
| Acesso indevido a outro perfil | Login sem senha (SQL), sessão forjada com a chave do código, cadastro como admin | 1, 3, 8 |
| Entrada não validada | E-mail, busca, saldo da carteira, arquivos enviados | 1, 2, 5, 9 |
| Sessão expirada | O token vale 6 horas e fica num mapa em memória. Falta conferir se sair da conta invalida o token | 3 (a confirmar na 3.2) |
| Segredo exposto no código de treino | Chave de assinatura das sessões e frase de recuperação da carteira | 3 |

## O que decidimos atacar primeiro

Para o nível médio precisamos de pelo menos 3 falhas provadas, corrigidas e testadas. Começamos pelas que mais se parecem com o risco do enunciado ("fazer o sistema escrever a mentira") e que têm correção clara:

1. **SQL injection no login e na busca** (1 e 2): consulta parametrizada.
2. **Segredos no código** (3): chave de assinatura e frase da carteira vão para variáveis de ambiente (`.env`).
3. **Saldo da carteira sem validação** (5): validação com esquema (valor positivo, com limite).
4. **Limite de requisições contornável** (6): limite no login e chave do limite pelo IP real.

Depois, se der tempo: senhas com bcrypt (4), cadastro como admin (8) e upload (9).

## O que aconteceu depois

As suspeitas 1, 2, 3, 5 e 6 foram **confirmadas na nossa cópia, corrigidas e cobertas por testes**: viraram as falhas 01 a 05 do [relatório](RELATORIO.md). A revisão acima ficou como estava, para mostrar o raciocínio antes dos ataques.
