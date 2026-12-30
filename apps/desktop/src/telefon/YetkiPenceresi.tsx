import { useId } from "react";
import { Anahtar, Satir } from "../ayarlar/parcalar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import type { PairedPhone } from "../protokol/uretilen/PairedPhone";
import type { PhoneRights } from "../protokol/uretilen/PhoneRights";
import { useTelefonMetinleri } from "./metinler";
import "../codexIzinleri/codexIzinleri.css";

interface YetkiPenceresiProps {
  telefon: PairedPhone;
  /** Its name, or a word for a phone that has none. */
  ad: string;
  bekliyor: boolean;
  onYetki: (yetki: PhoneRights) => void;
  onKapat: () => void;
}

/** What one phone may do beside reading; its name stands above, so no other can be meant. */
export function YetkiPenceresi({ telefon, ad, bekliyor, onYetki, onKapat }: YetkiPenceresiProps) {
  const m = useTelefonMetinleri();
  const baslik = useId();
  const kapat = useIlkOdak<HTMLButtonElement>();
  const { rights } = telefon;
  const yetki = (hak: keyof PhoneRights, adi: string, aciklama: string) => (
    <Satir ad={adi} aciklama={aciklama}>
      <Anahtar
        etiket={adi}
        acik={rights[hak]}
        bekliyor={bekliyor}
        onDegistir={(on) => onYetki({ ...rights, [hak]: on })}
      />
    </Satir>
  );
  return (
    <div className="x4a-dim">
      <div
        className="cxi-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslik}
        data-odak="icinde"
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="cxi-pbas">
          <Simge ad="phone" boyut={16} />
          <h2 id={baslik}>{ad}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.uyari.kapat} onClick={onKapat} />
        </div>
        <div className="cxi-govde">
          <p className="cxi-ne">{m.yetkiNe}</p>
          <div className="sgbox">
            {yetki("writes", m.yazar, m.yazarAciklama)}
            {yetki("answers", m.onaylar, m.onaylarAciklama)}
            {telefon.has_hands && yetki("used", m.kullanilsin, m.kullanilsinAciklama)}
            {yetki("reads_vault", m.vaultOkusun, m.vaultOkusunAciklama)}
          </div>
        </div>
        <div className="cxi-dugmeler">
          <span className="sp" />
          <button ref={kapat} type="button" className="btn2 pri" onClick={onKapat}>
            {m.bitti}
          </button>
        </div>
      </div>
    </div>
  );
}
