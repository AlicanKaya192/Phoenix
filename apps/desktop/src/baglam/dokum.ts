import type { ContextBreakdown } from "../protokol/uretilen/ContextBreakdown";
import type { ContextLists } from "../protokol/uretilen/ContextLists";
import type { ContextPart } from "../protokol/uretilen/ContextPart";
import type { ContextUsage } from "../protokol/uretilen/ContextUsage";

/** How full an agent's context is. */
export interface Baglam {
  /** Share of the context window in use, rounded to a whole percent. */
  yuzde: number;
  kullanilan: number;
  pencere: number;
  /** What fills it; absent where the agent does not tell. */
  dokum?: BaglamDokumu;
}

export interface BaglamDokumu {
  /** The agent sums the chat up by itself at this many tokens. */
  esik: number | null;
  parcalar: ContextPart[];
  listeler: ContextLists | null;
}

export function kullanimdan({ used_tokens, window_tokens }: ContextUsage): Baglam {
  return {
    yuzde: window_tokens > 0 ? Math.round((used_tokens / window_tokens) * 100) : 0,
    kullanilan: used_tokens,
    pencere: window_tokens,
  };
}

/** The lists come only when they changed; until then the ones before hold. */
export function olcumden(olcum: ContextBreakdown, onceki: Baglam | null): Baglam {
  return {
    ...kullanimdan(olcum.usage),
    dokum: {
      esik: olcum.compacts_at_tokens,
      parcalar: olcum.parts,
      listeler: olcum.lists ?? onceki?.dokum?.listeler ?? null,
    },
  };
}

/** The end of a turn tells the total alone; what filled the context stays until it is asked. */
export function turdan(kullanim: ContextUsage | null, onceki: Baglam | null): Baglam | null {
  return kullanim ? { ...onceki, ...kullanimdan(kullanim) } : onceki;
}
