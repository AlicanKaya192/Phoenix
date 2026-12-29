import { useEffect, useState } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { AltSayfa } from "./AltSayfa";
import { AJANLAR } from "./ajanlar";
import { geriGit } from "./geri";
import { MobilTasima } from "./MobilTasima";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

interface AjanModelSayfasiProps {
  bilgisayar: Bilgisayar;
  ajan: AjanTuru;
  /** `null` where nobody has picked one: the agent's own default. */
  model: string | null;
  onModel: (ajan: AjanTuru, model: AgentModel) => void;
  /** The chat that goes on; one that is about to begin takes any agent as it is. */
  suren?:
    | {
        oturum: string;
        /** It goes on in the chat with this id. */
        onTasindi: (kimlik: string) => void;
        onYeni: (ajan: AjanTuru) => void;
      }
    | undefined;
  /** An agent was looked at; for a chat that is about to begin that picks it. */
  onAjan?: (ajan: AjanTuru) => void;
  onKapat: () => void;
}

/** Who works in a chat and with which model. */
export function AjanModelSayfasi({
  bilgisayar,
  ajan,
  model,
  onModel,
  suren,
  onAjan,
  onKapat,
}: AjanModelSayfasiProps) {
  const m = useMobilMetinleri();
  const [bakilan, setBakilan] = useState(ajan);
  const adaylar = AJANLAR.some((aday) => aday === ajan) ? AJANLAR : [ajan, ...AJANLAR];
  return (
    <AltSayfa baslik={m.ajanVeModel} onKapat={onKapat}>
      <fieldset className="mbl-secim mbl-ajan-sec" aria-label={m.ajan}>
        {adaylar.map((aday) => (
          <button
            key={aday}
            type="button"
            aria-pressed={aday === bakilan}
            onClick={() => {
              setBakilan(aday);
              onAjan?.(aday);
            }}
          >
            <AjanLogosu tur={aday} boyut={24} halka="transparent" />
            {AJAN_ADLARI[aday].ad}
          </button>
        ))}
      </fieldset>
      {suren && bakilan !== ajan ? (
        <MobilTasima key={bakilan} bilgisayar={bilgisayar} hedef={bakilan} {...suren} />
      ) : (
        <Modeller
          bilgisayar={bilgisayar}
          ajan={bakilan}
          secili={bakilan === ajan ? model : null}
          onSec={(secilen) => {
            onModel(bakilan, secilen);
            geriGit();
          }}
        />
      )}
    </AltSayfa>
  );
}

interface ModellerProps {
  bilgisayar: Bilgisayar;
  ajan: AjanTuru;
  secili: string | null;
  onSec: (model: AgentModel) => void;
}

function Modeller({ bilgisayar, ajan, secili, onSec }: ModellerProps) {
  const m = useMobilMetinleri();
  const { modeller, modelleriGetir } = bilgisayar;
  const [hata, setHata] = useState(false);
  const liste = modeller.get(ajan);
  useEffect(() => {
    setHata(false);
    modelleriGetir(ajan).catch((sorun: unknown) => {
      console.warn("phoenix: no models", sorun);
      setHata(true);
    });
  }, [modelleriGetir, ajan]);
  if (!liste) {
    return (
      <p className="mbl-alt-not" role={hata ? "alert" : "status"}>
        {hata ? m.modelYok(AJAN_ADLARI[ajan].ad) : m.modellerAliniyor}
      </p>
    );
  }
  return liste.map((model) => {
    const buMu = secili === null ? model.is_default : model.id === secili;
    return (
      <button
        key={model.id}
        type="button"
        className="mbl-secenek"
        aria-pressed={buMu}
        onClick={() => onSec(model)}
      >
        <span className="pcol mbl-genis">
          <b>{model.name}</b>
          {model.description && <span className="mbl-aciklama">{model.description}</span>}
        </span>
        {buMu && <Simge ad="check" boyut={18} />}
      </button>
    );
  });
}
