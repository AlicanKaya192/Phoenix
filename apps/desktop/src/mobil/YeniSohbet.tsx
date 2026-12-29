import { type ReactNode, useEffect, useRef, useState } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Logo } from "../ortak/Logo";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { AjanModelSayfasi } from "./AjanModelSayfasi";
import { SecimSayfasi } from "./AltSayfa";
import { projelereAyir } from "./kayitlar";
import { MobilYazma } from "./MobilYazma";
import { useMobilMetinleri } from "./metinler";
import { UstDugme } from "./UstDugme";
import type { Bilgisayar } from "./useBilgisayar";

const PROJESIZ = "";

/** What the page begins with; the user may still change it. */
export interface YeniBaslangic {
  ajan: AjanTuru;
  /** The folder of a chat the phone sees, or `null` for none. */
  klasor: string | null;
}

interface YeniSohbetProps {
  bilgisayar: Bilgisayar;
  baslangic: YeniBaslangic | null;
  onGeri: () => void;
  onAcildi: (kimlik: string) => void;
  /** The app's pages, below what is written. */
  cubuk: ReactNode;
}

/** A chat begun at the phone, in the folder of one it sees or in none. */
export function YeniSohbet({ bilgisayar, baslangic, onGeri, onAcildi, cubuk }: YeniSohbetProps) {
  const m = useMobilMetinleri();
  const { sohbetler, yetki, cagir } = bilgisayar;
  const projeler = projelereAyir(sohbetler ?? []).filter(({ klasor }) => klasor !== null);
  const [klasor, setKlasor] = useState<string>(
    (baslangic ? baslangic.klasor : projeler[0]?.klasor) ?? PROJESIZ,
  );
  const [agent, setAgent] = useState<AjanTuru>(baslangic?.ajan ?? "claude");
  const [model, setModel] = useState<AgentModel | null>(null);
  const [secilen, setSecilen] = useState<"klasor" | "ajan" | null>(null);
  const [aciliyor, setAciliyor] = useState(false);
  const [hata, setHata] = useState(false);
  /** Whoever has gone back meanwhile finds the chat in the list. */
  const burada = useRef(true);
  useEffect(() => {
    burada.current = true;
    return () => {
      burada.current = false;
    };
  }, []);
  const ajanVeModeli = [AJAN_ADLARI[agent].ad, model?.name].filter(Boolean).join(" ");
  const adi = (aday: string) => (aday === PROJESIZ ? m.projesiz : klasorAdi(projeKlasoru(aday)));

  const basla = async (text: string): Promise<boolean> => {
    setHata(false);
    setAciliyor(true);
    const komsu = projeler.find((proje) => proje.klasor === klasor)?.sohbetler[0];
    try {
      const cevap = await cagir({
        do: "begin",
        agent,
        text,
        beside: komsu?.session_id ?? null,
        ...(model && { model: model.id }),
      });
      if (cevap.kind === "begun") {
        if (burada.current) {
          onAcildi(cevap.session_id);
        }
        return true;
      }
    } catch (sorun) {
      console.warn("phoenix: the chat was not begun", sorun);
    }
    setAciliyor(false);
    setHata(true);
    return false;
  };

  return (
    <>
      <header className="mbl-ust">
        <UstDugme simge="solOk" etiket={m.geri} onClick={onGeri} />
        <h1 className="mbl-kisa">{m.yeniSohbet}</h1>
      </header>
      <div className="mbl-yuzey">
        <main className="mbl-kaydir mbl-ortala mbl-karsilama">
          <Logo size={52} />
          <h2 role={aciliyor ? "status" : undefined}>{aciliyor ? m.aciliyor : m.neYapalim}</h2>
          <p>{m.nerede}</p>
        </main>
        {hata && (
          <p className="mbl-hata mbl-altta" role="alert">
            <Simge ad="alert" boyut={16} />
            {m.gonderilemedi}
          </p>
        )}
        {yetki.writes ? (
          <>
            <div className="mbl-cipler">
              <button
                type="button"
                className="mbl-cip"
                aria-label={`${m.hangiKlasor}: ${adi(klasor)}`}
                onClick={() => setSecilen("klasor")}
              >
                <Simge ad="folder" boyut={16} />
                <span className="mbl-kisalt">{adi(klasor)}</span>
                <Simge ad="chev" boyut={14} />
              </button>
              <button
                type="button"
                className="mbl-cip"
                aria-label={`${m.ajanVeModel}: ${ajanVeModeli}`}
                onClick={() => setSecilen("ajan")}
              >
                <AjanLogosu tur={agent} boyut={18} halka="transparent" />
                <span className="mbl-kisalt">{model?.name ?? AJAN_ADLARI[agent].ad}</span>
                <Simge ad="chev" boyut={14} />
              </button>
            </div>
            <MobilYazma etiket={m.ilkMesaj} onGonder={basla} hemen />
          </>
        ) : (
          <p className="mbl-yazamaz">{m.yazamaz}</p>
        )}
        {cubuk}
      </div>
      {secilen === "klasor" && (
        <SecimSayfasi
          baslik={m.hangiKlasor}
          secenekler={[...projeler.map((proje) => proje.klasor ?? PROJESIZ), PROJESIZ].map(
            (deger) => ({
              deger,
              ad: adi(deger),
              simge: <Simge ad={deger === PROJESIZ ? "chat" : "folder"} boyut={20} />,
            }),
          )}
          secili={klasor}
          onSec={setKlasor}
          onKapat={() => setSecilen(null)}
        />
      )}
      {secilen === "ajan" && (
        <AjanModelSayfasi
          bilgisayar={bilgisayar}
          ajan={agent}
          model={model?.id ?? null}
          onAjan={(ajan) => {
            setAgent(ajan);
            setModel(null);
          }}
          onModel={(ajan, yeni) => {
            setAgent(ajan);
            setModel(yeni);
          }}
          onKapat={() => setSecilen(null)}
        />
      )}
    </>
  );
}
