import { useCallback, useEffect, useRef, useState } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { AgentModel } from "../protokol/uretilen/AgentModel";

/** What is known of an agent's models. */
export type ModelListesi =
  | { durum: "yukleniyor" }
  | { durum: "alinamadi" }
  | {
      durum: "hazir";
      modeller: AgentModel[];
      /** The list stays in use while a new one is asked for, and when none comes. */
      yenileme?: "suruyor" | "olmadi";
    };

// Lists kept under the name before did not know which model is the newest.
const KAYIT_ANAHTARI = "phoenix.modeller.2";
const SAAT_MS = 3_600_000;
/** A list that is looked at is asked for again when it is older than this. */
export const TAZE_MS = SAAT_MS;
/** One older than this, or not there at all, is asked for before anybody looks. */
export const ONDEN_MS = 24 * SAAT_MS;

interface KayitliListe {
  anMs: number;
  modeller: AgentModel[];
}

export function modelMi(deger: unknown): deger is AgentModel {
  if (typeof deger !== "object" || deger === null) {
    return false;
  }
  const { id, name, description, is_default, efforts } = deger as Partial<AgentModel>;
  return (
    [id, name, description].every((alan) => typeof alan === "string") &&
    typeof is_default === "boolean" &&
    (efforts === undefined ||
      (Array.isArray(efforts) && efforts.every((duzey) => typeof duzey === "string")))
  );
}

function kayitMi(deger: unknown): deger is KayitliListe {
  if (typeof deger !== "object" || deger === null) {
    return false;
  }
  const { anMs, modeller } = deger as Partial<KayitliListe>;
  return typeof anMs === "number" && Array.isArray(modeller) && modeller.every(modelMi);
}

/** The lists of the last time; one that cannot be read is asked for again. */
export function kayitliListeler(
  depo: Pick<Storage, "getItem"> = localStorage,
): Map<AjanTuru, KayitliListe> {
  try {
    const kayit: unknown = JSON.parse(depo.getItem(KAYIT_ANAHTARI) ?? "{}");
    const girdiler = Object.entries(kayit ?? {}).filter(([, liste]) => kayitMi(liste));
    return new Map(girdiler as [AjanTuru, KayitliListe][]);
  } catch {
    // Storage can be turned off or hold something else.
    return new Map();
  }
}

function listeyiKaydet(ajan: AjanTuru, liste: KayitliListe): void {
  try {
    // Read again: another window may have kept another agent's meanwhile.
    const kayitlar = kayitliListeler().set(ajan, liste);
    localStorage.setItem(KAYIT_ANAHTARI, JSON.stringify(Object.fromEntries(kayitlar)));
  } catch {
    // Without storage the list lasts until the window closes.
  }
}

export interface ModelListeleri {
  listeler: ReadonlyMap<AjanTuru, ModelListesi>;
  /** The agent's list is on the screen: it is asked for when there is none, or an old one. */
  bak: (ajan: AjanTuru) => void;
  /** Asks the agent's CLI again. */
  yenile: (ajan: AjanTuru) => Promise<void>;
}

/**
 * The models each agent's CLI offers. Asking starts the CLI, which takes a
 * second or more, so the last list is kept and shown at once; a new one
 * replaces it when it comes.
 *
 * `onden` are the agents whose lists are wanted before anybody looks.
 */
export function useModelListeleri(
  cekirdek: Pick<Istemci, "istek">,
  onden: readonly AjanTuru[] = [],
): ModelListeleri {
  const [listeler, setListeler] = useState<ReadonlyMap<AjanTuru, ModelListesi>>(
    () =>
      new Map(
        [...kayitliListeler()].map(([ajan, { modeller }]) => [ajan, { durum: "hazir", modeller }]),
      ),
  );
  // When each list was last asked for, whatever came of it.
  const sorulan = useRef<Map<AjanTuru, number>>(null);
  sorulan.current ??= new Map([...kayitliListeler()].map(([ajan, { anMs }]) => [ajan, anMs]));
  const yolda = useRef(new Set<AjanTuru>());

  const yenile = useCallback(
    async (ajan: AjanTuru) => {
      if (yolda.current.has(ajan)) {
        return;
      }
      const yaz = (yeni: (eski: ModelListesi | undefined) => ModelListesi) =>
        setListeler((onceki) => new Map(onceki).set(ajan, yeni(onceki.get(ajan))));
      yolda.current.add(ajan);
      sorulan.current?.set(ajan, Date.now());
      yaz((eski) =>
        eski?.durum === "hazir" ? { ...eski, yenileme: "suruyor" } : { durum: "yukleniyor" },
      );
      try {
        const cevap = await cekirdek.istek({ method: "list_models", params: { agent: ajan } });
        if (cevap.type === "models") {
          const modeller = cevap.models;
          yaz(() => ({ durum: "hazir", modeller }));
          listeyiKaydet(ajan, { anMs: Date.now(), modeller });
        }
      } catch (hata) {
        yaz((eski) =>
          eski?.durum === "hazir" ? { ...eski, yenileme: "olmadi" } : { durum: "alinamadi" },
        );
        if (!(hata instanceof IstekHatasi)) {
          throw hata;
        }
      } finally {
        yolda.current.delete(ajan);
      }
    },
    [cekirdek],
  );

  const eskiMi = useCallback((ajan: AjanTuru, sinirMs: number) => {
    const an = sorulan.current?.get(ajan);
    // A clock set back would otherwise keep a list for good.
    return an === undefined || Math.abs(Date.now() - an) > sinirMs;
  }, []);

  const bak = useCallback(
    (ajan: AjanTuru) => {
      if (eskiMi(ajan, TAZE_MS)) {
        void yenile(ajan);
      }
    },
    [eskiMi, yenile],
  );

  // One CLI after the other: starting them all at once is felt.
  const siradakiler = onden.join(" ");
  useEffect(() => {
    let gecerli = true;
    const sor = async () => {
      for (const ajan of siradakiler.split(" ").filter(Boolean) as AjanTuru[]) {
        if (gecerli && eskiMi(ajan, ONDEN_MS)) {
          await yenile(ajan);
        }
      }
    };
    void sor();
    return () => {
      gecerli = false;
    };
  }, [siradakiler, eskiMi, yenile]);

  return { listeler, bak, yenile };
}
