import { after, type NextRequest, NextResponse } from "next/server";

import {
  hasSameOriginReferer,
  isBotUserAgent,
  isPrefetchRequest,
  logClick,
} from "@/lib/click-log";
import { resolveOffer } from "@/lib/outbound-resolve";
import { getListingsForProductSlug } from "@/lib/product-pages";

type RouteContext = { params: Promise<{ store: string; slug: string; offer: string }> };

const NO_INDEX = { "X-Robots-Tag": "noindex, nofollow", "Cache-Control": "no-store" };

function redirectTo(target: string): NextResponse {
  // Caminhos internos ficam relativos (Location: /produto/...); lojas são URLs absolutos do catálogo.
  return new NextResponse(null, { status: 302, headers: { ...NO_INDEX, Location: target } });
}

/** Página de produto se o slug existir no catálogo; senão a home. Nunca devolve URLs do pedido. */
function fallbackPath(slug: string): string {
  return getListingsForProductSlug(slug).length > 0 ? `/produto/${slug}` : "/";
}

function refererPath(request: NextRequest): string | null {
  const referer = request.headers.get("referer");
  if (!referer) return null;
  try {
    const path = new URL(referer).pathname;
    return path.slice(0, 120) || null;
  } catch {
    return null;
  }
}

async function handle(request: NextRequest, context: RouteContext, countClick: boolean) {
  const { store, slug, offer } = await context.params;
  const resolved = resolveOffer(store, offer);

  if (!resolved) return redirectTo(fallbackPath(slug));

  // Só conta cliques vindos de uma página do próprio site e que não sejam prefetch.
  // O redirect 302 para a loja é sempre o mesmo, conte ou não.
  const shouldCount =
    countClick &&
    !isBotUserAgent(request.headers.get("user-agent")) &&
    !isPrefetchRequest(request.headers) &&
    hasSameOriginReferer(
      request.headers,
      request.headers.get("x-forwarded-host") ?? request.headers.get("host"),
    );

  if (shouldCount) {
    const record = {
      store: resolved.listing.storeSlug,
      product: resolved.productSlug,
      price: Number.isFinite(resolved.listing.price) ? resolved.listing.price : null,
      page: refererPath(request),
      ts: new Date().toISOString(),
    };
    // Depois da resposta: o registo nunca atrasa nem bloqueia o redirect.
    after(() => logClick(record));
  }

  return redirectTo(resolved.href);
}

export async function GET(request: NextRequest, context: RouteContext) {
  return handle(request, context, true);
}

// HEAD não conta como clique.
export async function HEAD(request: NextRequest, context: RouteContext) {
  return handle(request, context, false);
}
