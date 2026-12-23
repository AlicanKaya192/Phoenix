import { klasorAnahtari, projeAnahtari, projeKlasoru } from "../ortak/projeKlasoru";
import type { Guideline } from "../protokol/uretilen/Guideline";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";

export function ayniKlasor(bir: string, diger: string): boolean {
  return klasorAnahtari(bir) === klasorAnahtari(diger);
}

/** The projects a rule can be written for, each once: the ones last worked in come first. */
export function kuralProjeleri(
  oturumlar: readonly SessionSummary[],
  kurallar: readonly Guideline[],
): string[] {
  const calisilan = oturumlar
    .filter(({ scratch, removed }) => !scratch && !removed)
    .sort((bir, diger) => diger.last_event_at_ms - bir.last_event_at_ms)
    .map(({ cwd }) => projeKlasoru(cwd));
  const kuralli = kurallar.flatMap(({ scope }) => (scope.kind === "project" ? scope.folder : []));
  const tek = new Map<string, string>();
  for (const klasor of [...calisilan, ...kuralli]) {
    const anahtar = projeAnahtari(klasor);
    if (!tek.has(anahtar)) {
      tek.set(anahtar, klasor);
    }
  }
  return [...tek.values()];
}
