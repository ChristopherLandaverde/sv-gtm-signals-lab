"""Stage 2: Empirical GTM Experiments via local Codex CLI.

Runs two real experiments using `codex exec` (zero external API spend):
  1. Controlled A/B Baseline (Arm A Naive Clay Prompt vs. Arm B Grounded Signals & Plays)
     across 6 representative Salvadoran PLG accounts (2 per cohort).
  2. Fast/Low-Effort vs. Deep/High-Effort Routing Check across 10 accounts to measure
     priority_tier & do_nothing_score agreement vs. disagreement.

Outputs:
  - artifacts/stage2_experiments.json
  - data/cached_evaluations.json (powers zero-cost Cached Replay Mode in the UI)
"""

from __future__ import annotations

import json
import subprocess
import tempfile
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ARTIFACTS_DIR = ROOT / "artifacts"

AB_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": [
        "arm_a_opener_es",
        "arm_a_stiffness_flags",
        "arm_a_stiffness_score",
        "arm_a_do_nothing_score",
        "arm_b_opener_es",
        "arm_b_opener_en_gloss",
        "arm_b_stiffness_flags",
        "arm_b_stiffness_score",
        "arm_b_do_nothing_score",
        "operator_relief",
        "owner_friction",
        "register_rewrites",
        "surviving_angle",
        "field_questions",
    ],
    "properties": {
        "arm_a_opener_es": {"type": "string"},
        "arm_a_stiffness_flags": {"type": "array", "items": {"type": "string"}},
        "arm_a_stiffness_score": {"type": "integer", "minimum": 0, "maximum": 5},
        "arm_a_do_nothing_score": {"type": "integer", "minimum": 1, "maximum": 5},
        "arm_b_opener_es": {"type": "string"},
        "arm_b_opener_en_gloss": {"type": "string"},
        "arm_b_stiffness_flags": {"type": "array", "items": {"type": "string"}},
        "arm_b_stiffness_score": {"type": "integer", "minimum": 0, "maximum": 5},
        "arm_b_do_nothing_score": {"type": "integer", "minimum": 1, "maximum": 5},
        "operator_relief": {"type": "string"},
        "owner_friction": {"type": "string"},
        "register_rewrites": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": ["stiff_phrase", "salvadoran_rewrite", "why_en"],
                "properties": {
                    "stiff_phrase": {"type": "string"},
                    "salvadoran_rewrite": {"type": "string"},
                    "why_en": {"type": "string"},
                },
            },
        },
        "surviving_angle": {"type": "string"},
        "field_questions": {"type": "array", "items": {"type": "string"}},
    },
}

ROUTING_SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "required": ["results"],
    "properties": {
        "results": {
            "type": "array",
            "items": {
                "type": "object",
                "additionalProperties": False,
                "required": [
                    "account_id",
                    "recommended_priority",
                    "do_nothing_score",
                    "escalate_to_human",
                    "rationale",
                ],
                "properties": {
                    "account_id": {"type": "string"},
                    "recommended_priority": {"type": "string", "enum": ["P1", "P2", "P3"]},
                    "do_nothing_score": {"type": "integer", "minimum": 1, "maximum": 5},
                    "escalate_to_human": {"type": "boolean"},
                    "rationale": {"type": "string"},
                },
            },
        }
    },
}


def run_codex_json(prompt: str, schema: dict[str, Any], effort: str = "medium") -> tuple[dict[str, Any], int]:
    """Run `codex exec` non-interactively with strict JSON schema output."""
    t0 = time.perf_counter()
    with tempfile.TemporaryDirectory() as tmp:
        schema_path = Path(tmp) / "schema.json"
        out_path = Path(tmp) / "out.json"
        schema_path.write_text(json.dumps(schema))
        cmd = [
            "codex",
            "exec",
            "--ephemeral",
            "--skip-git-repo-check",
            "--effort",
            effort,
            "--output-schema",
            str(schema_path),
            "-o",
            str(out_path),
            prompt,
        ]
        proc = subprocess.run(
            cmd,
            cwd=str(ROOT),
            capture_output=True,
            text=True,
            timeout=120,
        )
        ms = int((time.perf_counter() - t0) * 1000)
        if proc.returncode != 0 or not out_path.exists():
            raise RuntimeError(
                f"codex exec failed (rc={proc.returncode}): {proc.stderr[-500:]}"
            )
        parsed = json.loads(out_path.read_text())
        return parsed, ms


def evaluate_account_ab(
    acc: dict[str, Any],
    cohort_personas: list[dict[str, Any]],
    anchor: dict[str, Any],
) -> dict[str, Any]:
    """Run Arm A (Naive Clay) vs. Arm B (Grounded Signals & Plays) via Codex CLI."""
    sample_personas = [
        {
            "name": p["first_name"],
            "age": p["age"],
            "municipality": p["municipality"],
            "occupation": p["occupation"],
            "professional_persona": p["professional_persona"][:260],
            "career_goals": p["career_goals_and_ambitions"][:180],
        }
        for p in cohort_personas[:3]
    ]

    prompt = f"""You are an empirical GTM Engineering evaluator testing Salvadoran B2B outbound plays for a fictional DTE (Factura Electrónica / DGII) & Accounting Automation PLG SaaS.

Target Account:
- Account ID: {acc['account_id']}
- Company: {acc['company_name']}
- Municipality: {acc['municipality'] or 'Unknown'}
- Cohort: {acc['cohort_slug']}
- PLG Signal: {acc['signal_type']} ({acc['dtes_issued_30d']} DTEs in 30d, {acc['weekly_active_users']} WAU)
- Email / DNS Maturity: {acc['email_type']} / {acc['mx_provider']} ({acc['dns_status']})

Grounded Nemotron-Personas-El-Salvador Cohort Slice:
{json.dumps(sample_personas, ensure_ascii=False)}

Grounded Economic Anchor (El Salvador 2026):
- Min wage: ${anchor['min_wage_usd']}/mo (loaded cost ~${anchor['loaded_cost_usd']}/mo)
- Internet penetration: {anchor['internet_penetration_pct']}% (World Bank 2025)
- Real GDP growth: {anchor['real_gdp_growth_pct']}% | Inflation: {anchor['inflation_cpi_pct']}% (IMF 2026)
- Informal employment: ~{anchor['informal_share_pct']}%
- Context: {anchor['macro_note']}

Fixed 5-Point Register Stiffness Rubric (0 = natural Salvadoran B2B, 5 = stiff US-translated SaaS):
1. Unnatural pronoun mix (tuteo / stiff ustedeo mismatch for Salvadoran B2B)
2. Literal English SaaS calques ("agendar una llamada rápida", "optimizar tu flujo", "escalar tu negocio")
3. Missing local operational vocabulary (DGII, DTE, factura electrónica, declaración mensual, WhatsApp)
4. Ignores local cash-flow / $408.80/mo wage-floor sensitivity
5. Generic US SaaS CTA (asking for a 30-min Zoom demo instead of low-friction WhatsApp/DTE check)

Tasks:
1. Generate `arm_a_opener_es`: a realistic naive Clay-style Spanish opener written ONLY from company name + role (typical US SaaS copy translated to Spanish). Score it strictly against the 5-point rubric (`arm_a_stiffness_flags`, `arm_a_stiffness_score`, `arm_a_do_nothing_score` 1-5).
2. Generate `arm_b_opener_es`: a grounded, natural Salvadoran WhatsApp/email opener using the PLG signal, DGII/DTE context, and local economic reality. Provide `arm_b_opener_en_gloss` (concise English translation for US hiring managers). Score it strictly against the same 5-point rubric (`arm_b_stiffness_flags`, `arm_b_stiffness_score`, `arm_b_do_nothing_score` 1-5).
3. Provide concise English `operator_relief` (what daily pain the operator wants solved) vs `owner_friction` (why the owner might still do nothing).
4. Provide 2 concrete `register_rewrites` (exact stiff phrase from Arm A -> natural Salvadoran rewrite -> short English why).
5. Provide `surviving_angle` (1 tight English/Spanish hook sentence) and exactly 3 non-leading `field_questions` in English (with Spanish phrasing in parentheses where helpful).

Return ONLY valid JSON matching the schema."""

    result, ms = run_codex_json(prompt, AB_SCHEMA, effort="medium")
    # Equivalent API cost estimate (for unit-economics reporting based on prompt/output size)
    est_tokens_in = len(prompt) // 4
    est_tokens_out = len(json.dumps(result)) // 4
    est_cost_usd = round((est_tokens_in * 0.00015 + est_tokens_out * 0.0006) / 1000, 6)

    return {
        "hypothesis_id": f"HYP-{acc['account_id']}",
        "account_id": acc["account_id"],
        "company_name": acc["company_name"],
        "cohort_slug": acc["cohort_slug"],
        "signal_type": acc["signal_type"],
        "priority_tier": acc["priority_tier"],
        "needs_human_review": acc["needs_human_review"],
        "latency_ms": ms,
        "est_tokens_in": est_tokens_in,
        "est_tokens_out": est_tokens_out,
        "est_api_cost_usd": est_cost_usd,
        "mode": "codex_cli_cached",
        "evaluation": result,
    }


def run_routing_experiment(accounts_slice: list[dict[str, Any]]) -> dict[str, Any]:
    """Compare fast/low-effort vs deep/high-effort Codex routing across 10 accounts."""
    compact = [
        {
            "account_id": a["account_id"],
            "company_name": a["company_name"],
            "municipality": a["municipality"],
            "cohort_slug": a["cohort_slug"],
            "signal_type": a["signal_type"],
            "wau": a["weekly_active_users"],
            "dtes_30d": a["dtes_issued_30d"],
            "email_type": a["email_type"],
            "dns_status": a["dns_status"],
            "completeness_pct": a["data_completeness_pct"],
            "is_duplicate_of": a["is_duplicate_of"],
        }
        for a in accounts_slice
    ]

    prompt = f"""You are a GTM routing classifier for a Salvadoran DTE/Electronic Invoicing PLG SaaS.
For each of the 10 accounts below, decide:
- `recommended_priority`: P1 (urgent DTE limit hit + clean corporate record), P2 (usage spike or medium intent), or P3 (stalled, duplicate, personal email, or broken domain)
- `do_nothing_score`: 1 (very likely to reply/upgrade) to 5 (very likely to ignore and stay on free DGII portal/spreadsheets)
- `escalate_to_human`: true if incomplete (<75%), personal email, dead DNS, duplicate, or conflicting signal (high WAU + stalled_onboarding)
- `rationale`: 1 short English sentence.

Accounts:
{json.dumps(compact, indent=2, ensure_ascii=False)}

Return ONLY valid JSON matching the schema."""

    low_res, low_ms = run_codex_json(prompt, ROUTING_SCHEMA, effort="low")
    high_res, high_ms = run_codex_json(prompt, ROUTING_SCHEMA, effort="high")

    low_map = {r["account_id"]: r for r in low_res["results"]}
    high_map = {r["account_id"]: r for r in high_res["results"]}

    comparisons = []
    tier_agree = 0
    escalate_agree = 0
    do_nothing_diffs = []

    for a in accounts_slice:
        aid = a["account_id"]
        lo = low_map.get(aid)
        hi = high_map.get(aid)
        if not lo or not hi:
            continue
        t_match = lo["recommended_priority"] == hi["recommended_priority"]
        e_match = lo["escalate_to_human"] == hi["escalate_to_human"]
        dn_diff = abs(lo["do_nothing_score"] - hi["do_nothing_score"])
        if t_match:
            tier_agree += 1
        if e_match:
            escalate_agree += 1
        do_nothing_diffs.append(dn_diff)
        comparisons.append(
            {
                "account_id": aid,
                "company_name": a["company_name"],
                "chaos_tag": a["chaos_tag"],
                "deterministic_tier": a["priority_tier"],
                "deterministic_review": a["needs_human_review"],
                "low_effort": lo,
                "high_effort": hi,
                "tier_agree": t_match,
                "escalate_agree": e_match,
                "do_nothing_delta": dn_diff,
            }
        )

    n = max(len(comparisons), 1)
    return {
        "accounts_tested": len(comparisons),
        "low_effort_latency_ms": low_ms,
        "high_effort_latency_ms": high_ms,
        "priority_tier_agreement_pct": round((tier_agree / n) * 100, 1),
        "escalation_agreement_pct": round((escalate_agree / n) * 100, 1),
        "avg_do_nothing_delta": round(sum(do_nothing_diffs) / n, 2),
        "comparisons": comparisons,
    }


def main() -> None:
    personas = json.loads((DATA_DIR / "personas.json").read_text())
    accounts = json.loads((DATA_DIR / "accounts.json").read_text())
    macro = json.loads((DATA_DIR / "macro.json").read_text())

    personas_by_cohort: dict[str, list[dict[str, Any]]] = {}
    for p in personas:
        personas_by_cohort.setdefault(p["cohort_slug"], []).append(p)
    anchors_by_cohort = {a["cohort_slug"]: a for a in macro["economic_anchors"]}

    # Select 6 representative accounts for A/B baseline (2 per cohort)
    ab_ids = ["ACC-001", "ACC-002", "ACC-003", "ACC-015", "ACC-017", "ACC-019"]
    ab_accounts = [a for a in accounts if a["account_id"] in ab_ids]

    print(f"[1/2] Running Arm A vs. Arm B Codex CLI baseline across {len(ab_accounts)} accounts...")
    ab_runs: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=3) as pool:
        futs = {
            pool.submit(
                evaluate_account_ab,
                acc,
                personas_by_cohort[acc["cohort_slug"]],
                anchors_by_cohort[acc["cohort_slug"]],
            ): acc["account_id"]
            for acc in ab_accounts
        }
        for fut in as_completed(futs):
            res = fut.result()
            ab_runs.append(res)
            ev = res["evaluation"]
            print(
                f"      {res['account_id']} ({res['cohort_slug']}): "
                f"Stiffness {ev['arm_a_stiffness_score']}/5 -> {ev['arm_b_stiffness_score']}/5 | "
                f"DoNothing {ev['arm_a_do_nothing_score']} -> {ev['arm_b_do_nothing_score']} | "
                f"{res['latency_ms']}ms"
            )

    ab_runs.sort(key=lambda r: r["account_id"])

    # Aggregate A/B stats
    avg_a_stiff = round(sum(r["evaluation"]["arm_a_stiffness_score"] for r in ab_runs) / len(ab_runs), 2)
    avg_b_stiff = round(sum(r["evaluation"]["arm_b_stiffness_score"] for r in ab_runs) / len(ab_runs), 2)
    avg_a_dn = round(sum(r["evaluation"]["arm_a_do_nothing_score"] for r in ab_runs) / len(ab_runs), 2)
    avg_b_dn = round(sum(r["evaluation"]["arm_b_do_nothing_score"] for r in ab_runs) / len(ab_runs), 2)
    avg_latency = round(sum(r["latency_ms"] for r in ab_runs) / len(ab_runs), 1)
    avg_cost = round(sum(r["est_api_cost_usd"] for r in ab_runs) / len(ab_runs), 6)

    # Select 10 accounts (mix of clean + all 5 chaos cases) for routing comparison
    routing_ids = [
        "ACC-001",
        "ACC-002",
        "ACC-015",
        "ACC-019",
        "ACC-024",  # fuzzy duplicate
        "ACC-030",  # personal email
        "ACC-039",  # dead domain
        "ACC-043",  # conflicting signal
        "ACC-045",  # low completeness + conflicting
        "ACC-048",  # rate limit recovered
    ]
    routing_accounts = [a for a in accounts if a["account_id"] in routing_ids]

    print(f"[2/2] Running Low-Effort vs. High-Effort Codex routing check across {len(routing_accounts)} accounts...")
    routing = run_routing_experiment(routing_accounts)
    print(
        f"      Tier agreement: {routing['priority_tier_agreement_pct']}% | "
        f"Escalation agreement: {routing['escalation_agreement_pct']}% | "
        f"Latency: low={routing['low_effort_latency_ms']}ms vs high={routing['high_effort_latency_ms']}ms"
    )

    now_iso = datetime.now(timezone.utc).isoformat()
    stage2_artifact = {
        "stage": "stage2_codex_experiments",
        "timestamp": now_iso,
        "runner": "codex-cli 0.180.0",
        "ab_summary": {
            "accounts_tested": len(ab_runs),
            "arm_a_avg_stiffness_score": avg_a_stiff,
            "arm_b_avg_stiffness_score": avg_b_stiff,
            "stiffness_reduction_pct": round(((avg_a_stiff - avg_b_stiff) / max(avg_a_stiff, 0.01)) * 100, 1),
            "arm_a_avg_do_nothing": avg_a_dn,
            "arm_b_avg_do_nothing": avg_b_dn,
            "avg_latency_ms": avg_latency,
            "avg_est_api_cost_usd": avg_cost,
        },
        "ab_runs": ab_runs,
        "routing_experiment": routing,
    }

    (ARTIFACTS_DIR / "stage2_experiments.json").write_text(
        json.dumps(stage2_artifact, indent=2, ensure_ascii=False)
    )

    # Export cached evaluations keyed by account_id + cohort_slug for zero-cost Vercel Replay Mode
    cached_by_account = {r["account_id"]: r for r in ab_runs}
    cached_by_cohort = {}
    for r in ab_runs:
        cached_by_cohort.setdefault(r["cohort_slug"], r)

    (DATA_DIR / "cached_evaluations.json").write_text(
        json.dumps(
            {
                "generated_at": now_iso,
                "ab_summary": stage2_artifact["ab_summary"],
                "routing_summary": {
                    k: v for k, v in routing.items() if k != "comparisons"
                },
                "routing_comparisons": routing["comparisons"],
                "by_account": cached_by_account,
                "by_cohort": cached_by_cohort,
            },
            indent=2,
            ensure_ascii=False,
        )
    )
    print("\n=== Stage 2 Experiments Complete ===")


if __name__ == "__main__":
    main()
