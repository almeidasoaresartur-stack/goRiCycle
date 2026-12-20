import type { ProductListing } from "./marketplace";
import { resolveProductBrand } from "./marketplace";
import {
  buildProductSlugIndexationMap,
  formatProductPageName,
  listingProductSlug,
  loadAllProducts,
  productSlugFamilyKey,
} from "./product-pages";
import { storageGbFromProductSlug } from "./storage";

export type StorageVariantLink = {
  slug: string;
  href: string;
  storageLabel: string;
  storageGb: number;
  minPrice: number;
  isCurrent: boolean;
};

export type SiblingProductLink = {
  slug: string;
  href: string;
  name: string;
  minPrice: number;
  storeCount: number;
  offerCount: number;
  brand: string | null;
};

export type StoreWarrantyEntry = {
  storeSlug: string;
  store: string;
  warrantyMonths: number;
  minPrice: number;
  offerCount: number;
};

function formatStorageGbLabel(gb: number): string {
  if (gb === 1024) return "1 TB";
  return `${gb} GB`;
}

function getIndexableGroupedBySlug(): Map<string, ProductListing[]> {
  const listings = loadAllProducts().filter((listing) => listing.isAvailable !== false);
  const indexation = buildProductSlugIndexationMap(listings);
  const grouped = new Map<string, ProductListing[]>();

  for (const listing of listings) {
    const slug = listingProductSlug(listing);
    if (!indexation.get(slug)?.indexable) continue;
    const group = grouped.get(slug);
    if (group) group.push(listing);
    else grouped.set(slug, [listing]);
  }

  for (const group of grouped.values()) {
    group.sort((a, b) => a.price - b.price);
  }

  return grouped;
}

/** Outras capacidades do mesmo modelo existentes no catálogo indexável (ex.: 128 GB / 256 GB / 512 GB). */
export function getStorageVariantsForSlug(currentSlug: string): StorageVariantLink[] {
  const grouped = getIndexableGroupedBySlug();
  const targetFamily = productSlugFamilyKey(currentSlug);
  const variants: StorageVariantLink[] = [];

  for (const [slug, group] of grouped) {
    if (productSlugFamilyKey(slug) !== targetFamily) continue;
    const gb = storageGbFromProductSlug(slug);
    if (gb == null) continue;
    const best = group[0];
    if (!best) continue;

    variants.push({
      slug,
      href: `/produto/${slug}`,
      storageLabel: formatStorageGbLabel(gb),
      storageGb: gb,
      minPrice: best.price,
      isCurrent: slug === currentSlug,
    });
  }

  variants.sort((a, b) => a.storageGb - b.storageGb || a.slug.localeCompare(b.slug));
  return variants;
}

function parseIPhoneGenNumber(model: string): number | null {
  const match = model.toLowerCase().match(/\biphone\s*(1\d|[78])(?:e)?\b/);
  if (!match) return null;
  const num = Number.parseInt(match[1], 10);
  return Number.isFinite(num) ? num : null;
}

function isIPhoneListing(listing: ProductListing): boolean {
  const brand = resolveProductBrand(listing)?.toLowerCase();
  return brand === "apple" && listing.tech === "smartphones" && /iphone/i.test(listing.model);
}

/** 3–4 modelos irmãos / relacionados dinâmicos (mesma marca/categoria, famílias distintas). */
export function getRelatedSiblingProducts(
  currentSlug: string,
  currentListing: ProductListing,
  limit = 4,
): SiblingProductLink[] {
  const grouped = getIndexableGroupedBySlug();
  const currentFamily = productSlugFamilyKey(currentSlug);
  const currentBrand = resolveProductBrand(currentListing)?.toLowerCase() ?? null;
  const currentStorageGb = storageGbFromProductSlug(currentSlug);
  const currentIsIPhone = isIPhoneListing(currentListing);
  const currentIPhoneGen = currentIsIPhone ? parseIPhoneGenNumber(currentListing.model) : null;

  // Pick one best representative slug per distinct model family
  const bestByFamily = new Map<
    string,
    { slug: string; best: ProductListing; group: ProductListing[]; storageDiff: number }
  >();

  for (const [slug, group] of grouped) {
    const family = productSlugFamilyKey(slug);
    if (family === currentFamily) continue;
    const best = group[0];
    if (!best) continue;

    if (best.tech !== currentListing.tech) continue;
    const brand = resolveProductBrand(best)?.toLowerCase() ?? null;
    if (currentBrand && brand !== currentBrand) continue;
    if (currentIsIPhone && !/iphone/i.test(best.model)) continue;

    const gb = storageGbFromProductSlug(slug);
    const storageDiff =
      currentStorageGb != null && gb != null ? Math.abs(gb - currentStorageGb) : 10_000;

    const existing = bestByFamily.get(family);
    if (
      !existing ||
      storageDiff < existing.storageDiff ||
      (storageDiff === existing.storageDiff && best.price < existing.best.price)
    ) {
      bestByFamily.set(family, { slug, best, group, storageDiff });
    }
  }

  const candidates = Array.from(bestByFamily.values()).map((entry) => {
    const priceDiff = Math.abs(entry.best.price - currentListing.price);
    let score = priceDiff;

    if (currentIPhoneGen != null) {
      const candidateGen = parseIPhoneGenNumber(entry.best.model);
      if (candidateGen != null) {
        const genDiff = Math.abs(candidateGen - currentIPhoneGen);
        // Strongly favour same generation (Pro/Plus/base) and adjacent generations (+/- 1)
        score = genDiff * 180 + priceDiff * 0.25;
      } else {
        score = 1000 + priceDiff;
      }
    }

    return {
      score,
      link: {
        slug: entry.slug,
        href: `/produto/${entry.slug}`,
        name: formatProductPageName(entry.best.model, entry.best.storage),
        minPrice: entry.best.price,
        storeCount: new Set(entry.group.map((item) => item.storeSlug)).size,
        offerCount: entry.group.length,
        brand: resolveProductBrand(entry.best),
      },
    };
  });

  candidates.sort((a, b) => a.score - b.score || a.link.minPrice - b.link.minPrice);
  return candidates.slice(0, limit).map((item) => item.link);
}

/** Metadados reais por loja a partir das ofertas ativas do modelo (sem dados inventados). */
export function getStoreWarrantyBreakdown(listings: ProductListing[]): StoreWarrantyEntry[] {
  const byStore = new Map<string, StoreWarrantyEntry>();

  for (const listing of listings) {
    const existing = byStore.get(listing.storeSlug);
    if (!existing) {
      byStore.set(listing.storeSlug, {
        storeSlug: listing.storeSlug,
        store: listing.store,
        warrantyMonths: listing.warrantyMonths,
        minPrice: listing.price,
        offerCount: 1,
      });
    } else {
      existing.offerCount += 1;
      if (listing.price < existing.minPrice) existing.minPrice = listing.price;
      if (listing.warrantyMonths > existing.warrantyMonths) {
        existing.warrantyMonths = listing.warrantyMonths;
      }
    }
  }

  return Array.from(byStore.values()).sort((a, b) => a.minPrice - b.minPrice);
}

/** Data mais recente de verificação nas ofertas do modelo (ou fallback do catálogo). */
export function getLatestVerificationDate(
  listings: ProductListing[],
  fallbackIso: string | null,
): string | null {
  const timestamps = listings
    .map((listing) => listing.scrapedAt)
    .filter((value): value is string => Boolean(value))
    .map((value) => Date.parse(value))
    .filter((ts) => Number.isFinite(ts));

  const latestTs = timestamps.length
    ? Math.max(...timestamps)
    : fallbackIso && Number.isFinite(Date.parse(fallbackIso))
      ? Date.parse(fallbackIso)
      : null;

  if (latestTs == null) return null;

  return new Intl.DateTimeFormat("pt-PT", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Europe/Lisbon",
  }).format(new Date(latestTs));
}
