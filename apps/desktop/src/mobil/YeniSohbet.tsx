import { useState } from "react";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import { projelereAyir } from "./kayitlar";
import { MobilYazma } from "./MobilSohbet";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

const AJANLAR = ["claude", "codex", "gemini"] as const satisfies readonly AjanTuru[];
const PROJESIZ = "";

interface YeniSohbetProps {
  bilgisayar: Bilgisayar;
  onGeri: () => void;
  onAcildi: (kimlik: string) => void;
}

/** A chat begun at the phone, in the folder of one it sees or in none. */
export function YeniSohbet({ bilgisayar, onGeri, onAcildi }: YeniSohbetProps) {
  const m = useMobilMetinleri();
  const { sohbetler, cagir } = bilgisayar;
  const projeler = projelereAyir(sohbetler ?? []).filter(({ klasor }) => klasor !== null);
  const [klasor, setKlasor] = useState<string>(projeler[0]?.klasor ?? PROJESIZ);
  const [agent, setAgent] = useState<(typeof AJANLAR)[number]>("claude");
  const [hata, setHata] = useState(false);

  const basla = async (text: string): Promise<boolean> => {
    setHata(false);
    const komsu = projeler.find((proje) => proje.klasor === klasor)?.sohbetler[0];
    try {
      const cevap = await cagir({
        do: "begin",
        agent,
        text,
        beside: komsu?.session_id ?? null,
      });
      if (cevap.kind === "begun") {
        onAcildi(cevap.session_id);
        return true;
      }
    } catch (sorun) {
      console.warn("phoenix: the chat was not begun", sorun);
    }
    setHata(true);
    return false;
  };

  return (
    <>
      <header className="mbl-ust">
        <button type="button" className="ibtn mbl-geri" aria-label={m.geri} onClick={onGeri}>
          <Simge ad="chevr" boyut={22} />
        </button>
        <h1>{m.yeniSohbet}</h1>
      </header>
      <main className="mbl-kaydir mbl-ortala">
        <label className="mbl-alan">
          <span>{m.hangiKlasor}</span>
          <select value={klasor} onChange={(olay) => setKlasor(olay.target.value)}>
            {projeler.map((proje) => (
              <option key={proje.klasor} value={proje.klasor ?? PROJESIZ}>
                {klasorAdi(projeKlasoru(proje.klasor ?? PROJESIZ))}
              </option>
            ))}
            <option value={PROJESIZ}>{m.projesiz}</option>
          </select>
        </label>
        <fieldset className="mbl-secim" aria-label={m.ajan}>
          {AJANLAR.map((ajan) => (
            <button
              key={ajan}
              type="button"
              aria-pressed={ajan === agent}
              onClick={() => setAgent(ajan)}
            >
              {AJAN_ADLARI[ajan].ad}
            </button>
          ))}
        </fieldset>
        {hata && (
          <p className="mbl-hata" role="alert">
            <Simge ad="alert" boyut={16} />
            {m.gonderilemedi}
          </p>
        )}
      </main>
      <MobilYazma etiket={m.ilkMesaj} onGonder={basla} />
    </>
  );
}
