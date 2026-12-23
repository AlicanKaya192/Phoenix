import { useContext, useMemo } from "react";
import { DilBaglami } from "../dil/dil";

/** A moment to the second: a list may change several times in a minute. */
export function useSaniyeliSaat(): (ms: number) => string {
  const dil = useContext(DilBaglami);
  return useMemo(() => {
    const saat = new Intl.DateTimeFormat(dil, { timeStyle: "medium", hourCycle: "h23" });
    return (ms) => saat.format(ms);
  }, [dil]);
}
