export type PaperRun = {
  id: string;
  days: number;
  highIntensityDays: number;
  highVolEpisode: boolean;
  innovationPassed: boolean;
  status: "open" | "ready";
  canLoad: false;
};

export function paperRun(input: Omit<PaperRun, "status" | "canLoad">): PaperRun {
  const paperOk = input.days >= 60 || (input.highIntensityDays >= 20 && input.highVolEpisode);
  const ready = paperOk && input.innovationPassed;
  return { ...input, status: ready ? "ready" : "open", canLoad: false };
}

export function loadPaper(run: PaperRun): { loaded: false; reason: string } {
  return { loaded: false, reason: run.status === "ready" ? "ready for a new build, not a certificate" : "adr open" };
}
