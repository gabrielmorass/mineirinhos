import { verifySignedRegistry, type Registry } from './registry.ts';

/**
 * Escolhe o registro oficial a usar, entre várias fontes (o embutido na extensão e o publicado na rede).
 * Regras:
 * - só vale registro com assinatura válida e dentro da validade;
 * - anti-rollback: nunca troca por um registro emitido ANTES do que já temos;
 * - o registro em uso também vence: vencido, ele sai da disputa (o cache não segura informação velha);
 * - nenhuma fonte válida → erro, e a interface diz "não consigo confirmar", sem selo.
 */

export interface FonteDeRegistro {
  nome: string;
  buscar: () => Promise<unknown>;
}

export interface Escolha {
  registry: Registry;
  fonte: string;
}

export async function escolherRegistro(
  fontes: readonly FonteDeRegistro[],
  publicKeyB64: string,
  atual: Registry | null,
  agora: Date = new Date(),
  avisar: (msg: string) => void = () => undefined,
): Promise<Escolha> {
  const candidatos: Escolha[] = [];
  if (atual && Date.parse(atual.expiresAt) > agora.getTime()) candidatos.push({ registry: atual, fonte: 'em uso' });

  for (const fonte of fontes) {
    try {
      const r = await verifySignedRegistry(await fonte.buscar(), publicKeyB64, agora);
      if (r.ok) candidatos.push({ registry: r.registry, fonte: fonte.nome });
      else avisar(`registro recusado (${fonte.nome}): ${r.reason}`);
    } catch (err) {
      avisar(`falha ao buscar o registro (${fonte.nome}): ${err instanceof Error ? err.message : String(err)}`);
    }
  }

  // O mais recente vence; empate fica com o que veio primeiro (o que já está em uso).
  let melhor: Escolha | undefined;
  for (const c of candidatos) {
    if (!melhor || Date.parse(c.registry.issuedAt) > Date.parse(melhor.registry.issuedAt)) melhor = c;
  }
  if (!melhor) throw new Error('Nenhum registro oficial válido disponível.');
  return melhor;
}
