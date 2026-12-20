import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/SiteFooter";
import { getCatalogStats } from "@/lib/products";
import { canonicalPath } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Sobre o goRiCycle — comparador de recondicionados",
  description:
    "O goRiCycle é um comparador independente de preços de smartphones e tablets recondicionados em Portugal. Saiba como funciona, que lojas comparamos e quem está por trás.",
  alternates: {
    canonical: canonicalPath("/sobre"),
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

export default function SobrePage() {
  const stats = getCatalogStats();

  return (
    <>
      <main className="flex-1">
        <section className="border-b border-slate-100 bg-gradient-to-b from-white to-[#f5f5f7] px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-medium uppercase tracking-wider text-emerald-600">
              Quem somos
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Sobre o goRiCycle
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Um comparador independente para encontrares o melhor preço em smartphones e tablets recondicionados em Portugal.
            </p>
          </div>
        </section>

        <section className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
              <Section title="O que é o goRiCycle">
                <p>
                  O goRiCycle é um comparador independente de preços de smartphones e tablets
                  recondicionados à venda em Portugal. Reunimos num só sítio as ofertas de várias
                  lojas para que possas comparar preço, estado e capacidade antes de comprar.
                </p>
                <p>
                  O goRiCycle não é uma loja: não vende produtos, não processa pagamentos e não gere
                  encomendas, entregas, devoluções nem garantias. A compra é sempre feita
                  diretamente na loja escolhida, nas condições dessa loja.
                </p>
              </Section>

              <Section title="Lojas comparadas">
                <p>
                  Comparamos atualmente as ofertas da iServices, Refurbed, Swappie, Certideal e
                  Callphone. Os preços são recolhidos e atualizados automaticamente todos os dias,
                  pelo que podem existir pequenas diferenças face ao preço apresentado no momento
                  em que visitas a loja. O preço válido é sempre o indicado pela loja.
                </p>
              </Section>

              <Section title="Transparência e afiliação">
                <p>
                  Alguns links para lojas externas podem conter parâmetros de afiliação. Se
                  comprares através desses links, o goRiCycle pode receber uma comissão, que ajuda
                  a manter o site. Isto não tem qualquer custo adicional para ti e não influencia a
                  ordenação das ofertas, que é feita por preço.
                </p>
              </Section>

              <Section title="Responsável">
                <p>
                  Jorge de Almeida · Alcobaça, Portugal ·{" "}
                  <a href="mailto:contact@goricycle.com" className={linkClass}>
                  contact@goricycle.com
                </a>
                </p>
              </Section>

              <Section title="Saber mais">
                <ul className="list-disc space-y-1 pl-5">
                  <li>
                    <Link href="/contacto" className={linkClass}>
                      Contacto
                    </Link>
                  </li>
                  <li>
                    <Link href="/privacidade" className={linkClass}>
                      Política de privacidade
                    </Link>
                  </li>
                  <li>
                    <Link href="/termos" className={linkClass}>
                      Termos e responsabilidade
                    </Link>
                  </li>
                  <li>
                    <Link href="/faq" className={linkClass}>
                      Perguntas frequentes
                    </Link>
                  </li>
                </ul>
              </Section>
            </div>

            <p className="mt-8 text-center text-xs text-slate-500">
              Dúvidas? Consulta as{" "}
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
