import type { RecipeProblem } from "../protokol/uretilen/RecipeProblem";
import type { TarifMetinleri } from "./metinler/tr";

/** Why a recipe cannot run, in the user's words. */
export function sorunYaz(m: TarifMetinleri["sorunlar"], sorun: RecipeProblem): string {
  switch (sorun.kind) {
    case "unreadable":
      return m.unreadable(sorun.line);
    case "missing_recipe":
    case "unknown_value":
    case "no_such_agent":
    case "spending_unknown":
    case "may_not_run_commands":
      return m[sorun.kind](sorun.name);
    default:
      return m[sorun.kind];
  }
}
