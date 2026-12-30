import { NextRequest, NextResponse } from "next/server";
import {
  checkRateLimit,
  evaluatePlay,
  EvaluatePlayInputSchema,
} from "@/lib/gtm-engine";

export async function GET() {
  return NextResponse.json({
    endpoint: "POST /api/plays/evaluate",
    description:
      "Clay-compatible Signals & Plays webhook. Deduplicates accounts, enriches live MX/SPF/DMARC via Google Public DNS, scores priority tier (P1/P2/P3), enforces human-review gates, and evaluates Salvadoran Spanish register stiffness.",
    clay_http_api_example: {
      method: "POST",
      url: "https://<your-vercel-domain>/api/plays/evaluate",
      headers: { "Content-Type": "application/json" },
      body: {
        company_name: "{{Company Name}}",
        domain: "{{Domain}}",
        contact_email: "{{Work Email}}",
        municipality: "{{Municipality}}",
        cohort_slug: "accounting_clerks",
        signal_type: "dte_limit_hit",
        weekly_active_users: 12,
        dtes_issued_30d: 510,
        offer_text:
          "Hola, vi que alcanzaron el límite de DTE este mes. ¿Le paso por WhatsApp cómo evitar rechazos en el cierre ante la DGII?",
      },
    },
  });
}

export async function POST(req: NextRequest) {
  const clientIp =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "local";
  if (!checkRateLimit(clientIp, 30, 60_000)) {
    return NextResponse.json(
      { error: "Rate limit exceeded (30 requests/min)." },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  const parsed = EvaluatePlayInputSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Validation failed",
        issues: parsed.error.issues.map((i) => ({
          path: i.path.join("."),
          message: i.message,
        })),
      },
      { status: 400 }
    );
  }

  const result = await evaluatePlay(parsed.data);
  return NextResponse.json(result, { status: 200 });
}
