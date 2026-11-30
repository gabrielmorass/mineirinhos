/**
 * URL do registro assinado publicado pela API (quando existir).
 * Enquanto for null, a extensão usa só o registro embutido em static/registry.signed.json.
 * Mesmo vindo da rede, o registro só é aceito se a assinatura conferir com a chave embutida.
 */
export const REGISTRY_URL: string | null = null;
