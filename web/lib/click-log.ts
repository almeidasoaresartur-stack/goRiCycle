/**
 * Registo de cliques para as lojas (servidor). Upstash Redis via REST, só com fetch.
 *
 * Variáveis de ambiente (criadas pela integração Upstash do Vercel):
 *   KV_REST_API_URL + KV_REST_API_TOKEN   (ou)
 *   UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN
 * Se faltarem, o registo é ignorado em silêncio.
 *
 * Não guarda IP, user-agent nem qualquer dado pessoal.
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

/** Nunca lança: o registo não pode afectar o redirect. */
export async function logClick(record: ClickRecord): Promise<void> {
  const config = getRedisConfig();
  if (!config) return;
  try {
    await redisPipeline(buildClickCommands(record), config);
  } catch (error) {
    console.error("[ir] falha a registar clique", error instanceof Error ? error.message : error);
  }
}
