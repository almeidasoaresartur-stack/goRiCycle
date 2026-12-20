import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ExternalLink } from "lucide-react";

import { Breadcrumbs } from "@/components/Breadcrumbs";
import { PriceAlertForm } from "@/components/PriceAlertForm";
import { JsonLd } from "@/components/JsonLd";
import { ProductCardImage } from "@/components/ProductCardImage";
import { RelatedBlogPosts } from "@/components/RelatedBlogPosts";
import { SiteFooter } from "@/components/SiteFooter";
import { StoreLink } from "@/components/StoreLink";
import { StoreLogo } from "@/components/StoreLogo";
import {
  brandHubPath,
  getRelatedBlogPosts,
  getRelatedBlogSlugsForListing,
  techHubPath,
} from "@/lib/hubs";
import {
  getLatestVerificationDate,
  getRelatedSiblingProducts,
  getStorageVariantsForSlug,
  getStoreWarrantyBreakdown,
} from "@/lib/product-links";
import {
  formatProductPageName,
  getAllProductSlugs,
  getListingsForProductSlug,
  getProductSlugIndexation,
  getProductSlugRedirect,
  productPageCanonical,
} from "@/lib/product-pages";
import { productImageAlt } from "@/lib/product-display";
import { getProductImage, techToImageCategory } from "@/lib/productImages";
import { getCatalogStats } from "@/lib/products";
import {
  absoluteMediaUrl,
  buildFaqPageJsonLd,
  buildProductJsonLd,
  formatOgPrice,
  productSchemaName,
  resolveProductBrand,
  SITE_URL,
} from "@/lib/structured-data";
import type { TechType } from "@/lib/marketplace";

type PageProps = {
  params: Promise<{ slug: string }>;
};

function formatPrice(value: number): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

function formatStoreListPt(names: string[]): string {
  if (names.length === 0) return "";
  if (names.length === 1) return names[0];
  if (names.length === 2) return `${names[0]} e ${names[1]}`;
  return `${names.slice(0, -1).join(", ")} e ${names[names.length - 1]}`;
}

function techLabel(tech: TechType): string {
  switch (tech) {
    case "tablets":
      return "Tablets";
    case "laptops":
      return "Portáteis";
    case "wearables":
      return "Wearables";
    default:
      return "Smartphones";
  }
}

function redirectJunkStorageSlug(slug: string): void {
  const destination = getProductSlugRedirect(slug);
  if (destination) permanentRedirect(destination);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  redirectJunkStorageSlug(slug);
  const group = getListingsForProductSlug(slug);

  if (!group.length) {
    return { title: "Produto não encontrado | goRiCycle" };
  }

  const best = group[0];
  const modelName = formatProductPageName(best.model, best.storage);
  const ogPrice = formatOgPrice(best.price);
  const storeBreakdown = getStoreWarrantyBreakdown(group);
  const storeCount = storeBreakdown.length;
  const storeNames = storeBreakdown.map((entry) => entry.store);
  const storeNamesText = formatStoreListPt(storeNames);
  const pageUrl = `${SITE_URL}/produto/${slug}`;
  const indexation = getProductSlugIndexation(slug);
  const canonicalUrl = productPageCanonical(slug);
  const imageUrl =
    best.imageUrl ?? getProductImage(best.model, techToImageCategory(best.tech));
  const absoluteImageUrl = absoluteMediaUrl(imageUrl);

  const title =
    storeCount > 1
      ? `${modelName} Recondicionado em Portugal — desde ${ogPrice}€ (${storeCount} lojas) | goRiCycle`
      : `${modelName} Recondicionado em Portugal — desde ${ogPrice}€ | goRiCycle`;

  const description =
    storeCount > 1
      ? `Compara ${modelName} recondicionado em Portugal a partir de ${ogPrice}€ em ${storeCount} lojas verificadas (${storeNamesText}). Preços atualizados diariamente e garantia incluída.`
      : `Vê o preço de ${modelName} recondicionado em Portugal a partir de ${ogPrice}€ na ${storeNamesText}, com garantia e verificação diária no goRiCycle.`;

  return {
    title,
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    robots: indexation.indexable
      ? { index: true, follow: true }
      : { index: false, follow: true },
    openGraph: {
      type: "website",
      siteName: "goRiCycle",
      title,
      description,
      url: pageUrl,
      locale: "pt_PT",
      images: [
        {
          url: absoluteImageUrl,
          alt: productImageAlt(best.model, best.storage, best.store),
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [absoluteImageUrl],
    },
    other: {
      "product:price:amount": best.price.toFixed(2),
      "product:price:currency": "EUR",
    },
  };
}

export async function generateStaticParams() {
  return getAllProductSlugs().map((slug) => ({ slug }));
}

export default async function ProductPage({ params }: PageProps) {
  const { slug } = await params;
  redirectJunkStorageSlug(slug);
  const group = getListingsForProductSlug(slug);

  if (!group.length) notFound();

  const best = group[0];
  const highest = group[group.length - 1];
  const modelName = formatProductPageName(best.model, best.storage);
  const storeBreakdown = getStoreWarrantyBreakdown(group);
  const storeCount = storeBreakdown.length;
  const storeNamesText = formatStoreListPt(storeBreakdown.map((entry) => entry.store));
  const stats = getCatalogStats();
  const lastVerifiedDate = getLatestVerificationDate(group, stats.lastScraped);
  const imageUrl =
    best.imageUrl ?? getProductImage(best.model, techToImageCategory(best.tech));

  const brand = resolveProductBrand(best);
  const isIPhone =
    brand?.toLowerCase() === "apple" &&
    best.tech === "smartphones" &&
    /iphone/i.test(best.model);
  const categoryHref = techHubPath(best.tech);
  const brandHref = brandHubPath(brand);
  const relatedPosts = getRelatedBlogPosts(getRelatedBlogSlugsForListing(best));
  const storageVariants = getStorageVariantsForSlug(slug);
  const siblingProducts = getRelatedSiblingProducts(slug, best, 4);

  const potentialSavings =
    highest && highest.price > best.price ? highest.price - best.price : 0;
  const availableGrades = Array.from(new Set(group.map((listing) => listing.grade)));

  const breadcrumbItems = isIPhone
    ? [
        { label: "Início", href: "/" },
        { label: "iPhone recondicionado", href: "/iphone-recondicionado" },
        { label: modelName },
      ]
    : [
        { label: "Início", href: "/" },
        {
          label: techLabel(best.tech),
          href: categoryHref ?? undefined,
        },
        ...(brand && brandHref ? [{ label: brand, href: brandHref }] : []),
        { label: modelName },
      ];

  const productFaqs = [
    {
      question: `Qual é o preço atual do ${modelName} recondicionado em Portugal?`,
      answer:
        group.length > 1 && highest && highest.price > best.price
          ? `Neste momento o ${modelName} recondicionado começa em ${formatPrice(best.price)} e vai até ${formatPrice(highest.price)}, com ${group.length} ofertas ativas em ${storeCount} loja${storeCount > 1 ? "s" : ""} com entrega em Portugal (${storeNamesText}).`
          : `Neste momento o ${modelName} recondicionado está disponível a partir de ${formatPrice(best.price)} na ${storeNamesText}.`,
    },
    {
      question: `Que lojas vendem o ${modelName} recondicionado com entrega em Portugal?`,
      answer: `Hoje encontrámos stock em ${storeNamesText}, com prazos de garantia registados no catálogo entre ${Math.min(...storeBreakdown.map((s) => s.warrantyMonths))} e ${Math.max(...storeBreakdown.map((s) => s.warrantyMonths))} meses consoante a loja. Confirma sempre as condições atuais diretamente na ficha da loja antes de comprar.`,
    },
    {
      question: `Em que estados estéticos está disponível o ${modelName} recondicionado?`,
      answer: `As ofertas atuais deste modelo incluem ${availableGrades.length > 1 ? `os graus ${formatStoreListPt(availableGrades)}` : `o grau ${availableGrades[0]}`}. O grau refere-se apenas ao aspeto exterior; o funcionamento técnico é testado pela loja vendedora.`,
    },
  ];

  return (
    <>
      <JsonLd
        data={buildProductJsonLd({
          listings: group,
          imageUrl,
          productName: productSchemaName(best.model, best.storage),
          brand,
        })}
      />
      <JsonLd data={buildFaqPageJsonLd(productFaqs)} />
      <main className="flex-1 bg-[#F8FAFC]">
        <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
          <Breadcrumbs items={breadcrumbItems} />

          <div className="mb-8 overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm sm:p-6">
            <div className="flex flex-col gap-6 sm:flex-row sm:items-start">
              <div className="mx-auto w-full max-w-[220px] shrink-0 sm:mx-0">
                <ProductCardImage
                  src={imageUrl}
                  fallbackSrc={getProductImage("", techToImageCategory(best.tech))}
                  alt={productImageAlt(best.model, best.storage, best.store)}
                  containerClassName="relative aspect-square w-full overflow-hidden rounded-xl border border-slate-100 bg-white"
                  sizes="220px"
                />
              </div>
              <div className="min-w-0 flex-1">
                <h1 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
                  {modelName} Recondicionado — Melhor Preço em Portugal
                </h1>
                <p className="mt-2 text-sm leading-relaxed text-slate-500">
                  Comparámos {group.length} oferta{group.length > 1 ? "s" : ""} em {storeCount}{" "}
                  loja{storeCount > 1 ? "s" : ""} com entrega em Portugal ({storeNamesText}).
                  {lastVerifiedDate ? ` Última verificação: ${lastVerifiedDate}.` : " Atualizado diariamente."}
                </p>

                {storageVariants.length > 1 ? (
                  <div className="mt-5">
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Capacidades disponíveis
                    </p>
                    <nav aria-label="Capacidades disponíveis" className="mt-2 flex flex-wrap gap-2">
                      {storageVariants.map((variant) => (
                        <Link
                          key={variant.slug}
                          href={variant.href}
                          aria-current={variant.isCurrent ? "page" : undefined}
                          className={
                            variant.isCurrent
                              ? "inline-flex items-center gap-1.5 rounded-xl border border-emerald-700 bg-emerald-900 px-3.5 py-2 text-xs font-semibold text-white"
                              : "inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-700 transition hover:border-emerald-400 hover:bg-white hover:text-emerald-900"
                          }
                        >
                          <span>{variant.storageLabel}</span>
                          <span
                            className={
                              variant.isCurrent ? "text-emerald-200" : "text-slate-400"
                            }
                          >
                            · {formatPrice(variant.minPrice)}
                          </span>
                        </Link>
                      ))}
                    </nav>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div className="mb-6 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
              Melhor preço encontrado
            </p>
            <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-3xl font-bold tracking-tight text-slate-900">
                  {formatPrice(best.price)}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <StoreLogo
                    storeSlug={best.storeSlug}
                    storeLabel={best.store}
                    className="max-w-[140px]"
                    height={36}
                  />
                  <span className="text-sm text-slate-500">
                    · {best.grade} · {best.warrantyMonths} meses de garantia
                  </span>
                </div>
              </div>
              <StoreLink
                store={best.storeSlug}
                listingId={best.id}
                model={best.model}
                storage={best.storage}
                product={modelName}
                price={best.price}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 text-sm font-semibold text-white transition hover:bg-emerald-900"
              >
                Ver oferta
                <ExternalLink className="h-4 w-4" />
              </StoreLink>
            </div>
          </div>

          <PriceAlertForm
            model={modelName}
            storage={best.storage}
            price={best.price}
            grade={best.grade}
            className="mb-8"
          />

          <h2 className="mb-3 text-base font-semibold text-slate-900">
            Todas as ofertas disponíveis
          </h2>
          <div className="space-y-3">
            {group.map((listing) => {
              return (
                <div
                  key={listing.id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <StoreLogo
                      storeSlug={listing.storeSlug}
                      storeLabel={listing.store}
                      className="max-w-[160px]"
                      height={32}
                    />
                    <p className="mt-1 text-xs text-slate-500">
                      {listing.grade}
                      {listing.storage ? ` · ${listing.storage}` : ""}
                      {` · ${listing.warrantyMonths} meses de garantia`}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <span className="text-lg font-bold text-slate-900">
                      {formatPrice(listing.price)}
                    </span>
                    <StoreLink
                      store={listing.storeSlug}
                      listingId={listing.id}
                      model={listing.model}
                      storage={listing.storage}
                      product={formatProductPageName(listing.model, listing.storage)}
                      price={listing.price}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-medium text-slate-700 transition hover:bg-slate-200"
                    >
                      Ver loja
                      <ExternalLink className="h-3 w-3" />
                    </StoreLink>
                  </div>
                </div>
              );
            })}
          </div>

          <section className="mt-10 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm sm:p-6">
            <h2 className="text-base font-semibold text-slate-900">
              Resumo de preços e lojas para {modelName}
            </h2>
            <dl className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-slate-50 p-3.5">
                <dt className="text-xs font-medium text-slate-500">Intervalo de preços</dt>
                <dd className="mt-1 text-base font-semibold text-slate-900">
                  {highest && highest.price > best.price
                    ? `${formatPrice(best.price)} – ${formatPrice(highest.price)}`
                    : formatPrice(best.price)}
                </dd>
                {potentialSavings > 0 ? (
                  <p className="mt-0.5 text-xs text-emerald-700">
                    Diferença de até {formatPrice(potentialSavings)} entre ofertas
                  </p>
                ) : null}
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <dt className="text-xs font-medium text-slate-500">Lojas com stock hoje</dt>
                <dd className="mt-1 text-base font-semibold text-slate-900">
                  {storeCount} loja{storeCount > 1 ? "s" : ""} ({group.length} oferta
                  {group.length > 1 ? "s" : ""})
                </dd>
                <p className="mt-0.5 text-xs text-slate-500">{storeNamesText}</p>
              </div>
              <div className="rounded-xl bg-slate-50 p-3.5">
                <dt className="text-xs font-medium text-slate-500">Última verificação</dt>
                <dd className="mt-1 text-base font-semibold text-slate-900">
                  {lastVerifiedDate ?? "Atualização diária"}
                </dd>
                <p className="mt-0.5 text-xs text-slate-500">
                  Preços recolhidos nas lojas com entrega em Portugal
                </p>
              </div>
            </dl>

            <div className="mt-5 border-t border-slate-100 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Garantia registada por loja neste modelo
              </h3>
              <ul className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
                {storeBreakdown.map((entry) => (
                  <li
                    key={entry.storeSlug}
                    className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs text-slate-700"
                  >
                    <span className="font-semibold text-slate-900">{entry.store}</span>
                    <span>
                      desde {formatPrice(entry.minPrice)} · {entry.warrantyMonths} meses de garantia
                    </span>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-xs leading-relaxed text-slate-500">
                Os prazos de garantia correspondem aos valores recolhidos no catálogo de cada loja.
                Confirma sempre as condições atuais de garantia, bateria e devolução no site da loja
                antes de concluir a compra.
              </p>
            </div>
          </section>

          {siblingProducts.length > 0 ? (
            <section className="mt-10 border-t border-slate-200 pt-8">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Modelos semelhantes para comparar
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Outras opções próximas disponíveis no catálogo recondicionado
                  </p>
                </div>
                {isIPhone ? (
                  <Link
                    href="/iphone-recondicionado"
                    className="text-xs font-medium text-emerald-700 transition hover:text-emerald-800 hover:underline"
                  >
                    Ver todos os iPhones por geração →
                  </Link>
                ) : categoryHref ? (
                  <Link
                    href={categoryHref}
                    className="text-xs font-medium text-emerald-700 transition hover:text-emerald-800 hover:underline"
                  >
                    Ver todos em {techLabel(best.tech)} →
                  </Link>
                ) : null}
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {siblingProducts.map((sibling) => (
                  <li key={sibling.slug}>
                    <Link
                      href={sibling.href}
                      className="flex h-full flex-col justify-between rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
                    >
                      <span className="text-sm font-semibold text-slate-900">{sibling.name}</span>
                      <span className="mt-3 flex items-baseline justify-between gap-2 text-xs text-slate-500">
                        <span className="font-semibold text-emerald-800">
                          desde {formatPrice(sibling.minPrice)}
                        </span>
                        <span>
                          {sibling.storeCount} loja{sibling.storeCount > 1 ? "s" : ""}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          <section className="mt-10 border-t border-slate-200 pt-8">
            <h2 className="text-base font-semibold text-slate-900">
              Perguntas frequentes sobre o {modelName} recondicionado
            </h2>
            <div className="mt-4 space-y-3">
              {productFaqs.map((faq) => (
                <details
                  key={faq.question}
                  className="group rounded-xl border border-slate-200/80 bg-white p-4 shadow-sm"
                >
                  <summary className="cursor-pointer list-none text-sm font-semibold text-slate-900">
                    {faq.question}
                  </summary>
                  <p className="mt-2 text-sm leading-relaxed text-slate-600">{faq.answer}</p>
                </details>
              ))}
            </div>
          </section>

          <RelatedBlogPosts posts={relatedPosts} title="Guias relacionados" />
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
