import { z } from "zod";
import accountsData from "@data/accounts.json";
import macroData from "@data/macro.json";
import personasData from "@data/personas.json";

export const PERSONAL_EMAIL_DOMAINS = new Set([
  "gmail.com",
  "hotmail.com",
  "outlook.com",
  "yahoo.com",
  "icloud.com",
  "live.com",
]);

export const EvaluatePlayInputSchema = z.object({
  company_name: z.string().min(2, "company_name is required"),
  domain: z.string().optional().nullable(),
  contact_email: z.string().email().optional().nullable().or(z.literal("")),
  municipality: z.string().optional().nullable(),
  cohort_slug: z.enum(["accounting_clerks", "smb_owners", "logistics_ops"]),
  signal_type: z
    .enum(["dte_limit_hit", "usage_spike", "stalled_onboarding"])
    .default("dte_limit_hit"),
  weekly_active_users: z.number().int().min(0).default(8),
  dtes_issued_30d: z.number().int().min(0).default(450),
  offer_text: z.string().min(10, "offer_text must be at least 10 characters"),
  constraints: z
    .object({
      tight_cash_flow: z.boolean().default(true),
      uses_free_dgii_portal: z.boolean().default(true),
      burned_by_local_agency: z.boolean().default(false),
    })
    .default({
      tight_cash_flow: true,
      uses_free_dgii_portal: true,
      burned_by_local_agency: false,
    }),
  simulate_429: z.boolean().optional().default(false),
  skip_live_dns: z.boolean().optional().default(false),
});

export type EvaluatePlayInput = z.infer<typeof EvaluatePlayInputSchema>;

export interface DnsProbeResult {
  dns_status: "valid_mx" | "no_mx" | "nxdomain" | "personal_domain" | "lookup_error" | "skipped";
  mx_provider: string;
  spf_present: boolean;
  dmarc_policy: string;
  latency_ms: number;
  fallback_used: boolean;
}

export interface StiffnessCheckResult {
  score: number;
  flags: string[];
  rewrites: Array<{
    stiff_phrase: string;
    salvadoran_rewrite: string;
    why_en: string;
  }>;
}

export interface PlayEvaluationResponse {
  hypothesis_id: string;
  mode: "cached_replay" | "deterministic_fallback";
  company_name: string;
  normalized_name: string;
  cohort_slug: EvaluatePlayInput["cohort_slug"];
  priority_tier: "P1" | "P2" | "P3";
  is_duplicate_of: string | null;
  email_type: "corporate" | "personal" | "missing";
  dns: DnsProbeResult;
  data_completeness_pct: number;
  match_confidence: number;
  needs_human_review: boolean;
  review_reasons: string[];
  stiffness: StiffnessCheckResult;
  do_nothing_score: number;
  operator_relief: string;
  owner_friction: string;
  surviving_angle: string;
  field_questions: string[];
  telemetry: {
    latency_ms: number;
    est_cost_usd: number;
    fallback_used: boolean;
    rate_limit_recovered: boolean;
  };
}

export function normalizeCompanyName(name: string): string {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\b(s\.?a\.?\s*de\s*c\.?v\.?|ltda\.?|s\.?a\.?|el salvador)\b/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function findDuplicateAccountId(
  companyName: string,
  municipality?: string | null,
  domain?: string | null
): string | null {
  const norm = normalizeCompanyName(companyName);
  const muniNorm = (municipality ?? "").toLowerCase().trim();
  const domainNorm = (domain ?? "").toLowerCase().trim();
  for (const acc of accountsData) {
    if (acc.is_duplicate_of) continue;
    const sameName = acc.normalized_name === norm;
    const sameMuni = !muniNorm || (acc.municipality ?? "").toLowerCase().trim() === muniNorm;
    const sameDomain =
      Boolean(domainNorm) &&
      Boolean(acc.domain) &&
      acc.domain?.toLowerCase().trim() === domainNorm;
    if ((sameName && sameMuni) || sameDomain) {
      return acc.account_id;
    }
  }
  return null;
}

export function classifyEmailType(email?: string | null): "corporate" | "personal" | "missing" {
  if (!email || !email.includes("@")) return "missing";
  const domain = email.split("@")[1]?.toLowerCase().trim() ?? "";
  if (!domain) return "missing";
  return PERSONAL_EMAIL_DOMAINS.has(domain) ? "personal" : "corporate";
}

function classifyMxFromRecords(mxRecords: string[]): string {
  const joined = mxRecords.join(" ").toLowerCase();
  if (mxRecords.length === 0) return "no_mx";
  if (joined.includes("google.com") || joined.includes("googlemail.com")) {
    return "google_workspace";
  }
  if (joined.includes("outlook.com") || joined.includes("protection.outlook.com")) {
    return "microsoft_365";
  }
  return "cpanel_or_self_hosted";
}

export async function probeLiveDns(
  domain: string | null | undefined,
  emailType: "corporate" | "personal" | "missing",
  skipLiveDns = false
): Promise<DnsProbeResult> {
  if (emailType === "personal") {
    return {
      dns_status: "personal_domain",
      mx_provider: "personal_email",
      spf_present: false,
      dmarc_policy: "n/a",
      latency_ms: 0,
      fallback_used: false,
    };
  }
  if (!domain || domain.trim() === "") {
    return {
      dns_status: "no_mx",
      mx_provider: "no_mx",
      spf_present: false,
      dmarc_policy: "missing",
      latency_ms: 0,
      fallback_used: false,
    };
  }
  if (skipLiveDns) {
    const knownDead = domain.includes("-dead.") || domain.includes("-nomx.");
    return {
      dns_status: knownDead ? "nxdomain" : "valid_mx",
      mx_provider: knownDead ? "no_mx" : "google_workspace",
      spf_present: !knownDead,
      dmarc_policy: knownDead ? "missing" : "none",
      latency_ms: 1,
      fallback_used: true,
    };
  }

  const t0 = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const enc = encodeURIComponent(domain);
    const [mxRes, txtRes, dmarcRes] = await Promise.all([
      fetch(`https://dns.google/resolve?name=${enc}&type=MX`, { signal: controller.signal }),
      fetch(`https://dns.google/resolve?name=${enc}&type=TXT`, { signal: controller.signal }),
      fetch(`https://dns.google/resolve?name=_dmarc.${enc}&type=TXT`, { signal: controller.signal }),
    ]);
    clearTimeout(timer);
    if (!mxRes.ok) throw new Error(`HTTP ${mxRes.status}`);

    type DnsJson = { Status?: number; Answer?: Array<{ type: number; data: string }> };
    const mxJson = (await mxRes.json()) as DnsJson;
    const mxRecords = (mxJson.Answer ?? [])
      .filter((a) => a.type === 15)
      .map((a) => a.data);
    const dnsStatus =
      mxJson.Status === 3 ? "nxdomain" : mxRecords.length > 0 ? "valid_mx" : "no_mx";

    let spfPresent = false;
    if (txtRes.ok) {
      const txtJson = (await txtRes.json()) as DnsJson;
      spfPresent = (txtJson.Answer ?? []).some((a) =>
        String(a.data ?? "").toLowerCase().includes("v=spf1")
      );
    }

    let dmarcPolicy = "missing";
    if (dmarcRes.ok) {
      const dmarcJson = (await dmarcRes.json()) as DnsJson;
      for (const ans of dmarcJson.Answer ?? []) {
        const raw = String(ans.data ?? "").toLowerCase();
        if (raw.includes("v=dmarc1")) {
          const m = raw.match(/p=(reject|quarantine|none)/);
          dmarcPolicy = m ? m[1] : "present";
          break;
        }
      }
    }

    return {
      dns_status: dnsStatus,
      mx_provider: classifyMxFromRecords(mxRecords),
      spf_present: spfPresent,
      dmarc_policy: dmarcPolicy,
      latency_ms: Date.now() - t0,
      fallback_used: false,
    };
  } catch {
    return {
      dns_status: "lookup_error",
      mx_provider: "unknown",
      spf_present: false,
      dmarc_policy: "unknown",
      latency_ms: Date.now() - t0,
      fallback_used: true,
    };
  }
}

/** Fixed 5-point Salvadoran Spanish register stiffness rubric (Section 7). */
export function evaluateRegisterStiffness(offerText: string): StiffnessCheckResult {
  const lower = offerText.toLowerCase();
  const flags: string[] = [];
  const rewrites: StiffnessCheckResult["rewrites"] = [];

  // 1. Stiff US SaaS English calques
  const calques: Array<[RegExp, string, string, string]> = [
    [
      /agendar una llamada r[áa]pida|agendar una reuni[óo]n|agendemos una llamada/i,
      "agendar una llamada rápida",
      "¿Le paso por aquí un ejemplo en 2 minutos o lo vemos por WhatsApp?",
      "In El Salvador SMB outreach, asking to 'book a quick call' reads like a cold US SDR script; WhatsApp-first micro-checks get higher replies.",
    ],
    [
      /optimizar (tu|su) flujo|maximizar (tu|su) roi|escalar (tu|su) negocio|soluci[óo]n integral/i,
      "optimizar tu flujo / escalar tu negocio",
      "evitar rechazos de DTE en cierre mensual y dejar de digitar a mano",
      "Abstract US SaaS verbs trigger skepticism; concrete DGII/DTE operational relief lands better.",
    ],
  ];
  let calqueHit = false;
  for (const [rx, stiff, rewrite, why] of calques) {
    if (rx.test(offerText)) {
      calqueHit = true;
      rewrites.push({ stiff_phrase: stiff, salvadoran_rewrite: rewrite, why_en: why });
    }
  }
  if (calqueHit) {
    flags.push("Literal English SaaS calque detected");
  }

  // 2. Pronoun mismatch (tuteo in formal B2B outreach)
  if (/\b(tu empresa|tu equipo|tienes|puedes|quieres|te gustar[íi]a)\b/i.test(lower)) {
    flags.push("Tuteo pronoun register (stiff for Salvadoran B2B first-touch; prefer usted or natural local phrasing)");
    rewrites.push({
      stiff_phrase: "tu empresa / ¿te gustaría...?",
      salvadoran_rewrite: "su empresa / ¿le serviría ver...?",
      why_en: "Salvadoran B2B first-touch with owners/accountants defaults to respectful 'usted', not Mexican/US-translated 'tú'.",
    });
  }

  // 3. Missing local operational vocabulary
  if (!/(dgii|dte|factura electr[óo]nica|declaraci[óo]n|nota de remisi[óo]n|whatsapp)/i.test(lower)) {
    flags.push("Missing local operational vocabulary (DGII, DTE, factura electrónica, WhatsApp)");
  }

  // 4. Ignores cash-flow / $408.80 wage-floor or free-portal reality
  if (!/(gratis|portal|costo|sin contrato|mensual|ahorr|tiempo|multa|rechazo)/i.test(lower)) {
    flags.push("Ignores cash-flow / free DGII portal friction");
  }

  // 5. Generic Zoom/demo CTA
  if (/(demo de \d+ min|zoom|calendly|google meet|videollamada)/i.test(lower)) {
    flags.push("High-friction US demo/Zoom CTA instead of low-friction WhatsApp/DTE check");
  }

  return {
    score: Math.min(5, flags.length),
    flags,
    rewrites,
  };
}

// Bounded in-memory per-IP rate limiter (30 req/min; back with Vercel Firewall/Upstash in prod)
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, limit = 30, windowMs = 60_000): boolean {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets.entries()) {
      if (now > v.resetAt) rateBuckets.delete(k);
    }
  }
  const bucket = rateBuckets.get(key);
  if (!bucket || now > bucket.resetAt) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= limit) return false;
  bucket.count += 1;
  return true;
}

export async function evaluatePlay(
  input: EvaluatePlayInput
): Promise<PlayEvaluationResponse> {
  const t0 = Date.now();
  const normalizedName = normalizeCompanyName(input.company_name);
  const dupOf = findDuplicateAccountId(input.company_name, input.municipality, input.domain);
  const emailType = classifyEmailType(input.contact_email);

  // Simulated 429 recovery path for chaos testing
  const rateLimitRecovered = Boolean(input.simulate_429);
  const dns = await probeLiveDns(
    input.domain,
    emailType,
    input.skip_live_dns || rateLimitRecovered
  );

  // Completeness across 5 core GTM fields
  const presentFields = [
    Boolean(input.company_name),
    Boolean(input.domain),
    Boolean(input.contact_email),
    Boolean(input.municipality),
    Boolean(input.cohort_slug),
  ].filter(Boolean).length;
  const completeness = Math.round((presentFields / 5) * 1000) / 10;

  const hasConflict =
    input.weekly_active_users >= 15 && input.signal_type === "stalled_onboarding";

  let confidence = 0.94;
  if (!input.municipality) confidence -= 0.18;
  if (!input.domain) confidence -= 0.15;
  if (emailType === "personal") confidence -= 0.22;
  if (dns.dns_status === "nxdomain" || dns.dns_status === "no_mx") confidence -= 0.25;
  if (hasConflict) confidence -= 0.16;
  if (dupOf) confidence -= 0.3;
  confidence = Math.round(Math.max(0.15, confidence) * 100) / 100;

  // Locked Priority Tier rubric (Section 7)
  let priorityTier: "P1" | "P2" | "P3" = "P3";
  if (
    input.signal_type === "dte_limit_hit" &&
    !dupOf &&
    emailType === "corporate" &&
    dns.dns_status === "valid_mx"
  ) {
    priorityTier = "P1";
  } else if (
    input.signal_type === "usage_spike" &&
    !dupOf &&
    dns.dns_status === "valid_mx"
  ) {
    priorityTier = "P2";
  }

  // Locked Human Review Gate (Section 7)
  const reviewReasons: string[] = [];
  if (completeness < 75) reviewReasons.push(`low_completeness (${completeness}%)`);
  if (confidence < 0.7) reviewReasons.push(`low_match_confidence (${confidence})`);
  if (emailType === "personal") reviewReasons.push("personal_email_domain");
  if (dns.dns_status !== "valid_mx") reviewReasons.push(`invalid_dns (${dns.dns_status})`);
  if (dupOf) reviewReasons.push(`duplicate_of (${dupOf})`);
  if (hasConflict) reviewReasons.push("conflicting_plg_signal");

  const stiffness = evaluateRegisterStiffness(input.offer_text);

  // Do-Nothing score grounded in stiffness + active constraints
  let doNothing = 2;
  if (stiffness.score >= 3) doNothing += 2;
  else if (stiffness.score >= 1) doNothing += 1;
  if (input.constraints.uses_free_dgii_portal) doNothing += 1;
  if (input.constraints.tight_cash_flow && input.constraints.burned_by_local_agency) {
    doNothing += 1;
  }
  doNothing = Math.min(5, Math.max(1, doNothing));

  const anchor = macroData.economic_anchors.find(
    (a) => a.cohort_slug === input.cohort_slug
  );
  const samplePersona = personasData.find((p) => p.cohort_slug === input.cohort_slug);

  const operatorRelief =
    input.cohort_slug === "accounting_clerks"
      ? `Eliminates manual DGII DTE re-entry and end-of-month closing bottlenecks (${input.dtes_issued_30d} DTEs/mo).`
      : input.cohort_slug === "logistics_ops"
        ? `Cuts dispatch delays on electronic remission notes (notas de remisión) across ${input.weekly_active_users} active users.`
        : `Automates recurring DTE billing without adding headcount above the $${anchor?.min_wage_usd ?? 408.8}/mo wage floor.`;

  const ownerFriction =
    `Compares any recurring USD subscription against the free DGII portal and $${anchor?.loaded_cost_usd ?? 475.2}/mo loaded labor cost; ` +
    (input.constraints.burned_by_local_agency
      ? "high skepticism after prior agency overpromising."
      : "will default to spreadsheets + WhatsApp unless onboarding takes <15 minutes.");

  const survivingAngle =
    `Lead with the exact ${input.signal_type.replaceAll("_", " ")} (${input.dtes_issued_30d} DTEs in 30d), ` +
    `offer a 2-minute WhatsApp check on rejected DTEs—no Zoom demo, no annual lock-in.`;

  const fieldQuestions = [
    `When ${input.company_name} hits month-end DGII filing, how many hours go into fixing rejected DTEs manually?`,
    "What made you try a tool outside the free DGII portal in the first place?",
    `If we tested automated batching on just one week of DTEs for ${samplePersona?.municipality ?? "your team"}, what would have to happen for it to pay for itself?`,
  ];

  const latencyMs = Date.now() - t0;

  return {
    hypothesis_id: `HYP-${normalizedName.slice(0, 8).toUpperCase() || "LIVE"}-${Date.now().toString(36).slice(-4).toUpperCase()}`,
    mode: rateLimitRecovered ? "deterministic_fallback" : "cached_replay",
    company_name: input.company_name,
    normalized_name: normalizedName,
    cohort_slug: input.cohort_slug,
    priority_tier: priorityTier,
    is_duplicate_of: dupOf,
    email_type: emailType,
    dns,
    data_completeness_pct: completeness,
    match_confidence: confidence,
    needs_human_review: reviewReasons.length > 0,
    review_reasons: reviewReasons,
    stiffness,
    do_nothing_score: doNothing,
    operator_relief: operatorRelief,
    owner_friction: ownerFriction,
    surviving_angle: survivingAngle,
    field_questions: fieldQuestions,
    telemetry: {
      latency_ms: latencyMs,
      est_cost_usd: 0,
      fallback_used: dns.fallback_used || rateLimitRecovered,
      rate_limit_recovered: rateLimitRecovered,
    },
  };
}
