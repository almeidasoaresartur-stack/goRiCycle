// Executar a partir de web/: JITI_ALIAS='{"@":"/caminho/absoluto/web"}' node --test --import ./node_modules/jiti/lib/jiti-register.mjs lib/click-log.test.ts
import assert from "node:assert/strict";
import { afterEach, beforeEach, describe, it, mock } from "node:test";
import path from "node:path";
import { createJiti } from "jiti";
import { NextRequest } from "next/server";

import {
  isOutboundReferer,
  logClick,
  visitorHash,
  type ClickRecord,
} from "./click-log";

type Entry = { value: string | number | string[] | Record<string, number | string>; expires?: number };
let db: Map<string, Entry>;
let commands: (string | number)[][];
let calls: number;
let fail: boolean;
let now: number;
const originalFetch = globalThis.fetch;
const envKeys = ["KV_REST_API_URL", "KV_REST_API_TOKEN", "UPSTASH_REDIS_REST_URL", "UPSTASH_REDIS_REST_TOKEN", "CLIQUES_SECRET"];
const originalEnv = Object.fromEntries(envKeys.map((key) => [key, process.env[key]]));

function get(key: string): Entry | undefined {
  const entry = db.get(key);
  if (entry?.expires !== undefined && entry.expires <= now) {
    db.delete(key);
    return undefined;
  }
  return entry;
}

function execute(command: (string | number)[]): unknown {
  commands.push(command);
  const [op, rawKey, ...args] = command;
  const key = String(rawKey);
  const entry = get(key);
  switch (op) {
    case "SET": {
      if (args.includes("NX") && entry) return null;
      const ex = args.indexOf("EX");
      db.set(key, {
        value: String(args[0]),
        expires: ex >= 0 ? now + Number(args[ex + 1]) * 1000 : undefined,
      });
      return "OK";
    }
    case "INCR": {
      const next = Number(entry?.value ?? 0) + 1;
      db.set(key, { value: next, expires: entry?.expires });
      return next;
    }
    case "EXPIREAT": {
      if (!entry) return 0;
      entry.expires = Number(args[0]) * 1000;
      return 1;
    }
    case "HINCRBY": {
      const hash = (entry?.value ?? {}) as Record<string, number>;
      const field = String(args[0]);
      hash[field] = Number(hash[field] ?? 0) + Number(args[1]);
      db.set(key, { value: hash });
      return hash[field];
    }
    case "HGETALL":
      return entry ? Object.entries(entry.value).flat().map(String) : [];
    case "LPUSH": {
      const list = (entry?.value ?? []) as string[];
      list.unshift(String(args[0]));
      db.set(key, { value: list });
      return list.length;
    }
    case "LTRIM": {
      const list = (entry?.value ?? []) as string[];
      db.set(key, { value: list.slice(Number(args[0]), Number(args[1]) + 1) });
      return "OK";
    }
    case "LRANGE": {
      const list = (entry?.value ?? []) as string[];
      return list.slice(Number(args[0]), Number(args[1]) + 1);
    }
    default:
      throw new Error(`Comando inesperado: ${op}`);
  }
}

function record(): ClickRecord {
  return { store: "certideal", product: "iphone-15-128gb-recondicionado", price: 400, page: "/", ts: new Date(now).toISOString() };
}

function total(): number {
  let sum = 0;
  for (const [key, entry] of db) {
    if (key.startsWith("clicks:") && key !== "clicks:recent") {
      sum += Number((entry.value as Record<string, number>).total ?? 0);
    }
  }
  return sum;
}

const root = path.resolve(process.cwd());
const pending: (() => unknown)[] = [];
const jiti = createJiti(path.join(root, "lib/click-log.test.ts"), {
  alias: { "@": root },
});

beforeEach(() => {
  db = new Map();
  commands = [];
  calls = 0;
  fail = false;
  pending.length = 0;
  now = Date.parse("2026-12-24T02:50:00.000Z");
  mock.timers.enable({ apis: ["Date"], now });
  process.env.KV_REST_API_URL = "https://redis.invalid";
  process.env.KV_REST_API_TOKEN = "test-token";
  process.env.CLIQUES_SECRET = "test-secret";
  delete process.env.UPSTASH_REDIS_REST_URL;
  delete process.env.UPSTASH_REDIS_REST_TOKEN;
  globalThis.fetch = async (_input, init) => {
    calls++;
    if (fail) throw new Error("Redis indisponível");
    const body = JSON.parse(String(init?.body)) as (string | number)[][];
    return new Response(JSON.stringify(body.map((command) => ({ result: execute(command) }))), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
});

afterEach(() => {
  mock.timers.reset();
  mock.restoreAll();
  globalThis.fetch = originalFetch;
  for (const key of envKeys) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

function setTime(iso: string | number) {
  now = typeof iso === "number" ? iso : Date.parse(iso);
  mock.timers.setTime(now);
}

describe("filtro de contagem de cliques", () => {
  it("limita uma rajada distribuída a 6 cliques por minuto", async () => {
    const start = now;
    for (let i = 0; i < 226; i++) {
      setTime(start + i * 500);
      const visitor = await visitorHash(`192.0.2.${i % 250}`, `browser-${i}`);
      await logClick(record(), visitor);
    }
    assert.equal(total(), 12); // 113 segundos: dois minutos de calendário
    for (const [key, entry] of db) {
      if (key.startsWith("rate:") || key.startsWith("burst:")) {
        assert.ok(entry.expires !== undefined, key);
        assert.ok(!key.includes("192.0.2."));
      }
    }
  });

  it("usa 10 comandos num clique contado e não prolonga a expiração", async () => {
    await logClick(record(), "visitor");
    assert.equal(commands.length, 10);
    assert.equal(calls, 3);
    const hourly = "rate:hour:2026122402:visitor";
    assert.equal(db.get(hourly)?.expires, Date.parse("2026-12-24T03:00:00Z"));
    assert.equal(db.get("rate:min:202612240250")?.expires, Date.parse("2026-12-24T02:51:00Z"));

    commands = [];
    await logClick(record(), "visitor"); // menos de 2 s
    assert.equal(commands.length, 1);
    assert.equal(total(), 1);

    setTime(now + 3000);
    await logClick(record(), "visitor");
    assert.equal(db.get(hourly)?.expires, Date.parse("2026-12-24T03:00:00Z"));
    assert.equal(total(), 2);
  });

  it("limita cada visitante a 10 cliques por hora", async () => {
    for (let i = 0; i < 12; i++) {
      setTime(Date.parse("2026-12-24T02:00:00Z") + i * 60_000);
      await logClick(record(), "visitor");
    }
    assert.equal(total(), 10);
    await logClick(record(), "outro");
    assert.equal(total(), 11);
    setTime("2026-12-24T03:00:00Z");
    await logClick(record(), "visitor");
    assert.equal(total(), 12);
  });

  it("aplica o limite global sem IP e em pedidos concorrentes", async () => {
    await Promise.all(Array.from({ length: 20 }, (_, i) => logClick(record(), i % 2 ? null : `v${i}`)));
    assert.equal(total(), 6);
    setTime("2026-12-24T02:51:00Z");
    await logClick(record(), null);
    assert.equal(total(), 7);
  });

  it("não lança quando o Redis falha", async () => {
    fail = true;
    const error = mock.method(console, "error", () => {});
    await assert.doesNotReject(logClick(record(), "visitor"));
    assert.equal(total(), 0);
    assert.equal(error.mock.callCount(), 1);
  });

  it("identifica apenas referers do próprio /ir/", () => {
    const check = (referer: string) => isOutboundReferer(new Headers({ referer }));
    assert.equal(check("https://goricycle.com/ir/certideal/a/b"), true);
    assert.equal(check("https://goricycle.com/ir"), true);
    assert.equal(check("https://goricycle.com/irlanda"), false);
    assert.equal(check("https://goricycle.com/produto/iphone-15-128gb-recondicionado"), false);
    assert.equal(check("https://goricycle.com/"), false);
    assert.equal(isOutboundReferer(new Headers()), false);
  });
});

type Handler = (request: NextRequest, context: { params: Promise<{ store: string; slug: string; offer: string }> }) => Promise<Response>;

describe("rota /ir/ e relatório", () => {
  it("mantém o redirect 302 e não conta referers /ir/ nem HEAD", async () => {
    const nextServer = await import("next/server");
    const mocked = { ...nextServer, after: (fn: () => unknown) => { pending.push(fn); } };

    const routeJiti = createJiti(path.join(root, "lib/click-log.test.ts"), {
      alias: { "@": root },
      moduleCache: false,
      virtualModules: { "next/server": mocked },
    });
    const route = await routeJiti.import<{ GET: Handler; HEAD: Handler }>(
      path.join(root, "app/ir/[store]/[slug]/[offer]/route.ts"),
    );
    const listings = await jiti.import<typeof import("./load-listings")>(path.join(root, "lib/load-listings.ts"));
    const outbound = await jiti.import<typeof import("./outbound")>(path.join(root, "lib/outbound.ts"));
    const resolver = await jiti.import<typeof import("./outbound-resolve")>(path.join(root, "lib/outbound-resolve.ts"));
    const listing = listings.getAllListings().find((item) =>
      resolver.resolveOffer(item.storeSlug, outbound.offerKey(item.id)),
    );
    assert.ok(listing);
    const params = { store: listing.storeSlug, slug: "iphone-8-64gb-recondicionado", offer: outbound.offerKey(listing.id) };
    const expected = resolver.resolveOffer(params.store, params.offer)!.href;

    async function call(method: "GET" | "HEAD", referer: string) {
      const request = new NextRequest(`https://goricycle.com/ir/${params.store}/${params.slug}/${params.offer}`, {
        method,
        headers: {
          host: "goricycle.com",
          referer,
          "user-agent": "Mozilla/5.0",
          "x-forwarded-for": "192.0.2.1",
          "sec-fetch-mode": "navigate",
          "sec-fetch-dest": "document",
          "sec-fetch-user": "?1",
        },
      });
      const response = await route[method](request, { params: Promise.resolve(params) });
      assert.equal(response.status, 302);
      assert.equal(response.headers.get("location"), expected);
      assert.equal(response.headers.get("cache-control"), "no-store");
      assert.equal(response.headers.get("x-robots-tag"), "noindex, nofollow");
      while (pending.length) await pending.shift()!();
    }

    await call("GET", "https://goricycle.com/produto/iphone-8-64gb-recondicionado");
    assert.equal(total(), 1);
    setTime(now + 3000);
    await call("GET", "https://goricycle.com/ir/certideal/a/b");
    await call("HEAD", "https://goricycle.com/");
    assert.equal(total(), 1);

    for (let i = 0; i < 10; i++) {
      setTime(now + 3000);
      await call("GET", "https://goricycle.com/");
    }
    assert.equal(total(), 6);

    fail = true;
    mock.method(console, "error", () => {});
    setTime(now + 3000);
    await call("GET", "https://goricycle.com/");
  });

  it("exclui datas do relatório sem apagar dados", async () => {
    const api = await jiti.import<{ GET: (request: NextRequest) => Promise<Response> }>(
      path.join(root, "app/api/cliques/route.ts"),
    );
    await logClick(record(), "a");
    setTime("2026-12-25T10:00:00Z");
    await logClick({ ...record(), store: "swappie", product: "outro" }, "b");

    const getReport = async (query: string, auth = true) =>
      api.GET(new NextRequest(`https://goricycle.com/api/cliques?dias=3&recentes=1${query}`, {
        headers: auth ? { "x-cliques-key": "test-secret" } : {},
      }));

    const full = await (await getReport("")).json();
    assert.equal(full.total, 2);
    assert.equal(full.recentes.length, 2);
    assert.equal("excluidos" in full, false);

    const filtered = await (await getReport("&excluir=2026-12-24")).json();
    assert.equal(filtered.total, 1);
    assert.deepEqual(filtered.porLoja, { swappie: 1 });
    assert.deepEqual(filtered.porProduto, { outro: 1 });
    assert.deepEqual(filtered.porDia, { "2026-12-25": 1 });
    assert.equal(filtered.recentes.length, 1);
    assert.deepEqual(filtered.excluidos, ["2026-12-24"]);
    assert.equal(total(), 2);

    const empty = await api.GET(new NextRequest(
      "https://goricycle.com/api/cliques?dias=1&excluir=2026-12-25",
      { headers: { "x-cliques-key": "test-secret" } },
    ));
    assert.equal(empty.status, 200);
    assert.equal((await empty.json()).total, 0);

    assert.equal((await getReport("&excluir=2026-02-30")).status, 400);
    assert.equal((await getReport("&excluir=")).status, 400);
    assert.equal((await getReport("&excluir=2026-12-24", false)).status, 401);
  });
});
