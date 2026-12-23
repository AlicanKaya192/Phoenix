import { useContext } from "react";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { KopmaBaglami } from "./baglam";
import { useKopmaMetinleri } from "./metinler";
import "./kopma.css";

/** The agent could not be started again where it left off. */
export function SurdurulemediKarti({ ajanAdi }: { ajanAdi: string }) {
  const m = useKopmaMetinleri();
  const islevler = useContext(KopmaBaglami);
  return (
    <div className="perm x4a-err kop-kart" role="alert">
      <div className="phead">
        <Simge ad="alert" boyut={16} renk="var(--err)" />
        <b>{m.surdurulemedi(ajanAdi)}</b>
      </div>
      <p className="kop-aciklama">{m.surdurulemediAciklama}</p>
      {islevler && (
        <div className="kop-dugmeler">
          <IkincilDugme cesit="birincil" onClick={islevler.yeniOturum}>
            {m.yeniOturum}
          </IkincilDugme>
        </div>
      )}
    </div>
  );
}
