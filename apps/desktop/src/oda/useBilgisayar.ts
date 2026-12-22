import { useEffect, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { AmountUsed } from "../protokol/uretilen/AmountUsed";
import type { ComputerUsage } from "../protokol/uretilen/ComputerUsage";

const OLCUM_ARASI_MS = 1_000;
/** The graphs show the last sixty seconds. */
const GECMIS_BOYU = 61;

/** The measurements of the last minute, the latest last. */
export type Olcumler = readonly ComputerUsage[];

/** Measures while the control room is open and the window can be seen. */
export function useBilgisayar(cekirdek: Pick<Istemci, "istek">, klasor: string | null): Olcumler {
  const [olcumler, setOlcumler] = useState<Olcumler>([]);

  useEffect(() => {
    let acik = true;
    let zamanlayici: ReturnType<typeof setTimeout>;
    const olc = async () => {
      if (!document.hidden) {
        try {
          const cevap = await cekirdek.istek({
            method: "computer_usage",
            params: { folder: klasor },
          });
          if (acik && cevap.type === "computer_usage") {
            setOlcumler((onceki) => [...onceki, cevap.usage].slice(-GECMIS_BOYU));
          }
        } catch {
          // The next measurement may work; until then the last one stays.
        }
      }
      if (acik) {
        zamanlayici = setTimeout(olc, OLCUM_ARASI_MS);
      }
    };
    void olc();
    return () => {
      acik = false;
      clearTimeout(zamanlayici);
    };
  }, [cekirdek, klasor]);

  return olcumler;
}

export type OlcuTuru = "islemci" | "bellek" | "disk" | "gpu";

/** One line of the computer's card; `null` where the system does not tell. */
export interface Olcu {
  tur: OlcuTuru;
  yuzde: number | null;
  miktar: AmountUsed | null;
  /** The graphics card's name. */
  ad: string | null;
  gecmis: number[];
}

function doluluk(miktar: AmountUsed | null): number | null {
  return miktar && miktar.total_bytes > 0 ? (miktar.used_bytes / miktar.total_bytes) * 100 : null;
}

/** The card that worked hardest in the last minute: laptops have a second, idle one. */
function gosterilenKart(olcumler: Olcumler): string | null {
  const enCok = new Map<string, number>();
  for (const { name, percent } of olcumler.flatMap((olcum) => olcum.gpus)) {
    enCok.set(name, Math.max(enCok.get(name) ?? 0, percent ?? 0));
  }
  const sirali = [...enCok].sort(([, a], [, b]) => b - a);
  return sirali[0]?.[0] ?? null;
}

/** What the last minute's measurements say, leaving out what is never known. */
export function olculer(olcumler: Olcumler): Olcu[] {
  const kart = gosterilenKart(olcumler);
  const oku: Record<OlcuTuru, (olcum: ComputerUsage) => number | null> = {
    islemci: (olcum) => olcum.cpu_percent,
    bellek: (olcum) => doluluk(olcum.memory),
    disk: (olcum) => doluluk(olcum.disk),
    gpu: (olcum) => olcum.gpus.find((gpu) => gpu.name === kart)?.percent ?? null,
  };
  const son = olcumler.at(-1);
  return (["islemci", "bellek", "disk", "gpu"] as const)
    .map((tur) => ({
      tur,
      yuzde: son ? oku[tur](son) : null,
      miktar: (tur === "bellek" ? son?.memory : tur === "disk" ? son?.disk : null) ?? null,
      ad: tur === "gpu" ? kart : null,
      gecmis: olcumler.map(oku[tur]).filter((deger) => deger !== null),
    }))
    .filter((olcu) => olcu.gecmis.length > 0);
}
