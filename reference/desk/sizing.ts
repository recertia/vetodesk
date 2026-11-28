import { CERTIFICATE, HARD_LIMITS, nextExposure, softSize, yellowLevelFor, type DecisionBar } from "./engine.ts";

export type SizingCheck = { name: string; pass: boolean; detail: string };

export function phase3Report(bars: DecisionBar[]): SizingCheck[] {
  const calmVar = CERTIFICATE.sigmaRef * CERTIFICATE.sigmaRef;
  const triggers = [
    yellowLevelFor(0, 0.9, calmVar) === 0,
    yellowLevelFor(0.2, 0.9, calmVar) === 1,
    yellowLevelFor(0, 0.6, calmVar) === 1,
    yellowLevelFor(0, 0.4, calmVar) === 2,
    yellowLevelFor(0.4, 0.9, calmVar) === 2,
    yellowLevelFor(0, 0.9, calmVar * 4 + 1e-9) === 1,
    yellowLevelFor(Number.NaN, 0.9, calmVar) === 2,
  ];
  const full = softSize(0.9, calmVar, 0);
  const quieter = softSize(0.6, calmVar, 0);
  const wider = softSize(0.9, calmVar * 4, 0);
  const half = softSize(0.9, calmVar, 1);
  const quarter = softSize(0.9, calmVar, 2);
  const flat = softSize(0.9, calmVar, 3);
  const held = nextExposure(0.05, 1, softSize(0.9, calmVar, 1), 1);
  const opened = nextExposure(0, 1, 0.05, 2);
  const capped = bars.every((bar) => bar.sizeMultiplier <= HARD_LIMITS.maxHeat && bar.sizeMultiplier >= 0 && Math.abs(bar.exposure) <= HARD_LIMITS.maxHeat);
  return [
    {
      name: "Level triggers",
      pass: triggers.every(Boolean),
      detail: "Calm is 0. A moderate drop is 1. Low confidence, a large change posterior, or a NaN is 2.",
    },
    {
      name: "Soft size",
      pass: full > quieter && full > wider && full > half && half > quarter && quarter > flat && flat === 0 && held === 0.05 && opened === 0,
      detail: `Full ${full.toFixed(3)} scales down with confidence, variance, and yellow. Yellow 1 does not add. Yellow 2 does not open.`,
    },
    {
      name: "Hard cap",
      pass: capped && full <= HARD_LIMITS.maxHeat,
      detail: `Every bar stays at or under heat ${HARD_LIMITS.maxHeat.toFixed(2)}. Red is flat.`,
    },
  ];
}
