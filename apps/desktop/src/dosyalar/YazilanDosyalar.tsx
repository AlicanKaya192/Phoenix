import { useContext, useState } from "react";
import { Simge } from "../ortak/Simge";
import { goreliYol, KlasorBaglami } from "../sohbet/arac";
import { useDosyaAcma } from "./DosyaBaglantisi";
import { adVeKlasor } from "./dosyaYolu";
import { useDosyaMetinleri } from "./metinler";
import type { Yazilan } from "./yazilanlar";
import "./dosyalar.css";

/** More of them are one press away. */
const GORUNEN = 3;

/** Under an answer: the files that came of it, each opened by pressing it. */
export function YazilanDosyalar({ dosyalar }: { dosyalar: readonly Yazilan[] }) {
  const m = useDosyaMetinleri();
  const [hepsi, setHepsi] = useState(false);
  const gorunen = hepsi ? dosyalar : dosyalar.slice(0, GORUNEN);
  const kalan = dosyalar.length - gorunen.length;
  if (dosyalar.length === 0) {
    return null;
  }
  return (
    <ul className="dosyalar" aria-label={m.dosyalar}>
      {gorunen.map((dosya) => (
        <li key={dosya.yol}>
          <Dosya dosya={dosya} />
        </li>
      ))}
      {kalan > 0 && (
        <li>
          <button type="button" className="dosya-kalan" onClick={() => setHepsi(true)}>
            {m.kalan(kalan)}
          </button>
        </li>
      )}
    </ul>
  );
}

function Dosya({ dosya: { yol, degisti } }: { dosya: Yazilan }) {
  const m = useDosyaMetinleri();
  const kok = useContext(KlasorBaglami);
  const { ac, acilmadi } = useDosyaAcma(yol);
  const { ad, klasor } = adVeKlasor(goreliYol(yol, kok));
  const icerik = (
    <>
      <Simge ad="file" boyut={16} />
      <span className="dosya-ad">{ad}</span>
      {klasor && <span className="dosya-klasor">{klasor}</span>}
      <span className={acilmadi ? "dosya-yok" : "dosya-hal"} role={acilmadi ? "status" : undefined}>
        {acilmadi ? m.acilmadi : degisti ? m.guncellendi : m.kaydedildi}
      </span>
    </>
  );
  return ac ? (
    <button type="button" className="dosya" title={yol} onClick={() => void ac()}>
      {icerik}
    </button>
  ) : (
    <div className="dosya" title={yol}>
      {icerik}
    </div>
  );
}
