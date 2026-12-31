import { useCallback, useEffect, useMemo, useState } from "react";
import { AJAN_ADLARI, type AjanTuru, aracAlirMi } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { yeniSurumMu } from "./enYeni";
import type { ModelListesi } from "./modelListeleri";
import type { SecilenModel } from "./sonSecim";

const KAYIT_ANAHTARI = "phoenix.bilinenModeller";

/** By agent: the name of the model its new chats started with when the user last knew. */
type Bilinenler = ReadonlyMap<AjanTuru, string>;

/** Its new chats start with another model than before, and nobody picked it. */
export interface ModelHaberi {
  ajan: AjanTuru;
  eski: string;
  yeni: string;
  /** A newer version of the same model; else the agent's own choice is another one now. */
  yeniSurum: boolean;
}

function kayitliBilinenler(): Bilinenler {
  try {
    const kayit: unknown = JSON.parse(localStorage.getItem(KAYIT_ANAHTARI) ?? "{}");
    return new Map(
      Object.entries(kayit ?? {}).filter(
        (girdi): girdi is [AjanTuru, string] =>
          Object.hasOwn(AJAN_ADLARI, girdi[0]) && typeof girdi[1] === "string",
      ),
    );
  } catch {
    // Storage can be turned off or hold something else.
    return new Map();
  }
}

function bilinenleriKaydet(bilinenler: Bilinenler): void {
  try {
    localStorage.setItem(KAYIT_ANAHTARI, JSON.stringify(Object.fromEntries(bilinenler)));
  } catch {
    // Without storage it is known until the window closes.
  }
}

/** What a model of a list is called where nothing of the list is seen. */
export function gorunenAd({ name, description }: AgentModel): string {
  // Claude calls it "Default" and tells the model first in its description.
  const [aciklanan] = description.split(" · ");
  return /\d/.test(name) || !aciklanan || !/\d/.test(aciklanan) ? name : aciklanan;
}

/** The name of the model a new chat starts with; `null` while that is not known. */
export function baslayanAd(
  secilen: SecilenModel | null | undefined,
  liste: ModelListesi | undefined,
): string | null {
  if (secilen) {
    return secilen.name;
  }
  const kendi: AgentModel | undefined =
    liste?.durum === "hazir" ? liste.modeller.find((model) => model.is_default) : undefined;
  return kendi ? gorunenAd(kendi) : null;
}

/** The user picked it themself, so it is no news. Every window keeps to it. */
export function elleSecildi(
  ajan: AjanTuru,
  model: SecilenModel | null,
  liste: ModelListesi | undefined,
): Bilinenler {
  const ad = baslayanAd(model, liste);
  const bilinenler = new Map(kayitliBilinenler());
  if (ad !== null) {
    bilinenler.set(ajan, ad);
    bilinenleriKaydet(bilinenler);
  }
  return bilinenler;
}

export interface YeniModeller {
  haberler: ModelHaberi[];
  /** The user has read it. */
  goruldu: (ajan: AjanTuru) => void;
  /** The user picked it in this window. */
  secildi: (ajan: AjanTuru, model: SecilenModel | null) => void;
}

/** Tells when an agent's new chats start with a newer model than the user knows of. */
export function useYeniModeller(
  secilenler: ReadonlyMap<AjanTuru, SecilenModel>,
  listeler: ReadonlyMap<AjanTuru, ModelListesi>,
): YeniModeller {
  const [bilinenler, setBilinenler] = useState<Bilinenler>(kayitliBilinenler);

  const { haberler, sessizce } = useMemo(() => {
    const haberler: ModelHaberi[] = [];
    // What is written down without a word: the first model, and one that is only another.
    const sessizce = new Map<AjanTuru, string>();
    for (const ajan of new Set([...secilenler.keys(), ...listeler.keys()])) {
      const secilen = secilenler.get(ajan);
      const yeni = aracAlirMi(ajan) ? baslayanAd(secilen, listeler.get(ajan)) : null;
      const eski = bilinenler.get(ajan);
      if (yeni === null || yeni === eski) {
        continue;
      }
      const yeniSurum = eski !== undefined && yeniSurumMu(eski, yeni);
      if (eski !== undefined && (yeniSurum || !secilen)) {
        haberler.push({ ajan, eski, yeni, yeniSurum });
      } else {
        sessizce.set(ajan, yeni);
      }
    }
    return { haberler, sessizce };
  }, [secilenler, listeler, bilinenler]);

  const yaz = useCallback((yeniler: Bilinenler) => {
    setBilinenler((onceki) => new Map([...onceki, ...yeniler]));
    bilinenleriKaydet(new Map([...kayitliBilinenler(), ...yeniler]));
  }, []);

  // The island picks too, and writes down what it picked.
  useEffect(() => {
    const dinle = (olay: StorageEvent) => {
      if (olay.key === KAYIT_ANAHTARI) {
        setBilinenler(kayitliBilinenler());
      }
    };
    window.addEventListener("storage", dinle);
    return () => window.removeEventListener("storage", dinle);
  }, []);

  useEffect(() => {
    if (sessizce.size > 0) {
      yaz(sessizce);
    }
  }, [sessizce, yaz]);

  const goruldu = (ajan: AjanTuru) => {
    const haber = haberler.find((aday) => aday.ajan === ajan);
    if (haber) {
      yaz(new Map([[ajan, haber.yeni]]));
    }
  };

  const secildi = (ajan: AjanTuru, model: SecilenModel | null) => {
    const yeniler = elleSecildi(ajan, model, listeler.get(ajan));
    setBilinenler((onceki) => new Map([...onceki, ...yeniler]));
  };

  return { haberler, goruldu, secildi };
}
