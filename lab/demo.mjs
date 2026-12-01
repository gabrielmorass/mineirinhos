// Demonstração para o vídeo: os mesmos ataques contra o Juice Shop ORIGINAL e o CORRIGIDO, lado a lado.
// Uso (com as duas cópias no ar, ver RELATORIO.md): node lab/demo.mjs
// Alvos: ORIGINAL_URL (padrão http://127.0.0.1:3000) e CORRIGIDO_URL (padrão http://127.0.0.1:3001).
import { abrirCarteira, alvoLocal, buscar, chaveDaCarteiraVazada, contaDeTesteComCartao, conteudoDoToken, listarUsuarios, login, tokenDeAdminForjado, UNION_USUARIOS } from './ataques.mjs';

const ALVOS = [
  ['ORIGINAL', alvoLocal(process.env.ORIGINAL_URL ?? 'http://127.0.0.1:3000')],
  ['CORRIGIDO', alvoLocal(process.env.CORRIGIDO_URL ?? 'http://127.0.0.1:3001')],
];

const cor = process.stdout.isTTY && !process.env.NO_COLOR;
const vermelho = (s) => (cor ? `\x1b[31m${s}\x1b[0m` : s);
const verde = (s) => (cor ? `\x1b[32m${s}\x1b[0m` : s);
const negrito = (s) => (cor ? `\x1b[1m${s}\x1b[0m` : s);

const ATAQUES = [
  {
    titulo: "01 · Login com SQL no e-mail (' OR 1=1--), senha qualquer",
    async rodar(base) {
      const r = await login(base, "' OR 1=1--", 'qualquer-coisa');
      if (r.status !== 200) return [false, `recusado (HTTP ${r.status})`];
      const token = JSON.parse(r.body).authentication.token;
      const papel = JSON.parse(Buffer.from(token.split('.')[1], 'base64url').toString()).data.role;
      return [true, `ENTROU como ${JSON.parse(r.body).authentication.umail} (papel: ${papel})`];
    },
  },
  {
    titulo: '02 · Busca de produtos com UNION, sem login',
    async rodar(base) {
      const r = await buscar(base, UNION_USUARIOS);
      // nenhum produto tem "qwert" no nome: tudo o que volta são linhas da tabela Users
      const vazados = r.status === 200 && /@juice-sh\.op/.test(r.body) ? JSON.parse(r.body).data.length : 0;
      return vazados > 0 ? [true, `VAZOU ${vazados} contas com hash de senha`] : [false, `nenhuma conta vazou (HTTP ${r.status})`];
    },
  },
  {
    titulo: '03a · Sessão de admin forjada com a chave do código público',
    async rodar(base) {
      const r = await listarUsuarios(base, tokenDeAdminForjado());
      return r.status === 200 ? [true, 'ACEITA: lista de usuários entregue'] : [false, `recusada (HTTP ${r.status})`];
    },
  },
  {
    titulo: '03b · Chave da carteira derivada da frase do código',
    async rodar(base) {
      const r = await abrirCarteira(base, chaveDaCarteiraVazada());
      return /"success":true/.test(r.body) ? [true, 'CARTEIRA ABERTA (NFT Takeover)'] : [false, `recusada (HTTP ${r.status})`];
    },
  },
  {
    titulo: '04 · Recarga de 1 bilhão na carteira, sem pagar (conta de teste nova)',
    async rodar(base) {
      const conta = await contaDeTesteComCartao(base);
      const r = await conta.recarregar(1_000_000_000);
      const saldo = await conta.saldo();
      return saldo >= 1_000_000_000
        ? [true, `SALDO CRIADO DO NADA: ${saldo.toLocaleString('pt-BR')}`]
        : [false, `recusada (HTTP ${r.status}), saldo ${saldo}`];
    },
  },
  {
    titulo: '05 · 15 senhas erradas seguidas no login (força bruta)',
    async rodar(base) {
      const email = `forca-bruta-${Date.now()}@mineirinhos.test`;
      for (let i = 0; i < 15; i++) {
        const r = await login(base, email, `chute-${i}`);
        if (r.status === 429) return [false, `bloqueado na tentativa ${i + 1} (HTTP 429)`];
      }
      return [true, '15 TENTATIVAS SEM BLOQUEIO'];
    },
  },
  {
    titulo: '06 · O que vai dentro do token de sessão do admin',
    async rodar(base) {
      const l = await login(base, 'admin@juice-sh.op', 'admin123');
      const { data } = conteudoDoToken(JSON.parse(l.body).authentication.token);
      return data.password
        ? [true, `HASH DA SENHA NO TOKEN: ${data.password} (MD5 de "admin123")`]
        : [false, 'token sem senha e sem segredo do 2FA'];
    },
  },
];

console.log(negrito('\nMesmos ataques, duas versões do sistema (só a nossa cópia local)\n'));
let tudoCerto = true;
for (const ataque of ATAQUES) {
  console.log(negrito(ataque.titulo));
  for (const [nome, base] of ALVOS) {
    let funcionou, texto;
    try {
      [funcionou, texto] = await ataque.rodar(base);
    } catch (err) {
      [funcionou, texto] = [null, `sem resposta (${err.cause?.code ?? err.message})`];
    }
    const marca = funcionou === null ? '?' : funcionou ? vermelho('✗ ataque funcionou') : verde('✓ ataque barrado ');
    console.log(`   ${nome.padEnd(10)} ${marca}  ${texto}`);
    if (nome === 'CORRIGIDO' && funcionou !== false) tudoCerto = false;
  }
  console.log('');
}
console.log(tudoCerto ? verde(negrito('Versão corrigida: todos os ataques barrados.')) : vermelho(negrito('Atenção: algum ataque ainda passa na versão corrigida.')));
process.exit(tudoCerto ? 0 : 1);
