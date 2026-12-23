import { useEffect, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { Delivery } from "../protokol/uretilen/Delivery";
import type { RoutingHeld } from "../protokol/uretilen/RoutingHeld";

/** A message the core did not take because of a rule; the text is still in its draft. */
export interface Tutulan {
  neden: RoutingHeld;
  metin: string;
  gonderim: Delivery;
}

interface Tutulanlar {
  /** What keeps the draft from being sent, while its text is the one that was held. */
  bul: (anahtar: string, metin: string) => Tutulan | null;
  tut: (anahtar: string, tutulan: Tutulan) => void;
  birak: (anahtar: string) => void;
}

/** By draft. A text that was edited since is another message, and no card is about it. */
export function useTutulanlar(): Tutulanlar {
  const [tutulanlar, setTutulanlar] = useState<ReadonlyMap<string, Tutulan>>(new Map());
  return {
    bul: (anahtar, metin) => {
      const tutulan = tutulanlar.get(anahtar);
      return tutulan?.metin === metin ? tutulan : null;
    },
    tut: (anahtar, tutulan) => setTutulanlar((onceki) => new Map(onceki).set(anahtar, tutulan)),
    birak: (anahtar) =>
      setTutulanlar((onceki) => {
        const sonraki = new Map(onceki);
        sonraki.delete(anahtar);
        return sonraki;
      }),
  };
}

/** Whether the rules pick models now; asked again each time `sor` turns true. */
export function useKurallarAcik(cekirdek: Pick<Istemci, "istek">, sor: boolean): boolean {
  const [acik, setAcik] = useState(false);
  useEffect(() => {
    if (!sor) {
      return;
    }
    cekirdek.istek({ method: "get_routing" }).then(
      (cevap) => setAcik(cevap.type === "routing" && cevap.settings.on),
      (hata: unknown) => {
        console.error("phoenix: the routing rules could not be read", hata);
      },
    );
  }, [cekirdek, sor]);
  return acik;
}
