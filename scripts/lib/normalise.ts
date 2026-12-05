/**
 * Normalises build-specific hashes in exported HTML so two builds of identical source compare
 * equal: `/_next/static` chunk and css file names, and the Next build id. Chunk names also appear
 * without the `/_next/` prefix (`static/chunks/...`) inside the RSC flight payload.
 *
 * Idempotent, so it can be applied to baseline files that are already normalised.
 */
export function normaliseHtml(html: string): string {
  let result = html;
  const buildId = /\\?"buildId\\?":\\?"([^"\\]+)\\?"/.exec(result)?.[1];
  if (buildId) result = result.split(buildId).join("BUILD_ID");
  return result
    .replace(/((?:\/_next\/)?static\/chunks\/[^"'\s\\]*?)-[0-9a-f]{16}\.js/g, "$1-HASH.js")
    .replace(/(\/_next\/static\/css\/)[0-9a-f]{16}\.css/g, "$1HASH.css");
}
