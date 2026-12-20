import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/SiteFooter";
import { getCatalogStats } from "@/lib/products";
import { canonicalPath } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Contacto — goRiCycle",
  description:
    "Contacte o goRiCycle por email: dúvidas sobre o comparador, preços ou modelos incorretos, parcerias com lojas e pedidos de privacidade (RGPD).",
  alternates: {
    canonical: canonicalPath("/contacto"),
  },
};

const linkClass = "font-medium text-emerald-700 hover:text-emerald-800";

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8 first:mt-0">
      <h2 className="text-lg font-semibold text-slate-900">{title}</h2>
      <div className="mt-3 space-y-3 text-sm leading-relaxed text-slate-600">{children}</div>
    </section>
  );
}

export default function ContactoPage() {
  const stats = getCatalogStats();

  return (
    <>
      <main className="flex-1">
        <section className="border-b border-slate-100 bg-gradient-to-b from-white to-[#f5f5f7] px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-medium uppercase tracking-wider text-emerald-600">
              Fala connosco
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Contacto
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              A forma mais rápida de falares connosco é por email.
            </p>
          </div>
        </section>

        <section className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
              <Section title="Email">
                <p className="text-base">
                  <a href="mailto:contact@goricycle.com" className={linkClass}>
                  contact@goricycle.com
                </a>
                </p>
              </Section>

              <Section title="Podes contactar-nos para">
                <ul className="list-disc space-y-1 pl-5">
                  <li>esclarecer dúvidas sobre o funcionamento do comparador;</li>
                  <li>sinalizar um preço, modelo ou estado apresentado de forma incorreta;</li>
                  <li>propor parcerias comerciais ou a inclusão de uma loja;</li>
                  <li>
                    fazer pedidos relacionados com privacidade e proteção de dados (RGPD) — vê a{" "}
                    <Link href="/privacidade" className={linkClass}>
                      política de privacidade
                    </Link>
                    .
                  </li>
                </ul>
              </Section>

              <Section title="Encomendas, envios e garantias">
                <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-amber-900">
                  O goRiCycle não é uma loja. Questões sobre encomendas, pagamentos, envios,
                  devoluções ou garantias devem ser tratadas diretamente com a loja onde fizeste a
                  compra.
                </p>
              </Section>
            </div>

            <p className="mt-8 text-center text-xs text-slate-500">
              Antes de escreveres, talvez a resposta já esteja nas{" "}
              <Link href="/faq" className={linkClass}>
                perguntas frequentes
              </Link>
              .
            </p>
          </div>
        </section>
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
