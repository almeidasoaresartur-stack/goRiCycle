import type { Metadata } from "next";
import Link from "next/link";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { JsonLd } from "@/components/JsonLd";
import { ProductCardImage } from "@/components/ProductCardImage";
import { RelatedBlogPosts } from "@/components/RelatedBlogPosts";
import { SiteFooter } from "@/components/SiteFooter";
import {
  formatLojasOfertasAtivas,
  formatModelosOfertas,
  getIPhoneHubCatalog,
  getRelatedBlogPosts,
  IPHONE_HUB_PATH,
} from "@/lib/hubs";
import { productImageAlt } from "@/lib/product-display";
import { getProductImage } from "@/lib/productImages";
import { getCatalogStats } from "@/lib/products";
import { canonicalPath } from "@/lib/seo";
import {
  buildCollectionPageJsonLd,
  buildItemListJsonLd,
  formatOgPrice,
} from "@/lib/structured-data";

const IPHONE_RELATED_BLOG_SLUGS = [
  "melhor-iphone-recondicionado-por-orcamento",
  "iphone-15-vs-iphone-16-recondicionado",
  "iphone-13-vale-a-pena-2026",
];

function formatPrice(value: number): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function generateMetadata(): Metadata {
  const catalog = getIPhoneHubCatalog();
  const canonical = canonicalPath(IPHONE_HUB_PATH);
  const priceText = catalog.minPrice != null ? ` a partir de ${formatOgPrice(catalog.minPrice)}€` : "";
  const title = "iPhone recondicionado em Portugal — compara preços por geração | goRiCycle";
  const description = `Compara ${catalog.totalModels} modelos de iPhone recondicionado em Portugal${priceText} em ${formatLojasOfertasAtivas(catalog.storeCount)}. Todos os modelos por geração, do mais recente ao SE.`;

  return {
    title,
    description,
    alternates: {
      canonical,
    },
    openGraph: {
      type: "website",
      siteName: "goRiCycle",
      title,
      description,
      url: canonical,
      locale: "pt_PT",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default function IPhoneRecondicionadoHubPage() {
  const catalog = getIPhoneHubCatalog();
  const posts = getRelatedBlogPosts(IPHONE_RELATED_BLOG_SLUGS);
  const stats = getCatalogStats();
  const priceText = catalog.minPrice != null ? ` a partir de ${formatOgPrice(catalog.minPrice)}€` : "";
  const pageDescription = `Compara ${catalog.totalModels} modelos de iPhone recondicionado em Portugal${priceText} em ${formatLojasOfertasAtivas(catalog.storeCount)}, organizados por geração.`;

  return (
    <>
      <JsonLd
        data={buildCollectionPageJsonLd({
          name: "iPhone recondicionado em Portugal",
          description: pageDescription,
          path: IPHONE_HUB_PATH,
        })}
      />
      <JsonLd
        data={buildItemListJsonLd(
          catalog.allProducts.map((product) => ({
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
              { label: "Smartphones", href: "/smartphones" },
              { label: "iPhone recondicionado", href: IPHONE_HUB_PATH },
            ]}
          />

          <p className="text-sm font-medium uppercase tracking-wider text-emerald-600">
            Guia e comparador
          </p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
            iPhone recondicionado em Portugal
          </h1>
          <p className="mt-3 text-sm text-slate-500">
            {formatModelosOfertas(catalog.totalModels, catalog.totalOffers)} em{" "}
            {formatLojasOfertasAtivas(catalog.storeCount)}
            {catalog.minPrice != null ? ` · a partir de ${formatPrice(catalog.minPrice)}` : ""}
          </p>

          <div className="mt-6 max-w-3xl space-y-3 text-base leading-relaxed text-slate-700">
            <p>
              Compara os preços reais de todos os modelos de iPhone recondicionado disponíveis para
              entrega em Portugal nas lojas verificadas no goRiCycle (Certideal, iServices, Swappie,
              Refurbed e Callphone). Os valores são atualizados diariamente a partir das ofertas
              ativas em cada loja.
            </p>
            <p>
              Escolhe a geração na tabela abaixo para saltar diretamente para os modelos disponíveis
              e comparar preços por capacidade, grau estético e loja.
            </p>
          </div>

          {catalog.groups.length > 0 ? (
            <section className="mt-8" aria-labelledby="resumo-geracoes">
              <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                <h2 id="resumo-geracoes" className="text-lg font-semibold text-slate-900">
                  Preços mínimos por geração
                </h2>
                <div className="flex flex-wrap gap-2 text-xs">
                  <Link
                    href="/marca/apple"
                    className="font-medium text-emerald-700 transition hover:text-emerald-800 hover:underline"
                  >
                    Todos os produtos Apple
                  </Link>
                  <span className="text-slate-300" aria-hidden>
                    ·
                  </span>
                  <Link
                    href="/smartphones"
                    className="font-medium text-emerald-700 transition hover:text-emerald-800 hover:underline"
                  >
                    Todos os smartphones
                  </Link>
                </div>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.04)]">
                <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
                  <thead className="bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th scope="col" className="px-4 py-3">
                        Geração
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Modelos disponíveis
                      </th>
                      <th scope="col" className="px-4 py-3">
                        Preço mínimo
                      </th>
                      <th scope="col" className="px-4 py-3 text-right">
                        Acesso rápido
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {catalog.groups.map((group) => (
                      <tr key={group.id} className="transition hover:bg-slate-50/60">
                        <td className="px-4 py-3 font-semibold text-slate-900">{group.label}</td>
                        <td className="px-4 py-3 text-slate-600">
                          {group.modelCount} modelo{group.modelCount > 1 ? "s" : ""} ·{" "}
                          {group.offerCount} oferta{group.offerCount > 1 ? "s" : ""}
                        </td>
                        <td className="px-4 py-3 font-semibold text-emerald-800">
                          a partir de {formatPrice(group.minPrice)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <a
                            href={`#${group.id}`}
                            className="font-medium text-emerald-700 transition hover:text-emerald-900 hover:underline"
                          >
                            Ver modelos ↓
                          </a>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <nav aria-label="Saltar para geração" className="mt-4 flex flex-wrap gap-2">
                {catalog.groups.map((group) => (
                  <a
                    key={group.id}
                    href={`#${group.id}`}
                    className="rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:text-emerald-800"
                  >
                    {group.shortLabel} ({group.modelCount})
                  </a>
                ))}
              </nav>
            </section>
          ) : null}

          <div className="mt-12 space-y-12">
            {catalog.groups.map((group) => (
              <section key={group.id} id={group.id} className="scroll-mt-20">
                <div className="mb-5 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <h2 className="text-xl font-semibold tracking-tight text-slate-900">
                      {group.label} recondicionado
                    </h2>
                    <p className="mt-1 text-sm text-slate-500">
                      {formatModelosOfertas(group.modelCount, group.offerCount)} · a partir de{" "}
                      {formatPrice(group.minPrice)}
                    </p>
                  </div>
                  <Link
                    href="/?tech=smartphones&brand=Apple&view=all&section=comparador#comparador"
                    className="text-sm font-medium text-emerald-700 transition hover:text-emerald-800"
                  >
                    Filtrar no comparador →
                  </Link>
                </div>

                <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {group.products.map((product) => {
                    const imageUrl =
                      product.imageUrl ?? getProductImage(product.model, "smartphones");

                    return (
                      <li key={product.slug}>
                        <article className="h-full overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-[0_2px_8px_rgba(0,0,0,0.04)] transition hover:-translate-y-0.5 hover:shadow-[0_4px_16px_rgba(0,0,0,0.08)]">
                          <Link href={product.href} className="flex h-full flex-col">
                            <ProductCardImage
                              src={imageUrl}
                              fallbackSrc={getProductImage("", "smartphones")}
                              alt={productImageAlt(product.model, product.storage, "loja parceira")}
                            />
                            <div className="flex flex-1 flex-col p-5">
                              <h3 className="line-clamp-2 text-base font-semibold leading-snug text-slate-900">
                                {product.name}
                              </h3>
                              <p className="mt-1 text-sm text-slate-500">
                                {[
                                  product.storeCount > 1
                                    ? `${product.storeCount} lojas`
                                    : "1 loja",
                                  `${product.offerCount} oferta${product.offerCount > 1 ? "s" : ""}`,
                                ].join(" · ")}
                              </p>
                              <p className="mt-auto pt-4 text-[11px] font-medium uppercase tracking-wide text-slate-400">
                                A partir de
                              </p>
                              <p className="text-2xl font-bold tracking-tight text-slate-900">
                                {formatPrice(product.price)}
                              </p>
                            </div>
                          </Link>
                        </article>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>

          <RelatedBlogPosts posts={posts} title="Guias para escolher iPhone recondicionado" />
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
