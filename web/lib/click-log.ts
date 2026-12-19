/**
 * Registo de cliques para as lojas (servidor). Upstash Redis via REST, só com fetch.
 *
 * Variáveis de ambiente (criadas pela integração Upstash do Vercel):
 *   KV_REST_API_URL + KV_REST_API_TOKEN   (ou)
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 * Se faltarem, o registo é ignorado em silêncio.
 *
 * Não guarda IP, user-agent nem qualquer dado pessoal (só um hash salgado com TTL de 2 s).
 */

export type ClickRecord = {
  store: string;
  product: string;
  price: number | null;
  /** Caminho (sem query) da página de onde saiu o clique, se o browser o enviou. */
  page: string | null;
  ts: string;
};

export const RECENT_CLICKS_KEY = "clicks:recent";
export const RECENT_CLICKS_MAX = 1000;
export const DAILY_KEY_PREFIX = "clicks:";

const SITE_HOSTNAMES = new Set(["goricycle.com", "www.goricycle.com"]);

/**
 * true só se o pedido trouxer um `Referer` http(s) do próprio site:
 * o mesmo host do pedido (inclui previews *.vercel.app e localhost) ou goricycle.com / www.goricycle.com.
 * Os cliques reais do StoreLink enviam `Referer` (referrerPolicy="same-origin").
 * Crawlers que abrem /ir/ directamente normalmente não enviam `Referer`.
 */
export function hasSameOriginReferer(headers: Headers, requestHost: string | null): boolean {
  const referer = headers.get("referer");
  if (!referer) return false;
  let ref: URL;
  try {
    ref = new URL(referer);
  } catch {
    return false;
  }
  if (ref.protocol !== "https:" && ref.protocol !== "http:") return false;
  const refHost = ref.host.toLowerCase();
  const ownHost = (requestHost ?? "").split(",")[0].trim().toLowerCase();
  return (ownHost !== "" && refHost === ownHost) || SITE_HOSTNAMES.has(ref.hostname.toLowerCase());
}

/** true se o pedido for um prefetch do browser ou do Next.js. */
export function isPrefetchRequest(headers: Headers): boolean {
  const purpose = `${headers.get("purpose") ?? ""} ${headers.get("sec-purpose") ?? ""}`.toLowerCase();
  return purpose.includes("prefetch") || headers.has("next-router-prefetch");
}

/**
 * Fetch Metadata: só conta navegações de documento iniciadas por gesto do utilizador.
 * - sec-fetch-mode presente e != "navigate" -> fetch/XHR/no-cors (extensões, scanners).
 * - sec-fetch-dest presente e != "document" -> iframe, imagem, script, etc.
 * - sec-fetch-mode = "navigate" sem sec-fetch-user "?1" -> abertura sem clique
 *   (prerender, speculation rules, link-checkers, automação). Chrome/Edge 76+, Firefox 90+
 *   e Safari 16.4+ enviam "?1" num clique real.
 * Browsers antigos que não enviam nenhum cabeçalho Sec-Fetch-* continuam a contar
 * (aí valem o Referer, o user-agent e o travão anti-rajada).
 */
export function isUserNavigation(headers: Headers): boolean {
  const mode = headers.get("sec-fetch-mode");
  const dest = headers.get("sec-fetch-dest");
  if (mode !== null && mode !== "navigate") return false;
  if (dest !== null && dest !== "document") return false;
  if (mode === "navigate" && headers.get("sec-fetch-user") !== "?1") return false;
  return true;
}

/** Janela do travão anti-rajada: no máximo 1 clique contado por visitante nesta janela. */
export const BURST_WINDOW_SECONDS = 2;
export const BURST_KEY_PREFIX = "burst:";

/** Primeiro IP de x-forwarded-for (ou x-real-ip). Nunca é guardado em claro. */
export function clientIp(headers: Headers): string | null {
  const xff = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return xff || headers.get("x-real-ip")?.trim() || null;
}

/** Hash curto (SHA-256 com salt secreto) do IP + user-agent; só vive no Redis 2 s. */
export async function visitorHash(ip: string, userAgent: string | null): Promise<string> {
  const salt = process.env.CLIQUES_SECRET ?? "goricycle";
  const data = new TextEncoder().encode(salt + "|" + ip + "|" + (userAgent ?? ""));
  const digest = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(digest).slice(0, 8), (b) => b.toString(16).padStart(2, "0")).join("");
}

const BOT_UA = /bot|crawl|spider|preview|slurp|facebookexternalhit|headless|lighthouse|monitor|curl|wget|python-requests|httpclient/i;

export function isBotUserAgent(userAgent: string | null | undefined): boolean {
  if (!userAgent || !userAgent.trim()) return true;
  return BOT_UA.test(userAgent);
}

export function getRedisConfig(): { url: string; token: string } | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) return null;
  return { url: url.replace(/\/+$/, ""), token };
}

/** Data (YYYY-MM-DD) no fuso de Lisboa. */
export function lisbonDate(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Lisbon",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

type RedisCommand = (string | number)[];

/** Executa vários comandos numa só chamada (POST /pipeline). */
export async function redisPipeline(
  commands: RedisCommand[],
  config = getRedisConfig(),
): Promise<unknown[] | null> {
  if (!config) return null;
  const response = await fetch(`${config.url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${config.token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(commands),
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Upstash HTTP ${response.status}`);
  const rows = (await response.json()) as { result?: unknown; error?: string }[];
  return rows.map((row) => {
    if (row.error) throw new Error(`Upstash: ${row.error}`);
    return row.result;
  });
}

/** Comandos Redis para um clique: contadores diários + lista dos últimos clicks. */
export function buildClickCommands(record: ClickRecord, date = lisbonDate()): RedisCommand[] {
  const key = `${DAILY_KEY_PREFIX}${date}`;
  return [
    ["HINCRBY", key, "total", 1],
    ["HINCRBY", key, `store:${record.store}`, 1],
    ["HINCRBY", key, `product:${record.product}`, 1],
    ["LPUSH", RECENT_CLICKS_KEY, JSON.stringify(record)],
    ["LTRIM", RECENT_CLICKS_KEY, 0, RECENT_CLICKS_MAX - 1],
  ];
}

/**
 * Nunca lança: o registo não pode afectar o redirect.
 * Com visitorKey, aplica o travão anti-rajada: só o 1.º clique desse visitante em
 * BURST_WINDOW_SECONDS conta (SET NX EX; 1 comando extra por clique). Uma pessoa não
 * abre várias lojas em menos de 2 s; as rajadas vistas tinham 5–11 cliques em <1 s.
 */
export async function logClick(record: ClickRecord, visitorKey?: string | null): Promise<void> {
  const config = getRedisConfig();
  if (!config) return;
  try {
    if (visitorKey) {
      const [first] =
        (await redisPipeline(
          [["SET", BURST_KEY_PREFIX + visitorKey, 1, "NX", "EX", BURST_WINDOW_SECONDS]],
          config,
        )) ?? [];
      if (first !== "OK") return;
    }
    await redisPipeline(buildClickCommands(record), config);
  } catch (error) {
    console.error("[ir] falha a registar clique", error instanceof Error ? error.message : error);
  }
}
