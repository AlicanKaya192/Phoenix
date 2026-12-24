import { useEffect, useState } from "react";
import { useModelListeleri } from "../ajanSecimi/modelListeleri";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { Secim } from "../ayarlar/parcalar";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import type { Istemci } from "../protokol/istemci";
import type { AskedModel } from "../protokol/uretilen/AskedModel";
import { useYerelModeller } from "../yerel/useYerelModeller";
import { useSorulanModelMetinleri } from "./metinler";
import { yerelAd } from "./sorulanModel";
import "./sorulanModel.css";

/** Everybody who can be asked without any tool. */
const SAGLAYICILAR = ["claude", "codex", "gemini", "local"] as const satisfies AjanTuru[];
/** The option that stands there until a model is chosen. */
const HICBIRI = "";

interface SorulanModelSecimiProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What is chosen, said to a screen reader. */
  etiket: string;
  secili: AskedModel | null;
  onSec: (model: AskedModel) => void;
  bekliyor?: boolean;
}

/** Whom Phoenix asks: first the provider, then one of the models it offers now. */
export function SorulanModelSecimi({
  cekirdek,
  etiket,
  secili,
  onSec,
  bekliyor = false,
}: SorulanModelSecimiProps) {
  const m = useSorulanModelMetinleri();
  // Whose models are looked at; nothing changes until one of them is chosen.
  const [bakilan, setBakilan] = useState<AjanTuru | null>(null);
  const saglayici = bakilan ?? secili?.agent ?? null;
  const { listeler, bak, yenile } = useModelListeleri(cekirdek);
  const { yerel, araniyor, tara } = useYerelModeller(cekirdek);

  useEffect(() => {
    if (saglayici === "local") {
      // An answer that does not come leaves the list empty, which is said.
      tara().catch(() => undefined);
    } else if (saglayici) {
      bak(saglayici);
    }
  }, [saglayici, bak, tara]);

  const liste = saglayici ? listeler.get(saglayici) : undefined;
  const modeller =
    saglayici === "local"
      ? (yerel?.models ?? [])
          .filter(({ enabled }) => enabled)
          .map(({ id }) => ({ deger: id, ad: yerelAd(id) }))
      : (liste?.durum === "hazir" ? liste.modeller : []).map(({ id, name }) => ({
          deger: id,
          ad: name,
        }));
  const model = secili && secili.agent === saglayici ? secili.model : HICBIRI;
  // Chosen before the list came, or not offered any more.
  if (model !== HICBIRI && !modeller.some(({ deger }) => deger === model)) {
    modeller.unshift({ deger: model, ad: yerelAd(model) });
  }
  const yukleniyor =
    saglayici === "local"
      ? araniyor && yerel === null
      : liste === undefined || liste.durum === "yukleniyor";

  const durum = () => {
    if (yukleniyor) {
      return <span className="sm-durum">{m.yukleniyor}</span>;
    }
    if (saglayici === "local") {
      return <span className="sm-durum">{`${m.yerelYok} ${m.yerelKapali}`}</span>;
    }
    return (
      <span className="sm-durum">
        {m.alinamadi}{" "}
        <button type="button" className="btn2" onClick={() => saglayici && void yenile(saglayici)}>
          {m.yenidenDene}
        </button>
      </span>
    );
  };

  return (
    <div className="sm-secim">
      <Secim<AjanTuru | typeof HICBIRI>
        etiket={etiket}
        secenekler={SAGLAYICILAR.map((ajan) => ({
          deger: ajan,
          ad: ajan === "local" ? m.yerel : AJAN_ADLARI[ajan].ad,
        }))}
        secili={saglayici ?? HICBIRI}
        bekliyor={bekliyor}
        onSec={(ajan) => ajan !== HICBIRI && setBakilan(ajan)}
      />
      {saglayici &&
        (modeller.length === 0 ? (
          durum()
        ) : (
          <AcilirSecim
            etiket={etiket}
            secenekler={
              model === HICBIRI ? [{ deger: HICBIRI, ad: m.modelSec }, ...modeller] : modeller
            }
            secili={model}
            onSec={(secilen) => {
              if (secilen !== HICBIRI && secilen !== model) {
                onSec({ agent: saglayici, model: secilen });
              }
            }}
          />
        ))}
    </div>
  );
}
