/** A piece of a card title, and whether it is the lowercase of a mixed-case name. */
export interface TitleRun {
  text: string;
  lower: boolean;
}

const MIXED = /^(?=(?:[^A-Z]*[A-Z]){2})(?=.*[a-z])/;

/**
 * Splits a card title so the lowercase of a mixed-case name can be set apart: the card's display
 * face has capitals only, so "SPHEREx" would read as "SPHEREX". Only words with two capitals or
 * more and some lowercase ("SPHEREx", "NuSTAR", "BepiColombo") are split; an ordinary word
 * ("Roman", "Space") stays whole, as do scripts without case.
 */
export function titleRuns(title: string): TitleRun[] {
  const runs: TitleRun[] = [];
  const push = (text: string, lower: boolean) => {
    const last = runs.at(-1);
    if (last && last.lower === lower) last.text += text;
    else runs.push({ text, lower });
  };
  for (const part of title.split(/(\s+)/)) {
    if (!MIXED.test(part)) {
      push(part, false);
      continue;
    }
    for (const piece of part.split(/([a-z]+)/)) if (piece) push(piece, /^[a-z]+$/.test(piece));
  }
  return runs.filter((r) => r.text);
}
