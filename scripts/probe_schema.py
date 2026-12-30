"""Stage 1A: Probe live schema and sample rows of nvidia/Nemotron-Personas-El-Salvador."""

import json
import sys
from pathlib import Path

import duckdb
import httpx

HF_PARQUET_API = (
    "https://huggingface.co/api/datasets/nvidia/Nemotron-Personas-El-Salvador/parquet"
)
ARTIFACTS_DIR = Path(__file__).resolve().parent.parent / "artifacts"


def main() -> None:
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    with httpx.Client(timeout=15.0, follow_redirects=True) as client:
        resp = client.get(HF_PARQUET_API)
        resp.raise_for_status()
        parquet_info = resp.json()

    # Extract first parquet URL from HF response structure
    urls: list[str] = []
    if isinstance(parquet_info, dict):
        for cfg in parquet_info.values():
            if isinstance(cfg, dict):
                for split_urls in cfg.values():
                    if isinstance(split_urls, list):
                        urls.extend(split_urls)
    if not urls:
        print("No parquet URLs found:", json.dumps(parquet_info, indent=2), file=sys.stderr)
        sys.exit(1)

    first_url = urls[0]
    con = duckdb.connect()
    con.execute("INSTALL httpfs; LOAD httpfs;")
    schema_rows = con.execute(
        f"DESCRIBE SELECT * FROM read_parquet('{first_url}')"
    ).fetchall()
    sample_rows = con.execute(
        f"SELECT * FROM read_parquet('{first_url}') LIMIT 3"
    ).fetchall()
    col_names = [r[0] for r in schema_rows]
    total_count = con.execute(
        f"SELECT COUNT(*) FROM read_parquet('{first_url}')"
    ).fetchone()[0]

    probe = {
        "dataset": "nvidia/Nemotron-Personas-El-Salvador",
        "parquet_url_count": len(urls),
        "probed_url": first_url,
        "first_shard_row_count": total_count,
        "columns": [{"name": r[0], "type": r[1]} for r in schema_rows],
        "sample_rows": [dict(zip(col_names, row)) for row in sample_rows],
    }

    out_path = ARTIFACTS_DIR / "nemotron_schema_probe.json"
    out_path.write_text(json.dumps(probe, indent=2, ensure_ascii=False, default=str))
    print(f"Probed {len(col_names)} columns, {total_count} rows in first shard.")
    print("Columns:", ", ".join(col_names))
    print(f"Saved probe to {out_path}")


if __name__ == "__main__":
    main()
