"use client";

import { useState } from "react";
import { Check, Copy, Play, Terminal, X } from "lucide-react";

interface ClayDrawerProps {
  open: boolean;
  onClose: () => void;
}

const PRESETS: Record<string, { label: string; payload: Record<string, unknown> }> = {
  clean_p1: {
    label: "Clean P1 (DTE Limit Hit)",
    payload: {
      company_name: "Distribuidora Nueva San Salvador",
      domain: "superselectos.com",
      contact_email: "finanzas@superselectos.com",
      municipality: "San Salvador Centro",
      cohort_slug: "accounting_clerks",
      signal_type: "dte_limit_hit",
      weekly_active_users: 12,
      dtes_issued_30d: 530,
      offer_text:
        "Hola, vimos que su equipo superó los 500 DTE este mes. ¿Le paso por WhatsApp cómo evitar rechazos ante la DGII sin costo inicial?",
      constraints: {
        tight_cash_flow: true,
        uses_free_dgii_portal: true,
        burned_by_local_agency: false,
      },
      skip_live_dns: false,
    },
  },
  whatsapp_ops: {
    label: "WhatsApp Order Ops (Logistics)",
    payload: {
      company_name: "Distribuidora Oriente Express",
      domain: "almacenesvidri.com",
      contact_email: "despacho@almacenesvidri.com",
      municipality: "La Libertad Sur (Santa Tecla)",
      cohort_slug: "logistics_ops",
      signal_type: "usage_spike",
      weekly_active_users: 11,
      dtes_issued_30d: 420,
      offer_text:
        "Hola, ¿cómo están? Cuando llegan cambios de pedidos por WhatsApp a mediodía, ¿cómo los pasan a nota de remisión sin atrasar a los motoristas?",
      skip_live_dns: false,
    },
  },
  chaos_dupe_stiff: {
    label: "Chaos: Fuzzy Duplicate + Stiff Copy",
    payload: {
      company_name: "Ferreteria El Sol S.A. de C.V.",
      domain: "elsol-ferreteria-demo.sv",
      contact_email: "ventas@elsol-ferreteria-demo.sv",
      municipality: "San Salvador Centro",
      cohort_slug: "smb_owners",
      signal_type: "dte_limit_hit",
      weekly_active_users: 14,
      dtes_issued_30d: 495,
      offer_text:
        "Hola, ¿te gustaría agendar una llamada rápida por Zoom de 30 min para optimizar tu flujo y escalar tu negocio?",
      constraints: {
        tight_cash_flow: true,
        uses_free_dgii_portal: true,
        burned_by_local_agency: true,
      },
      skip_live_dns: true,
    },
  },
  chaos_gmail_429: {
    label: "Chaos: Personal Gmail + 429 Fallback",
    payload: {
      company_name: "Panadería Nueva Soyapango",
      domain: "",
      contact_email: "dueno.panaderia@gmail.com",
      municipality: "San Salvador Este (Soyapango)",
      cohort_slug: "smb_owners",
      signal_type: "dte_limit_hit",
      weekly_active_users: 4,
      dtes_issued_30d: 490,
      offer_text:
        "Hola, vimos que llegaron al límite de DTE este mes en la DGII. ¿Lo revisamos por WhatsApp en 2 minutos?",
      simulate_429: true,
      skip_live_dns: true,
    },
  },
};

export function ClayDrawer({ open, onClose }: ClayDrawerProps) {
  const [payloadText, setPayloadText] = useState(
    JSON.stringify(PRESETS.clean_p1.payload, null, 2)
  );
  const [responseText, setResponseText] = useState<string>("");
  const [statusCode, setStatusCode] = useState<number | null>(null);
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  async function runWebhook() {
    setRunning(true);
    setResponseText("");
    setStatusCode(null);
    try {
      const res = await fetch("/api/plays/evaluate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: payloadText,
      });
      setStatusCode(res.status);
      const data = await res.json();
      setResponseText(JSON.stringify(data, null, 2));
    } catch (err) {
      setStatusCode(500);
      setResponseText(JSON.stringify({ error: String(err) }, null, 2));
    } finally {
      setRunning(false);
    }
  }

  function copyCurl() {
    const compact = payloadText.replace(/\s+/g, " ").trim();
    const cmd = `curl -X POST http://localhost:3000/api/plays/evaluate \\\n  -H "Content-Type: application/json" \\\n  -d '${compact}'`;
    navigator.clipboard.writeText(cmd);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-[#1a1a1a]/30 backdrop-blur-[2px]">
      <div className="flex h-full w-full max-w-2xl flex-col bg-white shadow-2xl border-l border-[#dedede]">
        <div className="flex items-center justify-between border-b border-[#ececec] px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#f4f7fe] text-[#3965ff] border border-[#d4e4fd]">
              <Terminal className="h-4 w-4" />
            </div>
            <div>
              <h2 className="font-[family-name:var(--font-serif)] text-base font-medium text-[#1a1a1a]">
                Clay HTTP API webhook tester
              </h2>
              <p className="font-mono text-xs text-[#7a7a7a]">
                POST /api/plays/evaluate · Live DNS + dedupe + review gate
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-full p-1.5 text-[#7a7a7a] hover:bg-[#f3f4f6] hover:text-[#1a1a1a]"
            aria-label="Close Clay drawer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-5">
          <div>
            <p className="mb-2 text-xs font-medium text-[#6b6b6b]">
              Load a Clay enrichment preset
            </p>
            <div className="flex flex-wrap gap-2">
              {Object.entries(PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  onClick={() => {
                    setPayloadText(JSON.stringify(preset.payload, null, 2));
                    setResponseText("");
                    setStatusCode(null);
                  }}
                  className="rounded-full border border-[#dedede] bg-[#fafafa] px-3 py-1.5 text-xs font-medium text-[#3a3a3a] hover:border-[#3965ff] hover:bg-[#f4f7fe] hover:text-[#3965ff] transition-colors"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-medium text-[#6b6b6b]">
                Request JSON payload (Clay HTTP column body)
              </label>
              <button
                onClick={copyCurl}
                className="inline-flex items-center gap-1 rounded-full border border-[#dedede] px-3 py-1 text-xs text-[#525252] hover:bg-[#f3f4f6]"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-[#0f9d7a]" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                {copied ? "Copied curl" : "Copy curl"}
              </button>
            </div>
            <textarea
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              rows={13}
              className="w-full rounded-2xl border border-[#2f2f2f] bg-[#1f1f1f] p-4 font-mono text-xs text-[#e9e9e9] focus:border-[#3965ff] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={runWebhook}
              disabled={running}
              className="inline-flex items-center gap-2 rounded-full bg-[#3965ff] px-5 py-2 text-xs font-medium text-white shadow-[0_2px_8px_rgba(57,101,255,0.28)] hover:bg-[#2e57e6] disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              {running ? "Evaluating..." : "Send to POST /api/plays/evaluate"}
            </button>
            {statusCode !== null && (
              <span
                className={`rounded-full px-3 py-1 font-mono text-xs font-medium ${
                  statusCode < 300
                    ? "bg-[#f3fbf8] text-[#0f7a5f] border border-[#cdece3]"
                    : "bg-[#fff5f2] text-[#b54524] border border-[#f5c8b8]"
                }`}
              >
                HTTP {statusCode}
              </span>
            )}
          </div>

          {responseText && (
            <div>
              <p className="mb-2 text-xs font-medium text-[#6b6b6b]">
                Structured webhook response
              </p>
              <pre className="max-h-80 overflow-auto rounded-2xl border border-[#e5e5e5] bg-[#fafafa] p-4 font-mono text-xs text-[#2c2c2c]">
                {responseText}
              </pre>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
