import { useState } from "react";
import { useDilSecimi } from "../dil/DilSaglayici";
import { DILLER, type Dil } from "../dil/dil";
import { THEMES, type ThemeChoice } from "../tema/tema";
import type { MobilKabuk } from "./kabuk";
import { useMobilMetinleri } from "./metinler";
import type { Bilgisayar } from "./useBilgisayar";

interface MobilAyarlarProps {
  kabuk: MobilKabuk;
  bilgisayar: Bilgisayar;
  tema: ThemeChoice;
  onTema: (tema: ThemeChoice) => void;
}

/** Each language by its own name, for whoever reads only that one. */
function dilinAdi(dil: Dil): string {
  return new Intl.DisplayNames([dil], { type: "language" }).of(dil) ?? dil;
}

export function MobilAyarlar({ kabuk, bilgisayar, tema, onTema }: MobilAyarlarProps) {
  const m = useMobilMetinleri();
  const [dil, dilDegistir] = useDilSecimi();
  const [soruyor, setSoruyor] = useState(false);
  const unut = async () => {
    await kabuk.unut();
    await bilgisayar.yenile();
  };
  return (
    <>
      <section className="mbl-grup">
        <h2>{m.bilgisayar}</h2>
        <div className="mbl-kart">
          <b>{bilgisayar.ad}</b>
          <p>{soruyor ? m.unutEmin : m.unutAciklama}</p>
          {soruyor ? (
            <div className="mbl-iki">
              <button type="button" className="mbl-dugme" onClick={() => setSoruyor(false)}>
                {m.vazgec}
              </button>
              <button type="button" className="mbl-dugme mbl-ana" onClick={() => void unut()}>
                {m.unut}
              </button>
            </div>
          ) : (
            <button type="button" className="mbl-dugme" onClick={() => setSoruyor(true)}>
              {m.unut}
            </button>
          )}
        </div>
      </section>
      <section className="mbl-grup">
        <label className="mbl-alan">
          <span>{m.tema}</span>
          <select value={tema} onChange={(olay) => onTema(olay.target.value as ThemeChoice)}>
            {THEMES.map((aday) => (
              <option key={aday} value={aday}>
                {m.temalar[aday]}
              </option>
            ))}
            <option value="sistem">{m.sistem}</option>
          </select>
        </label>
        <label className="mbl-alan">
          <span>{m.dil}</span>
          <select value={dil} onChange={(olay) => dilDegistir(olay.target.value as Dil)}>
            {DILLER.map((aday) => (
              <option key={aday} value={aday}>
                {dilinAdi(aday)}
              </option>
            ))}
          </select>
        </label>
      </section>
    </>
  );
}
