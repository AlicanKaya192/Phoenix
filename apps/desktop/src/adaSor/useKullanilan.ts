import { useCallback, useEffect, useMemo, useState } from "react";
import { kayitliListeler, type ModelListesi } from "../ajanSecimi/modelListeleri";
import { gorunenAd } from "../ajanSecimi/yeniModel";
import { sohbetDurumu } from "../durum/sohbet";
import type { OturumOlaylari } from "../oda/odaDurumu";
import type { AjanTuru } from "../ortak/ajanlar";
import { modelAdi } from "../ortak/modelAdi";
import type { Istemci } from "../protokol/istemci";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { Event } from "../protokol/uretilen/Event";
import type { AjanModelleri } from "../sesli/modelEmri";
import type { SorulanOturum } from "./useAdaSor";

/** With what the user speaks. */
export interface Kullanilan {
  ajan: AjanTuru;
  /** `null` while nobody knows what the agent picks. */
  ad: string | null;
  /** `null` where it is left to the agent. */
  caba: string | null;
  /** The one that was picked, as its list has it. */
  model: AgentModel | null;
}

const MODELDEN = new Set<Event["type"]>([
  "session_started",
  "model_chosen",
  "agent_changed",
  "model_changed",
  "effort_chosen",
  "model_routed",
]);
const modelden = (olaylar: readonly Event[]) => olaylar.filter(({ type }) => MODELDEN.has(type));

interface KullanilanGirdisi {
  cekirdek: Pick<Istemci, "istek">;
  /** Where the next thing said goes; `null` begins a chat. */
  sohbet: SorulanOturum | null;
  olaylar: OturumOlaylari;
  secim: { ajan: AjanTuru; model: AgentModel | null; caba: string | null };
  listeler: ReadonlyMap<AjanTuru, ModelListesi>;
}

/** The model a chat goes on with, or a new one begins with. */
export function useKullanilan({ cekirdek, sohbet, olaylar, secim, listeler }: KullanilanGirdisi) {
  const oku = (): AjanModelleri =>
    new Map([...kayitliListeler()].map(([ajan, liste]) => [ajan, liste.modeller]));
  const [modeller, setModeller] = useState(oku);
  // biome-ignore lint/correctness/useExhaustiveDependencies: a list that came is kept, and read from there
  useEffect(() => {
    // The main window asks for them more often.
    const yenile = () => setModeller(oku());
    yenile();
    window.addEventListener("storage", yenile);
    return () => window.removeEventListener("storage", yenile);
  }, [listeler]);

  /** What happened before Phoenix was started; the island hears only of what runs. */
  const [once, setOnce] = useState<{ kimlik: string; olaylar: readonly Event[] } | null>(null);
  const kimlik = sohbet?.kimlik ?? null;
  const surer = sohbet?.surdurulen === true;
  useEffect(() => {
    if (kimlik === null || !surer) {
      return;
    }
    let gecerli = true;
    cekirdek
      .istek({ method: "replay_events", params: { session_id: kimlik, after_seq: 0 } })
      .then((cevap) => {
        if (gecerli && cevap.type === "events") {
          setOnce({ kimlik, olaylar: modelden(cevap.events) });
        }
      })
      .catch((hata: unknown) => {
        console.error("phoenix: the island could not ask for the model of the chat", hata);
      });
    return () => {
      gecerli = false;
    };
  }, [cekirdek, kimlik, surer]);

  const modeli = useCallback(
    ({ ajan, model, caba }: KullanilanGirdisi["secim"]): Kullanilan => {
      const kendi = model ?? modeller.get(ajan)?.find(({ is_default }) => is_default);
      return { ajan, ad: kendi ? gorunenAd(kendi) : null, caba, model };
    },
    [modeller],
  );

  const gelenler = kimlik === null ? undefined : olaylar.get(kimlik);
  const eskiler = once?.kimlik === kimlik ? once?.olaylar : undefined;
  const sohbetin = useMemo(() => {
    const sonuncu = eskiler?.at(-1)?.seq ?? 0;
    const hepsi = [
      ...(eskiler ?? []),
      ...modelden(gelenler ?? []).filter(({ seq }) => eskiler === undefined || seq > sonuncu),
    ];
    return hepsi.length > 0 ? hepsi : null;
  }, [eskiler, gelenler]);

  const kimin = sohbet?.ajan ?? null;
  const { ajan: secilenAjan, model: secilenModel, caba: secilenCaba } = secim;
  const kullanilan = useMemo((): Kullanilan => {
    if (kimin === null || !sohbetin) {
      const secilen = { ajan: secilenAjan, model: secilenModel, caba: secilenCaba };
      return kimin !== null && kimin !== secilenAjan
        ? { ajan: kimin, ad: null, caba: null, model: null }
        : modeli(secilen);
    }
    const durum = sohbetDurumu(sohbetin, kimin);
    // Another one may have gone on with it since the island last looked.
    const { ajan } = durum;
    const model = modeller.get(ajan)?.find(({ id }) => id === durum.secilenModel) ?? null;
    const kendisi = modeli({ ajan, model, caba: durum.caba });
    // What the agent said it runs on is truer than what its list has for it.
    return durum.model && durum.model !== model?.id
      ? { ...kendisi, ad: modelAdi(durum.model) }
      : kendisi;
  }, [kimin, sohbetin, modeller, modeli, secilenAjan, secilenModel, secilenCaba]);

  return { kullanilan, modeller, modeli };
}
