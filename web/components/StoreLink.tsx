"use client";

import type { AnchorHTMLAttributes, MouseEvent, ReactNode } from "react";
import { track } from "@vercel/analytics";

import { buildOutboundPath } from "@/lib/outbound";
import { slugify } from "@/lib/slugify";

type StoreLinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href" | "rel"> & {
  /** Slug da loja (iservices, refurbed, swappie, certideal, callphone). */
  store: string;
  /** Id da oferta no catálogo (ProductListing.id). */
  listingId: string;
  /** Modelo e capacidade da oferta, para o slug do produto (contadores e fallback). */
  model: string;
  storage?: string | null;
  /** Nome legível do produto para o evento (modelo + capacidade). */
  product: string;
  price?: number | null;
  children: ReactNode;
};

/**
 * Link <a> normal para uma loja parceira. O href aponta para `/ir/<loja>/<produto>/<oferta>`,
 * que regista o clique no servidor e faz 302 para o URL real da loja (com afiliado, se houver).
 * Os URLs das lojas já não aparecem no HTML.
 *
 * Também envia `store_click` ao Vercel Web Analytics (sem cookies; só regista no plano Pro).
 * Nunca bloqueia a navegação.
 */
export function StoreLink({
  store,
  listingId,
  model,
  storage,
  product,
  price,
  children,
  onClick,
  onAuxClick,
  ...rest
}: StoreLinkProps) {
  const href =
    store && listingId ? buildOutboundPath(store, slugify(model, storage), listingId) : "#";

  const sendEvent = () => {
    try {
      track("store_click", {
        store,
        product,
        price: typeof price === "number" && Number.isFinite(price) ? price : null,
        page: typeof window !== "undefined" ? window.location.pathname : null,
      });
    } catch {
      // Tracking nunca pode impedir a ida para a loja.
    }
  };

  const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
    sendEvent();
    onClick?.(event);
  };

  // Clique com o botão do meio (novo separador) não dispara onClick.
  const handleAuxClick = (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.button === 1) sendEvent();
    onAuxClick?.(event);
  };

  return (
    <a
      target="_blank"
      {...rest}
      href={href}
      // `noreferrer` passa a `referrerPolicy="same-origin"`: o /ir/ recebe a página de origem,
      // mas a loja continua a não receber referrer.
      rel="noopener nofollow sponsored"
      referrerPolicy="same-origin"
      onClick={handleClick}
      onAuxClick={handleAuxClick}
    >
      {children}
    </a>
  );
}
