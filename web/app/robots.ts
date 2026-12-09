import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        // Redirects de saída para as lojas (registam cliques): nunca indexar.
        disallow: "/ir/",
      },
      // Bots de treino — bloquear
      { userAgent: "GPTBot", disallow: "/" },
      { userAgent: "ClaudeBot", disallow: "/" },
      { userAgent: "Google-Extended", disallow: "/" },
      { userAgent: "Bytespider", disallow: "/" },
      { userAgent: "CCBot", disallow: "/" },
      { userAgent: "Applebot-Extended", disallow: "/" },
      { userAgent: "meta-externalagent", disallow: "/" },
      // Bots de pesquisa/citação — permitir
      { userAgent: "OAI-SearchBot", allow: "/", disallow: "/ir/" },
      { userAgent: "ChatGPT-User", allow: "/", disallow: "/ir/" },
      { userAgent: "PerplexityBot", allow: "/", disallow: "/ir/" },
      { userAgent: "Perplexity-User", allow: "/", disallow: "/ir/" },
      { userAgent: "Claude-SearchBot", allow: "/", disallow: "/ir/" },
      { userAgent: "Claude-User", allow: "/", disallow: "/ir/" },
      { userAgent: "Applebot", allow: "/", disallow: "/ir/" },
    ],
    sitemap: "https://goricycle.com/sitemap.xml",
  };
}
