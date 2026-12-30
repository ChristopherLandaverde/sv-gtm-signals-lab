"""Stage 1: El Salvador GTM Signals & Plays — DuckDB ETL Pipeline.

Ingests:
  1. nvidia/Nemotron-Personas-El-Salvador (Hugging Face Parquet via DuckDB httpfs)
  2. World Bank Indicators API (SLV internet, GDP per capita, informal employment)
  3. IMF DataMapper API (SLV real GDP growth & inflation)
  4. OpenStreetMap Overpass API (municipality commercial TAM density)
  5. Google Public DNS API (28-domain El Salvador public MX/SPF/DMARC benchmark)
  6. 50 synthetic first-party PLG accounts with 5 injected GTM chaos failure modes

Outputs:
  - data/warehouse.duckdb
  - data/personas.json
  - data/accounts.json
  - data/macro.json
  - data/dns_benchmark.json
  - data/quality_report.json
  - artifacts/stage1_pipeline_run.json
"""

from __future__ import annotations

import json
import re
import time
import unicodedata
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import duckdb
import httpx

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "data"
ARTIFACTS_DIR = ROOT / "artifacts"

HF_SHARD_0 = (
    "https://huggingface.co/api/datasets/nvidia/Nemotron-Personas-El-Salvador"
    "/parquet/default/train/0.parquet"
)

# Public Salvadoran institutional & commercial domains for zero-PII DNS benchmark
PUBLIC_SV_DOMAINS = [
    ("dgii.gob.sv", "Government / Tax"),
    ("mh.gob.sv", "Government / Finance"),
    ("bcr.gob.sv", "Central Bank"),
    ("bandesal.gob.sv", "Development Bank"),
    ("cel.gob.sv", "Energy Utility"),
    ("camarasal.com", "Chamber of Commerce"),
    ("fusades.org", "Economic Think Tank"),
    ("uca.edu.sv", "Higher Education"),
    ("ues.edu.sv", "Higher Education"),
    ("esen.edu.sv", "Business School"),
    ("bancoagricola.com", "Banking"),
    ("davivienda.com.sv", "Banking"),
    ("baccredomatic.com", "Banking"),
    ("superselectos.com", "Retail / Grocery"),
    ("siman.com", "Retail / Department"),
    ("almacenesvidri.com", "Hardware / Retail"),
    ("freundferreteria.com", "Hardware / Retail"),
    ("dollarcity.com", "Retail"),
    ("diana.sv", "Food Manufacturing"),
    ("aeroman.com.sv", "Aviation / MRO"),
    ("tigo.com.sv", "Telecom"),
    ("claro.com.sv", "Telecom"),
    ("elsalvador.com", "Media"),
    ("laprensagrafica.com", "Media"),
    ("diarioelmundo.sv", "Media"),
    ("asociacionbancaria.com.sv", "Industry Association"),
    ("coexport.com.sv", "Exporters Association"),
    ("asi.com.sv", "Industrial Association"),
]

# Overpass bounding boxes (south, west, north, east) for 5 major SV commercial hubs
SV_MUNICIPALITY_BBOXES = [
    ("San Salvador Centro", "San Salvador", (13.665, -89.245, 13.730, -89.170)),
    ("La Libertad Sur (Santa Tecla)", "La Libertad", (13.650, -89.315, 13.695, -89.260)),
    ("La Libertad Este (Antiguo Cuscatlán)", "La Libertad", (13.655, -89.265, 13.690, -89.230)),
    ("San Salvador Este (Soyapango)", "San Salvador", (13.685, -89.175, 13.735, -89.120)),
    ("San Miguel Centro", "San Miguel", (13.455, -88.205, 13.505, -88.155)),
]

PERSONAL_EMAIL_DOMAINS = {
    "gmail.com",
    "hotmail.com",
    "outlook.com",
    "yahoo.com",
    "icloud.com",
    "live.com",
}


def timed_get(
    client: httpx.Client, url: str, params: dict[str, Any] | None = None
) -> tuple[dict[str, Any] | list[Any] | None, int, bool, str | None]:
    """HTTP GET with 10s timeout + 1 retry. Returns (json, latency_ms, fallback_used, error)."""
    t0 = time.perf_counter()
    last_err: str | None = None
    for attempt in range(2):
        try:
            resp = client.get(url, params=params, timeout=10.0)
            resp.raise_for_status()
            ms = int((time.perf_counter() - t0) * 1000)
            return resp.json(), ms, False, None
        except Exception as exc:  # noqa: BLE001
            last_err = f"{type(exc).__name__}: {exc}"
            if attempt == 0:
                time.sleep(0.4)
    ms = int((time.perf_counter() - t0) * 1000)
    return None, ms, True, last_err


def fetch_world_bank(client: httpx.Client) -> dict[str, Any]:
    indicators = {
        "internet_penetration_pct": "IT.NET.USER.ZS",
        "gdp_per_capita_usd": "NY.GDP.PCAP.CD",
        "informal_employment_pct": "SL.ISV.IFRM.ZS",
    }
    fallbacks = {
        "internet_penetration_pct": (66.5, "2023"),
        "gdp_per_capita_usd": (5344.0, "2023"),
        "informal_employment_pct": (59.5, "2023"),
    }
    results: dict[str, Any] = {}
    telemetry: list[dict[str, Any]] = []

    for key, code in indicators.items():
        url = f"https://api.worldbank.org/v2/country/SLV/indicator/{code}"
        data, ms, fallback, err = timed_get(
            client, url, params={"format": "json", "per_page": 10}
        )
        val, year = fallbacks[key]
        source = "fallback"
        if isinstance(data, list) and len(data) > 1 and isinstance(data[1], list):
            for entry in data[1]:
                if entry.get("value") is not None:
                    val = round(float(entry["value"]), 2)
                    year = str(entry["date"])
                    source = "live_world_bank"
                    fallback = False
                    break
        results[key] = {"value": val, "year": year, "indicator": code, "source": source}
        telemetry.append(
            {
                "api": "world_bank",
                "indicator": code,
                "latency_ms": ms,
                "fallback_used": fallback,
                "error": err,
            }
        )

    return {"data": results, "telemetry": telemetry}


def fetch_imf(client: httpx.Client) -> dict[str, Any]:
    indicators = {
        "real_gdp_growth_pct": "NGDP_RPCH",
        "inflation_cpi_pct": "PCPIPCH",
    }
    fallbacks = {
        "real_gdp_growth_pct": (2.6, "2025"),
        "inflation_cpi_pct": (1.5, "2025"),
    }
    results: dict[str, Any] = {}
    telemetry: list[dict[str, Any]] = []

    for key, code in indicators.items():
        url = f"https://www.imf.org/external/datamapper/api/v1/{code}/SLV"
        data, ms, fallback, err = timed_get(client, url)
        val, year = fallbacks[key]
        source = "fallback"
        if isinstance(data, dict):
            slv_series = data.get("values", {}).get(code, {}).get("SLV", {})
            if isinstance(slv_series, dict) and slv_series:
                # Pick 2025 or latest available <= 2026
                valid_years = sorted(
                    [y for y in slv_series.keys() if y.isdigit() and int(y) <= 2026],
                    reverse=True,
                )
                for y in valid_years:
                    if slv_series[y] is not None:
                        val = round(float(slv_series[y]), 2)
                        year = y
                        source = "live_imf"
                        fallback = False
                        break
        results[key] = {"value": val, "year": year, "indicator": code, "source": source}
        telemetry.append(
            {
                "api": "imf_datamapper",
                "indicator": code,
                "latency_ms": ms,
                "fallback_used": fallback,
                "error": err,
            }
        )

    return {"data": results, "telemetry": telemetry}


def fetch_overpass_tam(client: httpx.Client) -> dict[str, Any]:
    """Query OpenStreetMap Overpass for commercial node density across 5 SV hubs."""
    fallback_counts = {
        "San Salvador Centro": 1840,
        "La Libertad Sur (Santa Tecla)": 620,
        "La Libertad Este (Antiguo Cuscatlán)": 410,
        "San Salvador Este (Soyapango)": 390,
        "San Miguel Centro": 520,
    }
    hubs: list[dict[str, Any]] = []
    telemetry: list[dict[str, Any]] = []

    for muni, dept, (s, w, n, e) in SV_MUNICIPALITY_BBOXES:
        query = (
            f"[out:json][timeout:10];"
            f"(node[\"shop\"]({s},{w},{n},{e});"
            f"node[\"office\"]({s},{w},{n},{e}););"
            f"out count;"
        )
        t0 = time.perf_counter()
        count = fallback_counts[muni]
        source = "fallback"
        fallback = True
        err: str | None = None
        try:
            resp = client.post(
                "https://overpass-api.de/api/interpreter",
                data={"data": query},
                timeout=10.0,
            )
            resp.raise_for_status()
            payload = resp.json()
            elements = payload.get("elements", [])
            if elements and "tags" in elements[0]:
                total = int(elements[0]["tags"].get("total", 0))
                if total > 0:
                    count = total
                    source = "live_overpass"
                    fallback = False
        except Exception as exc:  # noqa: BLE001
            err = f"{type(exc).__name__}: {exc}"
        ms = int((time.perf_counter() - t0) * 1000)
        hubs.append(
            {
                "municipality": muni,
                "department": dept,
                "commercial_nodes_osm": count,
                "source": source,
            }
        )
        telemetry.append(
            {
                "api": "osm_overpass",
                "municipality": muni,
                "latency_ms": ms,
                "fallback_used": fallback,
                "error": err,
            }
        )
        time.sleep(0.25)

    return {"hubs": hubs, "telemetry": telemetry}


def classify_mx(mx_records: list[str]) -> str:
    joined = " ".join(mx_records).lower()
    if not mx_records:
        return "no_mx"
    if "google.com" in joined or "googlemail.com" in joined:
        return "google_workspace"
    if "outlook.com" in joined or "protection.outlook.com" in joined:
        return "microsoft_365"
    if any(
        gw in joined
        for gw in [
            "pphosted.com",
            "mimecast.com",
            "messagelabs",
            "barracuda",
            "iphmx.com",
            "fireeye",
            "mailgun",
            "amazonses",
        ]
    ):
        return "enterprise_gateway"
    return "cpanel_or_self_hosted"


def probe_dns_domain(client: httpx.Client, domain: str) -> dict[str, Any]:
    """Query Google Public DNS for MX, SPF, and DMARC records."""
    t0 = time.perf_counter()
    mx_records: list[str] = []
    spf_present = False
    dmarc_policy = "missing"
    status = "valid_mx"
    err: str | None = None

    try:
        mx_resp = client.get(
            "https://dns.google/resolve", params={"name": domain, "type": "MX"}, timeout=8.0
        )
        mx_resp.raise_for_status()
        mx_json = mx_resp.json()
        if mx_json.get("Status") == 3:
            status = "nxdomain"
        else:
            for ans in mx_json.get("Answer", []):
                if ans.get("type") == 15:
                    mx_records.append(str(ans.get("data", "")))
            if not mx_records:
                status = "no_mx"

        txt_resp = client.get(
            "https://dns.google/resolve", params={"name": domain, "type": "TXT"}, timeout=8.0
        )
        if txt_resp.status_code == 200:
            for ans in txt_resp.json().get("Answer", []):
                if "v=spf1" in str(ans.get("data", "")).lower():
                    spf_present = True

        dmarc_resp = client.get(
            "https://dns.google/resolve",
            params={"name": f"_dmarc.{domain}", "type": "TXT"},
            timeout=8.0,
        )
        if dmarc_resp.status_code == 200:
            for ans in dmarc_resp.json().get("Answer", []):
                raw = str(ans.get("data", "")).lower()
                if "v=dmarc1" in raw:
                    m = re.search(r"p=(reject|quarantine|none)", raw)
                    dmarc_policy = m.group(1) if m else "present"
    except Exception as exc:  # noqa: BLE001
        status = "lookup_error"
        err = f"{type(exc).__name__}: {exc}"

    ms = int((time.perf_counter() - t0) * 1000)
    return {
        "domain": domain,
        "dns_status": status,
        "mx_provider": classify_mx(mx_records),
        "mx_count": len(mx_records),
        "spf_present": spf_present,
        "dmarc_policy": dmarc_policy,
        "latency_ms": ms,
        "error": err,
    }


def run_public_dns_benchmark(client: httpx.Client) -> dict[str, Any]:
    rows: list[dict[str, Any]] = []
    for domain, sector in PUBLIC_SV_DOMAINS:
        res = probe_dns_domain(client, domain)
        res["sector"] = sector
        rows.append(res)

    provider_counts: dict[str, int] = {}
    dmarc_counts: dict[str, int] = {}
    spf_count = 0
    for r in rows:
        provider_counts[r["mx_provider"]] = provider_counts.get(r["mx_provider"], 0) + 1
        dmarc_counts[r["dmarc_policy"]] = dmarc_counts.get(r["dmarc_policy"], 0) + 1
        if r["spf_present"]:
            spf_count += 1

    avg_latency = round(sum(r["latency_ms"] for r in rows) / max(len(rows), 1), 1)
    return {
        "sampled_domains": len(rows),
        "avg_latency_ms": avg_latency,
        "spf_adoption_pct": round((spf_count / len(rows)) * 100, 1),
        "mx_provider_distribution": provider_counts,
        "dmarc_policy_distribution": dmarc_counts,
        "domains": rows,
    }


def normalize_company(name: str) -> str:
    nfkd = unicodedata.normalize("NFKD", name or "")
    ascii_str = "".join(c for c in nfkd if not unicodedata.combining(c)).lower()
    ascii_str = re.sub(r"\b(s\.?a\.?\s*de\s*c\.?v\.?|ltda\.?|s\.?a\.?|el salvador)\b", "", ascii_str)
    ascii_str = re.sub(r"[^a-z0-9]+", " ", ascii_str).strip()
    return ascii_str


def build_synthetic_plg_accounts() -> list[dict[str, Any]]:
    """50 synthetic Salvadoran SMB PLG accounts for a fictional DTE/Invoicing SaaS.

    Includes 5 deliberate GTM chaos failure modes:
      1. 6 fuzzy duplicate pairs (accent / S.A. de C.V. variants)
      2. 9 personal email accounts (gmail.com / hotmail.com)
      3. 4 dead/missing MX domains (NXDOMAIN / no_mx)
      4. 5 conflicting-signal / missing-field records
      5. 3 simulated 429 rate-limit enrichment recoveries
    """
    base_accounts = [
        # --- P1 clean corporate DTE limit hits (14 accounts) ---
        ("ACC-001", "Ferretería El Sol", "ferreteriaelsol-demo.sv", "compras@ferreteriaelsol-demo.sv", "San Salvador Centro", "smb_owners", 14, 495, "dte_limit_hit", "google_workspace", "valid_mx", "clean"),
        ("ACC-002", "Despacho Contable Morales & Asociados", "moralescontadores-demo.sv", "contabilidad@moralescontadores-demo.sv", "San Salvador Centro", "accounting_clerks", 9, 510, "dte_limit_hit", "microsoft_365", "valid_mx", "clean"),
        ("ACC-003", "Distribuidora Cuscatlán Express", "cuscatlanexpress-demo.sv", "ops@cuscatlanexpress-demo.sv", "La Libertad Sur (Santa Tecla)", "logistics_ops", 18, 620, "dte_limit_hit", "google_workspace", "valid_mx", "clean"),
        ("ACC-004", "Clínica Dental Escalón", "dental-escalon-demo.sv", "admin@dental-escalon-demo.sv", "San Salvador Centro", "smb_owners", 7, 488, "dte_limit_hit", "google_workspace", "valid_mx", "clean"),
        ("ACC-005", "Auditoría Fiscal Centroamericana", "auditoriafc-demo.sv", "dte@auditoriafc-demo.sv", "San Salvador Centro", "accounting_clerks", 12, 540, "dte_limit_hit", "microsoft_365", "valid_mx", "clean"),
        ("ACC-006", "Importadora La Libertad", "importadorall-demo.sv", "logistica@importadorall-demo.sv", "La Libertad Este (Antiguo Cuscatlán)", "logistics_ops", 16, 580, "dte_limit_hit", "google_workspace", "valid_mx", "clean"),
        ("ACC-007", "Repuestos Automotrices San Miguel", "repuestossm-demo.sv", "gerencia@repuestossm-demo.sv", "San Miguel Centro", "smb_owners", 11, 502, "dte_limit_hit", "cpanel_or_self_hosted", "valid_mx", "clean"),
        ("ACC-008", "Servicios Tributarios Del Valle", "tributariosvalle-demo.sv", "declaraciones@tributariosvalle-demo.sv", "San Salvador Centro", "accounting_clerks", 8, 499, "dte_limit_hit", "google_workspace", "valid_mx", "clean"),
        ("ACC-009", "Carga y Aduanas Pacífico", "cargapacifico-demo.sv", "despacho@cargapacifico-demo.sv", "La Libertad Sur (Santa Tecla)", "logistics_ops", 21, 670, "dte_limit_hit", "microsoft_365", "valid_mx", "clean"),
        ("ACC-010", "Agroservicios Oriente", "agrooriente-demo.sv", "facturacion@agrooriente-demo.sv", "San Miguel Centro", "smb_owners", 10, 492, "dte_limit_hit", "cpanel_or_self_hosted", "valid_mx", "clean"),
        ("ACC-011", "Bufete Contable Santa Elena", "bufetesantaelena-demo.sv", "equipo@bufetesantaelena-demo.sv", "La Libertad Este (Antiguo Cuscatlán)", "accounting_clerks", 15, 560, "dte_limit_hit", "google_workspace", "valid_mx", "clean"),
        ("ACC-012", "Transportes Metropolitanos SV", "transmetro-demo.sv", "coord@transmetro-demo.sv", "San Salvador Este (Soyapango)", "logistics_ops", 13, 505, "dte_limit_hit", "cpanel_or_self_hosted", "valid_mx", "clean"),
        ("ACC-013", "Suministros Médicos Centro", "sumedcentro-demo.sv", "ventas@sumedcentro-demo.sv", "San Salvador Centro", "smb_owners", 9, 515, "dte_limit_hit", "microsoft_365", "valid_mx", "clean"),
        ("ACC-014", "Consultores Fiscales Merliot", "fiscalesmerliot-demo.sv", "impuestos@fiscalesmerliot-demo.sv", "La Libertad Sur (Santa Tecla)", "accounting_clerks", 11, 528, "dte_limit_hit", "google_workspace", "valid_mx", "clean"),

        # --- P2 clean corporate usage spikes (9 accounts) ---
        ("ACC-015", "Café & Tostaduría Ataco", "cafeataco-demo.sv", "admin@cafeataco-demo.sv", "La Libertad Sur (Santa Tecla)", "smb_owners", 6, 340, "usage_spike", "google_workspace", "valid_mx", "clean"),
        ("ACC-016", "Bodegas Logísticas Soyapango", "bodegassoya-demo.sv", "operaciones@bodegassoya-demo.sv", "San Salvador Este (Soyapango)", "logistics_ops", 10, 390, "usage_spike", "cpanel_or_self_hosted", "valid_mx", "clean"),
        ("ACC-017", "Estudio Contable Flor Blanca", "florblanca-demo.sv", "cierres@florblanca-demo.sv", "San Salvador Centro", "accounting_clerks", 7, 365, "usage_spike", "google_workspace", "valid_mx", "clean"),
        ("ACC-018", "Ferretería Industrial Lourdes", "ferrelourdes-demo.sv", "caja@ferrelourdes-demo.sv", "La Libertad Sur (Santa Tecla)", "smb_owners", 8, 410, "usage_spike", "cpanel_or_self_hosted", "valid_mx", "clean"),
        ("ACC-019", "Envíos Rápidos Nacionales", "enviosrapidos-demo.sv", "rutas@enviosrapidos-demo.sv", "San Salvador Centro", "logistics_ops", 12, 425, "usage_spike", "google_workspace", "valid_mx", "clean"),
        ("ACC-020", "Asesoría Contable San Benito", "contablesb-demo.sv", "info@contablesb-demo.sv", "San Salvador Centro", "accounting_clerks", 6, 310, "usage_spike", "microsoft_365", "valid_mx", "clean"),
        ("ACC-021", "Textiles y Uniformes El Progreso", "textilesprogreso-demo.sv", "gerencia@textilesprogreso-demo.sv", "San Salvador Este (Soyapango)", "smb_owners", 9, 355, "usage_spike", "cpanel_or_self_hosted", "valid_mx", "clean"),
        ("ACC-022", "Operadora Portuaria Acajutla Sur", "opacajutla-demo.sv", "trafico@opacajutla-demo.sv", "La Libertad Este (Antiguo Cuscatlán)", "logistics_ops", 14, 440, "usage_spike", "microsoft_365", "valid_mx", "clean"),
        ("ACC-023", "Contadores Unidos de Oriente", "contadoresoriente-demo.sv", "dgii@contadoresoriente-demo.sv", "San Miguel Centro", "accounting_clerks", 5, 295, "usage_spike", "cpanel_or_self_hosted", "valid_mx", "clean"),

        # --- Chaos Case 1: 6 Fuzzy Duplicates (accent / S.A. de C.V. variants) ---
        ("ACC-024", "Ferreteria El Sol S.A. de C.V.", "elsol-ferreteria-demo.sv", "ventas@elsol-ferreteria-demo.sv", "San Salvador Centro", "smb_owners", 14, 495, "dte_limit_hit", "google_workspace", "valid_mx", "chaos_fuzzy_duplicate"),
        ("ACC-025", "Despacho Contable Morales & Asociados S.A.", "moralescontadores-demo.sv", "auxiliar@moralescontadores-demo.sv", "San Salvador Centro", "accounting_clerks", 9, 510, "dte_limit_hit", "microsoft_365", "valid_mx", "chaos_fuzzy_duplicate"),
        ("ACC-026", "Distribuidora Cuscatlan Express S.A. de C.V.", "cuscatlanexpress-demo.sv", "bodega@cuscatlanexpress-demo.sv", "La Libertad Sur (Santa Tecla)", "logistics_ops", 18, 620, "dte_limit_hit", "google_workspace", "valid_mx", "chaos_fuzzy_duplicate"),
        ("ACC-027", "Clinica Dental Escalon", "dental-escalon-demo.sv", "recepcion@dental-escalon-demo.sv", "San Salvador Centro", "smb_owners", 7, 488, "dte_limit_hit", "google_workspace", "valid_mx", "chaos_fuzzy_duplicate"),
        ("ACC-028", "Importadora La Libertad Ltda.", "importadorall-demo.sv", "compras@importadorall-demo.sv", "La Libertad Este (Antiguo Cuscatlán)", "logistics_ops", 16, 580, "usage_spike", "google_workspace", "valid_mx", "chaos_fuzzy_duplicate"),
        ("ACC-029", "Cafe & Tostaduria Ataco S.A.", "cafeataco-demo.sv", "pedidos@cafeataco-demo.sv", "La Libertad Sur (Santa Tecla)", "smb_owners", 6, 340, "usage_spike", "google_workspace", "valid_mx", "chaos_fuzzy_duplicate"),

        # --- Chaos Case 2: 9 Personal Email Contacts (gmail.com / hotmail.com) ---
        ("ACC-030", "Panadería La Bendición", "", "panaderialabendicion.sv@gmail.com", "San Salvador Este (Soyapango)", "smb_owners", 4, 490, "dte_limit_hit", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-031", "Taller Mecánico Hermanos Cruz", "", "tallerhermanoscruz@hotmail.com", "San Miguel Centro", "smb_owners", 5, 505, "dte_limit_hit", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-032", "Contabilidad Express Lic. Ramírez", "", "lic.ramirez.dte@gmail.com", "San Salvador Centro", "accounting_clerks", 6, 485, "dte_limit_hit", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-033", "Fletes y Mudanzas Santa Tecla", "", "fletessantatecla@gmail.com", "La Libertad Sur (Santa Tecla)", "logistics_ops", 5, 330, "usage_spike", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-034", "Librería y Papelería El Estudiante", "", "papeleria.estudiante@hotmail.com", "San Salvador Centro", "smb_owners", 3, 315, "usage_spike", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-035", "Despacho Contable Mejía", "", "contamejia.sv@gmail.com", "San Salvador Este (Soyapango)", "accounting_clerks", 4, 290, "usage_spike", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-036", "Distribuidora de Lácteos San Vicente", "", "lacteossanvicente@yahoo.com", "San Miguel Centro", "logistics_ops", 4, 270, "stalled_onboarding", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-037", "Óptica Visión Clara", "", "opticavisionclara@gmail.com", "La Libertad Sur (Santa Tecla)", "smb_owners", 3, 180, "stalled_onboarding", "personal_email", "personal_domain", "chaos_personal_email"),
        ("ACC-038", "Asesoría Fiscal Independiente López", "", "fiscallopez2026@outlook.com", "San Salvador Centro", "accounting_clerks", 2, 120, "stalled_onboarding", "personal_email", "personal_domain", "chaos_personal_email"),

        # --- Chaos Case 3: 4 Dead / Missing MX Domains ---
        ("ACC-039", "Constructora Horizonte SV", "constructorahorizonte-dead.sv", "admin@constructorahorizonte-dead.sv", "San Salvador Centro", "smb_owners", 8, 512, "dte_limit_hit", "no_mx", "nxdomain", "chaos_dead_domain"),
        ("ACC-040", "Logística Integral del Norte", "lognorte-nomx.sv", "ops@lognorte-nomx.sv", "San Salvador Este (Soyapango)", "logistics_ops", 7, 495, "dte_limit_hit", "no_mx", "no_mx", "chaos_dead_domain"),
        ("ACC-041", "Auditores Asociados Centro", "auditorescentro-dead.sv", "contacto@auditorescentro-dead.sv", "San Salvador Centro", "accounting_clerks", 5, 360, "usage_spike", "no_mx", "nxdomain", "chaos_dead_domain"),
        ("ACC-042", "Comercializadora El Bálsamo", "balsamo-nomx.sv", "ventas@balsamo-nomx.sv", "La Libertad Sur (Santa Tecla)", "smb_owners", 4, 210, "stalled_onboarding", "no_mx", "no_mx", "chaos_dead_domain"),

        # --- Chaos Case 4: 5 Conflicting Signals / Missing Fields ---
        ("ACC-043", "Inversiones Tecleñas", "inversionestec-demo.sv", "admin@inversionestec-demo.sv", "", "smb_owners", 19, 530, "stalled_onboarding", "google_workspace", "valid_mx", "chaos_conflicting_signal"),
        ("ACC-044", "Grupo Logístico Cuscatleco", "grupocusca-demo.sv", "", "San Salvador Centro", "logistics_ops", 22, 610, "stalled_onboarding", "microsoft_365", "valid_mx", "chaos_conflicting_signal"),
        ("ACC-045", "Contabilidad Integral SV", "", "info@containtegral-demo.sv", "", "accounting_clerks", 15, 490, "stalled_onboarding", "google_workspace", "valid_mx", "chaos_conflicting_signal"),
        ("ACC-046", "Distribuidora Oriente Express", "orienteexpress-demo.sv", "", "", "logistics_ops", 11, 380, "usage_spike", "cpanel_or_self_hosted", "valid_mx", "chaos_conflicting_signal"),
        ("ACC-047", "Servicios Contables Escalón", "scescalon-demo.sv", "dte@scescalon-demo.sv", "", "accounting_clerks", 17, 515, "stalled_onboarding", "google_workspace", "valid_mx", "chaos_conflicting_signal"),

        # --- Chaos Case 5: 3 Simulated 429 Rate-Limit Recoveries ---
        ("ACC-048", "Farmacia Comunitaria Antiguo", "farmaciaantiguo-demo.sv", "gerencia@farmaciaantiguo-demo.sv", "La Libertad Este (Antiguo Cuscatlán)", "smb_owners", 10, 508, "dte_limit_hit", "google_workspace", "valid_mx", "chaos_rate_limit_429"),
        ("ACC-049", "Despacho Aduanal Frontera Este", "aduanaleste-demo.sv", "tramites@aduanaleste-demo.sv", "San Miguel Centro", "logistics_ops", 13, 470, "usage_spike", "cpanel_or_self_hosted", "valid_mx", "chaos_rate_limit_429"),
        ("ACC-050", "Consultoría Tributaria Libertad", "tributarialibertad-demo.sv", "equipo@tributarialibertad-demo.sv", "La Libertad Sur (Santa Tecla)", "accounting_clerks", 8, 498, "dte_limit_hit", "microsoft_365", "valid_mx", "chaos_rate_limit_429"),
    ]

    # Deduplicate using normalized company name + municipality
    seen_keys: dict[tuple[str, str], str] = {}
    enriched: list[dict[str, Any]] = []
    now_iso = datetime.now(timezone.utc).isoformat()

    for row in base_accounts:
        (
            acc_id,
            company,
            domain,
            email,
            muni,
            cohort,
            wau,
            dtes_30d,
            signal,
            mx_provider,
            dns_status,
            chaos_tag,
        ) = row

        norm_key = (normalize_company(company), muni.lower().strip())
        dup_of = seen_keys.get(norm_key)
        if dup_of is None:
            seen_keys[norm_key] = acc_id

        email_domain = email.split("@")[1].lower() if "@" in email else ""
        email_type = (
            "personal"
            if email_domain in PERSONAL_EMAIL_DOMAINS
            else ("corporate" if email_domain else "missing")
        )

        # Completeness score across 5 core GTM fields
        present_fields = sum(
            [
                bool(company),
                bool(domain),
                bool(email),
                bool(muni),
                bool(cohort),
            ]
        )
        completeness = round((present_fields / 5) * 100, 1)

        # Signal conflict check (high WAU >= 15 while stalled_onboarding)
        has_conflict = wau >= 15 and signal == "stalled_onboarding"

        # Match confidence (deterministic penalty model)
        confidence = 0.94
        if not muni:
            confidence -= 0.18
        if not domain:
            confidence -= 0.15
        if email_type == "personal":
            confidence -= 0.22
        if dns_status in ("nxdomain", "no_mx"):
            confidence -= 0.25
        if has_conflict:
            confidence -= 0.16
        if dup_of:
            confidence -= 0.30
        confidence = round(max(0.15, confidence), 2)

        # Locked Priority Tier rubric (Section 7)
        if signal == "dte_limit_hit" and dup_of is None and email_type == "corporate" and dns_status == "valid_mx":
            priority = "P1"
        elif signal == "usage_spike" and dup_of is None and dns_status == "valid_mx":
            priority = "P2"
        else:
            priority = "P3"

        # Locked Human Review Gate (Section 7)
        review_reasons: list[str] = []
        if completeness < 75:
            review_reasons.append(f"low_completeness ({completeness}%)")
        if confidence < 0.70:
            review_reasons.append(f"low_match_confidence ({confidence})")
        if email_type == "personal":
            review_reasons.append("personal_email_domain")
        if dns_status != "valid_mx":
            review_reasons.append(f"invalid_dns ({dns_status})")
        if dup_of is not None:
            review_reasons.append(f"duplicate_of ({dup_of})")
        if has_conflict:
            review_reasons.append("conflicting_plg_signal")

        needs_review = len(review_reasons) > 0
        rate_limit_recovered = chaos_tag == "chaos_rate_limit_429"

        enriched.append(
            {
                "account_id": acc_id,
                "company_name": company,
                "normalized_name": norm_key[0],
                "domain": domain or None,
                "contact_email": email or None,
                "email_type": email_type,
                "municipality": muni or None,
                "cohort_slug": cohort,
                "weekly_active_users": wau,
                "dtes_issued_30d": dtes_30d,
                "signal_type": signal,
                "mx_provider": mx_provider,
                "dns_status": dns_status,
                "data_completeness_pct": completeness,
                "match_confidence": confidence,
                "priority_tier": priority,
                "is_duplicate_of": dup_of,
                "needs_human_review": needs_review,
                "review_reasons": review_reasons,
                "chaos_tag": chaos_tag,
                "rate_limit_recovered": rate_limit_recovered,
                "updated_at": now_iso,
            }
        )

    return enriched


def extract_nemotron_cohorts(con: duckdb.DuckDBPyConnection) -> list[dict[str, Any]]:
    """Query Nemotron-Personas-El-Salvador shard 0 for 3 curated B2B cohorts (25 each)."""
    con.execute("INSTALL httpfs; LOAD httpfs;")

    cohort_queries = {
        "accounting_clerks": """
            SELECT
                uuid,
                regexp_extract(professional_persona, '^([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)', 1) AS first_name,
                age,
                sex,
                education_level,
                municipality,
                department,
                occupation,
                professional_persona,
                career_goals_and_ambitions,
                skills_and_expertise_list
            FROM read_parquet(?)
            WHERE (
                lower(occupation) LIKE '%contabil%'
                OR lower(occupation) LIKE '%auditor%'
                OR lower(occupation) LIKE '%fiscal%'
                OR lower(professional_persona) LIKE '%dgii%'
            )
            AND area = 'urbano'
            LIMIT 25
        """,
        "smb_owners": """
            SELECT
                uuid,
                regexp_extract(professional_persona, '^([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)', 1) AS first_name,
                age,
                sex,
                education_level,
                municipality,
                department,
                occupation,
                professional_persona,
                career_goals_and_ambitions,
                skills_and_expertise_list
            FROM read_parquet(?)
            WHERE (
                lower(occupation) LIKE '%comercio%'
                OR lower(occupation) LIKE '%ferreter%'
                OR lower(occupation) LIKE '%restaur%'
                OR lower(professional_persona) LIKE '%negocio propio%'
                OR lower(professional_persona) LIKE '%microempresa%'
                OR lower(professional_persona) LIKE '%pyme%'
            )
            AND area = 'urbano'
            LIMIT 25
        """,
        "logistics_ops": """
            SELECT
                uuid,
                regexp_extract(professional_persona, '^([A-ZÁÉÍÓÚÑ][a-záéíóúñ]+)', 1) AS first_name,
                age,
                sex,
                education_level,
                municipality,
                department,
                occupation,
                professional_persona,
                career_goals_and_ambitions,
                skills_and_expertise_list
            FROM read_parquet(?)
            WHERE (
                lower(occupation) LIKE '%transporte%'
                OR lower(occupation) LIKE '%almacen%'
                OR lower(occupation) LIKE '%logíst%'
                OR lower(occupation) LIKE '%logist%'
                OR lower(occupation) LIKE '%carga%'
                OR lower(occupation) LIKE '%aduana%'
            )
            AND area = 'urbano'
            LIMIT 25
        """,
    }

    all_personas: list[dict[str, Any]] = []
    seen_uuids: set[str] = set()

    for slug, sql in cohort_queries.items():
        rows = con.execute(sql, [HF_SHARD_0]).fetchall()
        cols = [
            "uuid",
            "first_name",
            "age",
            "sex",
            "education_level",
            "municipality",
            "department",
            "occupation",
            "professional_persona",
            "career_goals_and_ambitions",
            "skills_and_expertise_list",
        ]
        for r in rows:
            rec = dict(zip(cols, r))
            if rec["uuid"] in seen_uuids:
                continue
            seen_uuids.add(rec["uuid"])
            rec["cohort_slug"] = slug
            rec["country_code"] = "SV"
            # Parse JSON list string safely
            try:
                rec["skills"] = json.loads(rec.pop("skills_and_expertise_list") or "[]")
            except json.JSONDecodeError:
                rec["skills"] = []
            if not rec["first_name"]:
                rec["first_name"] = "Persona"
            all_personas.append(rec)

    return all_personas


def main() -> None:
    t_start = time.perf_counter()
    DATA_DIR.mkdir(parents=True, exist_ok=True)
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    db_path = DATA_DIR / "warehouse.duckdb"
    if db_path.exists():
        db_path.unlink()
    con = duckdb.connect(str(db_path))

    print("[1/5] Querying nvidia/Nemotron-Personas-El-Salvador via DuckDB httpfs...")
    t0 = time.perf_counter()
    personas = extract_nemotron_cohorts(con)
    nemotron_ms = int((time.perf_counter() - t0) * 1000)
    print(f"      Extracted {len(personas)} personas across 3 cohorts in {nemotron_ms}ms.")

    with httpx.Client(follow_redirects=True, headers={"User-Agent": "sv-gtm-signals-lab/0.2"}) as client:
        print("[2/5] Fetching World Bank & IMF macro indicators for El Salvador...")
        wb = fetch_world_bank(client)
        imf = fetch_imf(client)

        print("[3/5] Querying OpenStreetMap Overpass for municipality commercial TAM density...")
        overpass = fetch_overpass_tam(client)

        print(f"[4/5] Running {len(PUBLIC_SV_DOMAINS)}-domain El Salvador Public DNS benchmark...")
        dns_bench = run_public_dns_benchmark(client)

    print("[5/5] Building 50 synthetic PLG accounts with 5 chaos cases & loading DuckDB...")
    accounts = build_synthetic_plg_accounts()

    # Build cohort economic anchors joined with live World Bank + IMF data
    internet_pct = wb["data"]["internet_penetration_pct"]["value"]
    informal_pct = wb["data"]["informal_employment_pct"]["value"]
    gdp_pc = wb["data"]["gdp_per_capita_usd"]["value"]
    gdp_growth = imf["data"]["real_gdp_growth_pct"]["value"]
    inflation = imf["data"]["inflation_cpi_pct"]["value"]
    now_iso = datetime.now(timezone.utc).isoformat()

    economic_anchors = [
        {
            "cohort_slug": "accounting_clerks",
            "label": "San Salvador Tax & Accounting Clerks",
            "min_wage_usd": 408.80,
            "loaded_cost_usd": 475.20,
            "informal_share_pct": informal_pct,
            "internet_penetration_pct": internet_pct,
            "gdp_per_capita_usd": gdp_pc,
            "real_gdp_growth_pct": gdp_growth,
            "inflation_cpi_pct": inflation,
            "macro_note": "Heavy monthly DGII declaration deadlines; compares any SaaS fee against the $408.80/mo commerce/services wage floor and free DGII portal.",
            "refreshed_at": now_iso,
        },
        {
            "cohort_slug": "smb_owners",
            "label": "La Libertad & San Salvador SMB Owners",
            "min_wage_usd": 408.80,
            "loaded_cost_usd": 475.20,
            "informal_share_pct": informal_pct,
            "internet_penetration_pct": internet_pct,
            "gdp_per_capita_usd": gdp_pc,
            "real_gdp_growth_pct": gdp_growth,
            "inflation_cpi_pct": inflation,
            "macro_note": "USD-dollarized tight cash flow; high WhatsApp reliance; skeptical of US SaaS subscriptions or agencies promising vague ROI.",
            "refreshed_at": now_iso,
        },
        {
            "cohort_slug": "logistics_ops",
            "label": "Logistics & Operations Coordinators",
            "min_wage_usd": 408.80,
            "loaded_cost_usd": 475.20,
            "informal_share_pct": informal_pct,
            "internet_penetration_pct": internet_pct,
            "gdp_per_capita_usd": gdp_pc,
            "real_gdp_growth_pct": gdp_growth,
            "inflation_cpi_pct": inflation,
            "macro_note": "High dispatch volume across San Salvador / Santa Tecla / San Miguel corridors; needs DTE remission notes (notas de remisión) without slowing drivers.",
            "refreshed_at": now_iso,
        },
    ]

    # Persist into DuckDB tables
    con.execute("""
        CREATE TABLE sv_personas (
            uuid VARCHAR PRIMARY KEY,
            country_code VARCHAR,
            cohort_slug VARCHAR,
            first_name VARCHAR,
            age INTEGER,
            sex VARCHAR,
            education_level VARCHAR,
            municipality VARCHAR,
            department VARCHAR,
            occupation VARCHAR,
            professional_persona VARCHAR,
            career_goals_and_ambitions VARCHAR,
            skills_json VARCHAR
        )
    """)
    for p in personas:
        con.execute(
            "INSERT INTO sv_personas VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                p["uuid"],
                p["country_code"],
                p["cohort_slug"],
                p["first_name"],
                p["age"],
                p["sex"],
                p["education_level"],
                p["municipality"],
                p["department"],
                p["occupation"],
                p["professional_persona"],
                p["career_goals_and_ambitions"],
                json.dumps(p["skills"], ensure_ascii=False),
            ],
        )

    con.execute("""
        CREATE TABLE sv_economic_anchors (
            cohort_slug VARCHAR PRIMARY KEY,
            label VARCHAR,
            min_wage_usd DOUBLE,
            loaded_cost_usd DOUBLE,
            informal_share_pct DOUBLE,
            internet_penetration_pct DOUBLE,
            gdp_per_capita_usd DOUBLE,
            real_gdp_growth_pct DOUBLE,
            inflation_cpi_pct DOUBLE,
            macro_note VARCHAR,
            refreshed_at VARCHAR
        )
    """)
    for a in economic_anchors:
        con.execute(
            "INSERT INTO sv_economic_anchors VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                a["cohort_slug"],
                a["label"],
                a["min_wage_usd"],
                a["loaded_cost_usd"],
                a["informal_share_pct"],
                a["internet_penetration_pct"],
                a["gdp_per_capita_usd"],
                a["real_gdp_growth_pct"],
                a["inflation_cpi_pct"],
                a["macro_note"],
                a["refreshed_at"],
            ],
        )

    con.execute("""
        CREATE TABLE plg_accounts (
            account_id VARCHAR PRIMARY KEY,
            company_name VARCHAR,
            normalized_name VARCHAR,
            domain VARCHAR,
            contact_email VARCHAR,
            email_type VARCHAR,
            municipality VARCHAR,
            cohort_slug VARCHAR,
            weekly_active_users INTEGER,
            dtes_issued_30d INTEGER,
            signal_type VARCHAR,
            mx_provider VARCHAR,
            dns_status VARCHAR,
            data_completeness_pct DOUBLE,
            match_confidence DOUBLE,
            priority_tier VARCHAR,
            is_duplicate_of VARCHAR,
            needs_human_review BOOLEAN,
            review_reasons_json VARCHAR,
            chaos_tag VARCHAR,
            rate_limit_recovered BOOLEAN,
            updated_at VARCHAR
        )
    """)
    for acc in accounts:
        con.execute(
            "INSERT INTO plg_accounts VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
            [
                acc["account_id"],
                acc["company_name"],
                acc["normalized_name"],
                acc["domain"],
                acc["contact_email"],
                acc["email_type"],
                acc["municipality"],
                acc["cohort_slug"],
                acc["weekly_active_users"],
                acc["dtes_issued_30d"],
                acc["signal_type"],
                acc["mx_provider"],
                acc["dns_status"],
                acc["data_completeness_pct"],
                acc["match_confidence"],
                acc["priority_tier"],
                acc["is_duplicate_of"],
                acc["needs_human_review"],
                json.dumps(acc["review_reasons"]),
                acc["chaos_tag"],
                acc["rate_limit_recovered"],
                acc["updated_at"],
            ],
        )

    # Compute SQL-backed data quality report directly from DuckDB
    tier_counts = dict(
        con.execute(
            "SELECT priority_tier, COUNT(*) FROM plg_accounts GROUP BY priority_tier ORDER BY priority_tier"
        ).fetchall()
    )
    chaos_counts = dict(
        con.execute(
            "SELECT chaos_tag, COUNT(*) FROM plg_accounts GROUP BY chaos_tag ORDER BY chaos_tag"
        ).fetchall()
    )
    dupes_caught = con.execute(
        "SELECT COUNT(*) FROM plg_accounts WHERE is_duplicate_of IS NOT NULL"
    ).fetchone()[0]
    review_flagged = con.execute(
        "SELECT COUNT(*) FROM plg_accounts WHERE needs_human_review = TRUE"
    ).fetchone()[0]
    avg_completeness = round(
        con.execute("SELECT AVG(data_completeness_pct) FROM plg_accounts").fetchone()[0], 1
    )
    cohort_persona_counts = dict(
        con.execute(
            "SELECT cohort_slug, COUNT(*) FROM sv_personas GROUP BY cohort_slug ORDER BY cohort_slug"
        ).fetchall()
    )

    con.close()

    total_ms = int((time.perf_counter() - t_start) * 1000)

    macro_payload = {
        "generated_at": now_iso,
        "world_bank": wb["data"],
        "imf": imf["data"],
        "overpass_hubs": overpass["hubs"],
        "economic_anchors": economic_anchors,
    }

    quality_report = {
        "generated_at": now_iso,
        "pipeline_runtime_ms": total_ms,
        "nemotron_query_ms": nemotron_ms,
        "personas_loaded": len(personas),
        "personas_by_cohort": cohort_persona_counts,
        "accounts_total": len(accounts),
        "duplicates_caught": dupes_caught,
        "needs_human_review_count": review_flagged,
        "needs_human_review_pct": round((review_flagged / len(accounts)) * 100, 1),
        "avg_data_completeness_pct": avg_completeness,
        "priority_tier_counts": tier_counts,
        "chaos_breakdown": chaos_counts,
        "api_telemetry": wb["telemetry"] + imf["telemetry"] + overpass["telemetry"],
    }

    # Export JSON snapshots for Next.js app
    (DATA_DIR / "personas.json").write_text(json.dumps(personas, indent=2, ensure_ascii=False))
    (DATA_DIR / "accounts.json").write_text(json.dumps(accounts, indent=2, ensure_ascii=False))
    (DATA_DIR / "macro.json").write_text(json.dumps(macro_payload, indent=2, ensure_ascii=False))
    (DATA_DIR / "dns_benchmark.json").write_text(json.dumps(dns_bench, indent=2, ensure_ascii=False))
    (DATA_DIR / "quality_report.json").write_text(json.dumps(quality_report, indent=2, ensure_ascii=False))

    # Save raw Stage 1 empirical artifact
    stage1_artifact = {
        "stage": "stage1_data_pipeline",
        "timestamp": now_iso,
        "quality_report": quality_report,
        "dns_benchmark_summary": {
            "sampled_domains": dns_bench["sampled_domains"],
            "avg_latency_ms": dns_bench["avg_latency_ms"],
            "spf_adoption_pct": dns_bench["spf_adoption_pct"],
            "mx_provider_distribution": dns_bench["mx_provider_distribution"],
            "dmarc_policy_distribution": dns_bench["dmarc_policy_distribution"],
        },
        "overpass_hubs": overpass["hubs"],
    }
    (ARTIFACTS_DIR / "stage1_pipeline_run.json").write_text(
        json.dumps(stage1_artifact, indent=2, ensure_ascii=False)
    )

    print("\n=== Stage 1 Complete ===")
    print(f"Total runtime: {total_ms}ms")
    print(f"Personas: {len(personas)} {cohort_persona_counts}")
    print(f"Accounts: {len(accounts)} | Tiers: {tier_counts} | Dupes caught: {dupes_caught} | Human review: {review_flagged} ({quality_report['needs_human_review_pct']}%)")
    print(f"Public DNS Benchmark ({dns_bench['sampled_domains']} SV domains): MX={dns_bench['mx_provider_distribution']} | SPF={dns_bench['spf_adoption_pct']}% | DMARC={dns_bench['dmarc_policy_distribution']}")


if __name__ == "__main__":
    main()
