import { useCallback, useContext, useEffect, useState } from "react";
import { useModelListeleri } from "../ajanSecimi/modelListeleri";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { neden } from "../ayarlar/neden";
import type { AjanTuru } from "../ortak/ajanlar";
import { PolitikaBaglami } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import type { RoutingRule } from "../protokol/uretilen/RoutingRule";
import type { RoutingSettings } from "../protokol/uretilen/RoutingSettings";
import type { RoutingTrial } from "../protokol/uretilen/RoutingTrial";
import { KuralPenceresi, VarsayilanPenceresi } from "./KuralPenceresi";
import { type Bilinenler, kuraliTasi } from "./kural";
import { YonlendirmeGruplari } from "./YonlendirmeGruplari";

interface CanliYonlendirmeProps {
  cekirdek: Pick<Istemci, "istek">;
  raporlar: readonly AgentReport[] | null;
  yerel: LocalModels | null;
}

type AcikPencere = { tur: "kural"; kural: RoutingRule | null } | { tur: "varsayilan" };

/**
 * The routing rules as the core holds them: every change goes there at once,
 * and what it holds afterwards is drawn, never the change itself.
 */
export function CanliYonlendirme({ cekirdek, raporlar, yerel }: CanliYonlendirmeProps) {
  const a = useAyarMetinleri();
  const politika = useContext(PolitikaBaglami);
  const [ayar, setAyar] = useState<RoutingSettings | null>(null);
  const { listeler, bak } = useModelListeleri(cekirdek);
  const [pencere, setPencere] = useState<AcikPencere | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [hata, setHata] = useState<{ baslik: string; neden: string } | null>(null);
  const [deneme, setDeneme] = useState({ metin: "", plan: false });
  const [sonuc, setSonuc] = useState<RoutingTrial | null>(null);

  const oku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_routing" });
    if (cevap.type === "routing") {
      setAyar(cevap.settings);
    }
  }, [cekirdek]);
  useEffect(() => {
    oku().catch((sorun: unknown) => setHata({ baslik: a.okunamadi, neden: neden(sorun) }));
  }, [oku, a.okunamadi]);

  // A row says when its model is gone. Listing them starts a CLI, so it is
  // done only where the rules are in use.
  const adlananlar = ayar?.on
    ? [...ayar.rules.map((kural) => kural.to), ayar.fallback]
        .filter((hedef) => hedef.model !== null && hedef.agent !== "local")
        .map((hedef) => hedef.agent)
    : [];
  const sorulacaklar = [...new Set(adlananlar)].join(" ");
  useEffect(() => {
    for (const ajan of sorulacaklar.split(" ").filter(Boolean)) {
      bak(ajan as AjanTuru);
    }
  }, [sorulacaklar, bak]);

  // The same function of the core that picks for a real message, by the rules as saved.
  useEffect(() => {
    if (deneme.metin.trim() === "" || ayar === null) {
      setSonuc(null);
      return;
    }
    let gecerli = true;
    cekirdek
      .istek({
        method: "try_routing",
        params: { text: deneme.metin, plan_first: deneme.plan },
      })
      .then(
        (cevap) => {
          if (gecerli && cevap.type === "routing_trial") {
            setSonuc(cevap.trial);
          }
        },
        (sorun: unknown) => {
          console.error("phoenix: the rules could not be tried", sorun);
        },
      );
    return () => {
      gecerli = false;
    };
  }, [cekirdek, deneme, ayar]);

  if (ayar === null) {
    return hata && <KayitHatasi {...hata} />;
  }

  const kaydet = async (yeni: RoutingSettings) => {
    setBekliyor(true);
    setHata(null);
    try {
      await cekirdek.istek({ method: "set_routing", params: { settings: yeni } });
      await oku();
      setPencere(null);
    } catch (sorun) {
      setHata({ baslik: a.kaydedilemedi, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };
  const kurallariKaydet = (rules: readonly RoutingRule[]) =>
    void kaydet({ ...ayar, rules: [...rules] });
  const pencereAc = (yeni: AcikPencere | null) => {
    setHata(null);
    setPencere(yeni);
  };

  const bilinenler: Bilinenler = { raporlar, yerel, listeler, politika };
  const ortak = {
    bilinenler,
    onListele: bak,
    sorun: hata?.neden ?? null,
    suruyor: bekliyor,
    onKapat: () => pencereAc(null),
  };
  return (
    <>
      <YonlendirmeGruplari
        ayar={ayar}
        bilinenler={bilinenler}
        onAcik={(on) => void kaydet({ ...ayar, on })}
        onEklerle={(eklerle) => void kaydet({ ...ayar, whole_words: !eklerle })}
        onSorulsun={(sorulsun) => void kaydet({ ...ayar, goes_up_unasked: !sorulsun })}
        onEkle={() => pencereAc({ tur: "kural", kural: null })}
        onDuzenle={(kural) => pencereAc({ tur: "kural", kural })}
        onTasi={(kural, yon) => kurallariKaydet(kuraliTasi(ayar.rules, kural.id, yon))}
        onKaldir={(kural) => kurallariKaydet(ayar.rules.filter(({ id }) => id !== kural.id))}
        onVarsayilan={() => pencereAc({ tur: "varsayilan" })}
        bekliyor={bekliyor}
        hata={hata && !pencere && <KayitHatasi {...hata} />}
        deneme={{ ...deneme, sonuc }}
        onDeneme={setDeneme}
      />
      {pencere?.tur === "kural" && (
        <KuralPenceresi
          {...ortak}
          kural={pencere.kural}
          varsayilan={ayar.fallback}
          onKaydet={(yazilan) => {
            const eski = pencere.kural;
            kurallariKaydet(
              eski
                ? ayar.rules.map((kural) =>
                    kural.id === eski.id ? { id: eski.id, ...yazilan } : kural,
                  )
                : [...ayar.rules, { id: crypto.randomUUID(), ...yazilan }],
            );
          }}
        />
      )}
      {pencere?.tur === "varsayilan" && (
        <VarsayilanPenceresi
          {...ortak}
          hedef={ayar.fallback}
          onKaydet={(fallback) => void kaydet({ ...ayar, fallback })}
        />
      )}
    </>
  );
}
