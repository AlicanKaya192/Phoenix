import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useYanYanaMetinleri } from "./metinler";

interface YeniOturumBolmesiProps {
  /** The folder it will work in; absent for a chat without one. */
  klasor?: { ad: string; onSec: () => void };
  /** Puts the cursor where the first message is written. */
  onYaz: () => void;
  /** Back to the sessions that can be opened here. */
  onListe: () => void;
}

/** A pane where a new session begins with the first message in the composer below. */
export function YeniOturumBolmesi({ klasor, onYaz, onListe }: YeniOturumBolmesiProps) {
  const m = useYanYanaMetinleri();
  return (
    <div className="yy-yeni">
      <button type="button" className="yy-yeni-yaz" onClick={onYaz}>
        <span className="yy-yeni-simge">
          <Simge ad="plus" boyut={20} />
        </span>
        <b>{m.yeniOturum}</b>
        <span>{m.yeniNotu}</span>
      </button>
      <div className="yy-yeni-dugmeler">
        {klasor && (
          <IkincilDugme simge="folder" simgeBoyutu={14} onClick={klasor.onSec}>
            {klasor.ad}
          </IkincilDugme>
        )}
        <IkincilDugme simge="search" simgeBoyutu={14} onClick={onListe}>
          {m.baskaOturumAc}
        </IkincilDugme>
      </div>
    </div>
  );
}
