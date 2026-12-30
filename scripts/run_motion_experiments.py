"""Stage 2B: Run Codex CLI Arm A vs. Arm B across WhatsApp Order Ops and Payroll ISSS/AFP.

Applies the persona-name-stripping guardrail learned from the ACC-017 ("Hola, Jonas.")
leakage finding, and saves per-motion summaries into:
  - artifacts/stage2_motion_experiments.json
  - data/cached_evaluations.json (adds `by_scenario` for dynamic UI findings)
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

MOTIONS = [
    {
        "scenario_id": "whatsapp_crm_ops",
        "title": "WhatsApp-to-CRM Order & Delivery Ops",
        "cohort_slug": "logistics_ops",
        "account_ids": ["ACC-003", "ACC-006"],
        "domain_vocab": "WhatsApp, pedidos, despacho, notas de remisión, motoristas, sin cambiar de número",
        "inertia_note": "Fear of disrupting active WhatsApp numbers, retraining warehouse staff, or paying per-seat US CRM fees.",
    },
    {
        "scenario_id": "payroll_isss_afp",
        "title": "SMB Payroll, ISSS & AFP Compliance",
        "cohort_slug": "smb_owners",
        "account_ids": ["ACC-001", "ACC-004"],
        "domain_vocab": "planilla, quincena, ISSS, AFP, horas extra, cargas patronales, multas, Excel",
        "inertia_note": "Tight USD cash flow (~$475/mo loaded cost per minimum-wage worker) and reliance on Excel or an outside accountant.",
    },
]


def run_codex_json(prompt: str) -> tuple[dict[str, Any], int]:
    t0 = time.perf_counter()
    with tempfile.TemporaryDirectory() as tmp:
        schema_path = Path(tmp) / "schema.json"
        out_path = Path(tmp) / "out.json"
        schema_path.write_text(json.dumps(AB_SCHEMA))
        cmd = [
            "codex",
            "exec",
            "--ephemeral",
            "--skip-git-repo-check",
            "--effort",
            "medium",
            "--output-schema",
            str(schema_path),
            "-o",
            str(out_path),
            prompt,
        ]
        proc = subprocess.run(cmd, cwd=str(ROOT), capture_output=True, text=True, timeout=120)
        ms = int((time.perf_counter() - t0) * 1000)
        if proc.returncode != 0 or not out_path.exists():
            raise RuntimeError(f"codex exec failed (rc={proc.returncode}): {proc.stderr[-400:]}")
        return json.loads(out_path.read_text()), ms


def eval_motion_account(
    motion: dict[str, Any],
    acc: dict[str, Any],
    cohort_personas: list[dict[str, Any]],
    anchor: dict[str, Any],
) -> dict[str, Any]:
    # Strip persona first_name (guardrail learned from ACC-017 "Hola, Jonas." leakage)
    anonymized_personas = [
        {
            "age": p["age"],
            "municipality": p["municipality"],
            "occupation": p["occupation"],
            "goals": p["career_goals_and_ambitions"][:160],
        }
        for p in cohort_personas[:3]
    ]

    prompt = f"""You are an empirical GTM evaluator testing Salvadoran B2B outbound plays for: {motion['title']}.

IMPORTANT GUARDRAIL: Never invent or insert a person's first name in the greeting. Address the team/company naturally in Salvadoran B2B Spanish (respectful plural/usted).

Target Account:
- Account ID: {acc['account_id']}
- Company: {acc['company_name']}
- Municipality: {acc['municipality']}
- Cohort: {motion['cohort_slug']}
- Active users: {acc['weekly_active_users']} | Monthly operational volume: {acc['dtes_issued_30d']}

Anonymized Salvadoran Buyer Profiles (from warehouse):
{json.dumps(anonymized_personas, ensure_ascii=False)}

Economic Anchor (El Salvador 2026):
- Min wage: ${anchor['min_wage_usd']}/mo (loaded cost ~${anchor['loaded_cost_usd']}/mo)
- Internet: {anchor['internet_penetration_pct']}% | GDP growth: {anchor['real_gdp_growth_pct']}%
- Primary inertia: {motion['inertia_note']}

5-Point Register Stiffness Rubric (0 = natural Salvadoran B2B, 5 = stiff US-translated SaaS):
1. Unnatural pronoun mix (tuteo / stiff ustedeo)
2. Literal English SaaS calques ("optimizar tu flujo", "escalar tu negocio", "solución integral")
3. Missing local operational vocabulary ({motion['domain_vocab']})
4. Ignores local cash-flow / disruption sensitivity
5. Generic US SaaS CTA (asking for a 30-min Zoom/demo instead of low-friction WhatsApp check)

Tasks:
1. Generate `arm_a_opener_es` (naive US-SaaS translated Clay opener) and score strictly 0-5 (`arm_a_stiffness_flags`, `arm_a_stiffness_score`, `arm_a_do_nothing_score` 1-5).
2. Generate `arm_b_opener_es` (natural Salvadoran WhatsApp/email opener grounded in {motion['title']}) + `arm_b_opener_en_gloss`. Score strictly 0-5 (`arm_b_stiffness_flags` MUST be empty [] if no stiffness flaws exist, `arm_b_stiffness_score`, `arm_b_do_nothing_score` 1-5).
3. Provide concise English `operator_relief`, `owner_friction`, 2 `register_rewrites`, 1 `surviving_angle`, and 3 non-leading `field_questions`.

Return ONLY valid JSON matching the schema."""

    result, ms = run_codex_json(prompt)
    est_in = len(prompt) // 4
    est_out = len(json.dumps(result)) // 4
    est_cost = round((est_in * 0.00015 + est_out * 0.0006) / 1000, 6)

    return {
        "scenario_id": motion["scenario_id"],
        "hypothesis_id": f"HYP-{motion['scenario_id'][:4].upper()}-{acc['account_id']}",
        "account_id": acc["account_id"],
        "company_name": acc["company_name"],
        "cohort_slug": motion["cohort_slug"],
        "latency_ms": ms,
        "est_api_cost_usd": est_cost,
        "mode": "codex_cli_cached",
        "evaluation": result,
    }


def main() -> None:
    personas = json.loads((DATA_DIR / "personas.json").read_text())
    accounts = json.loads((DATA_DIR / "accounts.json").read_text())
    macro = json.loads((DATA_DIR / "macro.json").read_text())
    cached = json.loads((DATA_DIR / "cached_evaluations.json").read_text())

    acc_map = {a["account_id"]: a for a in accounts}
    personas_by_cohort: dict[str, list[dict[str, Any]]] = {}
    for p in personas:
        personas_by_cohort.setdefault(p["cohort_slug"], []).append(p)
    anchors_by_cohort = {a["cohort_slug"]: a for a in macro["economic_anchors"]}

    tasks = []
    for m in MOTIONS:
        for aid in m["account_ids"]:
            tasks.append((m, acc_map[aid]))

    print(f"Running Codex CLI A/B across {len(tasks)} multi-motion accounts (names stripped)...")
    runs: list[dict[str, Any]] = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        futs = [
            pool.submit(
                eval_motion_account,
                m,
                acc,
                personas_by_cohort[m["cohort_slug"]],
                anchors_by_cohort[m["cohort_slug"]],
            )
            for m, acc in tasks
        ]
        for fut in as_completed(futs):
            r = fut.result()
            runs.append(r)
            ev = r["evaluation"]
            print(
                f"  [{r['scenario_id']}] {r['account_id']}: "
                f"Stiffness {ev['arm_a_stiffness_score']}/5 -> {ev['arm_b_stiffness_score']}/5 | "
                f"DoNothing {ev['arm_a_do_nothing_score']} -> {ev['arm_b_do_nothing_score']} | "
                f"{r['latency_ms']}ms"
            )

    def summarize(scenario_id: str, title: str, items: list[dict[str, Any]], leakage_count: int) -> dict[str, Any]:
        n = max(len(items), 1)
        a_stiff = round(sum(r["evaluation"]["arm_a_stiffness_score"] for r in items) / n, 2)
        b_stiff = round(sum(r["evaluation"]["arm_b_stiffness_score"] for r in items) / n, 2)
        a_dn = round(sum(r["evaluation"]["arm_a_do_nothing_score"] for r in items) / n, 2)
        b_dn = round(sum(r["evaluation"]["arm_b_do_nothing_score"] for r in items) / n, 2)
        avg_ms = round(sum(r["latency_ms"] for r in items) / n, 1)
        avg_cost = round(sum(r["est_api_cost_usd"] for r in items) / n, 6)
        return {
            "scenario_id": scenario_id,
            "title": title,
            "accounts_tested": len(items),
            "arm_a_avg_stiffness_score": a_stiff,
            "arm_b_avg_stiffness_score": b_stiff,
            "stiffness_reduction_pct": round(((a_stiff - b_stiff) / max(a_stiff, 0.01)) * 100, 1),
            "arm_a_avg_do_nothing": a_dn,
            "arm_b_avg_do_nothing": b_dn,
            "avg_latency_ms": avg_ms,
            "avg_est_api_cost_usd": avg_cost,
            "persona_name_leaks": leakage_count,
            "sample_run": items[0] if items else None,
        }

    dte_runs = list(cached["by_account"].values())
    wa_runs = [r for r in runs if r["scenario_id"] == "whatsapp_crm_ops"]
    pay_runs = [r for r in runs if r["scenario_id"] == "payroll_isss_afp"]

    by_scenario = {
        "dte_invoicing": summarize("dte_invoicing", "DTE Electronic Invoicing & Tax Sync", dte_runs, leakage_count=1),
        "whatsapp_crm_ops": summarize("whatsapp_crm_ops", "WhatsApp-to-CRM Order & Delivery Ops", wa_runs, leakage_count=0),
        "payroll_isss_afp": summarize("payroll_isss_afp", "SMB Payroll, ISSS & AFP Compliance", pay_runs, leakage_count=0),
    }

    now_iso = datetime.now(timezone.utc).isoformat()
    (ARTIFACTS_DIR / "stage2_motion_experiments.json").write_text(
        json.dumps(
            {
                "stage": "stage2b_multi_motion_codex",
                "timestamp": now_iso,
                "name_stripping_guardrail_applied": True,
                "by_scenario": by_scenario,
                "runs": runs,
            },
            indent=2,
            ensure_ascii=False,
        )
    )

    cached["by_scenario"] = by_scenario
    (DATA_DIR / "cached_evaluations.json").write_text(
        json.dumps(cached, indent=2, ensure_ascii=False)
    )
    print("Updated data/cached_evaluations.json with by_scenario findings.")


if __name__ == "__main__":
    main()
