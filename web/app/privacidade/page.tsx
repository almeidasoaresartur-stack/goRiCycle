import type { Metadata } from "next";
import Link from "next/link";

import { SiteFooter } from "@/components/SiteFooter";
import { getCatalogStats } from "@/lib/products";
import { canonicalPath } from "@/lib/seo";

export const metadata: Metadata = {
  title: "Política de Privacidade — goRiCycle",
  description:
    "Como o goRiCycle trata dados pessoais: analítica, cookies, registo agregado de cliques, alertas de preço e os seus direitos ao abrigo do RGPD.",
  alternates: {
    canonical: canonicalPath("/privacidade"),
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

export default function PrivacidadePage() {
  const stats = getCatalogStats();

  return (
    <>
      <main className="flex-1">
        <section className="border-b border-slate-100 bg-gradient-to-b from-white to-[#f5f5f7] px-4 py-14 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-3xl text-center">
            <p className="text-sm font-medium uppercase tracking-wider text-emerald-600">
              Informação legal
            </p>
            <h1 className="mt-3 text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
              Política de privacidade
            </h1>
            <p className="mx-auto mt-4 max-w-xl text-base leading-relaxed text-slate-600">
              Que dados tratamos, para quê e como podes exercer os teus direitos.
            </p>
          </div>
        </section>

        <section className="px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
          <div className="mx-auto max-w-3xl">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-sm sm:p-8">
              <Section title="1. Responsável pelo tratamento">
                <p>
                  Jorge de Almeida, Alcobaça, Portugal ·{" "}
                  <a href="mailto:contact@goricycle.com" className={linkClass}>
                  contact@goricycle.com
                </a>
                </p>
              </Section>

              <Section title="2. Dados de navegação, analítica e cookies">
                <p>
                  Usamos o Vercel Analytics para obter estatísticas agregadas de visitas (por
                  exemplo, páginas vistas, país e tipo de dispositivo). Não usa cookies e não
                  permite identificar visitantes individualmente.
                </p>
                <p>
                  Usamos também o Google Analytics 4 (Google Ireland Limited), mas apenas depois
                  de aceitares no aviso de cookies apresentado no fundo da página. Até lá, o
                  script do Google Analytics não é carregado. Quando clicas em «Aceitar», essa
                  escolha fica guardada no armazenamento local do teu navegador (chave{" "}
                  <code>cookie_consent</code>) e o Google Analytics passa a ser carregado, podendo
                  definir os seus próprios cookies para medir visitas e interações (por exemplo,
                  pesquisas, filtros e cliques para lojas).
                </p>
                <p>
                  Se não clicares em «Aceitar», o aviso continua visível e o Google Analytics não é
                  ativado. Para retirar o consentimento, apaga os dados do site (cookies e
                  armazenamento local) nas definições do navegador.
                </p>
              </Section>

              <Section title="3. Registo agregado de cliques para lojas">
                <p>
                  Quando segues um link para uma loja (endereços <code>/ir/</code>), contamos o
                  clique de forma agregada numa base de dados Redis (Upstash, alojada na União
                  Europeia — Dublin). Guardamos apenas a loja, o produto, o preço, a página de
                  origem e a data e hora.
                </p>
                <p>
                  Para filtrar cliques repetidos ou automáticos, é calculado um hash temporário,
                  guardado durante 2 segundos para evitar repetições imediatas e, no máximo,
                  até ao fim da hora em curso para limitar o número de cliques por visitante.
                  Não guardamos endereços IP em claro nem criamos
                  perfis de utilizador.
                </p>
              </Section>

              <Section title="4. Alertas de preço">
                <p>
                  Se pedires um alerta de preço, recolhemos o email que indicares voluntariamente,
                  juntamente com o modelo, a capacidade, o estado e o preço do produto em causa. O
                  formulário é processado pelo Formspree (Formspree, Inc.), que nos encaminha o
                  pedido para <code>alerta@goricycle.com</code>.
                </p>
                <p>
                  Podes, se quiseres, indicar como nos encontraste e, se tiveres chegado pelo Google
                  ou por uma IA, o que pesquisaste. Esta resposta é opcional e serve apenas para
                  percebermos como os visitantes encontram o site.
                </p>
                <p>
                  Usamos o teu email apenas para te avisar de descidas de preço do produto
                  escolhido. Conservamo-lo enquanto o alerta estiver ativo ou até pedires o seu
                  apagamento.
                </p>
              </Section>

              <Section title="5. Links externos e afiliação">
                <p>
                  Ao saíres para uma loja parceira, passa a aplicar-se a política de privacidade
                  dessa loja. Alguns links podem incluir parâmetros de afiliação, sem qualquer
                  custo adicional para ti.
                </p>
              </Section>

              <Section title="6. Os teus direitos (RGPD)">
                <p>
                  Podes pedir o acesso, a retificação, o apagamento ou a limitação do tratamento
                  dos teus dados, bem como opor-te a esse tratamento, escrevendo para{" "}
                  <a href="mailto:contact@goricycle.com" className={linkClass}>
                  contact@goricycle.com
                </a>
                  .
                </p>
                <p>
                  Tens ainda o direito de apresentar reclamação junto da Comissão Nacional de
                  Proteção de Dados (CNPD) —{" "}
                  <a
                    href="https://www.cnpd.pt"
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    cnpd.pt
                  </a>
                  .
                </p>
              </Section>

              <Section title="7. Não venda de dados">
                <p>
                  Os teus dados não são vendidos nem cedidos a terceiros para fins de marketing.
                </p>
              </Section>
            </div>

            <p className="mt-8 text-center text-xs text-slate-500">
              Última atualização: 27 de dezembro de 2026 · Ver também os{" "}
              <Link href="/termos" className={linkClass}>
                termos e responsabilidade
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
