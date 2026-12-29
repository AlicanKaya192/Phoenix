import { useState } from "react";
import { Simge } from "../ortak/Simge";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { AltSayfa } from "./AltSayfa";
import { geriGit } from "./geri";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

interface SohbetMenusuProps {
  bilgisayar: Bilgisayar;
  sohbet: SessionSummary;
  /** It is gone, here and at the computer. */
  onSilindi: () => void;
  onKapat: () => void;
}

/** What can be done with a chat as a whole. */
export function SohbetMenusu({ bilgisayar, sohbet, onSilindi, onKapat }: SohbetMenusuProps) {
  const m = useMobilMetinleri();
  const [soruyor, setSoruyor] = useState(false);
  const [siliniyor, setSiliniyor] = useState(false);
  const [hata, setHata] = useState(false);
  const sil = async () => {
    setSiliniyor(true);
    setHata(false);
    try {
      await bilgisayar.cagir({ do: "delete", session_id: sohbet.session_id });
      onSilindi();
    } catch (sorun) {
      console.warn("phoenix: the chat was not deleted", sorun);
      setHata(true);
      setSiliniyor(false);
    }
  };
  return (
    <AltSayfa baslik={soruyor ? m.silinsinMi : sohbet.title} onKapat={onKapat}>
      {!bilgisayar.yetki.writes ? (
        <p className="mbl-alt-not">{m.yazamaz}</p>
      ) : soruyor ? (
        <div className="mbl-tasima">
          <p>
            <b>{sohbet.title}</b>
          </p>
          <p>{m.silAciklama}</p>
          {hata && (
            <p className="mbl-hata" role="alert">
              <Simge ad="alert" boyut={16} />
              {m.silinemedi}
            </p>
          )}
          <div className="mbl-iki">
            <button type="button" className="mbl-dugme" onClick={geriGit}>
              {m.vazgec}
            </button>
            <button
              type="button"
              className="mbl-dugme mbl-siler"
              disabled={siliniyor}
              onClick={() => void sil()}
            >
              {m.sil}
            </button>
          </div>
        </div>
      ) : (
        <button type="button" className="mbl-secenek mbl-silme" onClick={() => setSoruyor(true)}>
          <Simge ad="cop" boyut={20} />
          <span className="mbl-kisalt">{m.sohbetiSil}</span>
        </button>
      )}
    </AltSayfa>
  );
}
