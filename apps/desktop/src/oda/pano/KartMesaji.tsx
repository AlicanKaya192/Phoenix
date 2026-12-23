import type { KartIsi } from "../../durum/sohbet";
import { Simge } from "../../ortak/Simge";
import { usePanoMetinleri } from "./metinler";
import "./pano.css";

/** The card a session was started from, where its first message would stand. */
export function KartMesaji({ kart }: { kart: KartIsi }) {
  const m = usePanoMetinleri();
  return (
    <section className="umsg pan-mesaj" data-seq={kart.kimlik} aria-label={m.panodan}>
      <span className="pan-mesajbas">
        <Simge ad="grid" boyut={13} />
        {m.panodan}
      </span>
      <b>{kart.baslik}</b>
      {kart.metin !== "" && <span>{kart.metin}</span>}
    </section>
  );
}
