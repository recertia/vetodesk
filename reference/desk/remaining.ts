import { paperRun, loadPaper } from "./adr.ts";
import { startingCertificate } from "./controller.ts";
import { nightlyTape } from "./nightly.ts";
import { toConfigCertificate, validateConfigCertificate, worstStatistic } from "./schema.ts";
import { runDesk, syntheticShift } from "./engine.ts";

export type RemainingCheck = { name: string; pass: boolean; detail: string };

export function remainingReport(): RemainingCheck[] {
  const cert = toConfigCertificate(startingCertificate("phase0-start"), { rate: 0.055, sampleSize: 400, tolerance: 0.02 });
  const errors = validateConfigCertificate(cert);
  const extra = validateConfigCertificate({ ...cert, policies: ["breakout"] });
  const stats = worstStatistic(runDesk(syntheticShift()).bars);
  const open = paperRun({ id: "ADR-1", days: 60, highIntensityDays: 0, highVolEpisode: false, innovationPassed: false });
  const ready = paperRun({ id: "ADR-2", days: 0, highIntensityDays: 20, highVolEpisode: true, innovationPassed: true });
  const short = paperRun({ id: "ADR-3", days: 59, highIntensityDays: 19, highVolEpisode: true, innovationPassed: true });
  const blocked = loadPaper(ready);
  const ran = nightlyTape("2026-11-28", null, true);
  const again = nightlyTape("2026-11-28", ran.lastRun, true);
  const lied = nightlyTape("2026-11-29", null, false);
  return [
    {
      name: "ConfigCertificate 1.0",
      pass: errors.length === 0 && cert.innovation_test.passed === false && cert.innovation_test.p_value_or_statistic === stats.worst && extra.includes("policies") && cert.notes.startsWith("regions="),
      detail: `Schema 1.0 validates. Innovation is recorded as failed at ${cert.innovation_test.p_value_or_statistic.toFixed(3)}. An extra field is rejected. Region count is in notes.`,
    },
    {
      name: "ADR paper",
      pass: open.status === "open" && ready.status === "ready" && short.status === "open" && !blocked.loaded,
      detail: "Sixty days with a failed innovation stays open. Twenty high-intensity days with a vol episode can be ready, and still cannot load.",
    },
    {
      name: "Nightly tape",
      pass: ran.due && ran.matched && ran.yellow === 0 && !again.due && lied.due && lied.yellow === 2,
      detail: "The 2026-11-28 tape ran once and matched. A mismatch forces yellow 2. The same date does not run again.",
    },
  ];
}
