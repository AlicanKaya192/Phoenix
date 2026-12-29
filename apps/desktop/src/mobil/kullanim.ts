import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { ModelSpend } from "../protokol/uretilen/ModelSpend";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { TurnSpend } from "../protokol/uretilen/TurnSpend";
import type { UserDecision } from "../protokol/uretilen/UserDecision";

/** The bars a phone's width has room for. */
const SUTUN = 12;

export interface Kullanim {
  token: number;
  sohbet: number;
  onay: number;
  ret: number;
  /** The tokens of equal stretches of the time, the earliest first. */
  sutunlar: number[];
  /** The agents of the chats the phone sees, the busiest first. */
  ajanlar: { ajan: AgentKind; token: number }[];
}

function tokeni({ input_tokens, cache_write_tokens, output_tokens }: ModelSpend): number {
  return input_tokens + cache_write_tokens + output_tokens;
}

export function kullanimOzeti(
  turlar: readonly TurnSpend[],
  kararlar: readonly UserDecision[],
  sohbetler: readonly SessionSummary[],
  [bas, son]: readonly [bas: number, son: number],
): Kullanim {
  const ajani = new Map(sohbetler.map(({ session_id, agent }) => [session_id, agent]));
  const sutunlar = Array.from({ length: SUTUN }, () => 0);
  const ajanlar = new Map<AgentKind, number>();
  let token = 0;
  for (const { session_id, at_ms, models } of turlar) {
    const turun = models.reduce((toplam, model) => toplam + tokeni(model), 0);
    token += turun;
    const sira = Math.floor(((at_ms - bas) / Math.max(1, son - bas)) * SUTUN);
    const yer = Math.min(SUTUN - 1, Math.max(0, sira));
    sutunlar[yer] = (sutunlar[yer] ?? 0) + turun;
    const ajan = ajani.get(session_id);
    if (ajan) {
      ajanlar.set(ajan, (ajanlar.get(ajan) ?? 0) + turun);
    }
  }
  return {
    token,
    sohbet: new Set(turlar.map(({ session_id }) => session_id)).size,
    onay: kararlar.filter(({ allowed }) => allowed).length,
    ret: kararlar.filter(({ allowed }) => !allowed).length,
    sutunlar,
    ajanlar: [...ajanlar]
      .map(([ajan, onun]) => ({ ajan, token: onun }))
      .sort((bir, oteki) => oteki.token - bir.token),
  };
}
