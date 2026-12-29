import { type ReactNode, useContext, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { GuncellemeBaglami } from "./baglam";
import "./guncelleme.css";
import { useGuncellemeMetinleri } from "./metinler";
import { inenYuzde } from "./paket";
import type { Guncelleme } from "./useGuncelleme";
import { YeniliklerPenceresi } from "./YeniliklerPenceresi";

/** The band under a chat's header (v4a.py `update`), while there is something to say of an update. */
export function GuncellemeSeridi() {
  const guncelleme = useContext(GuncellemeBaglami);
  return guncelleme && <Serit {...guncelleme} />;
}

function Serit({
  hal,
  surum,
  indir,
  yenidenDene,
  vazgec,
  arkadaSursun,
  simdiKur,
  kapat,
}: Guncelleme) {
  const m = useGuncellemeMetinleri();
  const dil = useContext(DilBaglami);
  const [yenilikler, setYenilikler] = useState(false);
  if (!surum) {
    return null;
  }
  const yeniler = surum.notes && (
    <button type="button" className="lnk" onClick={() => setYenilikler(true)}>
      {m.yenilikler}
    </button>
  );
  const parcalar = (): {
    simge: SimgeAdi;
    yazi: string;
    ek?: ReactNode;
    dugme?: ReactNode;
    kapanir?: boolean;
  } | null => {
    switch (hal.tur) {
      case "hazir":
        return {
          simge: "indir",
          yazi: m.hazir(surum.version),
          ek: yeniler,
          dugme: (
            <IkincilDugme cesit="birincil" onClick={indir}>
              {m.guncelle}
            </IkincilDugme>
          ),
          kapanir: true,
        };
      case "iniyor":
        return hal.arkada
          ? {
              simge: "indir",
              yazi: m.iniyor(surum.version),
              ek: <span className="gnc-yuzde">{inenYuzde(hal.paket, dil) ?? ""}</span>,
              dugme: <IkincilDugme onClick={() => arkadaSursun(false)}>{m.goster}</IkincilDugme>,
            }
          : null;
      case "bekliyor":
        return {
          simge: "saat",
          yazi: m.bekliyor(surum.version),
          dugme: (
            <>
              <IkincilDugme onClick={simdiKur}>{m.simdiKur}</IkincilDugme>
              <IkincilDugme onClick={vazgec}>{m.vazgec}</IkincilDugme>
            </>
          ),
        };
      case "olmadi":
        return {
          simge: "alert",
          yazi: m.neden[hal.neden],
          dugme: <IkincilDugme onClick={yenidenDene}>{m.yenidenDene}</IkincilDugme>,
          kapanir: true,
        };
      case "guncellendi":
        return { simge: "check", yazi: m.guncellendi(surum.version), ek: yeniler, kapanir: true };
      case "yarim":
        return {
          simge: "alert",
          yazi: m.yarim(surum.version),
          dugme: <IkincilDugme onClick={yenidenDene}>{m.yenidenDene}</IkincilDugme>,
          kapanir: true,
        };
      default:
        return null;
    }
  };
  const serit = parcalar();
  if (!serit) {
    return null;
  }
  return (
    <>
      <div className="gnc-serit" data-hal={hal.tur} role="status">
        <Simge ad={serit.simge} boyut={15} />
        <b>{serit.yazi}</b>
        {serit.ek}
        <span className="sp" />
        {serit.dugme}
        {serit.kapanir && <SimgeDugmesi simge="x" boyut={14} etiket={m.kapat} onClick={kapat} />}
      </div>
      {yenilikler && <YeniliklerPenceresi surum={surum} onKapat={() => setYenilikler(false)} />}
    </>
  );
}
