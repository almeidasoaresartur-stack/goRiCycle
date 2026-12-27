import { NextRequest, NextResponse } from "next/server";
import { timingSafeEqual } from "node:crypto";

import {
  DAILY_KEY_PREFIX,
  RECENT_CLICKS_KEY,
  RECENT_CLICKS_MAX,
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

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/**
 * GET /api/cliques?dias=30[&recentes=1][&excluir=2026-12-24]
 * `excluir` aceita uma ou mais datas (Lisboa), separadas por vírgulas ou repetindo o parâmetro.
 * Só altera a leitura do relatório; os dados guardados não são apagados.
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

  const excludeParams = request.nextUrl.searchParams.getAll("excluir");
  const excluded = new Set(excludeParams.flatMap((value) => value.split(",").map((date) => date.trim())));
  if ([...excluded].some((date) => !isValidDate(date))) {
    return NextResponse.json(
      { erro: "parâmetro excluir inválido (usar AAAA-MM-DD)" },
      { status: 400, headers: HEADERS },
    );
  }

  const requested = Number.parseInt(request.nextUrl.searchParams.get("dias") ?? "30", 10);
  const days = Math.min(Math.max(Number.isFinite(requested) ? requested : 30, 1), MAX_DAYS);
  const wantRecent = request.nextUrl.searchParams.get("recentes") === "1";
  const dates = lastDays(days);

  const includedDates = dates.filter((date) => !excluded.has(date));
  const commands: (string | number)[][] = includedDates.map((date) => ["HGETALL", `${DAILY_KEY_PREFIX}${date}`]);
  if (wantRecent) {
    commands.push(["LRANGE", RECENT_CLICKS_KEY, 0, excluded.size > 0 ? RECENT_CLICKS_MAX - 1 : 49]);
  }

  let results: unknown[] | null;
  try {
    results = commands.length > 0 ? await redisPipeline(commands) : [];
  } catch {
    return NextResponse.json({ erro: "falha a ler o Redis" }, { status: 502, headers: HEADERS });
  }

  let total = 0;
  const porLoja: Record<string, number> = {};
  const porProduto: Record<string, number> = {};
  const porDia: Record<string, number> = {};

  includedDates.forEach((date, index) => {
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

  if (excluded.size > 0) body.excluidos = [...excluded].sort();

  if (wantRecent) {
    const raw = (results?.[includedDates.length] as string[] | undefined) ?? [];
    const recent: unknown[] = raw.map((item) => {
      try {
        return JSON.parse(item);
      } catch {
        return null;
      }
    });
    body.recentes =
      excluded.size === 0
        ? recent
        : recent
            .filter((item) => {
              if (!item || typeof item !== "object" || !("ts" in item) || typeof item.ts !== "string") {
                return true;
              }
              const date = new Date(item.ts);
              return !Number.isFinite(date.getTime()) || !excluded.has(lisbonDate(date));
            })
            .slice(0, 50);
  }

  return NextResponse.json(body, { headers: HEADERS });
}
