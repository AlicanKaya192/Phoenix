import { useContext } from "react";
import { DilBaglami } from "../dil/dil";
import { gunFarki } from "../durum/oturumlar";
import { useUygulamaMetinleri } from "./metinler";

/** Writes a moment the way a list shows it: the hour today and yesterday, the day before that. */
export function useTarihMetni(simdi: Date): (ms: number) => string {
  const m = useUygulamaMetinleri();
  const dil = useContext(DilBaglami);
  return (ms) => {
    const an = new Date(ms);
    const fark = gunFarki(an, simdi);
    if (fark <= 1) {
      const saat = new Intl.DateTimeFormat(dil, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(an);
      return fark <= 0 ? m.bugunSaat(saat) : m.dunSaat(saat);
    }
    return new Intl.DateTimeFormat(dil, { day: "numeric", month: "short" }).format(an);
  };
}
