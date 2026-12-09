"use client";

import Image from "next/image";

import { StoreLink } from "@/components/StoreLink";
import { cleanBaseModel, productImageAlt } from "@/lib/product-display";
import type { HeroHighlight } from "@/lib/hero-highlights";

type HeroHighlightsProps = {
  highlights: HeroHighlight[];
};

function outboundProductName(model: string, storage: string | null): string {
  const name = cleanBaseModel(model);
  const capacity = highlightCapacityLabel(storage);
  if (!capacity || name.toLowerCase().includes(capacity.toLowerCase())) return name;
  return `${name} ${capacity}`;
}

function highlightCapacityLabel(storage: string | null): string | null {
  if (!storage) return null;
  const match = storage.match(/(\d+(?:[.,]\d+)?)\s*(gb|tb)/i);
  if (!match) return null;
  return `${match[1]} ${match[2].toUpperCase()}`;
}

export function HeroHighlights({ highlights }: HeroHighlightsProps) {
  if (highlights.length === 0) return null;

  return (
    <div className="mx-auto mb-2 mt-3 w-full max-w-5xl px-1">
      <div className="scrollbar-hide flex snap-x snap-mandatory gap-2 overflow-x-auto pb-1 md:grid md:grid-cols-5 md:overflow-visible md:snap-none">
        {highlights.map((product) => {
          const capacity = product.priceFrom ? null : highlightCapacityLabel(product.storage);
          return (
            <StoreLink
              key={`${product.storeSlug}-${product.productId}`}
              store={product.storeSlug}
              listingId={product.productId}
              model={product.model}
              storage={product.storage}
              product={outboundProductName(product.model, product.storage)}
              price={product.price}
              className="flex min-h-[44px] min-w-[150px] max-w-[170px] flex-shrink-0 snap-start items-center gap-2 rounded-xl border border-gray-100 bg-white px-3 py-2 transition-all duration-150 hover:border-gray-300 hover:shadow-sm md:min-w-0 md:max-w-none md:w-full"
            >
            <div className="relative h-9 w-9 flex-shrink-0 overflow-hidden rounded-lg bg-gray-50">
              {product.imageUrl ? (
                <Image
                  src={product.imageUrl}
                  alt={productImageAlt(product.model, product.storage, product.storeLabel)}
                  fill
                  className="object-contain p-0.5"
                  sizes="36px"
                />
              ) : (
                <div className="h-full w-full rounded-lg bg-gray-100" />
              )}
            </div>

            <div className="min-w-0 flex-1">
              <p className="truncate text-[11px] font-medium leading-tight text-gray-800">
                {cleanBaseModel(product.model)}
              </p>
              <p className="truncate text-[10px] leading-tight text-gray-400">
                {product.storeLabel}
                {product.priceFrom ? " · a partir de" : capacity ? ` · ${capacity}` : ""}
              </p>
              <p className="text-[12px] font-bold leading-tight text-green-600">
                {product.price.toLocaleString("pt-PT", {
                  style: "currency",
                  currency: "EUR",
                  maximumFractionDigits: 0,
                })}
              </p>
            </div>
            </StoreLink>
          );
        })}
      </div>
    </div>
  );
}
