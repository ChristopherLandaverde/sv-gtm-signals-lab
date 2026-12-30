import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import accountsData from "@data/accounts.json";
import cachedEvaluationsData from "@data/cached_evaluations.json";
import dnsBenchmarkData from "@data/dns_benchmark.json";
import macroData from "@data/macro.json";
import qualityReportData from "@data/quality_report.json";
import shardStatsData from "@data/shard_stats.json";
import {
  ChaosFilterChart,
  PopulationDepartmentChart,
  WedgeSlopeChart,
} from "@/components/NytCharts";

export const metadata = {
  title: "Field Note | El Salvador Rolled Out the Red Carpet for Tech. Where Are the Local Companies?",
  description:
    "Bitcoin policy, Tether, and surging tourism brought global headlines. Yet outside Hugo, few Salvadoran tech startups have reached regional scale. A GTM engineering field note and pilot proposal for CuadraDTE.",
};

export default function RetrospectivePage() {
  const dnsGroups: Record<
    string,
    Array<{ domain: string; sector: string; dmarc_policy: string }>
  > = {};
  for (const d of dnsBenchmarkData.domains) {
    dnsGroups[d.mx_provider] = dnsGroups[d.mx_provider] ?? [];
    dnsGroups[d.mx_provider].push({
      domain: d.domain,
      sector: d.sector,
      dmarc_policy: d.dmarc_policy,
    });
  }

  const byScenario = Object.values(cachedEvaluationsData.by_scenario ?? {});
  const maxNodes = Math.max(
    ...macroData.overpass_hubs.map((h) => h.commercial_nodes_osm),
    1
  );

  return (
    <div id="top" className="min-h-screen bg-[#fcfbf9] text-[#121212] pb-24">
      {/* Classic Newspaper Masthead Bar */}
      <header className="border-b border-[#e2e2e2] bg-[#fcfbf9]">
        <div className="mx-auto flex max-w-[1040px] items-center justify-between px-4 py-3 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#555555] hover:text-[#121212] transition-colors"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            GTM Canvas
          </Link>
          <span className="font-[family-name:var(--font-serif)] text-xs font-semibold uppercase tracking-[0.22em] text-[#121212]">
            Field Note &nbsp;·&nbsp; GTM Engineering
          </span>
          <div className="flex items-center gap-4">
            <a
              href="https://github.com/ChristopherLandaverde/sv-gtm-signals-lab"
              target="_blank"
              rel="noopener noreferrer"
              className="hidden sm:inline text-xs font-medium text-[#555555] hover:text-[#121212] transition-colors"
            >
              GitHub ↗
            </a>
            <Link
              href="/"
              className="text-xs font-medium text-[#121212] underline underline-offset-4 hover:text-[#3965ff]"
            >
              Interactive Tool
            </Link>
          </div>
        </div>
      </header>

      {/* Editorial Headline Block */}
      <article className="mx-auto max-w-[680px] px-5 pt-12 sm:px-6">
        <div className="border-t-2 border-b border-[#121212] py-1.5 mb-6 flex items-center justify-between">
          <span className="font-mono text-[10px] font-medium uppercase tracking-[0.16em] text-[#121212]">
            Field Note · Revenue Systems &amp; GTM Engineering
          </span>
          <span className="font-mono text-[10px] text-[#666666]">
            Dec. 29, 2026
          </span>
        </div>

        <h1 className="font-[family-name:var(--font-serif)] text-[34px] font-medium leading-[1.14] tracking-[-0.015em] text-[#121212] sm:text-[42px]">
          El Salvador Rolled Out the Red Carpet for Tech.{" "}
          <em className="italic">Where Are the Local Companies?</em>
        </h1>

        <p className="mt-4 font-[family-name:var(--font-serif)] text-[19px] leading-[1.5] text-[#444444]">
          Bitcoin policy, Tether&apos;s headquarters, and surging tourism brought global headlines. Yet outside of Hugo, few Salvadoran tech startups have reached regional scale. I used public data and a prototype GTM pipeline to test three local B2B wedges and design the product I would pilot first.
        </p>

        {/* Byline */}
        <div className="mt-6 flex items-center justify-between border-t border-[#e5e5e5] pt-4 text-xs text-[#555555]">
          <div>
            <p className="font-semibold text-[#121212]">By Christopher Landaverde</p>
            <p className="mt-0.5 text-[11px] text-[#666666]">
              GTM &amp; Revenue Systems Engineer · Example GTM Engineering Study
            </p>
          </div>
        </div>

        {/* Upfront Project / Data Disclosure Note */}
        <div className="mt-5 border-l-2 border-[#121212] bg-[#f5f3ee] px-4 py-3 text-[13px] leading-relaxed text-[#333333]">
          <span className="font-semibold text-[#121212]">Project note:</span>{" "}
          This is an example GTM engineering project, not a report on real customer or company CRM data. World Bank, IMF, OpenStreetMap, and the 28-domain DNS lookups are live public data; the {accountsData.length} free-tier company accounts, product usage logs, and outreach evaluations are synthetic test data built to stress-test the pipeline.{" "}
          <Link
            href="/"
            className="font-semibold text-[#121212] underline underline-offset-4 hover:text-[#3965ff] whitespace-nowrap"
          >
            Open the interactive GTM Canvas →
          </Link>
        </div>
      </article>

      {/* Wide Editorial Lead Figure (El Salvador Map) */}
      <figure className="mx-auto mt-8 max-w-[860px] px-5 sm:px-6">
        <div className="border border-[#d8d8d8] bg-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/images/el-salvador-map.png"
            alt="Map of El Salvador showing San Salvador, Santa Tecla, La Libertad, and San Miguel"
            className="w-full h-auto object-cover"
          />
        </div>
        <figcaption className="mt-2.5 flex flex-col gap-0.5 border-b border-[#e5e5e5] pb-3 text-xs leading-relaxed text-[#555555]">
          <span>
            El Salvador&apos;s main commercial corridors: San Salvador, La Libertad (Santa Tecla and Surf City), and San Miguel.
          </span>
          <span className="font-mono text-[10px] text-[#777777]">
            Map: Joint Research Centre, European Commission (CC BY 4.0, Wikimedia Commons)
          </span>
        </figcaption>
      </figure>

      {/* Single-Column NYT Reading Body */}
      <div className="mx-auto max-w-[680px] px-5 pt-9 sm:px-6 space-y-11">
        {/* SECTION 1: THE QUESTION */}
        <section className="space-y-5 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
          <p className="first-letter:float-left first-letter:mr-2.5 first-letter:mt-1 first-letter:font-[family-name:var(--font-serif)] first-letter:text-[54px] first-letter:font-medium first-letter:leading-[0.82] first-letter:text-[#121212]">
            I am Salvadoran, and I have always been interested in the tech scene there. On paper, El Salvador has one of the most open postures toward tech founders in the Americas. President Nayib Bukele introduced Bitcoin policies, investor citizenship paths, and zero-tax tech innovation incentives, and Tether relocated its headquarters there. At the same time, rising international tourism across Surf City, downtown San Salvador, and Ruta de las Flores is bringing new transaction volume to local businesses.
          </p>

          <p>
            And yet, <strong className="font-semibold text-[#121212]">outside of Hugo (acquired by Delivery Hero), few Salvadoran tech startups have reached regional scale.</strong>
          </p>

          {/* Documentary Photo Pair */}
          <div className="my-7 grid grid-cols-1 gap-4 sm:grid-cols-2 font-sans">
            <figure>
              <div className="border border-[#d8d8d8] bg-[#f4f4f4] aspect-[4/3] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/nayib-bukele.jpg"
                  alt="President Nayib Bukele of El Salvador"
                  className="h-full w-full object-cover object-top"
                />
              </div>
              <figcaption className="mt-2 text-[11px] leading-snug text-[#555555]">
                President Nayib Bukele, whose Bitcoin and zero-tax tech policies courted global crypto capital.{" "}
                <span className="font-mono text-[10px] text-[#888888]">AndreX / CC BY-SA 4.0</span>
              </figcaption>
            </figure>
            <figure>
              <div className="border border-[#d8d8d8] bg-[#f4f4f4] aspect-[4/3] overflow-hidden">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/el-zonte-bitcoin.jpg"
                  alt="Bitcoin ATM in El Zonte, El Salvador"
                  className="h-full w-full object-cover"
                />
              </div>
              <figcaption className="mt-2 text-[11px] leading-snug text-[#555555]">
                A Bitcoin ATM in El Zonte (La Libertad), the visible edge of El Salvador&apos;s tourism and crypto wave.{" "}
                <span className="font-mono text-[10px] text-[#888888]">Karlalhdz / CC BY-SA 4.0</span>
              </figcaption>
            </figure>
          </div>

          <p>
            Calling a country &ldquo;tech-friendly&rdquo; does not explain why local B2B software struggles to take off. I treated that gap as a market-entry problem: if I wanted to launch a B2B product in El Salvador today, how could I use public data and NVIDIA&apos;s{" "}
            <a
              href="https://huggingface.co/datasets/nvidia/Nemotron-Personas-El-Salvador"
              target="_blank"
              rel="noopener noreferrer"
              className="underline decoration-[#999999] underline-offset-4 hover:text-[#3965ff]"
            >
              <code className="font-mono text-[14px] text-[#333333]">Nemotron-Personas-El-Salvador</code>
            </a>{" "}
            dataset to pick a first wedge, qualify reachable accounts, and avoid burning money on bad outreach?
          </p>
        </section>

        {/* SECTION 2: THE INVESTIGATION */}
        <section className="space-y-5 border-t border-[#121212] pt-7">
          <h2 className="font-[family-name:var(--font-serif)] text-2xl font-medium tracking-tight text-[#121212]">
            Before Writing a Single Prompt, the Data Changed My Plan
          </h2>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              Before touching an LLM, I used DuckDB to test four practical questions: whether I could find, qualify, and reach plausible Salvadoran businesses without trusting dirty data or wasting money on enrichment.
            </p>

            <h3 className="pt-3 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-[#121212]">
              1. Scanning 49,334 census rows in DuckDB
            </h3>
            <p>
              I streamed shard 0 of{" "}
              <code className="font-mono text-[14px]">Nemotron-Personas-El-Salvador</code>{" "}
              directly in DuckDB ({(shardStatsData.query_ms / 1000).toFixed(1)}s for all{" "}
              <strong className="font-semibold">{shardStatsData.total_rows_analyzed.toLocaleString()} rows</strong>). Two schema quirks surfaced immediately: there is no{" "}
              <code className="font-mono text-[14px]">full_name</code> column (first names sit at the start of{" "}
              <code className="font-mono text-[14px]">professional_persona</code>), and municipalities use El Salvador&apos;s post-2024 reorganized names.
            </p>
            <p>
              Filtering all 49,334 people down to three urban B2B cohorts showed how narrow the targetable pool is: <strong className="font-semibold">8,558</strong> urban SMB owners, <strong className="font-semibold">1,280</strong> logistics coordinators, and <strong className="font-semibold">178</strong> urban tax and accounting clerks. Because Nemotron holds individuals rather than company domains or billing logs, I generated 50 synthetic free-tier signup companies (product-led accounts) to test account-level deduplication and Clay webhook routing.
            </p>
          </div>

          <PopulationDepartmentChart
            totalRows={shardStatsData.total_rows_analyzed}
            departments={shardStatsData.top_departments}
            icpUniverse={shardStatsData.icp_universe}
          />

          <figure className="my-6 space-y-2 font-sans">
            <div className="overflow-hidden border border-[#2c303b] bg-[#18191f] shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/code-duckdb-pipeline.png"
                alt="DuckDB Python and SQL query scanning all 49,334 rows of Nemotron-Personas-El-Salvador over httpfs to count urban SMB owners, logistics coordinators, and accounting clerks"
                className="w-full h-auto block"
              />
            </div>
            <figcaption className="text-xs leading-relaxed text-[#555555]">
              <strong className="font-semibold text-[#121212]">DuckDB full-shard scan (<code className="font-mono text-[11px]">scripts/aggregate_shard.py</code>):</strong>{" "}
              Streams the remote Parquet shard directly via <code className="font-mono text-[11px]">httpfs</code> and filters all 49,334 census rows into the three urban B2B cohorts in 4.3 seconds.
            </figcaption>
          </figure>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <h3 className="pt-2 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-[#121212]">
              2. Mobile-first reachability and API latency
            </h3>
            <p>
              <a
                href="https://data.worldbank.org/country/el-salvador"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#999999] underline-offset-4 hover:text-[#3965ff]"
              >
                World Bank 2025
              </a>{" "}
              beat my 66.5% guess, returning <strong className="font-semibold">82.24%</strong> internet penetration and $5,766.73 GDP per capita (173 to 325 ms; informal labor returned <code className="font-mono text-[14px]">null</code> for recent years, falling back to 59.5%).{" "}
              <a
                href="https://www.imf.org/external/datamapper/profile/SLV"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#999999] underline-offset-4 hover:text-[#3965ff]"
              >
                IMF DataMapper
              </a>{" "}
              (4.5% real GDP growth, 2.7% CPI) took 1,114 ms, which settled the architecture: macro indicators belong in scheduled DuckDB ETL, never synchronous Clay webhooks.
            </p>

            <p>
              That connectivity is overwhelmingly mobile-first.{" "}
              <a
                href="https://datareportal.com/reports/digital-2025-el-salvador"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#999999] underline-offset-4 hover:text-[#3965ff]"
              >
                DataReportal
              </a>{" "}
              puts active cellular connections in El Salvador above <strong className="font-semibold">160% of the population</strong> (driven by prepaid and multi-SIM usage), with WhatsApp ranking as the top messaging app by monthly active users. Because local prepaid plans have long favored messaging traffic, many SMBs run catalogs, order changes, and invoice sharing straight through WhatsApp Business. A 30-minute Zoom pitch reads as foreign friction; a quick WhatsApp check matches how business already moves.
            </p>
          </div>

          <figure className="my-6 space-y-2 font-sans">
            <div className="overflow-hidden border border-[#d8d8d8] bg-[#fcfbf9]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/sv-whatsapp-commerce.jpg"
                alt="Editorial illustration of a Salvadoran hardware store owner and logistics coordinator managing orders and invoices over WhatsApp on their smartphones"
                className="w-full h-auto block"
              />
            </div>
            <figcaption className="text-xs leading-relaxed text-[#555555]">
              Editorial illustration: across Salvadoran hardware shops and distributors, daily order changes and invoice handoffs move through WhatsApp Business rather than scheduled video calls.
            </figcaption>
          </figure>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <h3 className="pt-2 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-[#121212]">
              3. Commercial density beyond western San Salvador
            </h3>
            <p>
              Querying{" "}
              <a
                href="https://overpass-api.de/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#999999] underline-offset-4 hover:text-[#3965ff]"
              >
                OpenStreetMap Overpass
              </a>{" "}
              across five Salvadoran hubs delivered a surprise: <strong className="font-semibold">Soyapango returned 327 mapped shop and office nodes, ahead of Santa Tecla (199) and Antiguo Cuscatlán (144)</strong>, and second only to San Salvador Centro (766). That does not prove demand in Soyapango, but it points to an overlooked territory worth testing.
            </p>
          </div>

          {/* Documentary Sunset Photo + NYT Upshot-Style Overpass Chart */}
          <figure className="my-6 font-sans">
            <div className="border border-[#d8d8d8] bg-[#f4f4f4] overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/san-salvador-sunset.jpg"
                alt="Sunset over San Salvador from Los Planes de Renderos"
                className="w-full max-h-72 object-cover"
              />
            </div>
            <figcaption className="mt-1.5 text-[11px] text-[#555555]">
              San Salvador metropolitan corridor at dusk from Los Planes de Renderos.{" "}
              <span className="font-mono text-[10px] text-[#888888]">José Alejandro Álvarez Ramírez / CC BY 3.0</span>
            </figcaption>
          </figure>

          <div className="border-t-2 border-b border-[#121212] py-4 font-sans tabular-nums space-y-2.5">
            <div className="flex items-baseline justify-between">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
                Mapped Commercial Density (OpenStreetMap Overpass)
              </p>
              <span className="font-mono text-[11px] text-[#666666]">Shop + office nodes</span>
            </div>
            {macroData.overpass_hubs.map((hub, idx) => {
              const pct = Math.round((hub.commercial_nodes_osm / maxNodes) * 100);
              return (
                <div key={hub.municipality}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#121212]">{hub.municipality}</span>
                    <span className="font-mono text-[#555555]">{hub.commercial_nodes_osm}</span>
                  </div>
                  <div className="h-2 w-full bg-[#eaeaea]">
                    <div
                      className="h-2"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: idx === 0 || idx === 3 ? "#121212" : "#999999",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <h3 className="pt-2 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-[#121212]">
              4. Local email stacks and the SQL chaos gate
            </h3>
            <p>
              Probing 28 chosen public Salvadoran domains through{" "}
              <a
                href="https://dns.google/"
                target="_blank"
                rel="noopener noreferrer"
                className="underline decoration-[#999999] underline-offset-4 hover:text-[#3965ff]"
              >
                Google Public DNS
              </a>{" "}
              (242.9 ms average, zero PII; a small sample, not a national estimate) showed Microsoft 365 leading Google Workspace (39.3% vs. 21.4%) and half lacking enforced DMARC.
            </p>
            <p>
              Across 50 synthetic SMB accounts planted with five common data breaks (fuzzy <em>S.A. de C.V.</em> duplicates, personal Gmail contacts, <code className="font-mono text-[14px]">NXDOMAIN</code> domains, conflicting usage signals, and <code className="font-mono text-[14px]">429</code> rate limits), deterministic SQL and DNS gates caught 6 of 6 duplicates and escalated{" "}
              <strong className="font-semibold">
                {qualityReportData.needs_human_review_count} of {qualityReportData.accounts_total} ({qualityReportData.needs_human_review_pct}%)
              </strong>{" "}
              before spending a single LLM token.
            </p>
          </div>

          <ChaosFilterChart
            chaosBreakdown={qualityReportData.chaos_breakdown}
            total={qualityReportData.accounts_total}
          />

          {/* NYT Upshot-Style Expandable DNS Chart */}
          <div className="border-t-2 border-b border-[#121212] py-4 font-sans tabular-nums space-y-2">
            <div className="flex items-baseline justify-between mb-1">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
                Email Infrastructure Across 28 Public Salvadoran Domains
              </p>
              <span className="font-mono text-[11px] text-[#666666]">Click row to inspect</span>
            </div>
            {Object.entries(dnsBenchmarkData.mx_provider_distribution)
              .sort((a, b) => b[1] - a[1])
              .map(([provider, count], idx) => {
                const pct = Math.round((count / dnsBenchmarkData.sampled_domains) * 100);
                const list = dnsGroups[provider] ?? [];
                return (
                  <details key={provider} className="border-t border-[#e5e5e5] pt-2">
                    <summary className="cursor-pointer list-none">
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-mono font-medium text-[#121212]">+ {provider}</span>
                        <span className="font-mono text-[#555555]">
                          {count} ({pct}%)
                        </span>
                      </div>
                      <div className="h-1.5 w-full bg-[#eaeaea]">
                        <div
                          className="h-1.5"
                          style={{
                            width: `${pct}%`,
                            backgroundColor: idx === 0 ? "#121212" : "#888888",
                          }}
                        />
                      </div>
                    </summary>
                    <div className="mt-2 flex flex-wrap gap-1.5 pb-1">
                      {list.map((d) => (
                        <span
                          key={d.domain}
                          className="border border-[#e0e0e0] bg-white px-2 py-0.5 font-mono text-[10px] text-[#444444]"
                        >
                          {d.domain} (DMARC: {d.dmarc_policy})
                        </span>
                      ))}
                    </div>
                  </details>
                );
              })}
            <p className="pt-2 text-[11px] text-[#666666]">
              SPF adoption reached 82.1%, yet 50% (14 of 28) had DMARC set to <code className="font-mono">p=none</code> or missing altogether.
            </p>
          </div>

          <blockquote className="my-6 border-l-2 border-[#121212] pl-5 font-[family-name:var(--font-serif)] text-[20px] italic leading-[1.55] text-[#121212]">
            Public data can help you locate, filter, and qualify a pilot. It cannot prove product demand by itself.
          </blockquote>
        </section>

        {/* SECTION 3: THE STRESS TEST */}
        <section className="space-y-5 border-t border-[#121212] pt-7">
          <h2 className="font-[family-name:var(--font-serif)] text-2xl font-medium tracking-tight text-[#121212]">
            The Stress Test and the &ldquo;Hola, Jonas.&rdquo; Leak
          </h2>

          <div className="space-y-5 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              With dirty records filtered out, I ran a 6-account Codex CLI A/B test comparing naive Clay prompts (Arm A) against grounded Salvadoran plays (Arm B) on a DTE electronic-invoicing wedge. Register stiffness fell <strong className="font-semibold">83.4%</strong> (5.0 to 0.83 out of 5) at an estimated $0.00071 per play.
            </p>
          </div>

          {/* Side-by-side Editorial Receipt (ACC-002) */}
          <div className="grid grid-cols-1 gap-4 border-t border-b border-[#d8d8d8] py-5 sm:grid-cols-2 font-sans">
            <div className="space-y-2 pr-2 sm:border-r sm:border-[#e5e5e5]">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#992b11]">
                Arm A · Naive Clay (Stiffness 5/5)
              </p>
              <p className="text-xs leading-relaxed text-[#333333]">
                &ldquo;Hola, equipo de Despacho Contable Morales &amp; Asociados. Ayudamos a firmas contables a{" "}
                <mark className="bg-[#fde2da] px-1 text-[#8a230b]">optimizar sus procesos</mark> y{" "}
                <mark className="bg-[#fde2da] px-1 text-[#8a230b]">escalar su negocio</mark>.{" "}
                <mark className="bg-[#fde2da] px-1 text-[#8a230b]">¿Podemos agendar una llamada rápida de 30 minutos</mark>...&rdquo;
              </p>
            </div>
            <div className="space-y-2 sm:pl-2">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#0f7a5f]">
                Arm B · Grounded SV (Stiffness 0/5)
              </p>
              <p className="text-xs leading-relaxed text-[#333333]">
                &ldquo;Hola, ¿cómo están? Vi que el despacho ya registró unos{" "}
                <mark className="bg-[#dcf5ec] px-1 text-[#0a5c46]">510 DTE</mark> en el último mes. Con el ritmo de las declaraciones mensuales ante la{" "}
                <mark className="bg-[#dcf5ec] px-1 text-[#0a5c46]">DGII</mark>... podemos revisar por{" "}
                <mark className="bg-[#dcf5ec] px-1 text-[#0a5c46]">WhatsApp</mark> frente al{" "}
                <mark className="bg-[#dcf5ec] px-1 text-[#0a5c46]">portal gratuito</mark>.&rdquo;
              </p>
            </div>
          </div>

          <div className="space-y-5 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              Then I opened the raw JSON for <code className="font-mono text-[14px]">ACC-017</code> (<em>Estudio Contable Flor Blanca</em>) and caught a silent failure no summary dashboard would have surfaced.
            </p>
          </div>

          {/* Hola Jonas Receipt + Conceptual Illustration */}
          <div className="grid grid-cols-1 items-center gap-5 border border-[#d8d8d8] bg-white p-5 sm:grid-cols-12 font-sans">
            <figure className="sm:col-span-5">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/hola-jonas-leak.png"
                alt="Editorial illustration of a synthetic persona leaking across a prompt boundary into an outbound letter"
                className="w-full h-auto border border-[#e5e5e5]"
              />
            </figure>
            <div className="sm:col-span-7 space-y-2.5">
              <p className="font-mono text-[10px] uppercase tracking-wider text-[#992b11]">
                Verbatim Leak · ACC-017 (1 of 6 runs = 16.7%)
              </p>
              <p className="text-xs leading-relaxed text-[#222222]">
                &ldquo;<mark className="bg-[#fde2da] px-1 font-semibold text-[#8a230b]">Hola, Jonas.</mark> Vi que en Estudio Contable Flor Blanca están moviendo bastante DTE: 365 en el último mes... quería{" "}
                <mark className="bg-[#fde2da] px-1 text-[#8a230b]">preguntarte</mark> si ese volumen les está llevando más tiempo...&rdquo;
              </p>
              <details className="border-t border-[#ececec] pt-2 text-[11px] text-[#555555]">
                <summary className="cursor-pointer font-mono text-[10px] font-medium text-[#121212]">
                  Read the model&apos;s own self-flag in the same JSON
                </summary>
                <p className="mt-1.5 font-mono text-[10px] text-[#555555]">
                  arm_b_stiffness_flags: [&quot;Assumes Jonas is the recipient and that the monthly declaration is approaching; validate timing and contact role before sending.&quot;]
                </p>
              </details>
            </div>
          </div>

          <div className="space-y-5 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              Our test accounts were synthetic, so why does a single wrong name matter? Because in a real Clay workflow, your target list is real prospects while your buyer persona cards sit right beside them as prompt context. Six runs cannot predict an exact campaign error rate, but even one leak in six tests is a non-starter at volume: if a model confuses reference context for a live contact even occasionally, outbound campaigns greet real buyers by the wrong name. Stripping reference names before prompting kept leakage at <strong className="font-semibold">0 of 4 follow-up runs</strong>.
            </p>
            <p>
              With that fix in place, I mapped one concrete B2B wedge to each of the three urban occupation clusters pulled from the 49,334-row census shard: <strong className="font-semibold">DTE &amp; DGII Tax</strong> for the 178 urban accounting clerks (mandatory electronic invoicing vs. the free DGII portal), <strong className="font-semibold">WhatsApp Order Ops</strong> for the 1,280 logistics coordinators (midday order changes lost between WhatsApp voice notes and <em>notas de remisión</em>), and <strong className="font-semibold">SMB Payroll / ISSS &amp; AFP</strong> for the 8,558 urban SMB owners (biweekly <em>quincena</em> Excel calculations against a ~$475/mo loaded minimum-wage floor).
            </p>
          </div>

          <WedgeSlopeChart scenarios={byScenario} />

          {/* 3-Wedge NYT-Style Table */}
          <div className="border-t-2 border-b border-[#121212] py-4 font-sans overflow-x-auto tabular-nums">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#121212] font-mono text-[10px] uppercase tracking-wider text-[#555555]">
                  <th className="py-2 pr-3 font-medium">GTM Wedge</th>
                  <th className="py-2 pr-3 font-medium">Stiffness (A → B)</th>
                  <th className="py-2 pr-3 font-medium">Do-Nothing (A → B)</th>
                  <th className="py-2 pr-3 font-medium">Name Leaks</th>
                  <th className="py-2 font-medium">Cost / Play</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e5e5]">
                {byScenario.map((sc) => (
                  <tr key={sc.scenario_id}>
                    <td className="py-2.5 pr-3 font-medium text-[#121212]">{sc.title}</td>
                    <td className="py-2.5 pr-3 font-mono text-[#0f7a5f]">
                      {sc.arm_a_avg_stiffness_score} → {sc.arm_b_avg_stiffness_score}/5 (-{sc.stiffness_reduction_pct}%)
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-[#121212]">
                      {sc.arm_a_avg_do_nothing} → {sc.arm_b_avg_do_nothing}/5
                    </td>
                    <td className="py-2.5 pr-3 font-mono">
                      {sc.persona_name_leaks === 0 ? "0 (stripped)" : '1 ("Hola, Jonas.")'}
                    </td>
                    <td className="py-2.5 font-mono text-[#555555]">
                      ${sc.avg_est_api_cost_usd.toFixed(5)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="space-y-5 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              These are small exploratory runs (6 DTE runs and 2 runs each for WhatsApp Order Ops and Payroll), not statistically conclusive proof. Even so, the directional split was informative: DTE produced the sharpest drop in &ldquo;Do Nothing&rdquo; scores (4.33 to 2.33), WhatsApp Order Ops moved moderately (3.50 to 2.50), and <strong className="font-semibold text-[#121212]">Payroll moved the wrong way (3.00 to 3.50) even with 0/5 stiffness.</strong> In those synthetic tests, cleaner Salvadoran Spanish did not overcome an owner&apos;s reluctance to pull payroll out of Excel or away from a trusted accountant.
            </p>
          </div>

          {/* Quiet Technical Footnote Box */}
          <div className="border-t border-b border-[#e0e0e0] bg-[#f5f4f0] px-4 py-3.5 font-sans text-xs leading-relaxed text-[#444444] space-y-1.5">
            <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#121212]">
              Model Routing &amp; Production Hardening Checks
            </p>
            <p>
              <strong>Model effort routing:</strong> Across a 10-account check with explicit SQL signals, low-effort Codex matched high-effort 100% on priority tier and human escalation while running 24.6% faster (9.6s vs 12.8s).
            </p>
            <p>
              <strong>Code review &amp; smoke tests:</strong> Independent cross-model review caught three v1 bugs (inferring SPF/DMARC from MX instead of querying TXT and <code className="font-mono text-[11px]">_dmarc</code> in parallel, unescaped CSV formula cells, and an unbounded rate-limit map), and a live browser smoke test caught stale <code className="font-mono text-[11px]">.next/</code> chunks breaking hydration while all 8 unit tests passed (8/8 Vitest, 5/5 E2E checks green).
            </p>
          </div>

          {/* Interactive Project Screenshots & Live Links */}
          <div className="space-y-6 pt-2 font-sans">
            <div className="flex flex-wrap items-baseline justify-between gap-2 border-t-2 border-[#121212] pt-3">
              <div>
                <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3965ff]">
                  Inside the Working System
                </p>
                <p className="mt-0.5 font-[family-name:var(--font-serif)] text-[17px] font-medium text-[#121212]">
                  The Interactive GTM Canvas &amp; Clay Webhook API
                </p>
              </div>
              <Link
                href="/"
                className="text-xs font-semibold text-[#121212] underline underline-offset-4 hover:text-[#3965ff]"
              >
                Launch the live workspace →
              </Link>
            </div>

            <figure className="space-y-2">
              <Link
                href="/"
                className="block overflow-hidden border border-[#d8d8d8] bg-white shadow-sm transition-opacity hover:opacity-95"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/project-gtm-canvas.png"
                  alt="Screenshot of the 4-zone El Salvador GTM Canvas showing account signals, Arm A vs Arm B outreach, stiffness rubric, and rep calibration loop"
                  className="w-full h-auto block"
                />
              </Link>
              <figcaption className="text-xs leading-relaxed text-[#555555]">
                <strong className="font-semibold text-[#121212]">4-Zone Operator &amp; Rep Canvas:</strong>{" "}
                Switch between DTE &amp; DGII Tax, WhatsApp Order Ops, Payroll, or a custom offer; inspect Arm A vs. Arm B outreach, stiffness rewrites, and field-validation questions.{" "}
                <Link href="/" className="font-medium text-[#121212] underline underline-offset-2 hover:text-[#3965ff]">
                  Try the canvas →
                </Link>
              </figcaption>
            </figure>

            <figure className="space-y-2">
              <Link
                href="/?drawer=clay"
                className="block overflow-hidden border border-[#d8d8d8] bg-white shadow-sm transition-opacity hover:opacity-95"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/project-clay-webhook.png"
                  alt="Screenshot of the Clay HTTP API webhook tester drawer sending a live POST request to /api/plays/evaluate and displaying structured JSON output"
                  className="w-full h-auto block"
                />
              </Link>
              <figcaption className="text-xs leading-relaxed text-[#555555]">
                <strong className="font-semibold text-[#121212]">Clay HTTP API Webhook Tester:</strong>{" "}
                Send live payloads to <code className="font-mono text-[11px]">POST /api/plays/evaluate</code> to test fuzzy deduplication, DNS/MX/DMARC checks, and deterministic human-review escalation before LLM spend.{" "}
                <Link href="/?drawer=clay" className="font-medium text-[#121212] underline underline-offset-2 hover:text-[#3965ff]">
                  Test the webhook live →
                </Link>
              </figcaption>
            </figure>

            <figure className="space-y-2">
              <div className="overflow-hidden border border-[#2c303b] bg-[#18191f] shadow-sm">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/images/code-clay-webhook.png"
                  alt="TypeScript code for the Clay HTTP API webhook handler in route.ts and Salvadoran S.A. de C.V. fuzzy company-name deduplication in gtm-engine.ts"
                  className="w-full h-auto block"
                />
              </div>
              <figcaption className="text-xs leading-relaxed text-[#555555]">
                <strong className="font-semibold text-[#121212]">Clay Webhook &amp; Deduplication Code (<code className="font-mono text-[11px]">route.ts</code> + <code className="font-mono text-[11px]">gtm-engine.ts</code>):</strong>{" "}
                Validates incoming Clay payloads with Zod, enforces per-IP rate limits, normalizes Salvadoran <code className="font-mono text-[11px]">S.A. de C.V.</code> suffixes for deduplication, and runs parallel MX/SPF/DMARC checks before spending LLM tokens.
              </figcaption>
            </figure>
          </div>
        </section>

        {/* SECTION 4: THE CALL — CUADRADTE */}
        <section className="space-y-6 border-t-2 border-[#121212] pt-7">
          <div>
            <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#3965ff]">
              The Call · What I Would Pilot Next
            </p>
            <h2 className="mt-1 font-[family-name:var(--font-serif)] text-2xl font-medium tracking-tight text-[#121212] sm:text-[28px]">
              CuadraDTE: The Wedge I Would Test First
            </h2>
          </div>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <h3 className="font-sans text-sm font-semibold uppercase tracking-[0.1em] text-[#121212]">
              Why local B2B software hits a ceiling
            </h3>
            <p>
              My working hypothesis for why few B2B software companies have scaled locally in El Salvador comes down to two ceilings. First, <strong className="font-semibold text-[#121212]">you compete against the math of hiring a person</strong>: with El Salvador&apos;s commerce minimum wage at $408.80/mo (roughly $475/mo loaded with employer ISSS and AFP contributions), a $200 to $400/mo SaaS subscription competes directly with a junior clerk who can also answer WhatsApp, chase deliveries, and fix spreadsheets.
            </p>

            <p>
              Second, <strong className="font-semibold text-[#121212]">mandatory compliance creates a sharper trigger to buy than voluntary efficiency</strong>. Across Latin America (starting with Chile&apos;s SII e-invoicing mandate in 2003, followed by Mexico&apos;s CFDI/SAT, Brazil, Colombia&apos;s DIAN, and now El Salvador&apos;s DGII), mandatory e-invoicing has repeatedly acted as a forcing function for SMB software adoption because businesses cannot ignore a tax deadline.
            </p>
          </div>

          {/* 3-Tier Local Competitor Snapshot */}
          <div className="grid grid-cols-1 gap-3 border-t border-b border-[#d8d8d8] py-4 font-sans sm:grid-cols-3">
            <div className="space-y-1">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
                Enterprise EDI
              </p>
              <p className="text-sm font-semibold text-[#121212]">
                <a
                  href="https://edicomgroup.com/blog/el-salvador-electronic-invoicing"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#cccccc] underline-offset-4 hover:text-[#3965ff]"
                >
                  EDICOM ↗
                </a>
              </p>
              <p className="text-xs leading-relaxed text-[#555555]">
                Spanish enterprise middleware custom-wired into SAP, Oracle, and Microsoft Dynamics.
              </p>
            </div>
            <div className="space-y-1 sm:border-l sm:border-[#e5e5e5] sm:pl-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
                Local SMB POS &amp; ERP
              </p>
              <p className="text-sm font-semibold text-[#121212]">
                <a
                  href="https://turbopyme.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#cccccc] underline-offset-4 hover:text-[#3965ff]"
                >
                  TurboPyme ↗
                </a>
              </p>
              <p className="text-xs leading-relaxed text-[#555555]">
                Built by Chalatech in El Salvador; bundles POS, inventory, offline DTE contingency, and F-07 books.
              </p>
            </div>
            <div className="space-y-1 sm:border-l sm:border-[#e5e5e5] sm:pl-3">
              <p className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#666666]">
                Accounting Reconciliation
              </p>
              <p className="text-sm font-semibold text-[#121212]">
                <a
                  href="https://tedifacturas.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline decoration-[#cccccc] underline-offset-4 hover:text-[#3965ff]"
                >
                  TEDI ↗
                </a>
              </p>
              <p className="text-xs leading-relaxed text-[#555555]">
                Ingests DTE JSON and PDF files from email so Salvadoran accountants can close monthly IVA faster.
              </p>
            </div>
          </div>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              So why has none of those tools reached regional scale like Hugo? One plausible explanation is pricing gravity: a standalone DTE utility priced low enough to beat Salvadoran labor caps annual revenue per account. A common LATAM vertical-SaaS thesis (seen in regional accounting-led platforms like Contabilizei and Alegra) treats tax compliance only as the entry wedge: distribute through local accounting firms, own the verified invoice ledger, and expand into higher-margin embedded finance like invoice factoring, B2B payments, or working capital.
            </p>

            <h3 className="pt-3 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-[#121212]">
              The Pilot: CuadraDTE
            </h3>
          </div>

          {/* Salvadoran B2B Marketing Concept for CuadraDTE */}
          <figure className="space-y-2 font-sans">
            <div className="overflow-hidden border border-[#d8d8d8] bg-[#fcfbf9] shadow-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/cuadradte-marketing.jpg"
                alt="CuadraDTE Salvadoran B2B marketing concept: Cuadre sus DTE ante la DGII sin salir de Excel, showing an Excel F-07/F-14 ledger paired with a WhatsApp DTE rejection alert"
                className="w-full h-auto block"
              />
            </div>
            <figcaption className="text-xs leading-relaxed text-[#555555]">
              <strong className="font-semibold text-[#121212]">Pilot positioning concept for CuadraDTE:</strong>{" "}
              Grounded in Salvadoran B2B buyer reality: Excel-native F-07/F-14 checks for Microsoft 365 desks paired with instant WhatsApp alerts when a DTE is rejected before the monthly closing.
            </figcaption>
          </figure>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              If I piloted a product in this market today, I would test <strong className="font-semibold text-[#121212]">CuadraDTE</strong> with accounting firms (<em>despachos contables</em>) in Soyapango and San Salvador Centro: batch DTE reconciliation inside Excel and Microsoft 365 (39.3% of our 28-domain sample) paired with WhatsApp rejection alerts, built from day one to become a verified B2B invoice ledger.
            </p>
            <p>
              Because TEDI already competes in inbox reconciliation, early conversations have to test whether Excel-native checks and WhatsApp alerts beat existing workflows. Based on our 2-run exploratory check and the local wage math, I would deprioritize Payroll as an entry wedge until real buyers say otherwise.
            </p>

            <h3 className="pt-3 font-sans text-sm font-semibold uppercase tracking-[0.1em] text-[#121212]">
              High-trust distribution over cold email
            </h3>
            <p>
              In a 6.3-million-person, high-trust market, blasting 600 cold emails for an A/B test breaks on two fronts: there are not 600 mid-size accounting firms in Soyapango and San Salvador Centro with clean corporate inboxes to split-test, and cold-emailing strangers about sensitive tax files feels invasive. Talking only to junior clerks also misses the buyer, since managing CPAs sign the check.
            </p>
          </div>

          {/* Editorial Illustration: Private CPA Roundtable */}
          <figure className="space-y-2 font-sans">
            <div className="overflow-hidden border border-[#d8d8d8] bg-[#fcfbf9]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/images/sv-cpa-roundtable.jpg"
                alt="Editorial illustration of Salvadoran managing CPAs seated around a morning coffee roundtable in San Salvador reviewing spreadsheets and ledgers"
                className="w-full h-auto block"
              />
            </div>
            <figcaption className="text-xs leading-relaxed text-[#555555]">
              Editorial illustration: small private coffee roundtables for managing CPAs in San Salvador and Soyapango build trust before anyone shares sensitive tax files.
            </figcaption>
          </figure>

          <div className="space-y-4 font-[family-name:var(--font-serif)] text-[18px] leading-[1.8] text-[#222222]">
            <p>
              Breaking through requires high-trust distribution wired into a measurable GTM loop. First, co-host small morning coffee clinics for 8 to 12 managing CPAs in San Salvador and Soyapango with one respected local accountant, scheduled right <em>after</em> the monthly DGII filing deadline when desks can breathe. Instead of asking for awkward referrals, give each managing CPA a two-seat pass (bring a senior tax lead or a peer from another <em>despacho</em>) to work through real headaches (rejected DTEs, contingency-mode invoices, <em>notas de crédito</em>, and invalidation windows) using a fake sample file, while stating plainly where data is stored and who can see it before anyone touches client records.
            </p>
            <p>
              Second, wire that offline trust straight back into the pipeline. Collect each attendee&apos;s top DTE edge case through a two-question WhatsApp RSVP beforehand, and ship a free WhatsApp &ldquo;DTE Sanitizer&rdquo; where any accountant can forward a redacted test JSON for an instant schema pass/fail reply. Rather than blasting a generic follow-up drip, trigger a personal offer for a consented one-file audit only when a firm runs three or more checks during the next closing cycle, and log every room objection back into the warehouse. In a market this size, getting five accounting firms to pay ($25 to $50/mo) and renew after a real month-end F-07 filing proves far more than any cold-email p-value.
            </p>
          </div>

          <div className="mt-10 border-t border-[#121212] pt-5 flex flex-wrap items-center justify-between gap-3 font-sans">
            <p className="text-xs text-[#555555]">
              Christopher Landaverde is a GTM and revenue systems engineer. Full source code and raw run logs are on{" "}
              <a
                href="https://github.com/ChristopherLandaverde/sv-gtm-signals-lab"
                target="_blank"
                rel="noopener noreferrer"
                className="font-medium text-[#121212] underline underline-offset-2 hover:text-[#3965ff]"
              >
                GitHub ↗
              </a>
              .
            </p>
            <div className="flex items-center gap-4">
              <Link
                href="/?drawer=clay"
                className="text-xs font-medium text-[#555555] underline underline-offset-4 hover:text-[#121212]"
              >
                Test Clay Webhook →
              </Link>
              <Link
                href="/"
                className="text-xs font-semibold text-[#121212] underline underline-offset-4 hover:text-[#3965ff]"
              >
                Open the interactive GTM Canvas →
              </Link>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
