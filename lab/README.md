# Laboratório de segurança

**Regra inegociável:** só testamos a **nossa cópia**, rodando na nossa máquina e escutando só em `127.0.0.1`. Nunca os sistemas da Glina, de outro time ou de terceiros.

## Qual sistema usamos e por quê

Em 01/12/2026 a organização confirmou: **ela não fornece sistema para os testes de segurança do desafio 10, e o laboratório deve ser montado pela própria equipe.** O nosso tem duas partes:

1. **OWASP Juice Shop v20.5.0**, uma aplicação de treino citada no guia do desafio. Ela cobre login, painel, envio de arquivos e banco de dados. Corrigimos 6 falhas, com testes (ver [RELATORIO.md](RELATORIO.md)).
2. **[Cartório](cartorio/)**, um sistema pequeno **escrito pelo time**, com falhas plantadas de propósito. Ele cobre o que o Juice Shop não tem: **a rotina que grava na cadeia** ("fazer o sistema escrever a mentira"). Corrigimos 5 falhas, com testes.

| Item | Valor |
| --- | --- |
| Aplicação | [OWASP Juice Shop](https://owasp.org/projects/juice-shop) (licença MIT) |
| Versão examinada | **v20.5.0** (tag `v20.5.0`, commit `ab1f993`) |
| Imagem Docker | `bkimminich/juice-shop:v20.5.0` · `sha256:c9fee339f833aafdcd7da115c9b99409f2766de5e2882f0267838efafbfedd09` |
| Por que serve | Tem as mesmas áreas do enunciado: login, painel de administração, envio de arquivos, banco de dados (SQLite). As rotinas de carteira e NFT só **leem** a rede de teste Sepolia: não há rotina que grava, e por isso existe o cartório |

## Como subir a nossa cópia do Juice Shop

(O cartório não precisa de Docker: ver [cartorio/README.md](cartorio/README.md#como-rodar).)

Pré-requisito: Docker.

```bash
# 1. Aplicação rodando, acessível só nesta máquina
docker run -d --name mineirinhos-juice -p 127.0.0.1:3000:3000 bkimminich/juice-shop:v20.5.0

# 2. Conferir a versão
curl http://127.0.0.1:3000/rest/admin/application-version   # {"version":"20.5.0"}

# 3. Código-fonte da mesma versão (para ler e corrigir). Fica fora do git: lab/sistema/ está no .gitignore
git clone --depth 1 --branch v20.5.0 https://github.com/juice-shop/juice-shop.git lab/sistema/juice-shop
```

Para parar: `docker rm -f mineirinhos-juice`. Cada vez que o contêiner sobe, o banco volta ao estado inicial.

As rotinas de NFT e carteira tentam se conectar à Sepolia por um provedor externo, usando a variável `ALCHEMY_API_KEY`. **Não configuramos essa chave**: assim a nossa cópia não manda nada para a rede de teste pública.

## Como organizamos o trabalho

| Pasta ou arquivo | O que tem |
| --- | --- |
| `revisao-inicial.md` | Revisão sem código: onde o sistema parece frágil e por quê (nível fácil) |
| `falhas/NN-nome.md` | Uma falha por arquivo: gravidade, reprodução na nossa cópia, impacto, causa, correção e teste |
| `correcoes/` | Nossas correções como patches sobre a v20.5.0. Assim o repositório não carrega uma cópia inteira do Juice Shop, e cada mudança fica visível |
| `testes/` | Testes que **falham** na versão original e **passam** depois da correção |
| `RELATORIO.md` | Falhas ordenadas por gravidade, com link para o commit e o teste de cada uma |

Contas, senhas e segredos que aparecem no laboratório são os de treino do próprio Juice Shop, exclusivos desta cópia local. Não copiamos chaves do código dele para este repositório.
