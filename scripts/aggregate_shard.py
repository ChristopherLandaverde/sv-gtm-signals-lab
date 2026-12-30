"""Full-shard DuckDB aggregation across all 49,334 rows of Nemotron-Personas-El-Salvador.

Outputs data/shard_stats.json and artifacts/shard_full_aggregation.json so the
retrospective charts reflect the entire 49,334-person shard, not just a 75-row slice.
"""

from __future__ import annotations

import json
import time
from datetime import datetime, timezone
from pathlib import Path

import duckdb

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ARTIFACTS_DIR = ROOT / "artifacts"

HF_SHARD_0 = (
    "https://huggingface.co/api/datasets/nvidia/Nemotron-Personas-El-Salvador"
    "/parquet/default/train/0.parquet"
)


def main() -> None:
    t0 = time.perf_counter()
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs;")
    con.execute(f"CREATE TEMP TABLE shard AS SELECT * FROM read_parquet('{HF_SHARD_0}')")

    total = con.execute("SELECT COUNT(*) FROM shard").fetchone()[0]
    urban_rural = [
        {"area": r[0] or "unknown", "count": int(r[1]), "pct": round((r[1] / total) * 100, 1)}
        for r in con.execute(
            "SELECT area, COUNT(*) AS c FROM shard GROUP BY area ORDER BY c DESC"
        ).fetchall()
    ]
    top_departments = [
        {"department": r[0] or "Unknown", "count": int(r[1]), "pct": round((r[1] / total) * 100, 1)}
        for r in con.execute(
            "SELECT department, COUNT(*) AS c FROM shard GROUP BY department ORDER BY c DESC LIMIT 8"
        ).fetchall()
    ]
    education = [
        {"level": r[0] or "unknown", "count": int(r[1]), "pct": round((r[1] / total) * 100, 1)}
        for r in con.execute(
            "SELECT education_level, COUNT(*) AS c FROM shard GROUP BY education_level ORDER BY c DESC LIMIT 6"
        ).fetchall()
    ]
    cohort_totals = con.execute(
        """
        SELECT
            SUM(CASE WHEN (lower(occupation) LIKE '%contabil%' OR lower(occupation) LIKE '%auditor%' OR lower(occupation) LIKE '%fiscal%' OR lower(professional_persona) LIKE '%dgii%') AND area = 'urbano' THEN 1 ELSE 0 END) AS accounting_clerks,
            SUM(CASE WHEN (lower(occupation) LIKE '%comercio%' OR lower(occupation) LIKE '%ferreter%' OR lower(occupation) LIKE '%restaur%' OR lower(professional_persona) LIKE '%negocio propio%' OR lower(professional_persona) LIKE '%microempresa%' OR lower(professional_persona) LIKE '%pyme%') AND area = 'urbano' THEN 1 ELSE 0 END) AS smb_owners,
            SUM(CASE WHEN (lower(occupation) LIKE '%transporte%' OR lower(occupation) LIKE '%almacen%' OR lower(occupation) LIKE '%logíst%' OR lower(occupation) LIKE '%logist%' OR lower(occupation) LIKE '%carga%' OR lower(occupation) LIKE '%aduana%') AND area = 'urbano' THEN 1 ELSE 0 END) AS logistics_ops,
            SUM(CASE WHEN lower(professional_persona) LIKE '%dgii%' THEN 1 ELSE 0 END) AS mentions_dgii
        FROM shard
        """
    ).fetchone()

    ms = int((time.perf_counter() - t0) * 1000)
    payload = {
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "query_ms": ms,
        "total_rows_analyzed": int(total),
        "urban_rural": urban_rural,
        "top_departments": top_departments,
        "education": education,
        "icp_universe": {
            "accounting_clerks_urban": int(cohort_totals[0]),
            "smb_owners_urban": int(cohort_totals[1]),
            "logistics_ops_urban": int(cohort_totals[2]),
            "mentions_dgii_total": int(cohort_totals[3]),
        },
    }

    (DATA_DIR / "shard_stats.json").write_text(json.dumps(payload, indent=2, ensure_ascii=False))
    (ARTIFACTS_DIR / "shard_full_aggregation.json").write_text(
        json.dumps(payload, indent=2, ensure_ascii=False)
    )
    print(f"Analyzed all {total} rows in {ms}ms")
    print("ICP Universe:", payload["icp_universe"])
    print("Top Departments:", [(d["department"], d["count"]) for d in top_departments[:5]])


if __name__ == "__main__":
    main()
