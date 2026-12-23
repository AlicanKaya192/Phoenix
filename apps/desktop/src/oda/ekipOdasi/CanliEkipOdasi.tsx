import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { IkincilDugme } from "../../ortak/Dugme";
import type { Istemci } from "../../protokol/istemci";
import type { RoomView } from "../../protokol/uretilen/RoomView";
import { EkipOdasi } from "./EkipOdasi";
import { useEkipOdasiMetinleri } from "./metinler";
import { type OdayaSor, odayiIste } from "./odaVerisi";
import "./ekipOdasi.css";

interface CanliEkipOdasiProps {
  cekirdek: Pick<Istemci, "istek">;
  secici: ReactNode;
  /** `null` where there is no project: no folder was picked, or the chat has none. */
  klasor: string | null;
  proje: string | null;
  /** Another number each time something may have changed in the room. */
  hareket: number;
  simdi: () => Date;
}

/** The room of a project, kept by the core. */
export function CanliEkipOdasi({
  cekirdek,
  secici,
  klasor,
  proje,
  hareket,
  simdi,
}: CanliEkipOdasiProps) {
  const m = useEkipOdasiMetinleri();
  const [oda, setOda] = useState<RoomView | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const sonIstek = useRef(0);

  const sor = useCallback<OdayaSor>(
    async (istek) => {
      if (klasor === null) {
        return "ulasilamadi";
      }
      sonIstek.current += 1;
      const sira = sonIstek.current;
      const cevap = await odayiIste(cekirdek, klasor, istek);
      if (cevap === null) {
        return "ulasilamadi";
      }
      if (cevap.reply === "refused") {
        return cevap.reason;
      }
      // An answer that comes late must not undo what a later one said.
      if (sira === sonIstek.current) {
        setOda(cevap.room);
      }
      return null;
    },
    [cekirdek, klasor],
  );

  const oku = useCallback(async () => {
    if (klasor !== null) {
      setOkunamadi((await sor({ ask: "view" })) !== null);
    }
  }, [klasor, sor]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: what happened is the reason to look again
  useEffect(() => {
    void oku();
  }, [oku, hareket]);

  if (klasor !== null && oda !== null) {
    return <EkipOdasi secici={secici} proje={proje ?? klasor} oda={oda} sor={sor} simdi={simdi} />;
  }
  return (
    <div className="eko eko-kapali">
      <div className="eko-serit">{secici}</div>
      {klasor === null ? (
        <p className="help eko-durum">{m.projeYok}</p>
      ) : okunamadi ? (
        <div className="eko-durum" role="alert">
          <p className="help">{m.okunamadi}</p>
          <IkincilDugme simge="yenile" onClick={() => void oku()}>
            {m.yenidenDene}
          </IkincilDugme>
        </div>
      ) : (
        <p className="help eko-durum" role="status">
          {m.okunuyor}
        </p>
      )}
    </div>
  );
}
