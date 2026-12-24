import { useState } from "react";
import { neden } from "../ayarlar/neden";
import { useAcilirMenu } from "../ortak/acilirMenu";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { PictureWindow } from "../protokol/uretilen/PictureWindow";
import type { TakenPicture } from "../protokol/uretilen/TakenPicture";
import { useResimMetinleri } from "./metinler";
import "./resim.css";

interface ResimDugmesiProps {
  cekirdek: Pick<Istemci, "istek">;
  onResim: (resim: TakenPicture) => void;
  /** Why none can be added now, said in place of the windows. */
  engel?: string | null;
}

/** Lists the open windows when it is pressed, and takes a picture of the one that is picked. */
export function ResimDugmesi({ cekirdek, onResim, engel = null }: ResimDugmesiProps) {
  const m = useResimMetinleri();
  const menu = useAcilirMenu();
  const [pencereler, setPencereler] = useState<PictureWindow[] | null>(null);
  const [sorun, setSorun] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);

  const dene = async (is: () => Promise<void>) => {
    setBekliyor(true);
    setSorun(null);
    try {
      await is();
    } catch (hata) {
      setSorun(neden(hata));
    } finally {
      setBekliyor(false);
    }
  };

  const listele = () =>
    dene(async () => {
      setPencereler(null);
      const cevap = await cekirdek.istek({ method: "list_picture_windows" });
      if (cevap.type === "picture_windows") {
        setPencereler(cevap.windows ?? []);
        setSorun(cevap.windows === null ? m.desteklenmiyor : null);
      }
    });

  const al = (pencere: PictureWindow) =>
    dene(async () => {
      const cevap = await cekirdek.istek({
        method: "take_picture",
        params: { window: pencere.id },
      });
      if (cevap.type !== "picture_taken") {
        return;
      }
      if (cevap.picture === null) {
        setSorun(m.alinamadi);
        return;
      }
      onResim(cevap.picture);
      menu.kapat();
    });

  return (
    <span className="rsm-yer">
      <SimgeDugmesi
        simge="img"
        boyut={17}
        cesit="cerceveli"
        etiket={m.ekle}
        ref={menu.dugme}
        onClick={() => {
          if (!menu.acik && engel === null) {
            void listele();
          }
          menu.degistir();
        }}
      />
      {menu.acik && (
        <div ref={menu.menu} className="rsm-menu" role="dialog" aria-label={m.pencereler}>
          <b>{m.pencereler}</b>
          {(engel ?? sorun) && (
            <p className="rsm-sorun" role="alert">
              {engel ?? sorun}
            </p>
          )}
          {engel === null && pencereler === null && sorun === null && (
            <p className="help" role="status">
              {m.bakiliyor}
            </p>
          )}
          {engel === null && pencereler?.length === 0 && sorun === null && (
            <p className="help">{m.pencereYok}</p>
          )}
          {engel === null && pencereler !== null && pencereler.length > 0 && (
            <ul>
              {pencereler.map((pencere) => (
                <li key={pencere.id}>
                  <button type="button" disabled={bekliyor} onClick={() => void al(pencere)}>
                    <Simge ad="monitor" boyut={15} />
                    <span className="rsm-ad">
                      <span>{pencere.title}</span>
                      <span className="faint">{pencere.program}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </span>
  );
}
