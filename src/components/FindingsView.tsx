"use client";

import { Activity, AlertTriangle, CheckCircle2, Database, Globe, Server } from "lucide-react";

interface ScenarioSummary {
  scenario_id: string;
  title: string;
  accounts_tested: number;
  arm_a_avg_stiffness_score: number;
  arm_b_avg_stiffness_score: number;
  stiffness_reduction_pct: number;
  arm_a_avg_do_nothing: number;
  arm_b_avg_do_nothing: number;
  avg_latency_ms: number;
  avg_est_api_cost_usd: number;
  persona_name_leaks: number;
}

interface FindingsViewProps {
  activeScenarioId: string;
  qualityReport: {
    pipeline_runtime_ms: number;
    nemotron_query_ms: number;
    personas_loaded: number;
    accounts_total: number;
    duplicates_caught: number;
    needs_human_review_count: number;
    needs_human_review_pct: number;
    avg_data_completeness_pct: number;
    priority_tier_counts: Record<string, number>;
    chaos_breakdown: Record<string, number>;
    api_telemetry: Array<{
      api: string;
      indicator?: string;
      municipality?: string;
      latency_ms: number;
      fallback_used: boolean;
      error: string | null;
    }>;
  };
  dnsBenchmark: {
    sampled_domains: number;
    avg_latency_ms: number;
    spf_adoption_pct: number;
    mx_provider_distribution: Record<string, number>;
    dmarc_policy_distribution: Record<string, number>;
  };
  overpassHubs: Array<{
    municipality: string;
    department: string;
    commercial_nodes_osm: number;
    source: string;
  }>;
  cachedEvals: {
    ab_summary: {
      accounts_tested: number;
      arm_a_avg_stiffness_score: number;
      arm_b_avg_stiffness_score: number;
      stiffness_reduction_pct: number;
      arm_a_avg_do_nothing: number;
      arm_b_avg_do_nothing: number;
      avg_latency_ms: number;
      avg_est_api_cost_usd: number;
    };
    routing_summary: {
      accounts_tested: number;
      low_effort_latency_ms: number;
      high_effort_latency_ms: number;
      priority_tier_agreement_pct: number;
      escalation_agreement_pct: number;
      avg_do_nothing_delta: number;
    };
    routing_comparisons: Array<{
      account_id: string;
      company_name: string;
      chaos_tag: string;
      deterministic_tier: string;
      deterministic_review: boolean;
      low_effort: { recommended_priority: string; do_nothing_score: number; escalate_to_human: boolean };
      high_effort: { recommended_priority: string; do_nothing_score: number; escalate_to_human: boolean };
      tier_agree: boolean;
      escalate_agree: boolean;
    }>;
    by_scenario?: Record<string, ScenarioSummary>;
  };
}

export function FindingsView({
  activeScenarioId,
  qualityReport,
  dnsBenchmark,
  overpassHubs,
  cachedEvals,
}: FindingsViewProps) {
  const maxNodes = Math.max(...overpassHubs.map((h) => h.commercial_nodes_osm), 1);
  const scenarioList = Object.values(cachedEvals.by_scenario ?? {});
  const activeMetrics =
    cachedEvals.by_scenario?.[activeScenarioId] ?? cachedEvals.ab_summary;

  return (
    <div className="space-y-6 tabular-nums">
      {/* Top KPI Strip (updates per active GTM motion) */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="story-board p-5">
          <div className="flex items-center justify-between text-xs text-[#6b6b6b]">
            <span>A/B stiffness reduction</span>
            <CheckCircle2 className="h-4 w-4 text-[#0f9d7a]" />
          </div>
          <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#1a1a1a]">
            {activeMetrics.stiffness_reduction_pct}%
          </p>
          <p className="mt-1 font-mono text-xs text-[#6b6b6b]">
            Arm A {activeMetrics.arm_a_avg_stiffness_score}/5 → Arm B{" "}
            {activeMetrics.arm_b_avg_stiffness_score}/5 ({activeMetrics.accounts_tested} runs)
          </p>
        </div>

        <div className="story-board p-5">
          <div className="flex items-center justify-between text-xs text-[#6b6b6b]">
            <span>Do-nothing inertia shift</span>
            <AlertTriangle className="h-4 w-4 text-[#f28a6b]" />
          </div>
          <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#1a1a1a]">
            {activeMetrics.arm_a_avg_do_nothing} → {activeMetrics.arm_b_avg_do_nothing}/5
          </p>
          <p className="mt-1 font-mono text-xs text-[#6b6b6b]">
            Shared SQL gate: {qualityReport.needs_human_review_count}/{qualityReport.accounts_total} flagged ({qualityReport.needs_human_review_pct}%)
          </p>
        </div>

        <div className="story-board p-5">
          <div className="flex items-center justify-between text-xs text-[#6b6b6b]">
            <span>Routing agreement (low vs high)</span>
            <Activity className="h-4 w-4 text-[#3965ff]" />
          </div>
          <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#1a1a1a]">
            {cachedEvals.routing_summary.priority_tier_agreement_pct}%
          </p>
          <p className="mt-1 font-mono text-xs text-[#6b6b6b]">
            {(cachedEvals.routing_summary.low_effort_latency_ms / 1000).toFixed(1)}s vs{" "}
            {(cachedEvals.routing_summary.high_effort_latency_ms / 1000).toFixed(1)}s (25% faster)
          </p>
        </div>

        <div className="story-board p-5">
          <div className="flex items-center justify-between text-xs text-[#6b6b6b]">
            <span>Unit cost per grounded play</span>
            <Database className="h-4 w-4 text-[#7579d7]" />
          </div>
          <p className="mt-2 font-[family-name:var(--font-serif)] text-3xl font-medium text-[#1a1a1a]">
            ${activeMetrics.avg_est_api_cost_usd.toFixed(5)}
          </p>
          <p className="mt-1 font-mono text-xs text-[#6b6b6b]">
            Avg eval {(activeMetrics.avg_latency_ms / 1000).toFixed(1)}s · DuckDB ETL {(qualityReport.pipeline_runtime_ms / 1000).toFixed(1)}s
          </p>
        </div>
      </div>

      {/* Cross-Motion Comparison Table */}
      {scenarioList.length > 0 && (
        <div className="story-board p-6">
          <h3 className="font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
            How findings differ across GTM motions (Codex CLI A/B runs)
          </h3>
          <p className="mt-0.5 text-xs text-[#6b6b6b] mb-4">
            Better copy drops inertia sharply when paired with an urgent PLG trigger (DTE limit), but cannot override deep owner switching costs on payroll alone. Stripping buyer names before prompting cut leakage from 16.7% to 0%.
          </p>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[#ececec] font-mono text-[11px] text-[#7a7a7a]">
                  <th className="py-2 pr-3 font-medium">GTM Motion</th>
                  <th className="py-2 pr-3 font-medium">Stiffness (A → B)</th>
                  <th className="py-2 pr-3 font-medium">Do-Nothing (A → B)</th>
                  <th className="py-2 pr-3 font-medium">Name Leaks</th>
                  <th className="py-2 font-medium">Est. Cost / Play</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#f1f2f4]">
                {scenarioList.map((sc) => {
                  const isCurrent = sc.scenario_id === activeScenarioId;
                  return (
                    <tr
                      key={sc.scenario_id}
                      className={isCurrent ? "bg-[#f4f7fe]" : undefined}
                    >
                      <td className="py-2.5 pr-3 font-medium text-[#1a1a1a]">
                        {sc.title}
                        {isCurrent && (
                          <span className="ml-2 rounded-full bg-[#3965ff] px-2 py-0.5 font-mono text-[10px] text-white">
                            Active
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#0f7a5f]">
                        {sc.arm_a_avg_stiffness_score} → {sc.arm_b_avg_stiffness_score}/5 (-{sc.stiffness_reduction_pct}%)
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-[#3a3a3a]">
                        {sc.arm_a_avg_do_nothing} → {sc.arm_b_avg_do_nothing}/5
                      </td>
                      <td className="py-2.5 pr-3 font-mono">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] ${
                            sc.persona_name_leaks === 0
                              ? "bg-[#f3fbf8] text-[#0f7a5f]"
                              : "bg-[#fff7f4] text-[#b54524]"
                          }`}
                        >
                          {sc.persona_name_leaks === 0
                            ? "0 (names stripped)"
                            : `${sc.persona_name_leaks} ("Hola, Jonas.")`}
                        </span>
                      </td>
                      <td className="py-2.5 font-mono text-[#525252]">
                        ${sc.avg_est_api_cost_usd.toFixed(5)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Real Market Data Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="story-board p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
                El Salvador public DNS benchmark (real market data)
              </h3>
              <p className="mt-0.5 text-xs text-[#6b6b6b]">
                Live MX/SPF/DMARC probe across {dnsBenchmark.sampled_domains} public Salvadoran domains · avg {dnsBenchmark.avg_latency_ms}ms · Zero PII
              </p>
            </div>
            <Globe className="h-4 w-4 text-[#7a7a7a]" />
          </div>

          <div className="space-y-3">
            {Object.entries(dnsBenchmark.mx_provider_distribution)
              .sort((a, b) => b[1] - a[1])
              .map(([provider, count], idx) => {
                const pct = Math.round((count / dnsBenchmark.sampled_domains) * 100);
                return (
                  <div key={provider}>
                    <div className="flex justify-between text-xs mb-1">
                      <span className="font-mono text-[#3a3a3a]">{provider}</span>
                      <span className="font-mono text-[#6b6b6b]">
                        {count} domains ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-[#eef0f3]">
                      <div
                        className="h-2 rounded-full"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: idx === 0 ? "#3965ff" : "#8b93a1",
                        }}
                      />
                    </div>
                  </div>
                );
              })}
          </div>

          <div className="mt-5 flex flex-wrap gap-2 border-t border-[#ececec] pt-4">
            <span className="rounded-full bg-[#f3fbf8] border border-[#cdece3] px-3 py-1 font-mono text-xs text-[#0f7a5f]">
              SPF present: {dnsBenchmark.spf_adoption_pct}%
            </span>
            {Object.entries(dnsBenchmark.dmarc_policy_distribution).map(([pol, cnt]) => (
              <span
                key={pol}
                className="rounded-full bg-[#f3f4f6] px-3 py-1 font-mono text-xs text-[#525252]"
              >
                DMARC {pol}: {cnt}
              </span>
            ))}
          </div>
        </div>

        <div className="story-board p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
                Municipality commercial TAM density (live Overpass)
              </h3>
              <p className="mt-0.5 text-xs text-[#6b6b6b]">
                OpenStreetMap shop + office nodes across 5 Salvadoran hubs
              </p>
            </div>
            <Server className="h-4 w-4 text-[#7a7a7a]" />
          </div>

          <div className="space-y-3">
            {overpassHubs.map((hub, idx) => {
              const pct = Math.round((hub.commercial_nodes_osm / maxNodes) * 100);
              return (
                <div key={hub.municipality}>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-medium text-[#2c2c2c]">{hub.municipality}</span>
                    <span className="font-mono text-[#6b6b6b]">
                      {hub.commercial_nodes_osm.toLocaleString()} nodes
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#eef0f3]">
                    <div
                      className="h-2 rounded-full"
                      style={{
                        width: `${pct}%`,
                        backgroundColor: idx === 0 ? "#0f9d7a" : "#7579d7",
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Routing Comparison Table */}
      <div className="story-board p-6">
        <h3 className="font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
          Fast (low-effort) vs. deep (high-effort) Codex routing comparison
        </h3>
        <p className="mt-0.5 text-xs text-[#6b6b6b] mb-4">
          10-account chaos + clean slice tested to validate where fast routing is safe once SQL gates run first
        </p>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#ececec] font-mono text-[11px] text-[#7a7a7a]">
                <th className="py-2 pr-3 font-medium">Account</th>
                <th className="py-2 pr-3 font-medium">Chaos case</th>
                <th className="py-2 pr-3 font-medium">SQL gate</th>
                <th className="py-2 pr-3 font-medium">Low effort</th>
                <th className="py-2 pr-3 font-medium">High effort</th>
                <th className="py-2 font-medium">Agreement</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#f1f2f4]">
              {cachedEvals.routing_comparisons.map((row) => (
                <tr key={row.account_id}>
                  <td className="py-2.5 pr-3 font-medium text-[#1a1a1a]">
                    {row.account_id} · {row.company_name}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-[#6b6b6b]">{row.chaos_tag}</td>
                  <td className="py-2.5 pr-3 font-mono">
                    {row.deterministic_tier} {row.deterministic_review ? "· Review" : "· Auto"}
                  </td>
                  <td className="py-2.5 pr-3 font-mono">
                    {row.low_effort.recommended_priority} (DN {row.low_effort.do_nothing_score})
                  </td>
                  <td className="py-2.5 pr-3 font-mono">
                    {row.high_effort.recommended_priority} (DN {row.high_effort.do_nothing_score})
                  </td>
                  <td className="py-2.5">
                    <span
                      className={`rounded-full px-2.5 py-0.5 font-mono text-[11px] ${
                        row.tier_agree && row.escalate_agree
                          ? "bg-[#f3fbf8] text-[#0f7a5f]"
                          : "bg-[#fff7f4] text-[#b54524]"
                      }`}
                    >
                      {row.tier_agree && row.escalate_agree ? "Agree" : "Diverged"}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
