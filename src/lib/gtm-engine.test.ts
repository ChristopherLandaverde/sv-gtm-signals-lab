import { describe, expect, it } from "vitest";
import {
  classifyEmailType,
  evaluatePlay,
  EvaluatePlayInputSchema,
  evaluateRegisterStiffness,
  findDuplicateAccountId,
  normalizeCompanyName,
} from "./gtm-engine";

describe("GTM Signals & Plays Engine — Contract & Chaos Suite", () => {
  it("normalizes and catches fuzzy Salvadoran S.A. de C.V. duplicates", () => {
    expect(normalizeCompanyName("Ferretería El Sol")).toBe("ferreteria el sol");
    expect(normalizeCompanyName("Ferreteria El Sol S.A. de C.V.")).toBe(
      "ferreteria el sol"
    );
    expect(
      findDuplicateAccountId("Ferreteria El Sol S.A. de C.V.", "San Salvador Centro")
    ).toBe("ACC-001");
  });

  it("classifies personal email domains vs corporate domains", () => {
    expect(classifyEmailType("panaderia@gmail.com")).toBe("personal");
    expect(classifyEmailType("taller@hotmail.com")).toBe("personal");
    expect(classifyEmailType("ops@ferreteriaelsol-demo.sv")).toBe("corporate");
    expect(classifyEmailType("")).toBe("missing");
  });

  it("escalates personal emails and marks them P3 with human review", async () => {
    const res = await evaluatePlay({
      company_name: "Panadería Nueva SV",
      domain: "",
      contact_email: "dueno.panaderia@gmail.com",
      municipality: "San Salvador Este (Soyapango)",
      cohort_slug: "smb_owners",
      signal_type: "dte_limit_hit",
      weekly_active_users: 5,
      dtes_issued_30d: 495,
      offer_text:
        "Hola, vimos que llegaron al límite de DTE este mes en la DGII. ¿Le paso un ejemplo por WhatsApp sin costo?",
      constraints: {
        tight_cash_flow: true,
        uses_free_dgii_portal: true,
        burned_by_local_agency: false,
      },
      simulate_429: false,
      skip_live_dns: true,
    });

    expect(res.email_type).toBe("personal");
    expect(res.priority_tier).toBe("P3");
    expect(res.needs_human_review).toBe(true);
    expect(res.review_reasons).toContain("personal_email_domain");
  });

  it("escalates dead/missing MX domains cleanly", async () => {
    const res = await evaluatePlay({
      company_name: "Constructora Fantasma",
      domain: "constructora-dead.sv",
      contact_email: "admin@constructora-dead.sv",
      municipality: "San Salvador Centro",
      cohort_slug: "smb_owners",
      signal_type: "dte_limit_hit",
      weekly_active_users: 9,
      dtes_issued_30d: 510,
      offer_text:
        "Hola, vi que superaron los 500 DTE mensuales. ¿Le sirve revisar cómo evitar rechazos ante la DGII por WhatsApp?",
      constraints: {
        tight_cash_flow: true,
        uses_free_dgii_portal: true,
        burned_by_local_agency: false,
      },
      simulate_429: false,
      skip_live_dns: true,
    });

    expect(res.dns.dns_status).toBe("nxdomain");
    expect(res.priority_tier).toBe("P3");
    expect(res.needs_human_review).toBe(true);
    expect(res.review_reasons.some((r) => r.startsWith("invalid_dns"))).toBe(true);
  });

  it("flags conflicting PLG signals (high WAU + stalled_onboarding)", async () => {
    const res = await evaluatePlay({
      company_name: "Inversiones Prueba Nueva",
      domain: "inversionesprueba-demo.sv",
      contact_email: "admin@inversionesprueba-demo.sv",
      municipality: "",
      cohort_slug: "accounting_clerks",
      signal_type: "stalled_onboarding",
      weekly_active_users: 19,
      dtes_issued_30d: 520,
      offer_text:
        "Hola, vimos actividad en su cuenta de DTE. ¿Le ayudamos a cerrar la declaración mensual ante la DGII sin costo inicial?",
      constraints: {
        tight_cash_flow: true,
        uses_free_dgii_portal: true,
        burned_by_local_agency: false,
      },
      simulate_429: false,
      skip_live_dns: true,
    });

    expect(res.needs_human_review).toBe(true);
    expect(res.review_reasons).toContain("conflicting_plg_signal");
  });

  it("recovers gracefully from simulated 429 rate-limit fallback", async () => {
    const res = await evaluatePlay({
      company_name: "Farmacia Nueva Antiguo",
      domain: "farmacianueva-demo.sv",
      contact_email: "gerencia@farmacianueva-demo.sv",
      municipality: "La Libertad Este (Antiguo Cuscatlán)",
      cohort_slug: "smb_owners",
      signal_type: "dte_limit_hit",
      weekly_active_users: 10,
      dtes_issued_30d: 505,
      offer_text:
        "Hola, vimos que pasaron los 500 DTE este mes. ¿Le comparto por WhatsApp cómo evitar multas en la DGII sin contrato anual?",
      constraints: {
        tight_cash_flow: true,
        uses_free_dgii_portal: true,
        burned_by_local_agency: false,
      },
      simulate_429: true,
      skip_live_dns: true,
    });

    expect(res.telemetry.rate_limit_recovered).toBe(true);
    expect(res.telemetry.fallback_used).toBe(true);
    expect(res.mode).toBe("deterministic_fallback");
    expect(res.priority_tier).toBe("P1");
  });

  it("scores stiff US-translated SaaS Spanish higher than grounded Salvadoran copy", () => {
    const stiff = evaluateRegisterStiffness(
      "Hola, ¿te gustaría agendar una llamada rápida por Zoom de 30 min para optimizar tu flujo y escalar tu negocio?"
    );
    const local = evaluateRegisterStiffness(
      "Hola, vimos que su equipo cerró 500 DTE este mes. ¿Le paso por WhatsApp cómo evitar rechazos ante la DGII sin costo inicial?"
    );

    expect(stiff.score).toBeGreaterThanOrEqual(4);
    expect(local.score).toBe(0);
    expect(stiff.rewrites.length).toBeGreaterThan(0);
  });

  it("rejects malformed webhook payloads with Zod", () => {
    const parsed = EvaluatePlayInputSchema.safeParse({
      company_name: "X",
      cohort_slug: "invalid_cohort",
      offer_text: "short",
    });
    expect(parsed.success).toBe(false);
  });
});
