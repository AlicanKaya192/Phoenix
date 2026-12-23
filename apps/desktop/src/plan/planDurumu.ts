import type { DecisionSource } from "../protokol/uretilen/DecisionSource";
import type { PlanLine } from "../protokol/uretilen/PlanLine";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { goreliYol } from "../sohbet/arac";

/** What the user approved before the plan of a card. */
export interface OncekiPlan {
  satirlar: readonly PlanLine[];
  /** When they approved it. */
  anMs: number;
}

/** A plan an agent showed; its card is the only place it can be approved. */
export interface Plan {
  tur: "plan";
  istekKimligi: string;
  parmakIzi: string;
  satirlar: readonly PlanLine[];
  /** Why the plan changed, as the agent put it. */
  not: string | null;
  onceki: OncekiPlan | null;
  /** `null` while the card waits. */
  onay: boolean | null;
  kaynak: DecisionSource | null;
}

/** A call that was turned down because no approved plan covers it. */
export interface Onaysiz {
  tur: "onaysiz";
  arac: string;
  girdi: JsonValue;
  /** The number of the step that names its file; `null` when none does. */
  adim: number | null;
}

/** The agent said that a step is done. */
export interface BitenAdim {
  tur: "bitenAdim";
  adim: number;
  metin: string;
}

/**
 * Where a session stands with its plan:
 * - `izliyor`: it was started with another session's work and goes by the plan approved there.
 * - `yeniden`: a changed plan waits; the approval of the earlier one is over.
 */
export type PlanHali = "yok" | "isteniyor" | "izliyor" | "bekliyor" | "yeniden" | "onayli";

const PLAN_ARACLARI: ReadonlySet<string> = new Set([
  "mcp__phoenix__propose_plan",
  "mcp__phoenix__finish_plan_step",
]);

/** Its card, or the line of the finished step, already says what the call did. */
export function planAraciMi(arac: string): boolean {
  return PLAN_ARACLARI.has(arac);
}

/** A line as the card counts it; a removed one has no number. */
export interface NumaraliSatir {
  satir: PlanLine;
  no: number | null;
}

export function numarala(satirlar: readonly PlanLine[]): NumaraliSatir[] {
  let son = 0;
  return satirlar.map((satir) => {
    if (satir.mark === "removed") {
      return { satir, no: null };
    }
    son += 1;
    return { satir, no: son };
  });
}

/** The steps of the plan, without what is no longer in it. */
export function adimlar(satirlar: readonly PlanLine[]): PlanLine[] {
  return satirlar.filter((satir) => satir.mark !== "removed");
}

/** The number of the first step still to do; `null` when all are done. */
export function ilkBitmeyen(satirlar: readonly PlanLine[]): number | null {
  return (
    numarala(satirlar).find(({ satir, no }) => no !== null && satir.mark !== "finished")?.no ?? null
  );
}

const sade = (yol: string) => yol.replaceAll("\\", "/").replace(/^\.\//, "").toLowerCase();

/** The step a file belongs to, only to name it; whether it may be written the core decides. */
export function dosyaninAdimi(
  satirlar: readonly PlanLine[],
  dosya: string,
  klasor: string | null,
): number | null {
  const aranan = sade(goreliYol(dosya, klasor));
  const bulunan = numarala(satirlar).find(
    ({ satir, no }) =>
      no !== null &&
      satir.paths.some((yol) => {
        const planli = sade(goreliYol(yol, klasor));
        return planli.endsWith("/") ? aranan.startsWith(planli) : aranan === planli;
      }),
  );
  return bulunan?.no ?? null;
}

/** The lines once step `no` is done. */
export function adimiBitir(satirlar: readonly PlanLine[], no: number): PlanLine[] {
  return numarala(satirlar).map(({ satir, no: kendi }) =>
    kendi === no ? { ...satir, mark: "finished" } : satir,
  );
}
