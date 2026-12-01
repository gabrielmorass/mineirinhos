/**
 * Registro assinado publicado junto com a página pública (GitHub Pages, a cada push na main).
 * A extensão compara com o registro embutido e fica com o mais recente, desde que a assinatura confira
 * com a chave embutida. Nem quem controla o servidor consegue forjar um "oficial".
 * null = usar só o registro embutido em static/registry.signed.json.
 */
export const REGISTRY_URL: string | null = 'https://gabrielmorass.github.io/mineirinhos/registry.signed.json';

/** Página pública "Isto é oficial?": o botão "Sair daqui" leva para ela, já com o endereço explicado. */
export const PAGINA_URL = 'https://gabrielmorass.github.io/mineirinhos/';
