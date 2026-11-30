// Gera o par de chaves Ed25519 do registro.
// A chave privada vai para ../keys/ (fora do git). A pública é escrita em src/core/publicKey.ts.
// Uso: npm run keygen [-- --force]
import { generateKeyPairSync } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const keysDir = new URL('../keys/', root);
const privatePath = new URL('registry-private.pem', keysDir);
const publicTs = new URL('src/core/publicKey.ts', root);

if (existsSync(privatePath) && !process.argv.includes('--force')) {
  console.error('Já existe uma chave privada em keys/registry-private.pem. Use --force para substituir.');
  console.error('Atenção: trocar a chave invalida o registro assinado atual e exige rodar "npm run sign".');
  process.exit(1);
}

const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const jwk = publicKey.export({ format: 'jwk' });
if (!jwk.x) throw new Error('não foi possível exportar a chave pública');
const publicB64 = Buffer.from(jwk.x, 'base64url').toString('base64');
const keyId = `mineirinhos-${new Date().toISOString().slice(0, 10)}`;

await mkdir(keysDir, { recursive: true });
await writeFile(privatePath, privateKey.export({ format: 'pem', type: 'pkcs8' }), { mode: 0o600 });
await writeFile(
  publicTs,
  `// Gerado por scripts/keygen.ts. Não edite à mão.
// Chave pública Ed25519 que confere a assinatura do registro oficial.
export const REGISTRY_PUBLIC_KEY = '${publicB64}';
export const REGISTRY_KEY_ID = '${keyId}';
`,
);

console.log(`Chave privada: keys/registry-private.pem (NÃO versionar; faça backup seguro)`);
console.log(`Chave pública: src/core/publicKey.ts (${keyId})`);
