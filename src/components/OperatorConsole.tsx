"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BookOpen,
  Download,
  FlaskConical,
  Layers,
  Play,
  ShieldAlert,
  Sparkles,
  Terminal,
  Upload,
  UserCheck,
} from "lucide-react";
import { GTM_SCENARIOS, type ScenarioId } from "@/lib/scenarios";
import { ClayDrawer } from "./ClayDrawer";
import { FindingsView } from "./FindingsView";

interface Persona {
  uuid: string;
  cohort_slug: string;
  first_name: string;
  age: number;
  municipality: string;
  department: string;
  occupation: string;
  professional_persona: string;
  career_goals_and_ambitions: string;
}

interface Account {
  account_id: string;
  company_name: string;
  domain: string | null;
  contact_email: string | null;
  email_type: string;
  municipality: string | null;
  cohort_slug: "accounting_clerks" | "smb_owners" | "logistics_ops";
  weekly_active_users: number;
  dtes_issued_30d: number;
  signal_type: "dte_limit_hit" | "usage_spike" | "stalled_onboarding";
  mx_provider: string;
  dns_status: string;
  data_completeness_pct: number;
  match_confidence: number;
  priority_tier: "P1" | "P2" | "P3";
  is_duplicate_of: string | null;
  needs_human_review: boolean;
  review_reasons: string[];
  chaos_tag: string;
}

interface CachedEvalRun {
  hypothesis_id: string;
  account_id: string;
  company_name: string;
  cohort_slug: string;
  latency_ms: number;
  est_api_cost_usd: number;
  mode: string;
  evaluation: {
    arm_a_opener_es: string;
    arm_a_stiffness_flags: string[];
    arm_a_stiffness_score: number;
    arm_a_do_nothing_score: number;
    arm_b_opener_es: string;
    arm_b_opener_en_gloss: string;
    arm_b_stiffness_flags: string[];
    arm_b_stiffness_score: number;
    arm_b_do_nothing_score: number;
    operator_relief: string;
    owner_friction: string;
    register_rewrites: Array<{
      stiff_phrase: string;
      salvadoran_rewrite: string;
      why_en: string;
    }>;
    surviving_angle: string;
    field_questions: string[];
  };
}

interface RepFeedback {
  id: string;
  hypothesis_id: string;
  account_id: string;
  scenario_id: ScenarioId;
  outcome: "helpful" | "wrong_contact" | "stiff_copy" | "booked";
  quote: string;
  created_at: string;
}

interface LiveEvalResult {
  hypothesis_id: string;
  mode: string;
  priority_tier: string;
  needs_human_review: boolean;
  review_reasons: string[];
  stiffness: {
    score: number;
    flags: string[];
    rewrites: Array<{
      stiff_phrase: string;
      salvadoran_rewrite: string;
      why_en: string;
    }>;
  };
  do_nothing_score: number;
  operator_relief: string;
  owner_friction: string;
  surviving_angle: string;
  field_questions: string[];
  telemetry: {
    latency_ms: number;
    est_cost_usd: number;
    fallback_used: boolean;
  };
}

interface OperatorConsoleProps {
  personas: Persona[];
  accounts: Account[];
  macro: {
    world_bank: Record<string, { value: number; year: string; source: string }>;
    imf: Record<string, { value: number; year: string; source: string }>;
    overpass_hubs: Array<{
      municipality: string;
      department: string;
      commercial_nodes_osm: number;
      source: string;
    }>;
    economic_anchors: Array<{
      cohort_slug: string;
      label: string;
      min_wage_usd: number;
      loaded_cost_usd: number;
      informal_share_pct: number;
      internet_penetration_pct: number;
      real_gdp_growth_pct: number;
      inflation_cpi_pct: number;
      macro_note: string;
    }>;
  };
  dnsBenchmark: {
    sampled_domains: number;
    avg_latency_ms: number;
    spf_adoption_pct: number;
    mx_provider_distribution: Record<string, number>;
    dmarc_policy_distribution: Record<string, number>;
  };
  qualityReport: Parameters<typeof FindingsView>[0]["qualityReport"];
  cachedEvals: Parameters<typeof FindingsView>[0]["cachedEvals"] & {
    by_account: Record<string, CachedEvalRun>;
    by_cohort: Record<string, CachedEvalRun>;
  };
}

export function OperatorConsole({
  personas,
  accounts,
  macro,
  dnsBenchmark,
  qualityReport,
  cachedEvals,
}: OperatorConsoleProps) {
  const [activeTab, setActiveTab] = useState<"console" | "findings">("console");
  const [clayOpen, setClayOpen] = useState(false);
  const [scenarioId, setScenarioId] = useState<ScenarioId>("dte_invoicing");
  const [tierFilter, setTierFilter] = useState<"ALL" | "P1" | "P2" | "P3" | "REVIEW">("ALL");
  const [selectedAccountId, setSelectedAccountId] = useState<string>(
    accounts[0]?.account_id ?? "ACC-001"
  );

  const activeScenario = useMemo(
    () => GTM_SCENARIOS.find((s) => s.id === scenarioId) ?? GTM_SCENARIOS[0],
    [scenarioId]
  );

  const filteredAccounts = useMemo(() => {
    return accounts.filter((a) => {
      if (tierFilter === "ALL") return true;
      if (tierFilter === "REVIEW") return a.needs_human_review;
      return a.priority_tier === tierFilter;
    });
  }, [accounts, tierFilter]);

  const selectedAccount = useMemo(
    () => accounts.find((a) => a.account_id === selectedAccountId) ?? accounts[0],
    [accounts, selectedAccountId]
  );

  const cachedRun: CachedEvalRun | undefined =
    scenarioId === "dte_invoicing"
      ? (cachedEvals.by_account[selectedAccount.account_id] ??
        cachedEvals.by_cohort[selectedAccount.cohort_slug])
      : undefined;

  const [offerText, setOfferText] = useState<string>(
    cachedRun?.evaluation.arm_b_opener_es ?? activeScenario.armBOpenerEs
  );
  const [armLabel, setArmLabel] = useState<"arm_b" | "arm_a" | "custom">("arm_b");
  const [tightCashFlow, setTightCashFlow] = useState(true);
  const [usesFreeDgii, setUsesFreeDgii] = useState(true);
  const [burnedByAgency, setBurnedByAgency] = useState(false);
  const [liveEval, setLiveEval] = useState<LiveEvalResult | null>(null);
  const [evaluating, setEvaluating] = useState(false);

  const [feedbackList, setFeedbackList] = useState<RepFeedback[]>([]);
  const [objectionDraft, setObjectionDraft] = useState("");

  useEffect(() => {
    try {
      const saved = localStorage.getItem("sv_gtm_rep_feedback");
      if (saved) setFeedbackList(JSON.parse(saved));
    } catch {
      // ignore storage errors
    }
  }, []);

  // When switching scenario, pick a matching cohort account and load scenario opener
  function handleScenarioChange(nextId: ScenarioId) {
    setScenarioId(nextId);
    const sc = GTM_SCENARIOS.find((s) => s.id === nextId) ?? GTM_SCENARIOS[0];
    const matchingAcc = accounts.find(
      (a) => a.cohort_slug === sc.defaultCohort && a.priority_tier === "P1"
    );
    if (matchingAcc) {
      setSelectedAccountId(matchingAcc.account_id);
    }
    const nextCached =
      nextId === "dte_invoicing" && matchingAcc
        ? (cachedEvals.by_account[matchingAcc.account_id] ??
          cachedEvals.by_cohort[matchingAcc.cohort_slug])
        : undefined;
    setOfferText(nextCached?.evaluation.arm_b_opener_es ?? sc.armBOpenerEs);
    setArmLabel("arm_b");
    setLiveEval(null);
  }

  useEffect(() => {
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("drawer") === "clay") {
        setClayOpen(true);
      }
    }
  }, []);

  useEffect(() => {
    if (scenarioId === "dte_invoicing" && cachedRun) {
      setOfferText(cachedRun.evaluation.arm_b_opener_es);
      setArmLabel("arm_b");
      setLiveEval(null);
    }
  }, [selectedAccount.account_id, scenarioId, cachedRun]);

  const cohortPersonas = useMemo(
    () =>
      personas
        .filter((p) => p.cohort_slug === selectedAccount.cohort_slug)
        .slice(0, 5),
    [personas, selectedAccount.cohort_slug]
  );

  const cohortAnchor = useMemo(
    () =>
      macro.economic_anchors.find(
        (a) => a.cohort_slug === selectedAccount.cohort_slug
      ) ?? macro.economic_anchors[0],
    [macro.economic_anchors, selectedAccount.cohort_slug]
  );

  async function runPreFlightQa() {
    setEvaluating(true);
    try {
      const res = await fetch("/api/plays/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          company_name: selectedAccount.company_name,
          domain: selectedAccount.domain ?? "",
          contact_email: selectedAccount.contact_email ?? "",
          municipality: selectedAccount.municipality ?? "",
          cohort_slug: selectedAccount.cohort_slug,
          signal_type: selectedAccount.signal_type,
          weekly_active_users: selectedAccount.weekly_active_users,
          dtes_issued_30d: selectedAccount.dtes_issued_30d,
          offer_text: offerText,
          constraints: {
            tight_cash_flow: tightCashFlow,
            uses_free_dgii_portal: usesFreeDgii,
            burned_by_local_agency: burnedByAgency,
          },
          skip_live_dns: true,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as LiveEvalResult;
        setLiveEval(data);
      }
    } finally {
      setEvaluating(false);
    }
  }

  function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length === 0) return;
      const startIdx = lines[0].toLowerCase().includes("quote") || lines[0].toLowerCase().includes("objection") ? 1 : 0;
      const imported: RepFeedback[] = lines.slice(startIdx, startIdx + 10).map((line, i) => {
        const cols = line.split(",").map((c) => c.replace(/^"|"$/g, "").trim());
        const quote = cols.length >= 2 ? cols[1] : cols[0];
        const rawOutcome = (cols[0] ?? "").toLowerCase();
        const outcome: RepFeedback["outcome"] =
          rawOutcome === "booked" || rawOutcome === "helpful" || rawOutcome === "stiff_copy" || rawOutcome === "wrong_contact"
            ? rawOutcome
            : "stiff_copy";
        return {
          id: `CSV-${Date.now().toString(36)}-${i}`,
          hypothesis_id: displayHypothesisId,
          account_id: selectedAccount.account_id,
          scenario_id: scenarioId,
          outcome,
          quote: quote || line,
          created_at: new Date().toISOString(),
        };
      });
      const next = [...imported, ...feedbackList].slice(0, 20);
      setFeedbackList(next);
      try {
        localStorage.setItem("sv_gtm_rep_feedback", JSON.stringify(next));
      } catch {
        // ignore
      }
    };
    reader.readAsText(file);
    e.target.value = "";
  }

  function csvCell(val: unknown): string {
    const raw = String(val ?? "").replace(/\r?\n/g, " ");
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  }

  function exportClayCsv() {
    const headers = [
      "account_id",
      "company_name",
      "domain",
      "contact_email",
      "municipality",
      "cohort_slug",
      "priority_tier",
      "mx_provider",
      "hypothesis_id",
      "recommended_opener_es",
    ];
    // Export only clean, non-duplicate, non-human-review accounts ready for Clay/outbound
    const rows = accounts
      .filter((a) => !a.is_duplicate_of && !a.needs_human_review)
      .map((a) => {
        const evalRun =
          cachedEvals.by_account[a.account_id] ?? cachedEvals.by_cohort[a.cohort_slug];
        const opener =
          evalRun?.evaluation.arm_b_opener_es ?? activeScenario.armBOpenerEs;
        const hyp = evalRun?.hypothesis_id ?? `HYP-${a.account_id}`;
        return [
          a.account_id,
          a.company_name,
          a.domain ?? "",
          a.contact_email ?? "",
          a.municipality ?? "",
          a.cohort_slug,
          a.priority_tier,
          a.mx_provider,
          hyp,
          opener,
        ]
          .map(csvCell)
          .join(",");
      });
    const csv = [headers.map(csvCell).join(","), ...rows].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `sv-gtm-clay-export-${scenarioId}.csv`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function recordFeedback(outcome: RepFeedback["outcome"]) {
    const entry: RepFeedback = {
      id: `FB-${Date.now().toString(36)}`,
      hypothesis_id:
        liveEval?.hypothesis_id ??
        cachedRun?.hypothesis_id ??
        `HYP-${scenarioId.slice(0, 4).toUpperCase()}`,
      account_id: selectedAccount.account_id,
      scenario_id: scenarioId,
      outcome,
      quote:
        objectionDraft.trim() ||
        `Marked "${outcome.replaceAll("_", " ")}" on ${selectedAccount.company_name}`,
      created_at: new Date().toISOString(),
    };
    const next = [entry, ...feedbackList].slice(0, 20);
    setFeedbackList(next);
    setObjectionDraft("");
    try {
      localStorage.setItem("sv_gtm_rep_feedback", JSON.stringify(next));
    } catch {
      // ignore
    }
  }

  const displayStiffnessScore =
    liveEval !== null
      ? liveEval.stiffness.score
      : armLabel === "arm_a"
        ? (cachedRun?.evaluation.arm_a_stiffness_score ?? 5)
        : (cachedRun?.evaluation.arm_b_stiffness_score ?? 1);

  const displayStiffnessFlags =
    liveEval !== null
      ? liveEval.stiffness.flags
      : armLabel === "arm_a"
        ? (cachedRun?.evaluation.arm_a_stiffness_flags ?? [
            "Literal US SaaS phrasing & high-friction 30-min call CTA",
          ])
        : (cachedRun?.evaluation.arm_b_stiffness_flags ?? []);

  const displayDoNothing =
    liveEval !== null
      ? liveEval.do_nothing_score
      : armLabel === "arm_a"
        ? (cachedRun?.evaluation.arm_a_do_nothing_score ?? 4)
        : (cachedRun?.evaluation.arm_b_do_nothing_score ?? 2);

  const displayOperatorRelief =
    liveEval?.operator_relief ??
    cachedRun?.evaluation.operator_relief ??
    activeScenario.operatorRelief;
  const displayOwnerFriction =
    liveEval?.owner_friction ??
    cachedRun?.evaluation.owner_friction ??
    activeScenario.ownerFriction;
  const displayRewrites =
    liveEval && liveEval.stiffness.rewrites.length > 0
      ? liveEval.stiffness.rewrites
      : (cachedRun?.evaluation.register_rewrites ?? [
          {
            stiff_phrase: "Agendamos una llamada de 30 minutos",
            salvadoran_rewrite: "Si les sirve, lo revisamos por WhatsApp en 2 minutos",
            why_en: "WhatsApp-first micro-checks match how Salvadoran SMBs actually reply.",
          },
        ]);
  const displayAngle =
    liveEval?.surviving_angle ??
    cachedRun?.evaluation.surviving_angle ??
    activeScenario.survivingAngle;
  const displayQuestions =
    liveEval?.field_questions ??
    cachedRun?.evaluation.field_questions ??
    activeScenario.fieldQuestions;
  const displayHypothesisId =
    liveEval?.hypothesis_id ??
    cachedRun?.hypothesis_id ??
    `HYP-${scenarioId.slice(0, 4).toUpperCase()}-${selectedAccount.account_id}`;

  const helpfulRate = useMemo(() => {
    if (feedbackList.length === 0) return null;
    const good = feedbackList.filter(
      (f) => f.outcome === "helpful" || f.outcome === "booked"
    ).length;
    return Math.round((good / feedbackList.length) * 100);
  }, [feedbackList]);

  return (
    <div className="blueprint-canvas min-h-screen pb-24 text-[#1a1a1a]">
      {/* Storyflow Floating Pill Navigation Bar */}
      <header className="sticky top-0 z-30 px-4 pt-4 sm:px-6">
        <div className="mx-auto flex max-w-[1580px] flex-wrap items-center justify-between gap-3 rounded-full border border-[#dedede] bg-white/95 px-5 py-2.5 shadow-[0_2px_12px_rgba(20,20,20,0.05)] backdrop-blur-md">
          <div className="flex items-center gap-3">
            <span
              className="h-2.5 w-2.5 rounded-full"
              style={{ backgroundColor: activeScenario.accentDot }}
            />
            <span className="font-[family-name:var(--font-serif)] text-base font-medium tracking-tight text-[#1a1a1a]">
              El Salvador GTM Canvas
            </span>
            <span className="hidden text-xs text-[#7a7a7a] md:inline">
              / Signals, Personas &amp; Playbooks
            </span>
          </div>

          {/* Multi-Scenario Playbook Switcher */}
          <div className="flex flex-wrap items-center gap-1 rounded-full bg-[#f3f4f6] p-1">
            {GTM_SCENARIOS.map((sc) => {
              const active = sc.id === scenarioId;
              return (
                <button
                  key={sc.id}
                  onClick={() => handleScenarioChange(sc.id)}
                  className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-white text-[#1a1a1a] shadow-[0_1px_3px_rgba(20,20,20,0.08)]"
                      : "text-[#5a5a5a] hover:text-[#1a1a1a]"
                  }`}
                >
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: sc.accentDot }}
                  />
                  {sc.shortLabel}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <Link
              href="/retrospective"
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dedede] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1a1a1a] transition-colors hover:bg-[#f3f4f6]"
            >
              <BookOpen className="h-3.5 w-3.5" />
              Read Essay
            </Link>
            <a
              href="https://github.com/ChristopherLandaverde/sv-gtm-signals-lab"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-[#dedede] bg-white px-3 py-1.5 text-xs font-medium text-[#525252] transition-colors hover:text-[#1a1a1a] hover:bg-[#f3f4f6]"
            >
              GitHub ↗
            </a>
            <button
              onClick={exportClayCsv}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#dedede] bg-white px-3.5 py-1.5 text-xs font-medium text-[#3a3a3a] transition-colors hover:bg-[#f3f4f6]"
            >
              <Download className="h-3.5 w-3.5" />
              Export Clay CSV
            </button>
            <button
              onClick={() => setClayOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-full bg-[#3965ff] px-4 py-1.5 text-xs font-medium text-white shadow-[0_1px_3px_rgba(57,101,255,0.3)] transition-colors hover:bg-[#2e57e6]"
            >
              <Terminal className="h-3.5 w-3.5" />
              Clay Webhook
            </button>
          </div>
        </div>
      </header>

      {/* Clean Workspace Title Bar */}
      <div className="mx-auto max-w-[1580px] px-4 pt-6 pb-4 sm:px-6">
        <div className="flex flex-col gap-1 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="font-[family-name:var(--font-serif)] text-2xl font-medium tracking-tight text-[#1a1a1a]">
              {activeScenario.title}
            </h1>
            <p className="mt-1 max-w-3xl text-xs leading-relaxed text-[#525252]">
              {activeScenario.problemStatement}
            </p>
          </div>
          <div className="flex items-center gap-2 font-mono text-[11px] text-[#6b6b6b] tabular-nums shrink-0">
            <span className="rounded-full border border-[#dedede] bg-white px-3 py-1">
              Example GTM sandbox · {accounts.length} synthetic accounts · live public APIs
            </span>
          </div>
        </div>
        <div className="mt-3 rounded-lg border border-[#e3e5ea] bg-white/80 px-3.5 py-2 text-[12px] text-[#4b5563]">
          <span className="font-semibold text-[#1a1a1a]">Example GTM project:</span>{" "}
          This workspace is a portfolio simulation, not live customer CRM data. Macro indicators, OpenStreetMap density, and DNS lookups use live public APIs; the {accounts.length} company accounts and product usage signals are synthetic test fixtures.
        </div>
      </div>

      <main className="mx-auto max-w-[1580px] px-4 sm:px-6">
        {activeTab === "findings" ? (
          <FindingsView
            activeScenarioId={scenarioId}
            qualityReport={qualityReport}
            dnsBenchmark={dnsBenchmark}
            overpassHubs={macro.overpass_hubs}
            cachedEvals={cachedEvals}
          />
        ) : (
          <div className="relative grid grid-cols-1 gap-5 lg:grid-cols-2 xl:grid-cols-4">
            {/* ZONE 1: WHO & WHY NOW */}
            <section className="story-board relative flex flex-col overflow-hidden">
              <div className="h-1 w-full bg-[#3965ff]" />
              <div className="border-b border-[#ececec] px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#7a7a7a]">
                    01 · Who &amp; why now
                  </span>
                  <span className="font-mono text-[11px] text-[#7a7a7a]">
                    Warehouse sync
                  </span>
                </div>
                <h2 className="mt-1 font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
                  Signals &amp; cohort lens
                </h2>
              </div>

              <div className="flex-1 space-y-4 p-5">
                {/* Filter pills */}
                <div className="flex flex-wrap gap-1.5">
                  {(["ALL", "P1", "P2", "P3", "REVIEW"] as const).map((f) => (
                    <button
                      key={f}
                      onClick={() => setTierFilter(f)}
                      className={`rounded-full px-2.5 py-1 font-mono text-[11px] transition-colors ${
                        tierFilter === f
                          ? "bg-[#3965ff] text-white"
                          : "bg-[#f3f4f6] text-[#555555] hover:bg-[#e7e9ee]"
                      }`}
                    >
                      {f === "REVIEW" ? "Review" : f}
                    </button>
                  ))}
                </div>

                {/* Account dropdown */}
                <div>
                  <label className="mb-1.5 block text-xs text-[#666666]">
                    Account signal ({filteredAccounts.length} synthetic records)
                  </label>
                  <select
                    value={selectedAccount.account_id}
                    onChange={(e) => setSelectedAccountId(e.target.value)}
                    className="w-full rounded-xl border border-[#dedede] bg-white px-3 py-2 text-xs font-medium text-[#1a1a1a] focus:border-[#3965ff] focus:outline-none"
                  >
                    {filteredAccounts.map((acc) => (
                      <option key={acc.account_id} value={acc.account_id}>
                        [{acc.priority_tier}] {acc.company_name} — {acc.signal_type}
                        {acc.needs_human_review ? " (Review)" : ""}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Active Selection Card (Storyflow soft blue selection tint) */}
                <div className="story-selection rounded-xl p-3.5 space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#1a1a1a]">
                        {selectedAccount.company_name}
                      </p>
                      <p className="mt-0.5 font-mono text-[11px] text-[#525252]">
                        {selectedAccount.municipality ?? "Missing municipality"} ·{" "}
                        {selectedAccount.mx_provider}
                      </p>
                    </div>
                    <span className="rounded-full bg-white px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#3965ff] border border-[#d4e4fd]">
                      {selectedAccount.priority_tier}
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2 font-mono text-[11px] tabular-nums">
                    <div className="rounded-lg bg-white/90 px-2.5 py-1.5 border border-[#e3ebfc]">
                      <span className="block text-[10px] text-[#7a7a7a]">Volume</span>
                      <span className="font-medium text-[#1a1a1a]">
                        {selectedAccount.dtes_issued_30d}
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/90 px-2.5 py-1.5 border border-[#e3ebfc]">
                      <span className="block text-[10px] text-[#7a7a7a]">Complete</span>
                      <span className="font-medium text-[#1a1a1a]">
                        {selectedAccount.data_completeness_pct}%
                      </span>
                    </div>
                    <div className="rounded-lg bg-white/90 px-2.5 py-1.5 border border-[#e3ebfc]">
                      <span className="block text-[10px] text-[#7a7a7a]">Match</span>
                      <span className="font-medium text-[#1a1a1a]">
                        {Math.round(selectedAccount.match_confidence * 100)}%
                      </span>
                    </div>
                  </div>

                  {selectedAccount.needs_human_review && (
                    <div className="rounded-lg border border-[#f5c8b8] bg-[#fff5f2] p-2.5 text-[11px] text-[#8a3318]">
                      <div className="flex items-center gap-1.5 font-medium">
                        <ShieldAlert className="h-3.5 w-3.5 text-[#f28a6b]" />
                        Human review required
                      </div>
                      <p className="mt-0.5 font-mono text-[10px] text-[#a24326]">
                        {selectedAccount.review_reasons.join(" · ")}
                      </p>
                    </div>
                  )}
                </div>

                {/* Live Macro Anchor */}
                <div className="story-card p-3">
                  <p className="text-[11px] font-medium text-[#6b6b6b]">
                    Macro anchor · {cohortAnchor.label}
                  </p>
                  <p className="mt-1 font-mono text-[11px] text-[#2c2c2c] tabular-nums">
                    Min wage ${cohortAnchor.min_wage_usd.toFixed(2)}/mo · Internet{" "}
                    {cohortAnchor.internet_penetration_pct}% · GDP{" "}
                    {cohortAnchor.real_gdp_growth_pct}%
                  </p>
                </div>

                {/* Buyer Profiles from Warehouse */}
                <div>
                  <p className="mb-2 text-xs font-medium text-[#6b6b6b]">
                    Matched buyer profiles ({cohortPersonas.length} of 25)
                  </p>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {cohortPersonas.map((p) => (
                      <div key={p.uuid} className="story-card p-3 text-xs">
                        <div className="flex items-center justify-between">
                          <span className="font-medium text-[#1a1a1a]">
                            {p.first_name}, {p.age}
                          </span>
                          <span className="font-mono text-[10px] text-[#7a7a7a]">
                            {p.municipality}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-[#4a4a4a] line-clamp-1">
                          {p.occupation}
                        </p>
                        <p className="mt-1 text-[11px] leading-relaxed text-[#6b6b6b] line-clamp-2">
                          {p.professional_persona}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </section>

            {/* ZONE 2: HOW (THE PLAY) */}
            <section className="story-board relative flex flex-col overflow-hidden">
              <div className="h-1 w-full bg-[#0f9d7a]" />
              <div className="border-b border-[#ececec] px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#7a7a7a]">
                    02 · How we reach them
                  </span>
                  <span className="font-mono text-[11px] text-[#7a7a7a]">
                    Arm A vs Arm B
                  </span>
                </div>
                <h2 className="mt-1 font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
                  Hypothesis &amp; offer canvas
                </h2>
              </div>

              <div className="flex-1 space-y-4 p-5">
                <div className="flex gap-1.5 rounded-full bg-[#f3f4f6] p-1">
                  <button
                    onClick={() => {
                      setOfferText(
                        cachedRun?.evaluation.arm_a_opener_es ??
                          activeScenario.armAOpenerEs
                      );
                      setArmLabel("arm_a");
                      setLiveEval(null);
                    }}
                    className={`flex-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      armLabel === "arm_a"
                        ? "bg-white text-[#b93822] shadow-2xs"
                        : "text-[#5a5a5a] hover:text-[#1a1a1a]"
                    }`}
                  >
                    Arm A · Naive Clay
                  </button>
                  <button
                    onClick={() => {
                      setOfferText(
                        cachedRun?.evaluation.arm_b_opener_es ??
                          activeScenario.armBOpenerEs
                      );
                      setArmLabel("arm_b");
                      setLiveEval(null);
                    }}
                    className={`flex-1 rounded-full px-3 py-1.5 text-xs font-medium transition-colors ${
                      armLabel === "arm_b"
                        ? "bg-white text-[#0f7a5f] shadow-2xs"
                        : "text-[#5a5a5a] hover:text-[#1a1a1a]"
                    }`}
                  >
                    Arm B · Grounded SV
                  </button>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs text-[#666666]">
                    Spanish WhatsApp or email opener
                  </label>
                  <textarea
                    value={offerText}
                    onChange={(e) => {
                      setOfferText(e.target.value);
                      setArmLabel("custom");
                    }}
                    rows={7}
                    className="w-full rounded-xl border border-[#dedede] bg-[#fafafa] p-3.5 text-xs leading-relaxed text-[#1a1a1a] focus:border-[#3965ff] focus:bg-white focus:outline-none"
                  />
                  {armLabel === "arm_b" && (
                    <p className="mt-2 rounded-xl border border-[#e7e7e7] bg-[#fafafa] p-3 text-[11px] leading-relaxed text-[#525252]">
                      <span className="font-medium text-[#1a1a1a]">English gloss: </span>
                      {cachedRun?.evaluation.arm_b_opener_en_gloss ??
                        activeScenario.armBOpenerEnGloss}
                    </p>
                  )}
                </div>

                <div className="story-card space-y-2.5 p-3.5">
                  <p className="text-xs font-medium text-[#525252]">
                    Salvadoran buyer constraints
                  </p>
                  <label className="flex items-center gap-2 text-xs text-[#3a3a3a] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tightCashFlow}
                      onChange={(e) => setTightCashFlow(e.target.checked)}
                      className="rounded border-[#cccccc] accent-[#3965ff]"
                    />
                    Tight monthly USD cash flow ($408.80/mo wage floor)
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#3a3a3a] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={usesFreeDgii}
                      onChange={(e) => setUsesFreeDgii(e.target.checked)}
                      className="rounded border-[#cccccc] accent-[#3965ff]"
                    />
                    Uses free portal or Excel + WhatsApp today
                  </label>
                  <label className="flex items-center gap-2 text-xs text-[#3a3a3a] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={burnedByAgency}
                      onChange={(e) => setBurnedByAgency(e.target.checked)}
                      className="rounded border-[#cccccc] accent-[#3965ff]"
                    />
                    Burned by local agency or SaaS lock-in
                  </label>
                </div>

                <button
                  onClick={runPreFlightQa}
                  disabled={evaluating || offerText.trim().length < 10}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#3965ff] px-4 py-2.5 text-xs font-medium text-white shadow-[0_2px_8px_rgba(57,101,255,0.28)] transition-colors hover:bg-[#2e57e6] disabled:opacity-50"
                >
                  <Play className="h-3.5 w-3.5" />
                  {evaluating ? "Evaluating play..." : "Run live Pre-Flight QA"}
                </button>
              </div>
            </section>

            {/* ZONE 3: PRE-FLIGHT QA & AT WHAT COST */}
            <section className="story-board relative flex flex-col overflow-hidden">
              <div className="h-1 w-full bg-[#f28a6b]" />
              <div className="border-b border-[#ececec] px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#7a7a7a]">
                    03 · Pre-flight QA &amp; cost
                  </span>
                  <span className="font-mono text-[11px] text-[#7a7a7a]">
                    5-pt rubric
                  </span>
                </div>
                <h2 className="mt-1 font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
                  Friction &amp; register trace
                </h2>
              </div>

              <div className="flex-1 space-y-4 p-5">
                <div className="grid grid-cols-2 gap-3 tabular-nums">
                  <div className="story-card p-3">
                    <span className="block text-[11px] text-[#6b6b6b]">
                      Do-nothing score
                    </span>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span
                        className={`font-[family-name:var(--font-serif)] text-2xl font-medium ${
                          displayDoNothing >= 4
                            ? "text-[#c9472d]"
                            : displayDoNothing === 3
                              ? "text-[#c47a16]"
                              : "text-[#0f7a5f]"
                        }`}
                      >
                        {displayDoNothing}/5
                      </span>
                      <span className="text-[11px] text-[#7a7a7a]">
                        {displayDoNothing >= 4 ? "High inertia" : "Testable"}
                      </span>
                    </div>
                  </div>
                  <div className="story-card p-3">
                    <span className="block text-[11px] text-[#6b6b6b]">
                      Register stiffness
                    </span>
                    <div className="mt-1 flex items-baseline gap-1.5">
                      <span
                        className={`font-[family-name:var(--font-serif)] text-2xl font-medium ${
                          displayStiffnessScore >= 3
                            ? "text-[#c9472d]"
                            : displayStiffnessScore >= 1
                              ? "text-[#c47a16]"
                              : "text-[#0f7a5f]"
                        }`}
                      >
                        {displayStiffnessScore}/5
                      </span>
                      <span className="text-[11px] text-[#7a7a7a]">
                        {displayStiffnessScore === 0 ? "Natural SV" : "Flags"}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Operator vs Owner Gap */}
                <div className="space-y-2.5">
                  <div className="rounded-xl border border-[#cdece3] bg-[#f3fbf8] p-3">
                    <p className="text-[11px] font-medium text-[#0f7a5f]">
                      Operator relief · Synthetic prior
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#2c2c2c]">
                      {displayOperatorRelief}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#f5d3c6] bg-[#fff7f4] p-3">
                    <p className="text-[11px] font-medium text-[#b54524]">
                      Owner friction · Synthetic prior
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-[#2c2c2c]">
                      {displayOwnerFriction}
                    </p>
                  </div>
                </div>

                {/* Register Rewrites */}
                <div className="space-y-2">
                  <p className="text-xs font-medium text-[#6b6b6b]">
                    Salvadoran Spanish rewrites
                  </p>
                  {displayStiffnessFlags.length > 0 && (
                    <ul className="space-y-1 text-[11px] text-[#b54524]">
                      {displayStiffnessFlags.slice(0, 3).map((flag, i) => (
                        <li key={i} className="flex items-start gap-1.5">
                          <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{flag}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {displayRewrites.slice(0, 2).map((rw, idx) => (
                    <div key={idx} className="story-card p-3 text-xs">
                      <p className="line-through text-[#b54524] font-mono text-[11px]">
                        {rw.stiff_phrase}
                      </p>
                      <p className="mt-1 font-medium text-[#0f7a5f] inline-flex items-center gap-1">
                        <ArrowRight className="h-3 w-3 shrink-0" />
                        <span>{rw.salvadoran_rewrite}</span>
                      </p>
                      <p className="mt-1 text-[11px] text-[#666666]">{rw.why_en}</p>
                    </div>
                  ))}
                </div>

                {/* Quiet Telemetry Strip */}
                <div className="rounded-xl border border-[#e5e5e5] bg-[#f7f7f8] p-3 font-mono text-[11px] text-[#4a4a4a] tabular-nums">
                  <div className="flex justify-between">
                    <span>
                      Latency{" "}
                      {liveEval?.telemetry.latency_ms ?? cachedRun?.latency_ms ?? 1}ms
                    </span>
                    <span>
                      Est. $
                      {(
                        liveEval?.telemetry.est_cost_usd ??
                        cachedRun?.est_api_cost_usd ??
                        0
                      ).toFixed(5)}
                    </span>
                  </div>
                  <div className="mt-1 flex justify-between text-[#7a7a7a]">
                    <span>{liveEval?.mode ?? cachedRun?.mode ?? "scenario_prior"}</span>
                    <span>DNS {selectedAccount.dns_status}</span>
                  </div>
                </div>
              </div>
            </section>

            {/* ZONE 4: EXECUTION & CALIBRATION */}
            <section className="story-board relative flex flex-col overflow-hidden">
              <div className="h-1 w-full bg-[#7579d7]" />
              <div className="border-b border-[#ececec] px-5 py-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#7a7a7a]">
                    04 · Execution &amp; calibration
                  </span>
                  <span className="font-mono text-[11px] text-[#7a7a7a]">
                    {displayHypothesisId}
                  </span>
                </div>
                <h2 className="mt-1 font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
                  Validation brief &amp; rep loop
                </h2>
              </div>

              <div className="flex-1 space-y-4 p-5">
                <div className="rounded-xl border border-[#dce3fa] bg-[#f4f7fe] p-3.5">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#3965ff]">
                    <Sparkles className="h-3.5 w-3.5" />
                    Surviving angle for Clay
                  </div>
                  <p className="mt-1.5 text-xs font-medium leading-relaxed text-[#1a1a1a]">
                    {displayAngle}
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-[#6b6b6b]">
                    3 non-leading field questions
                  </p>
                  <ol className="space-y-2 text-xs text-[#3a3a3a] list-decimal pl-4">
                    {displayQuestions.slice(0, 3).map((q, i) => (
                      <li key={i} className="leading-relaxed">
                        {q}
                      </li>
                    ))}
                  </ol>
                </div>

                {/* Rep Feedback Loop */}
                <div className="story-card space-y-2.5 p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#4a4a4a]">
                      <UserCheck className="h-3.5 w-3.5 text-[#0f9d7a]" />
                      Rep calibration
                    </span>
                    <div className="flex items-center gap-2">
                      {helpfulRate !== null && (
                        <span className="font-mono text-[11px] text-[#0f7a5f] tabular-nums">
                          {helpfulRate}% helpful ({feedbackList.length})
                        </span>
                      )}
                      <label className="inline-flex cursor-pointer items-center gap-1 rounded-full border border-[#dedede] bg-white px-2 py-0.5 text-[10px] font-medium text-[#525252] hover:bg-[#f3f4f6]">
                        <Upload className="h-3 w-3" />
                        CSV
                        <input
                          type="file"
                          accept=".csv,text/csv"
                          onChange={handleCsvUpload}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={objectionDraft}
                    onChange={(e) => setObjectionDraft(e.target.value)}
                    placeholder="Log verbatim WhatsApp or call objection..."
                    className="w-full rounded-lg border border-[#dedede] bg-white px-3 py-1.5 text-xs focus:border-[#3965ff] focus:outline-none"
                  />

                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      onClick={() => recordFeedback("helpful")}
                      className="rounded-full border border-[#cdece3] bg-[#f3fbf8] px-2.5 py-1 text-[11px] font-medium text-[#0f7a5f] hover:bg-[#e5f7f1]"
                    >
                      Helpful
                    </button>
                    <button
                      onClick={() => recordFeedback("booked")}
                      className="rounded-full border border-[#d4e4fd] bg-[#f4f7fe] px-2.5 py-1 text-[11px] font-medium text-[#3965ff] hover:bg-[#e6effe]"
                    >
                      Booked
                    </button>
                    <button
                      onClick={() => recordFeedback("stiff_copy")}
                      className="rounded-full border border-[#f5d3c6] bg-[#fff7f4] px-2.5 py-1 text-[11px] font-medium text-[#b54524] hover:bg-[#ffece6]"
                    >
                      Stiff copy
                    </button>
                    <button
                      onClick={() => recordFeedback("wrong_contact")}
                      className="rounded-full border border-[#e5e5e5] bg-white px-2.5 py-1 text-[11px] font-medium text-[#525252] hover:bg-[#f3f4f6]"
                    >
                      Wrong contact
                    </button>
                  </div>

                  {feedbackList.length > 0 && (
                    <div className="mt-2 space-y-1.5 border-t border-[#e7e7e7] pt-2 max-h-28 overflow-y-auto">
                      {feedbackList.slice(0, 4).map((fb) => (
                        <div
                          key={fb.id}
                          className="rounded-lg bg-white p-2 text-[11px] border border-[#ececec]"
                        >
                          <div className="flex items-center justify-between font-mono text-[10px]">
                            <span className="font-medium text-[#3965ff]">
                              Live CRM · {fb.outcome}
                            </span>
                            <span className="text-[#8a8a8a]">{fb.account_id}</span>
                          </div>
                          <p className="mt-0.5 text-[#525252]">{fb.quote}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quiet Transparency Label */}
                <div className="rounded-xl border border-[#e5e5e5] bg-[#fafafa] p-3 text-[11px] leading-relaxed text-[#666666]">
                  <div className="flex items-center gap-1.5 font-medium text-[#3a3a3a] mb-0.5">
                    <FlaskConical className="h-3.5 w-3.5 text-[#7a7a7a]" />
                    Directional prior, not prediction
                  </div>
                  Grounded in census-prior{" "}
                  <code className="font-mono text-[10px]">Nemotron-Personas-El-Salvador</code>{" "}
                  + public World Bank, IMF, Overpass &amp; DNS data with synthetic PLG accounts.
                </div>
              </div>
            </section>
          </div>
        )}
      </main>

      {/* Storyflow Floating Bottom Capsule Dock */}
      <div className="fixed bottom-5 left-1/2 z-30 -translate-x-1/2">
        <div className="inline-flex items-center gap-1 rounded-full border border-[#d9d9d9] bg-white/95 p-1.5 shadow-[0_8px_28px_rgba(20,20,20,0.12)] backdrop-blur-md">
          <button
            onClick={() => setActiveTab("console")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "console"
                ? "bg-[#1f1f1f] text-white"
                : "text-[#525252] hover:bg-[#f3f4f6] hover:text-[#1a1a1a]"
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Thinking board
          </button>
          <button
            onClick={() => setActiveTab("findings")}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-1.5 text-xs font-medium transition-colors ${
              activeTab === "findings"
                ? "bg-[#1f1f1f] text-white"
                : "text-[#525252] hover:bg-[#f3f4f6] hover:text-[#1a1a1a]"
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            Empirical findings
          </button>
          <div className="mx-1 h-4 w-px bg-[#e0e0e0]" />
          <button
            onClick={() => setClayOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#3965ff] hover:bg-[#f4f7fe]"
          >
            <Terminal className="h-3.5 w-3.5" />
            Clay API
          </button>
          <Link
            href="/retrospective"
            className="inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium text-[#525252] hover:bg-[#f3f4f6] hover:text-[#1a1a1a]"
          >
            <BookOpen className="h-3.5 w-3.5" />
            Essay
          </Link>
        </div>
      </div>

      <ClayDrawer open={clayOpen} onClose={() => setClayOpen(false)} />
    </div>
  );
}
