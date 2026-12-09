import type { ProductSource } from "./types";

/**
 * Fluxo dos links de saída:
 *
 *   <StoreLink>  ->  /ir/<loja>/<produto-slug>/<oferta>  ->  (302)  ->  URL real da loja
 *
 * O URL da loja NUNCA vem do pedido: a rota /ir/ procura a oferta no catálogo
 * (pelo id curto `<oferta>`) e aplica `buildStoreUrl`. Assim não há open redirect.
 */

/** Hash curto e estável (cyrb53) do id da oferta, igual no cliente e no servidor. */
export function offerKey(listingId: string): string {
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < listingId.length; i++) {
    const ch = listingId.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Caminho interno `/ir/<loja>/<produto-slug>/<oferta>` para uma oferta. */
export function buildOutboundPath(store: string, productSlug: string, listingId: string): string {
  return `/ir/${encodeURIComponent(store)}/${encodeURIComponent(productSlug)}/${offerKey(listingId)}`;
}

/**
 * Ponto central para construir os links de saída para as lojas parceiras.
 *
 * Hoje a configuração de afiliados está vazia, por isso `buildStoreUrl` devolve
 * exactamente o URL que recebe (o mesmo href que o site já usa).
 *
 * Como activar afiliados para uma loja (quando o Artur estiver inscrito):
 *
 * 1. Parâmetro na query string (ex.: `?tag=...`, `?cuid=...`):
 *      refurbed: { type: "query", params: { tag: "O_TEU_ID" } },
 *    Se o URL já tiver esse parâmetro, o valor é substituído (não duplica).
 *
 * 2. Link "wrapper" da rede (ex.: Awin, que redirecciona para a loja):
 *      certideal: {
 *        type: "wrapper",
 *        template: "https://www.awin1.com/cread.php?awinmid=MID&awinaffid=AFFID&ued={url}",
 *      },
 *    `{url}` é substituído pelo URL da loja codificado (encodeURIComponent).
 *
 * Quando uma regra é aplicada, o componente `StoreLink` acrescenta `sponsored`
 * ao `rel` do link (recomendação do Google para links pagos/afiliados).
 *
 * Nota: `lib/affiliate.ts` tem templates antigos (todos com tag "PLACEHOLDER",
 * portanto sem efeito). Quando houver afiliados reais, configurar só aqui.
 */

export type AffiliateRule =
  | { type: "query"; params: Record<string, string> }
  | { type: "wrapper"; template: string };

export const AFFILIATE_BY_STORE: Partial<Record<ProductSource, AffiliateRule>> = {
  // Sem afiliados activos. Exemplos no comentário acima.
};

export type StoreUrlResult = {
  href: string;
  /** true só quando foi aplicado um parâmetro/wrapper de afiliado. */
  affiliateApplied: boolean;
};

export function buildStoreUrl(store: string, url: string): StoreUrlResult {
  const unchanged: StoreUrlResult = { href: url, affiliateApplied: false };

  if (!url || url === "#") return unchanged;

  const rule = AFFILIATE_BY_STORE[store as ProductSource];
  if (!rule) return unchanged;

  try {
    if (rule.type === "query") {
      const entries = Object.entries(rule.params).filter(([, value]) => value.trim() !== "");
      if (entries.length === 0) return unchanged;

      const parsed = new URL(url);
      for (const [key, value] of entries) {
        parsed.searchParams.set(key, value);
      }
      return { href: parsed.toString(), affiliateApplied: true };
    }

    if (!rule.template.includes("{url}")) return unchanged;
    const href = rule.template.replaceAll("{url}", encodeURIComponent(url));
    return { href, affiliateApplied: href !== url };
  } catch {
    // URL inválido: não mexer no link.
    return unchanged;
  }
}
