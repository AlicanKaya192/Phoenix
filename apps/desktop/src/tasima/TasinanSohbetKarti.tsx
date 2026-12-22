import { useContext, useState } from "react";
import { DevirBaglami, useZaman } from "../devir/baglam";
import { IkiAvatar } from "../devir/DevirSatirlari";
import type { GelenDevir, TasinanSohbet } from "../durum/sohbet";
import { AJAN_ADLARI, AVATAR_RENGI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { MesajSatirlari } from "./MesajSatirlari";
import { useTasimaMetinleri } from "./metinler";
import "../devir/devir.css";
import "./tasima.css";

/** As many messages as the preview shows at a glance. */
const ILK_MESAJLAR = 3;

interface TasinanSohbetKartiProps {
  devir: GelenDevir;
  sohbet: TasinanSohbet;
}

/** The conversation a session was opened with, folded like work another session handed over. */
export function TasinanSohbetKarti({ devir, sohbet }: TasinanSohbetKartiProps) {
  const m = useTasimaMetinleri();
  const { baslik, onAc } = useContext(DevirBaglami);
  const zaman = useZaman();
  const [acik, setAcik] = useState(false);
  const { ad } = AJAN_ADLARI[devir.kimden];
  const { mesajlar, disaridaKalan } = sohbet;
  const eskiBaslik = baslik(devir.gonderen);
  return (
    <section
      className="dev-gelen"
      style={{ borderLeftColor: AVATAR_RENGI[devir.kimden] }}
      aria-label={m.gelen(ad)}
    >
      <div className="dev-gbas">
        <IkiAvatar kimden={devir.kimden} kime={devir.kime} halka="var(--surface)" />
        <b>{m.gelen(ad)}</b>
        {eskiBaslik !== null && (
          <button type="button" className="lnk" onClick={() => onAc(devir.gonderen)}>
            <span>{eskiBaslik}</span>
            <Simge ad="dis" boyut={13} />
          </button>
        )}
        <span className="sp" />
        <span className="dev-zaman">{zaman(new Date(devir.anMs))}</span>
      </div>
      <div className="tas-liste">
        <MesajSatirlari mesajlar={acik ? mesajlar : mesajlar.slice(0, ILK_MESAJLAR)} tam={acik} />
        <div className="tas-toplam">
          <button type="button" aria-expanded={acik} onClick={() => setAcik(!acik)}>
            {acik ? m.dahaAz : m.tamaminiGoster}
            <Simge ad="chev" boyut={12} />
          </button>
          <span className="sp" />
          {disaridaKalan > 0 && <span>{m.disaridaKalan(disaridaKalan)}</span>}
        </div>
      </div>
      <span className="dev-yardim dev-kilit">
        <Simge ad="lock" boyut={13} />
        {m.eskisiDuruyor}
      </span>
    </section>
  );
}
