import type { PolitikaMetinleri } from "../politika/metinler/tr";
import type { McpRefusal } from "../protokol/uretilen/McpRefusal";
import type { McpTrial } from "../protokol/uretilen/McpTrial";
import type { McpMetinleri } from "./metinler/tr";

/** Why the core changed or started nothing. */
export function retMetni(m: McpMetinleri, politika: PolitikaMetinleri, neden: McpRefusal): string {
  if (neden.reason === "locked_by_policy") {
    return politika.reddedildi;
  }
  return "name" in neden ? m.retAdli[neden.reason](neden.name) : m.ret[neden.reason];
}

/** How a trial ended when no list of tools came. */
export function denemeMetni(
  m: McpMetinleri,
  deneme: Exclude<McpTrial, { kind: "answered" }>,
): string {
  switch (deneme.kind) {
    case "argument_not_safe":
      return m.deneme.argument_not_safe(deneme.argument);
    case "ended":
      return m.deneme.ended(deneme.code);
    default:
      return m.deneme[deneme.kind];
  }
}
