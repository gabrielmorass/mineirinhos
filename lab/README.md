# Laboratório de segurança

**Regra inegociável:** só testamos a **nossa cópia**, rodando na nossa máquina e escutando só em `127.0.0.1`. Nunca os sistemas da Glina, de outro time ou de terceiros.

## Qual sistema usamos e por quê

O enunciado do desafio 10 diz que a organização publica um sistema propositalmente vulnerável. Em 30/11/2026 não encontramos esse pacote no site do Hacklab. O guia do desafio prevê esse caso: "se não houver pacote fornecido pela organização, documente uma aplicação de treino escolhida como substituta". Escolhemos o **OWASP Juice Shop**, que o próprio guia cita.

| Item | Valor |
| --- | --- |
| Aplicação | [OWASP Juice Shop](https://owasp.org/projects/juice-shop) (licença MIT) |
| Versão examinada | **v20.5.0** (tag `v20.5.0`, commit `ab1f993`) |
| Imagem Docker | `bkimminich/juice-shop:v20.5.0` · `sha256:c9fee339f833aafdcd7da115c9b99409f2766de5e2882f0267838efafbfedd09` |
| Por que serve | Tem as mesmas áreas do enunciado: login, painel de administração, envio de arquivos, banco de dados (SQLite) e rotinas que falam com a rede de teste Sepolia (carteira, NFT) |

Se a organização publicar o pacote oficial antes da entrega, avaliamos migrar e registramos a decisão aqui.

## Como subir a nossa cópia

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
