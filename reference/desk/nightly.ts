export type NightlyTape = {
  today: string;
  due: boolean;
  matched: boolean;
  yellow: number;
  lastRun: string;
};

export function nightlyTape(today: string, lastRun: string | null, matched: boolean): NightlyTape {
  if (lastRun === today) return { today, due: false, matched: true, yellow: 0, lastRun: today };
  return { today, due: true, matched, yellow: matched ? 0 : 2, lastRun: today };
}
