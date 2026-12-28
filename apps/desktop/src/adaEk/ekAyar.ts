import { useEffect, useState } from "react";

/** What the island shows beside the agents; all of it off until the user turns it on. */
export interface EkAyar {
  /** The last things the user copied. */
  pano: boolean;
  yapilacaklar: boolean;
  bildirimler: boolean;
  /** The programs whose notifications are shown, by name. */
  programlar: readonly string[];
  /** Only the program and how many there are, not what they say. */
  metniGizle: boolean;
}

export const VARSAYILAN_EK: EkAyar = {
  pano: false,
  yapilacaklar: false,
  bildirimler: false,
  programlar: [],
  metniGizle: true,
};

export const EK_KAYDI = "phoenix.adaEkleri";

type Ham = Partial<Record<keyof EkAyar, unknown>> | null;

/** The saved choice; a part that is missing or makes no sense is the default. */
export function kayitliEk(depo: Pick<Storage, "getItem"> = localStorage): EkAyar {
  const v = VARSAYILAN_EK;
  try {
    const ham: Ham = JSON.parse(depo.getItem(EK_KAYDI) ?? "null");
    const mantiksal = (ad: keyof EkAyar, yoksa: boolean) => {
      const deger = ham?.[ad];
      return typeof deger === "boolean" ? deger : yoksa;
    };
    const programlar = Array.isArray(ham?.programlar) ? ham.programlar : [];
    return {
      pano: mantiksal("pano", v.pano),
      yapilacaklar: mantiksal("yapilacaklar", v.yapilacaklar),
      bildirimler: mantiksal("bildirimler", v.bildirimler),
      programlar: programlar.filter((ad): ad is string => typeof ad === "string"),
      metniGizle: mantiksal("metniGizle", v.metniGizle),
    };
  } catch {
    // Storage can be turned off or hold something else.
    return v;
  }
}

export function ekiKaydet(ayar: EkAyar, depo: Pick<Storage, "setItem"> = localStorage): void {
  try {
    depo.setItem(EK_KAYDI, JSON.stringify(ayar));
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

/** The choice, read again whenever the other window saves one. */
export function useKayitliEk(): [EkAyar, (degisen: Partial<EkAyar>) => void] {
  const [ayar, setAyar] = useState(kayitliEk);
  useEffect(() => {
    const yenile = (olay: StorageEvent) => {
      if (olay.key === EK_KAYDI || olay.key === null) {
        setAyar(kayitliEk());
      }
    };
    window.addEventListener("storage", yenile);
    return () => window.removeEventListener("storage", yenile);
  }, []);
  const degistir = (degisen: Partial<EkAyar>) => {
    const yeni = { ...ayar, ...degisen };
    setAyar(yeni);
    ekiKaydet(yeni);
  };
  return [ayar, degistir];
}
