// Assina registry/registry.source.json e grava static/registry.signed.json.
// Uso: npm run sign [-- --days 90]
import { createPrivateKey, createPublicKey, sign } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { canonicalize } from '../src/core/canonical.ts';
import { REGISTRY_KEY_ID, REGISTRY_PUBLIC_KEY } from '../src/core/publicKey.ts';
import { validatePayload, verifySignedRegistry, type RegistryPayload, type SignedRegistry } from '../src/core/registry.ts';

const root = new URL('../', import.meta.url);
const daysArg = process.argv.indexOf('--days');
const days = daysArg > 0 ? Number(process.argv[daysArg + 1]) : 90;
if (!Number.isFinite(days) || days <= 0 || days > 366) throw new Error('--days deve ser entre 1 e 366');

const source = JSON.parse(await readFile(new URL('registry/registry.source.json', root), 'utf8'));
const now = new Date();
const payload: RegistryPayload = validatePayload({
  version: 1,
  issuer: source.issuer,
  issuedAt: now.toISOString(),
  expiresAt: new Date(now.getTime() + days * 86_400_000).toISOString(),
  entries: source.entries,
});

let pem: string;
try {
  pem = await readFile(new URL('../keys/registry-private.pem', root), 'utf8');
} catch {
  console.error('Chave privada não encontrada em keys/registry-private.pem. Rode "npm run keygen" ou peça a chave a quem a guarda.');
  process.exit(1);
}
const privateKey = createPrivateKey(pem);

const derived = createPublicKey(privateKey).export({ format: 'jwk' }).x ?? '';
if (Buffer.from(derived, 'base64url').toString('base64') !== REGISTRY_PUBLIC_KEY) {
  console.error('A chave privada não corresponde a src/core/publicKey.ts. Rode "npm run keygen" de novo ou use a chave certa.');
  process.exit(1);
}

const signature = sign(null, Buffer.from(canonicalize(payload), 'utf8'), privateKey).toString('base64');
const doc: SignedRegistry = { payload, signature, keyId: REGISTRY_KEY_ID };

const check = await verifySignedRegistry(doc, REGISTRY_PUBLIC_KEY, now);
if (!check.ok) throw new Error(`Autoverificação falhou: ${check.reason}`);

await writeFile(new URL('static/registry.signed.json', root), JSON.stringify(doc, null, 2) + '\n');
console.log(`Registro assinado: ${payload.entries.length} itens, válido até ${payload.expiresAt} (${REGISTRY_KEY_ID}).`);
