import { useCallback, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { LocalModels } from "../protokol/uretilen/LocalModels";

/** What the window knows of the models on this computer, and how to change it. */
export interface YerelDurum {
  /** `null` until the core has answered. */
  yerel: LocalModels | null;
  araniyor: boolean;
  /** Asks the core to look; while the search is off, it looks nowhere. */
  tara: () => Promise<void>;
  /** Turns the search on or off, then shows what the core holds. */
  aramayiAyarla: (acik: boolean) => Promise<void>;
  modeliAyarla: (kimlik: string, acik: boolean) => Promise<void>;
}

export function useYerelModeller(cekirdek: Pick<Istemci, "istek">): YerelDurum {
  const [yerel, setYerel] = useState<LocalModels | null>(null);
  const [araniyor, setAraniyor] = useState(false);

  const tara = useCallback(async () => {
    setAraniyor(true);
    try {
      const cevap = await cekirdek.istek({ method: "find_local_models" });
      if (cevap.type === "local_models") {
        setYerel(cevap.local);
      }
    } finally {
      setAraniyor(false);
    }
  }, [cekirdek]);

  const aramayiAyarla = useCallback(
    async (acik: boolean) => {
      await cekirdek.istek({ method: "set_local_model_finding", params: { find: acik } });
      await tara();
    },
    [cekirdek, tara],
  );

  const modeliAyarla = useCallback(
    async (kimlik: string, acik: boolean) => {
      await cekirdek.istek({
        method: "set_local_model_enabled",
        params: { id: kimlik, enabled: acik },
      });
      await tara();
    },
    [cekirdek, tara],
  );

  return { yerel, araniyor, tara, aramayiAyarla, modeliAyarla };
}
