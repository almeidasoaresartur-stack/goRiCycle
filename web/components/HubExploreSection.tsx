import Link from "next/link";
import { Smartphone, Tablet } from "lucide-react";

import {
  getPopularIPhonesForHome,
  HUBS,
  IPHONE_HUB_PATH,
  type HubId,
} from "@/lib/hubs";

const ICONS: Record<HubId, typeof Smartphone> = {
  smartphones: Smartphone,
  tablets: Tablet,
  apple: Smartphone,
  samsung: Smartphone,
};

const TEASERS: Record<HubId, string> = {
  smartphones: "iPhone, Galaxy e Pixel",
  tablets: "iPad e Galaxy Tab",
  apple: "iPhone e iPad",
  samsung: "Galaxy — telemóveis e tablets",
};

function formatPrice(value: number): string {
  return new Intl.NumberFormat("pt-PT", {
    style: "currency",
    currency: "EUR",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function HubExploreSection() {
  const popularIPhones = getPopularIPhonesForHome(8);

  return (
    <section className="border-y border-slate-100 bg-white px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <p className="text-sm font-medium uppercase tracking-wider text-slate-500">
          Explorar por categoria / marca
        </p>
        <h2 className="mt-2 text-xl font-semibold tracking-tight text-slate-900">
          Páginas para começar a comparar
        </h2>
        <ul className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
          <li>
            <Link
              href={IPHONE_HUB_PATH}
              className="flex h-full flex-col gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/60 px-4 py-5 transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-emerald-700 shadow-sm ring-1 ring-emerald-100">
                <Smartphone className="h-5 w-5" strokeWidth={1.75} aria-hidden />
              </span>
              <span className="text-sm font-semibold text-slate-900">iPhone recondicionado</span>
              <span className="text-xs leading-relaxed text-slate-600">
                Todos os modelos por geração
              </span>
            </Link>
          </li>
          {HUBS.map((hub) => {
            const Icon = ICONS[hub.id] ?? Smartphone;
            return (
              <li key={hub.id}>
                <Link
                  href={hub.path}
                  className="flex h-full flex-col gap-3 rounded-2xl border border-slate-200 bg-[#F8FAFC] px-4 py-5 transition hover:-translate-y-0.5 hover:border-emerald-400 hover:shadow-md"
                >
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-slate-600 shadow-sm ring-1 ring-slate-100">
                    <Icon className="h-5 w-5" strokeWidth={1.75} aria-hidden />
                  </span>
                  <span className="text-sm font-semibold text-slate-900">{hub.label}</span>
                  <span className="text-xs leading-relaxed text-slate-500">{TEASERS[hub.id]}</span>
                </Link>
              </li>
            );
          })}
        </ul>

        {popularIPhones.length > 0 ? (
          <div className="mt-8 border-t border-slate-100 pt-7">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  iPhones mais procurados em Portugal
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  Acesso direto às páginas de comparação de preços por modelo
                </p>
              </div>
              <Link
                href={IPHONE_HUB_PATH}
                className="text-sm font-medium text-emerald-700 transition hover:text-emerald-800"
              >
                Ver todos os iPhones por geração →
              </Link>
            </div>
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {popularIPhones.map((product) => (
                <li key={product.slug}>
                  <Link
                    href={product.href}
                    className="flex h-full flex-col justify-between rounded-xl border border-slate-200/80 bg-[#F8FAFC] px-3.5 py-3 transition hover:border-emerald-400 hover:bg-white hover:shadow-sm"
                  >
                    <span className="text-sm font-semibold text-slate-900">{product.name}</span>
                    <span className="mt-2 flex items-baseline justify-between gap-2 text-xs text-slate-500">
                      <span className="font-semibold text-emerald-800">
                        desde {formatPrice(product.price)}
                      </span>
                      <span>
                        {product.storeCount} loja{product.storeCount > 1 ? "s" : ""}
                      </span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </div>
    </section>
  );
}
