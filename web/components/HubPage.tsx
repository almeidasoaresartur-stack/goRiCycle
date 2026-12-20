import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { HubProductGrid } from "@/components/HubProductGrid";
import { JsonLd } from "@/components/JsonLd";
import { RelatedBlogPosts } from "@/components/RelatedBlogPosts";
import { SiteFooter } from "@/components/SiteFooter";
import {
  formatModelosOfertas,
  getHub,
  getHubCatalog,
  getRelatedBlogPosts,
  IPHONE_HUB_PATH,
  type HubId,
} from "@/lib/hubs";
import { getCatalogStats } from "@/lib/products";
import { canonicalPath } from "@/lib/seo";
import { buildItemListJsonLd } from "@/lib/structured-data";

export function generateHubMetadata(hubId: HubId): Metadata {
  const hub = getHub(hubId);
  const canonical = canonicalPath(hub.path);

  return {
    title: hub.metaTitle,
    description: hub.metaDescription,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      siteName: "goRiCycle",
      title: hub.metaTitle,
      description: hub.metaDescription,
      url: canonical,
      locale: "pt_PT",
    },
  };
}

type HubPageProps = {
  hubId: HubId;
};

export function HubPage({ hubId }: HubPageProps) {
  const hub = getHub(hubId);
  const catalog = getHubCatalog(hub);
  const posts = getRelatedBlogPosts(hub.relatedBlogSlugs);
  const stats = getCatalogStats();

  return (
    <>
      <JsonLd
        data={buildItemListJsonLd(
          catalog.products.map((product) => ({
            url: canonicalPath(product.href),
            name: `${product.name} Recondicionado`,
          })),
        )}
      />
      <main className="flex-1 bg-[#F8FAFC]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8">
          <Breadcrumbs
            items={[
              { label: "goRiCycle", href: "/" },
              { label: hub.label, href: hub.path },
            ]}
          />

          <p className="text-sm font-medium uppercase tracking-wider text-emerald-600">
            {hub.kind === "brand" ? "Marca" : "Categoria"}
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            {hub.title}
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            {formatModelosOfertas(catalog.totalModels, catalog.totalOffers)} no catálogo indexável
          </p>

          <div className="mt-8 max-w-3xl space-y-4 text-base leading-relaxed text-slate-700">
            {hub.intro.map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </div>

          {hubId === "smartphones" || hubId === "apple" ? (
            <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-emerald-200/80 bg-emerald-50/70 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Procuras especificamente um iPhone recondicionado?
                </p>
                <p className="mt-1 text-sm text-slate-600">
                  Explora todos os modelos de iPhone disponíveis em Portugal, organizados por geração
                  com preços mínimos atualizados.
                </p>
              </div>
              <Link
                href={IPHONE_HUB_PATH}
                className="inline-flex shrink-0 items-center justify-center rounded-xl bg-emerald-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-950"
              >
                Ver iPhone recondicionado →
              </Link>
            </div>
          ) : null}

          <HubProductGrid hub={hub} catalog={catalog} />
          <RelatedBlogPosts posts={posts} />
        </div>
      </main>

      <SiteFooter
        totalProducts={stats.totalProducts}
        uniqueModels={stats.uniqueModels}
        lastScraped={stats.lastScraped}
        brandCounts={stats.brandCounts}
      />
    </>
  );
}
