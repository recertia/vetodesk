export const POLICIES = ["trend-follow", "mean-revert", "stand-aside"] as const;

export type PolicyName = (typeof POLICIES)[number];
export type PolicyLabel = "shift" | "uncertain" | "established" | "forming";
export type PolicySignal = "Buy" | "Sell" | "None";

export const MEAN_REVERT_CONFIDENCE = 0.55;

export type PolicyInput = {
  label: PolicyLabel;
  confidence: number;
  velocity: number;
  yellowLevel: number;
  elevated: boolean;
};

export type PolicyChoice = {
  policy: PolicyName;
  signal: PolicySignal;
  direction: -1 | 0 | 1;
};

const ASIDE: PolicyChoice = { policy: "stand-aside", signal: "None", direction: 0 };

export function selectPolicy(input: PolicyInput): PolicyChoice {
  if (input.yellowLevel >= 2 || !Number.isFinite(input.confidence) || !Number.isFinite(input.velocity)) return ASIDE;
  if (input.label === "established" && !input.elevated) {
    if (input.velocity > 0) return { policy: "trend-follow", signal: "Buy", direction: 1 };
    if (input.velocity < 0) return { policy: "trend-follow", signal: "Sell", direction: -1 };
  }
  if (input.label === "forming" && input.yellowLevel === 0 && input.confidence >= MEAN_REVERT_CONFIDENCE && !input.elevated) {
    if (input.velocity > 0) return { policy: "mean-revert", signal: "Sell", direction: -1 };
    if (input.velocity < 0) return { policy: "mean-revert", signal: "Buy", direction: 1 };
  }
  return ASIDE;
}

export type PolicyCheck = { name: string; pass: boolean; detail: string };

export function phase4Report(live: readonly string[]): PolicyCheck[] {
  const trend = selectPolicy({ label: "established", confidence: 0.8, velocity: 0.01, yellowLevel: 0, elevated: false });
  const fade = selectPolicy({ label: "forming", confidence: 0.7, velocity: 0.01, yellowLevel: 0, elevated: false });
  const blocked = [
    selectPolicy({ label: "established", confidence: 0.9, velocity: 0.02, yellowLevel: 1, elevated: true }),
    selectPolicy({ label: "shift", confidence: 0.9, velocity: 0.02, yellowLevel: 0, elevated: false }),
    selectPolicy({ label: "forming", confidence: 0.5, velocity: 0.02, yellowLevel: 0, elevated: false }),
    selectPolicy({ label: "established", confidence: 0.9, velocity: 0.02, yellowLevel: 2, elevated: false }),
  ];
  const again = selectPolicy({ label: "established", confidence: 0.8, velocity: -0.01, yellowLevel: 0, elevated: false });
  const repeat = selectPolicy({ label: "established", confidence: 0.8, velocity: -0.01, yellowLevel: 0, elevated: false });
  const locked = live.every((name) => (POLICIES as readonly string[]).includes(name));
  const revertBars = live.filter((name) => name === "mean-revert").length;
  const trendBars = live.filter((name) => name === "trend-follow").length;
  return [
    {
      name: "Locked table",
      pass:
        trend.policy === "trend-follow" &&
        trend.signal === "Buy" &&
        fade.policy === "mean-revert" &&
        fade.signal === "Sell" &&
        blocked.every((row) => row.policy === "stand-aside" && row.signal === "None"),
      detail: "Established and calm follows velocity. Forming and calm fades it. A shift, high variance, low confidence, or yellow 2 stands aside.",
    },
    {
      name: "No refit",
      pass: again.signal === "Sell" && again.signal === repeat.signal && again.policy === repeat.policy && locked && revertBars > 0 && trendBars > 0,
      detail: `The same bar always selects the same row. This path used trend-follow on ${trendBars} bars and mean-revert on ${revertBars}.`,
    },
  ];
}
