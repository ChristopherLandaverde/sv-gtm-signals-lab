import accountsData from "@data/accounts.json";
import cachedEvaluationsData from "@data/cached_evaluations.json";
import dnsBenchmarkData from "@data/dns_benchmark.json";
import macroData from "@data/macro.json";
import personasData from "@data/personas.json";
import qualityReportData from "@data/quality_report.json";
import { OperatorConsole } from "@/components/OperatorConsole";

export default function HomePage() {
  return (
    <OperatorConsole
      personas={personasData}
      accounts={accountsData as Parameters<typeof OperatorConsole>[0]["accounts"]}
      macro={macroData}
      dnsBenchmark={dnsBenchmarkData}
      qualityReport={qualityReportData}
      cachedEvals={
        cachedEvaluationsData as Parameters<typeof OperatorConsole>[0]["cachedEvals"]
      }
    />
  );
}
