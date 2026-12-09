import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

import {
  DAILY_KEY_PREFIX,
  RECENT_CLICKS_KEY,
  getRedisConfig,
  lisbonDate,
  redisPipeline,
} from "@/lib/click-log";

export const dynamic = "force-dynamic";

const HEADERS = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex, nofollow" };
const MAX_DAYS = 90;

function authorized(request: NextRequest): boolean {
  const secret = process.env.CLIQUES_SECRET;
  if (!secret) return false;
  const bearer = request.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const provided =
    request.headers.get("x-cliques-key") ?? bearer ?? request.nextUrl.searchParams.get("key") ?? "";
  const a = Buffer.from(provided);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
}

function lastDays(days: number): string[] {
  const out: string[] = [];
  for (let i = 0; i < days; i++) {
    out.push(lisbonDate(new Date(Date.now() - i * 86_400_000)));
  }
  return out;
}

function sortDesc(record: Record<string, number>): Record<string, number> {
  return Object.fromEntries(Object.entries(record).sort((a, b) => b[1] - a[1]));
}

/**
 * GET /api/cliques?dias=30[&recentes=1]
 * Chave em `x-cliques-key: <CLIQUES_SECRET>`, `Authorization: Bearer <CLIQUES_SECRET>` ou `?key=`.
 */
export async function GET(request: NextRequest) {
  if (!authorized(request)) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401, headers: HEADERS });
  }

  if (!getRedisConfig()) {
    return NextResponse.json(
      { erro: "Redis não configurado (faltam as variáveis KV_REST_API_* ou UPSTASH_REDIS_REST_*)" },
      { status: 503, headers: HEADERS },
    );
  }

  const requested = Number.parseInt(request.nextUrl.searchParams.get("dias") ?? "30", 10);
  const days = Math.min(Math.max(Number.isFinite(requested) ? requested : 30, 1), MAX_DAYS);
  const wantRecent = request.nextUrl.searchParams.get("recentes") === "1";
  const dates = lastDays(days);

  const commands: (string | number)[][] = dates.map((date) => ["HGETALL", `${DAILY_KEY_PREFIX}${date}`]);
  if (wantRecent) commands.push(["LRANGE", RECENT_CLICKS_KEY, 0, 49]);

  let results: unknown[] | null;
  try {
    results = await redisPipeline(commands);
  } catch {
    return NextResponse.json({ erro: "falha a ler o Redis" }, { status: 502, headers: HEADERS });
  }

  let total = 0;
  const porLoja: Record<string, number> = {};
  const porProduto: Record<string, number> = {};
  const porDia: Record<string, number> = {};

  dates.forEach((date, index) => {
    // HGETALL via REST devolve [campo, valor, campo, valor, ...]
    const flat = (results?.[index] as string[] | undefined) ?? [];
    for (let i = 0; i + 1 < flat.length; i += 2) {
      const field = flat[i];
      const value = Number(flat[i + 1]) || 0;
      if (field === "total") {
        total += value;
        porDia[date] = value;
      } else if (field.startsWith("store:")) {
        porLoja[field.slice(6)] = (porLoja[field.slice(6)] ?? 0) + value;
      } else if (field.startsWith("product:")) {
        porProduto[field.slice(8)] = (porProduto[field.slice(8)] ?? 0) + value;
      }
    }
  });

  const body: Record<string, unknown> = {
    dias: days,
    de: dates[dates.length - 1],
    ate: dates[0],
    total,
    porLoja: sortDesc(porLoja),
    porProduto: sortDesc(porProduto),
    porDia: Object.fromEntries(Object.entries(porDia).sort((a, b) => (a[0] < b[0] ? 1 : -1))),
  };

  if (wantRecent) {
    const raw = (results?.[dates.length] as string[] | undefined) ?? [];
    body.recentes = raw.map((item) => {
      try {
        return JSON.parse(item);
      } catch {
        return null;
      }
    });
  }

  return NextResponse.json(body, { headers: HEADERS });
}
