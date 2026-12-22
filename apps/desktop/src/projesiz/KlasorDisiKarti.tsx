import { createContext, useContext } from "react";
import type { KlasorDisi } from "../durum/sohbet";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { aracHedefi, dosyaYazarMi } from "../sohbet/arac";
import { useProjesizMetinleri } from "./metinler";

/** Adds files to the session the card is in; absent where the window cannot. */
export const DosyaEkleBaglami = createContext<(() => void) | undefined>(undefined);

/** The core refused a file outside the folder of a session without a project. */
export function KlasorDisiKarti({ engellenen }: { engellenen: KlasorDisi }) {
  const m = useProjesizMetinleri();
  const dosyaEkle = useContext(DosyaEkleBaglami);
  const { arac, girdi } = engellenen;
  const baslik = dosyaYazarMi(arac) ? m.yazmaEngellendi : m.okumaEngellendi;
  return (
    <section className="perm x4a-err" aria-label={baslik}>
      <div className="phead">
        <Simge ad="alert" boyut={16} renk="var(--err)" />
        <b>{baslik}</b>
      </div>
      <div className="cmd mono">{aracHedefi(arac, girdi)}</div>
      <div className="x4a-act">
        <span>{m.engelAciklama}</span>
        {dosyaEkle && (
          <IkincilDugme simge="plus" onClick={dosyaEkle}>
            {m.dosyaEkle}
          </IkincilDugme>
        )}
      </div>
    </section>
  );
}
