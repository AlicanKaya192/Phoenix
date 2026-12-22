import { useEffect, useRef, useState } from "react";
import type { AjanHali, OdaAjani } from "../odaDurumu";
import { ajanAdi } from "../parcalar";
import { useHaritaMetinleri } from "./metinler";

/** What is worth interrupting for: the user is needed, an agent may be stuck, work is done. */
const DUYURULAN: ReadonlySet<AjanHali> = new Set(["izin", "sessiz", "bosta"]);

/**
 * The state changes a screen reader is told about. The start of work is left out,
 * and so is suspending: the room's own band says that everything stopped.
 */
export function useDuyuru(ajanlar: readonly OdaAjani[]): string {
  const m = useHaritaMetinleri();
  const oncekiler = useRef<ReadonlyMap<string, AjanHali> | null>(null);
  const [duyuru, setDuyuru] = useState("");
  useEffect(() => {
    const onceki = oncekiler.current;
    oncekiler.current = new Map(ajanlar.map((ajan) => [ajan.kimlik, ajan.durum]));
    const degisenler = ajanlar.filter((ajan) => {
      const eski = onceki?.get(ajan.kimlik);
      return eski !== undefined && eski !== ajan.durum;
    });
    if (degisenler.length > 0) {
      // An empty text lets the same sentence be said again later.
      setDuyuru(
        degisenler
          .filter((ajan) => DUYURULAN.has(ajan.durum))
          .map((ajan) => `${ajanAdi(ajan.ajan, ajan.ad)}: ${m.haller[ajan.durum]}.`)
          .join(" "),
      );
    }
  }, [ajanlar, m]);
  return duyuru;
}
