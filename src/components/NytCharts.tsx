import React from "react";

interface DepartmentRow {
  department: string;
  count: number;
  pct: number;
}

export function PopulationDepartmentChart({
  totalRows,
  departments,
  icpUniverse,
}: {
  totalRows: number;
  departments: DepartmentRow[];
  icpUniverse: {
    accounting_clerks_urban: number;
    smb_owners_urban: number;
    logistics_ops_urban: number;
  };
}) {
  const maxVal = Math.max(...departments.map((d) => d.count), 1);
  const rowH = 26;
  const svgH = departments.length * rowH + 16;

  return (
    <div className="border-t-2 border-b border-[#121212] py-4 font-sans tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
            Full-Shard Geography: All {totalRows.toLocaleString()} Nemotron Personas
          </p>
          <p className="text-[11px] text-[#666666]">
            DuckDB full-shard scan (4.3s) · San Salvador + La Libertad hold 39.9% of the entire shard
          </p>
        </div>
        <span className="font-mono text-[10px] text-[#666666]">Top 8 departments</span>
      </div>

      <svg
        viewBox={`0 0 620 ${svgH}`}
        className="w-full h-auto"
        role="img"
        aria-label="Horizontal bar chart of Nemotron El Salvador personas by department"
      >
        {departments.map((d, i) => {
          const y = i * rowH + 8;
          const barW = Math.round((d.count / maxVal) * 350);
          const highlight = i < 2;
          return (
            <g key={d.department} transform={`translate(0, ${y})`}>
              <text
                x="118"
                y="13"
                textAnchor="end"
                className="fill-[#222222] text-[11px] font-medium"
              >
                {d.department}
              </text>
              <rect
                x="128"
                y="2"
                width="350"
                height="15"
                fill="#efefef"
              />
              <rect
                x="128"
                y="2"
                width={barW}
                height="15"
                fill={highlight ? "#121212" : "#9a9a9a"}
              />
              <text
                x={128 + barW + 8}
                y="13"
                className="fill-[#444444] font-mono text-[10px]"
              >
                {d.count.toLocaleString()} ({d.pct}%)
              </text>
            </g>
          );
        })}
      </svg>

      {/* ICP Universe Narrowing Strip */}
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-[#e5e5e5] pt-3 text-xs">
        <div>
          <span className="block font-mono text-[10px] uppercase text-[#666666]">
            Urban SMB / Commerce
          </span>
          <span className="font-mono text-base font-semibold text-[#121212]">
            {icpUniverse.smb_owners_urban.toLocaleString()}
          </span>
          <span className="ml-1 font-mono text-[10px] text-[#666666]">(17.3%)</span>
        </div>
        <div>
          <span className="block font-mono text-[10px] uppercase text-[#666666]">
            Urban Logistics Ops
          </span>
          <span className="font-mono text-base font-semibold text-[#121212]">
            {icpUniverse.logistics_ops_urban.toLocaleString()}
          </span>
          <span className="ml-1 font-mono text-[10px] text-[#666666]">(2.6%)</span>
        </div>
        <div>
          <span className="block font-mono text-[10px] uppercase text-[#3965ff]">
            Urban Accounting Clerks
          </span>
          <span className="font-mono text-base font-semibold text-[#3965ff]">
            {icpUniverse.accounting_clerks_urban.toLocaleString()}
          </span>
          <span className="ml-1 font-mono text-[10px] text-[#666666]">(0.36%)</span>
        </div>
      </div>
    </div>
  );
}

export function ChaosFilterChart({
  chaosBreakdown,
  total,
}: {
  chaosBreakdown: Record<string, number>;
  total: number;
}) {
  const segments = [
    {
      label: "Clean + 429 recovered (Auto-routed)",
      count: (chaosBreakdown.clean ?? 0) + (chaosBreakdown.chaos_rate_limit_429 ?? 0),
      color: "#0f7a5f",
    },
    {
      label: "Personal Gmail / Hotmail",
      count: chaosBreakdown.chaos_personal_email ?? 0,
      color: "#d98a1c",
    },
    {
      label: "Fuzzy S.A. de C.V. duplicates",
      count: chaosBreakdown.chaos_fuzzy_duplicate ?? 0,
      color: "#b54524",
    },
    {
      label: "Conflicting PLG signals",
      count: chaosBreakdown.chaos_conflicting_signal ?? 0,
      color: "#7579d7",
    },
    {
      label: "Dead / No-MX domains",
      count: chaosBreakdown.chaos_dead_domain ?? 0,
      color: "#121212",
    },
  ];

  let cursor = 0;

  return (
    <div className="border-t-2 border-b border-[#121212] py-4 font-sans tabular-nums">
      <div className="flex items-baseline justify-between mb-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
          SQL &amp; DNS Pre-LLM Gate ({total} Synthetic PLG Accounts)
        </p>
        <span className="font-mono text-[11px] text-[#b54524]">48% blocked / escalated</span>
      </div>

      <svg
        viewBox="0 0 620 44"
        className="w-full h-auto"
        role="img"
        aria-label="Stacked bar showing 52 percent auto-routed and 48 percent escalated accounts"
      >
        {segments.map((seg) => {
          const w = (seg.count / total) * 620;
          const x = cursor;
          cursor += w;
          return (
            <g key={seg.label}>
              <rect x={x} y="6" width={Math.max(w - 1.5, 1)} height="28" fill={seg.color} />
              {w > 34 && (
                <text
                  x={x + w / 2}
                  y="24"
                  textAnchor="middle"
                  className="fill-white font-mono text-[11px] font-medium"
                >
                  {seg.count}
                </text>
              )}
            </g>
          );
        })}
      </svg>

      <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] text-[#444444]">
        {segments.map((seg) => (
          <span key={seg.label} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block h-2.5 w-2.5"
              style={{ backgroundColor: seg.color }}
            />
            <span>
              {seg.label}: <strong className="font-mono">{seg.count}</strong>
            </span>
          </span>
        ))}
      </div>
    </div>
  );
}

export function WedgeSlopeChart({
  scenarios,
}: {
  scenarios: Array<{
    scenario_id: string;
    title: string;
    arm_a_avg_do_nothing: number;
    arm_b_avg_do_nothing: number;
  }>;
}) {
  // Y maps Do-Nothing score 1.0 (bottom) to 5.0 (top)
  const yFor = (score: number) => 175 - ((score - 1) / 4) * 140;
  const colorMap: Record<string, string> = {
    dte_invoicing: "#0f7a5f",
    whatsapp_crm_ops: "#3965ff",
    payroll_isss_afp: "#b54524",
  };
  const shortMap: Record<string, string> = {
    dte_invoicing: "DTE & DGII Tax",
    whatsapp_crm_ops: "WhatsApp Order Ops",
    payroll_isss_afp: "Payroll & ISSS/AFP",
  };

  return (
    <div className="border-t-2 border-b border-[#121212] py-4 font-sans tabular-nums">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-[#121212]">
            &ldquo;Do Nothing&rdquo; Buyer Resistance: Naive Clay (Arm A) vs. Grounded SV (Arm B)
          </p>
          <p className="text-[11px] text-[#666666]">
            Lower is better (1 = ready to reply, 5 = stays on free portal / Excel)
          </p>
        </div>
        <span className="font-mono text-[10px] text-[#b54524]">Payroll reversed ↑</span>
      </div>

      <svg
        viewBox="0 0 620 205"
        className="w-full h-auto"
        role="img"
        aria-label="Slope chart comparing Do-Nothing resistance across DTE, WhatsApp, and Payroll"
      >
        {/* Horizontal gridlines 1..5 */}
        {[1, 2, 3, 4, 5].map((tick) => {
          const y = yFor(tick);
          return (
            <g key={tick}>
              <line
                x1="70"
                y1={y}
                x2="450"
                y2={y}
                stroke="#e5e5e5"
                strokeDasharray={tick === 3 ? "3 3" : undefined}
              />
              <text x="56" y={y + 4} textAnchor="end" className="fill-[#777777] font-mono text-[10px]">
                {tick}.0
              </text>
            </g>
          );
        })}

        {/* Vertical axis headers */}
        <line x1="150" y1="25" x2="150" y2="180" stroke="#cccccc" />
        <line x1="390" y1="25" x2="390" y2="180" stroke="#cccccc" />
        <text x="150" y="16" textAnchor="middle" className="fill-[#555555] font-mono text-[10px] font-semibold">
          ARM A · NAIVE CLAY
        </text>
        <text x="390" y="16" textAnchor="middle" className="fill-[#121212] font-mono text-[10px] font-semibold">
          ARM B · GROUNDED SV
        </text>

        {scenarios.map((sc) => {
          const y1 = yFor(sc.arm_a_avg_do_nothing);
          const y2 = yFor(sc.arm_b_avg_do_nothing);
          const color = colorMap[sc.scenario_id] ?? "#121212";
          const delta = +(sc.arm_b_avg_do_nothing - sc.arm_a_avg_do_nothing).toFixed(2);
          const sign = delta > 0 ? `+${delta}` : `${delta}`;
          const labelOffset =
            sc.scenario_id === "whatsapp_crm_ops" ? -8 : sc.scenario_id === "dte_invoicing" ? 10 : 4;

          return (
            <g key={sc.scenario_id}>
              <line x1="150" y1={y1} x2="390" y2={y2} stroke={color} strokeWidth="2.5" />
              <circle cx="150" cy={y1} r="4.5" fill="#ffffff" stroke={color} strokeWidth="2" />
              <circle cx="390" cy={y2} r="5" fill={color} />
              <text
                x="138"
                y={y1 + 4}
                textAnchor="end"
                className="font-mono text-[10px]"
                fill={color}
              >
                {sc.arm_a_avg_do_nothing.toFixed(2)}
              </text>
              <text
                x="402"
                y={y2 + labelOffset}
                className="text-[11px] font-medium"
                fill={color}
              >
                {shortMap[sc.scenario_id] ?? sc.title} ({sc.arm_b_avg_do_nothing.toFixed(2)}, {sign})
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
