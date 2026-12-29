import { useEffect, useRef, useState } from "react";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Logo } from "../ortak/Logo";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import { SecimSayfasi } from "./AltSayfa";
import { projelereAyir } from "./kayitlar";
import { MobilYazma } from "./MobilYazma";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

const AJANLAR = ["claude", "codex", "gemini"] as const satisfies readonly AjanTuru[];
type Ajan = (typeof AJANLAR)[number];
const PROJESIZ = "";

interface YeniSohbetProps {
  bilgisayar: Bilgisayar;
  onGeri: () => void;
  onAcildi: (kimlik: string) => void;
}

/** A chat begun at the phone, in the folder of one it sees or in none. */
export function YeniSohbet({ bilgisayar, onGeri, onAcildi }: YeniSohbetProps) {
  const m = useMobilMetinleri();
  const { sohbetler, yetki, cagir } = bilgisayar;
  const projeler = projelereAyir(sohbetler ?? []).filter(({ klasor }) => klasor !== null);
  const [klasor, setKlasor] = useState<string>(projeler[0]?.klasor ?? PROJESIZ);
  const [agent, setAgent] = useState<Ajan>("claude");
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
        <button type="button" className="ibtn mbl-geri" aria-label={m.geri} onClick={onGeri}>
          <Simge ad="chevr" boyut={22} />
        </button>
        <h1 className="mbl-kisa">{m.yeniSohbet}</h1>
      </header>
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
        <MobilYazma etiket={m.ilkMesaj} onGonder={basla}>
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
            aria-label={`${m.ajan}: ${AJAN_ADLARI[agent].ad}`}
            onClick={() => setSecilen("ajan")}
          >
            <AjanLogosu tur={agent} boyut={18} halka="transparent" />
            <span className="mbl-kisalt">{AJAN_ADLARI[agent].ad}</span>
            <Simge ad="chev" boyut={14} />
          </button>
        </MobilYazma>
      ) : (
        <p className="mbl-yazamaz">{m.yazamaz}</p>
      )}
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
        <SecimSayfasi
          baslik={m.ajan}
          secenekler={AJANLAR.map((deger) => ({
            deger,
            ad: AJAN_ADLARI[deger].ad,
            simge: <AjanLogosu tur={deger} boyut={28} halka="transparent" />,
          }))}
          secili={agent}
          onSec={setAgent}
          onKapat={() => setSecilen(null)}
        />
      )}
    </>
  );
}
