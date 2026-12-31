import { useEffect, useState } from "react";
import { cabaAdi } from "../ajanSecimi/cabalar";
import { modelAdlari } from "../ajanSecimi/Modeller";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { useModelListeleri } from "../ajanSecimi/modelListeleri";
import { Secim } from "../ayarlar/parcalar";
import { AJAN_ADLARI, type AjanTuru, hazirMi } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import type { Istemci } from "../protokol/istemci";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AskedModel } from "../protokol/uretilen/AskedModel";
import { useYerelModeller } from "../yerel/useYerelModeller";
import { useSorulanModelMetinleri } from "./metinler";
import { yerelAd } from "./sorulanModel";
import "../kurallar/kurallar.css";
import "./sorulanModel.css";

const SAGLAYICILAR = ["claude", "codex", "gemini", "local"] as const satisfies AjanTuru[];
const HICBIRI = "";

/** What an agent of the user's runs on; without a model there is no effort either. */
export interface AjaninModeli {
  runs_on?: AskedModel;
  effort?: string;
}

interface AjanModelSecimiProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What is chosen, said to a screen reader. */
  etiket: string;
  secili: AjaninModeli;
  /** What the button says that leaves the model open again. */
  birak: string;
  onSec: (secilen: AjaninModeli) => void;
}

/**
 * Whom an agent of the user's runs on: the program, below it all the models the account has there,
 * and below these how hard the chosen one works.
 */
export function AjanModelSecimi({
  cekirdek,
  etiket,
  secili: { runs_on, effort },
  birak,
  onSec,
}: AjanModelSecimiProps) {
  const m = useSorulanModelMetinleri();
  const secim = useSecimMetinleri();
  /** Picked just now: its models stand there before the choice is kept anywhere. */
  const [bakilan, setBakilan] = useState<AjanTuru | null>(null);
  /** The same while its list is on the way: which model comes first is not known yet. */
  const [beklenen, setBeklenen] = useState<AjanTuru | null>(null);
  /** `null` until the core said which are there; then those the user can work with. */
  const [hazirlar, setHazirlar] = useState<ReadonlySet<AjanTuru> | null>(null);
  const saglayici = bakilan ?? runs_on?.agent ?? null;
  const { listeler, bak, yenile } = useModelListeleri(cekirdek);
  const { yerel, tara } = useYerelModeller(cekirdek);

  useEffect(() => {
    let gecerli = true;
    cekirdek
      .istek({ method: "agent_status" })
      .then((cevap) => {
        if (gecerli && cevap.type === "agent_status") {
          setHazirlar(new Set(cevap.agents.filter(hazirMi).map(({ agent }) => agent)));
        }
      })
      // Without an answer all of them can be picked.
      .catch(() => undefined);
    // An answer that does not come leaves out the models on this computer.
    tara().catch(() => undefined);
    return () => {
      gecerli = false;
    };
  }, [cekirdek, tara]);
  useEffect(() => {
    if (saglayici && saglayici !== "local") {
      bak(saglayici);
    }
  }, [saglayici, bak]);

  const yereller = (yerel?.models ?? [])
    .filter(({ enabled }) => enabled)
    .map(({ id }): AgentModel => ({ id, name: yerelAd(id), description: "", is_default: false }));
  const listesi = (ajan: AjanTuru): readonly AgentModel[] | null => {
    if (ajan === "local") {
      return yereller;
    }
    const liste = listeler.get(ajan);
    return liste?.durum === "hazir" ? liste.modeller : null;
  };
  const gorunen = SAGLAYICILAR.filter(
    (ajan) =>
      ajan === saglayici ||
      (ajan === "local" ? yereller.length > 0 : (hazirlar?.has(ajan) ?? true)),
  );

  const modeliSec = (agent: AjanTuru, { id, efforts }: AgentModel) => {
    const kalan = effort !== undefined && efforts?.includes(effort) ? effort : undefined;
    onSec({ runs_on: { agent, model: id }, effort: kalan });
  };
  /** The program alone is chosen too: with the model it takes by itself. */
  const ilkiniSec = (ajan: AjanTuru, modeller: readonly AgentModel[]) => {
    const ilk = modeller.find(({ is_default }) => is_default) ?? modeller[0];
    if (ilk) {
      modeliSec(ajan, ilk);
    }
  };
  const ajanSec = (ajan: AjanTuru) => {
    setBakilan(ajan);
    const modeller = listesi(ajan);
    if (modeller && modeller.length > 0) {
      setBeklenen(null);
      ilkiniSec(ajan, modeller);
    } else {
      setBeklenen(ajan);
    }
  };
  const gelen = beklenen === null ? null : listesi(beklenen);
  // biome-ignore lint/correctness/useExhaustiveDependencies: once, as the list comes
  useEffect(() => {
    if (beklenen !== null && gelen !== null && gelen.length > 0) {
      setBeklenen(null);
      ilkiniSec(beklenen, gelen);
    }
  }, [beklenen, gelen]);

  const secilenAjan = runs_on?.agent;
  useEffect(() => {
    // It is kept: from now on what is kept counts.
    setBakilan((onceki) => (onceki === secilenAjan ? null : onceki));
  }, [secilenAjan]);

  const secilen = runs_on?.agent === saglayici ? runs_on?.model : undefined;
  const bilinen = saglayici ? (listesi(saglayici) ?? []) : [];
  // Chosen before the list came, or not offered any more.
  const modeller: readonly AgentModel[] =
    secilen === undefined || bilinen.some(({ id }) => id === secilen)
      ? bilinen
      : [{ id: secilen, name: yerelAd(secilen), description: "", is_default: false }, ...bilinen];
  const cabalar = modeller.find(({ id }) => id === secilen)?.efforts ?? [];
  const alinamadi = saglayici !== null && listeler.get(saglayici)?.durum === "alinamadi";

  return (
    <div className="sm-ajan">
      <div className="sm-ajan-bas">
        <Secim<AjanTuru | typeof HICBIRI>
          etiket={etiket}
          secenekler={gorunen.map((ajan) => ({
            deger: ajan,
            ad: ajan === "local" ? m.yerel : AJAN_ADLARI[ajan].ad,
          }))}
          secili={saglayici ?? HICBIRI}
          onSec={(ajan) => ajan !== HICBIRI && ajan !== saglayici && ajanSec(ajan)}
        />
        {runs_on && (
          <IkincilDugme
            onClick={() => {
              setBakilan(null);
              setBeklenen(null);
              onSec({});
            }}
          >
            {birak}
          </IkincilDugme>
        )}
      </div>
      {saglayici && modeller.length > 0 && (
        <Cipler
          baslik={m.model}
          secenekler={modeller.map((model) => {
            const { ad, rozet } = modelAdlari(model, secim);
            return { deger: model.id, ad: rozet ? `${ad} · ${rozet}` : ad, not: model.description };
          })}
          secili={secilen ?? HICBIRI}
          onSec={(id) => {
            const model = modeller.find((biri) => biri.id === id);
            if (model && id !== secilen) {
              modeliSec(saglayici, model);
            }
          }}
        />
      )}
      {saglayici && modeller.length === 0 && (
        <span className="sm-durum sm-sol">
          {alinamadi ? m.alinamadi : m.yukleniyor}{" "}
          {alinamadi && (
            <button type="button" className="btn2" onClick={() => void yenile(saglayici)}>
              {m.yenidenDene}
            </button>
          )}
        </span>
      )}
      {saglayici && cabalar.length > 0 && (
        <Cipler
          baslik={secim.caba}
          secenekler={[
            { deger: HICBIRI, ad: secim.cabaVarsayilan },
            ...cabalar.map((caba) => ({ deger: caba, ad: cabaAdi(secim, saglayici, caba) })),
          ]}
          secili={effort ?? HICBIRI}
          onSec={(caba) => onSec({ runs_on, effort: caba || undefined })}
        />
      )}
    </div>
  );
}

interface CiplerProps {
  baslik: string;
  secenekler: readonly { deger: string; ad: string; not?: string }[];
  secili: string;
  onSec: (deger: string) => void;
}

/** All there is to choose from, at once. */
function Cipler({ baslik, secenekler, secili, onSec }: CiplerProps) {
  return (
    <div className="sm-cipler">
      <span className="sm-baslik" aria-hidden="true">
        {baslik}
      </span>
      <fieldset className="krl-kime" aria-label={baslik}>
        {secenekler.map(({ deger, ad, not }) => (
          <button
            key={deger}
            type="button"
            className="mchip"
            title={not || undefined}
            aria-pressed={deger === secili}
            onClick={() => onSec(deger)}
          >
            {ad}
          </button>
        ))}
      </fieldset>
    </div>
  );
}
