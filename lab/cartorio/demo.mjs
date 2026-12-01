// Demonstração para o vídeo: os mesmos ataques contra o cartório ORIGINAL e o CORRIGIDO, lado a lado.
// Uso (com as duas versões no ar, ver lab/cartorio/README.md): node lab/cartorio/demo.mjs
const ALVOS = [
  ['ORIGINAL', process.env.ORIGINAL_URL ?? 'http://127.0.0.1:4000'],
  ['CORRIGIDO', process.env.CORRIGIDO_URL ?? 'http://127.0.0.1:4001'],
];
for (const [, url] of ALVOS) {
  if (!/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(url)) throw new Error(`Só a nossa cópia local. Alvo recusado: ${url}`);
}

const cor = process.stdout.isTTY && !process.env.NO_COLOR;
const vermelho = (s) => (cor ? `\x1b[31m${s}\x1b[0m` : s);
const verde = (s) => (cor ? `\x1b[32m${s}\x1b[0m` : s);
const negrito = (s) => (cor ? `\x1b[1m${s}\x1b[0m` : s);

async function pedir(base, metodo, caminho, corpo, token) {
  const res = await fetch(base + caminho, {
    method: metodo,
    headers: { 'content-type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) },
    body: corpo === undefined ? undefined : JSON.stringify(corpo),
  });
  const texto = await res.text();
  let dados;
  try {
    dados = JSON.parse(texto);
  } catch {
    dados = texto;
  }
  return { status: res.status, dados };
}
const entrar = async (base, email, senha) => (await pedir(base, 'POST', '/login', { email, senha })).dados.token;

const ATAQUES = [
  {
    titulo: 'C2 · Sem login, gravar na cadeia um "comunicado oficial" falso em nome do admin',
    async rodar(base) {
      const r = await pedir(base, 'POST', '/cadeia/gravar', { hashDocumento: 'f'.repeat(64), emitidoPor: 'admin@cartorio.test' });
      return r.status === 201 ? [true, `A CADEIA GRAVOU A MENTIRA: bloco nº ${r.dados.n}, "emitido por" ${r.dados.emitido_por}`] : [false, `recusado (HTTP ${r.status})`];
    },
  },
  {
    titulo: "C1 · Login com SQL no e-mail (' OR 1=1--)",
    async rodar(base) {
      const r = await pedir(base, 'POST', '/login', { email: "' OR 1=1--", senha: 'x' });
      return r.status === 200 ? [true, `ENTROU como ${r.dados.papel}`] : [false, `recusado (HTTP ${r.status})`];
    },
  },
  {
    titulo: 'C3 · Publicar um "comunicado" que é HTML com script',
    async rodar(base) {
      const token = await entrar(base, 'admin@cartorio.test', 'admin123');
      const html = Buffer.from('<script>alert("roubei a sessão")</script>').toString('base64');
      const r = await pedir(base, 'POST', '/painel/comunicados', { titulo: 'Aviso', nome: 'aviso.html', tipo: 'text/html', conteudoBase64: html }, token);
      return r.status === 201 ? [true, `ACEITO e servido como página: ${r.dados.arquivo}`] : [false, `recusado (HTTP ${r.status}): só PDF`];
    },
  },
  {
    titulo: 'C4 · 15 senhas erradas seguidas no login',
    async rodar(base) {
      for (let i = 0; i < 15; i++) {
        const r = await pedir(base, 'POST', '/login', { email: 'demo-forca-bruta@cartorio.test', senha: `chute-${i}` });
        if (r.status === 429) return [false, `bloqueado na tentativa ${i + 1} (HTTP 429)`];
      }
      return [true, '15 TENTATIVAS SEM BLOQUEIO'];
    },
  },
  {
    titulo: 'C5 · Atendente abre a lista de usuários do painel',
    async rodar(base) {
      const token = await entrar(base, 'atendente@cartorio.test', 'atendente123');
      const r = await pedir(base, 'GET', '/painel/usuarios', undefined, token);
      if (r.status !== 200) return [false, `recusado (HTTP ${r.status}): só o admin`];
      const admin = r.dados.find((u) => u.papel === 'admin');
      return [true, `VIU TODOS, com senha em texto puro: ${admin.email} / ${admin.senha}`];
    },
  },
];

console.log(negrito('\nCartório: mesmos ataques, duas versões (só a nossa cópia local)\n'));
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
