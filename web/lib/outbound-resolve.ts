import { getAllListings } from "./load-listings";
import { buildStoreUrl, offerKey } from "./outbound";
import { listingProductSlug } from "./product-pages";
import { resolveListingUrl } from "./product-urls";
import type { ProductListing } from "./marketplace";

let offerIndex: Map<string, ProductListing> | null = null;

function getOfferIndex(): Map<string, ProductListing> {
  if (offerIndex) return offerIndex;
  const index = new Map<string, ProductListing>();
  for (const listing of getAllListings()) {
    const key = offerKey(listing.id);
    if (!index.has(key)) index.set(key, listing);
  }
  offerIndex = index;
  return index;
}

export type ResolvedOffer = {
  listing: ProductListing;
  productSlug: string;
  /** URL final da loja (com afiliado, se configurado). */
  href: string;
};

/**
 * Resolve uma oferta só a partir do catálogo do servidor.
 * `store` e `offer` do pedido são apenas chaves de pesquisa, nunca URLs.
 */
export function resolveOffer(store: string, offer: string): ResolvedOffer | null {
  const listing = getOfferIndex().get(offer);
  if (!listing || listing.storeSlug !== store) return null;

  // Mesmo URL que as páginas usavam antes (mesmos argumentos que page.tsx / grelha / destaques).
  const storeUrl = resolveListingUrl({
    store: listing.storeSlug,
    model: listing.model,
    storage: listing.storage,
    url: listing.url,
    affiliateEnabled: listing.storeSlug === "swappie" || listing.storeSlug === "refurbed",
  });
  if (!/^https?:\/\//i.test(storeUrl)) return null;

  return {
    listing,
    productSlug: listingProductSlug(listing),
    href: buildStoreUrl(listing.storeSlug, storeUrl).href,
  };
}
