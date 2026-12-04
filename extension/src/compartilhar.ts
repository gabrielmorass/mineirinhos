/**
 * Texto recebido pelo "Compartilhar" do celular (Web Share Target, ver web/manifest.webmanifest).
 * Cada app manda o conteúdo num campo: o WhatsApp usa "text"; navegadores mandam "url" e "title".
 * Juntamos tudo sem repetir o que já está no texto.
 */
export const LIMITE_COMPARTILHADO = 100_000;

export function textoCompartilhado(params: URLSearchParams): string {
  const titulo = (params.get('title') ?? '').trim();
  const texto = (params.get('text') ?? '').trim();
  const link = (params.get('url') ?? '').trim();
  const partes: string[] = [];
  if (titulo && !texto.includes(titulo)) partes.push(titulo);
  if (texto) partes.push(texto);
  if (link && !texto.includes(link)) partes.push(link);
  return partes.join('\n').slice(0, LIMITE_COMPARTILHADO);
}
