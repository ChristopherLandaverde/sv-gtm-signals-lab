# El Salvador GTM Signals & Plays Lab (`sv-gtm-signals-lab`)

An end-to-end **GTM Engineering** portfolio system demonstrating how to turn raw first-party PLG usage signals and messy SMB records into prioritized, locally credible Sales Plays—grounded in `nvidia/Nemotron-Personas-El-Salvador`, 4 live public APIs, DuckDB SQL data foundations, a Clay-compatible HTTP webhook, and empirical LLM evaluation telemetry.

> **Read the empirical field report:** [RETROSPECTIVE.md](./RETROSPECTIVE.md) — real DuckDB outputs, 28-domain Salvadoran DNS benchmark, Arm A vs. Arm B stiffness scores, fast-vs-deep routing trade-offs, and a real persona-name leakage failure caught in testing.

---

## Architecture

```mermaid
flowchart LR
  HF["Hugging Face Parquet\nNemotron-Personas-El-Salvador"] --> DUCK["DuckDB ETL\nscripts/pipeline.py"]
  WB["World Bank + IMF APIs\nMacro Anchors"] --> DUCK
  OSM["OSM Overpass API\nMunicipality TAM"] --> DUCK
  DNS["Google Public DNS\nMX / SPF / DMARC"] --> DUCK
  PLG["50 Synthetic PLG Accounts\n+ 5 Chaos Failure Modes"] --> DUCK

  DUCK --> SNAP["Versioned JSON Snapshots\ndata/*.json"]
  SNAP --> API["Clay-Ready Webhook\nPOST /api/plays/evaluate"]
  API --> UI["4-Zone Operator & Rep Console\nNext.js + Tailwind"]
  UI --> FB["Closed-Loop Rep Feedback\nlive_objections"]
```

## What This Demonstrates (Marketing Engineer, GTM)
- **Data Foundations (DuckDB + Python):** Live Parquet ingestion via `httpfs`, regex name extraction, fuzzy Salvadoran company deduplication (`Ferretería El Sol` vs. `Ferreteria El Sol S.A. de C.V.`), completeness scoring, and deterministic `P1`/`P2`/`P3` + `needs_human_review` routing.
- **4 Live Public APIs (Zero-Key, Resilience-Logged):** World Bank Indicators, IMF DataMapper, OpenStreetMap Overpass commercial TAM density, and Google Public DNS MX/SPF/DMARC enrichment—each with 10s timeouts, retry-once, latency telemetry, and cached fallback.
- **Clay HTTP API Integration:** `POST /api/plays/evaluate` accepts Clay row payloads, runs dedupe + live DNS lookup + 5-point Salvadoran Spanish register QA, and returns structured JSON with rate limiting (`30 req/min`) and `429` fallback telemetry.
- **Empirical AI Evaluation:** Controlled **Arm A (Naive Clay)** vs. **Arm B (Grounded SV)** baseline (`83.4%` stiffness reduction, `5.0 -> 0.83`), **10-account Low vs. High effort routing check** (`100%` tier/escalation agreement), and logged failure artifacts in `artifacts/`.

---

## Clay HTTP API Column Setup

Drop this directly into a **Clay → Add Enrichment → HTTP API** column:

- **Method:** `POST`
- **Endpoint:** `https://<your-vercel-domain>/api/plays/evaluate` (or `http://localhost:3000/api/plays/evaluate`)
- **Headers:** `Content-Type: application/json`
- **Body:**
```json
{
  "company_name": "{{Company Name}}",
  "domain": "{{Domain}}",
  "contact_email": "{{Work Email}}",
  "municipality": "{{Municipality}}",
  "cohort_slug": "accounting_clerks",
  "signal_type": "dte_limit_hit",
  "weekly_active_users": 12,
  "dtes_issued_30d": 510,
  "offer_text": "Hola, vimos que su equipo superó los 500 DTE este mes. ¿Le paso por WhatsApp cómo evitar rechazos ante la DGII sin costo inicial?"
}
```

### Quick `curl` Test
```bash
curl -X POST http://localhost:3000/api/plays/evaluate \
  -H "Content-Type: application/json" \
  -d '{
    "company_name": "Ferreteria El Sol S.A. de C.V.",
    "domain": "elsol-ferreteria-demo.sv",
    "contact_email": "ventas@elsol-ferreteria-demo.sv",
    "municipality": "San Salvador Centro",
    "cohort_slug": "smb_owners",
    "signal_type": "dte_limit_hit",
    "weekly_active_users": 14,
    "dtes_issued_30d": 495,
    "offer_text": "Hola, ¿te gustaría agendar una llamada rápida por Zoom de 30 min para optimizar tu flujo?",
    "skip_live_dns": true
  }'
```

---

## Running Locally

```bash
# 1. Run Stage 1 DuckDB ETL + 4 live public APIs + 28-domain SV DNS benchmark
uv sync
uv run python scripts/pipeline.py

# 2. (Optional) Re-run Stage 2 Codex CLI empirical A/B + routing experiments
uv run python scripts/run_experiments.py

# 3. Run unit/contract tests & start the 4-Zone Operator Console
npm install
npm test
npm run dev
```

## Transparency Note
All 50 first-party PLG accounts are synthetic (labeled clearly in the UI and data). Persona priors come from `nvidia/Nemotron-Personas-El-Salvador`, macro/TAM metrics come from live public APIs (World Bank, IMF, OSM Overpass), and DNS benchmarks query public MX/SPF/DMARC records only (zero PII). Outputs are pre-flight hypothesis tests, not conversion predictions.
