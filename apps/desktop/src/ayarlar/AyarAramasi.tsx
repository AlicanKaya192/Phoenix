import { type ReactNode, useState } from "react";
import { parcala, suz } from "../komutlar/suz";
import { Simge } from "../ortak/Simge";
import { useAyarMetinleri } from "./metinler";
import type { AyarYeri } from "./useAyarDizini";

interface AyarAramasiProps {
  dizin: readonly AyarYeri[];
  onAc: (yer: AyarYeri) => void;
  /** What is already written in the field; the design's sample shows it. */
  ilkSorgu?: string;
  /** Drawn at the end of the field. */
  ek?: ReactNode;
  /** The menu, which what was found takes the place of. */
  children: ReactNode;
}

/** The settings' search field, and what it finds instead of the menu while something is asked. */
export function AyarAramasi({ dizin, onAc, ilkSorgu = "", ek, children }: AyarAramasiProps) {
  const m = useAyarMetinleri();
  const [sorgu, setSorgu] = useState(ilkSorgu);
  const araniyor = sorgu.trim() !== "";
  const bulunanlar = araniyor ? suz(dizin, sorgu) : [];
  const ac = (yer: AyarYeri) => {
    setSorgu("");
    onAc(yer);
  };
  return (
    <>
      <label className="ssearch">
        <Simge ad="search" boyut={15} />
        <input
          type="search"
          placeholder={m.ayarlardaAra}
          aria-label={m.ayarlardaAra}
          value={sorgu}
          onChange={(olay) => setSorgu(olay.target.value)}
          onKeyDown={(olay) => {
            if (olay.key === "Enter" && bulunanlar[0]) {
              ac(bulunanlar[0].oge);
            } else if (olay.key === "Escape" && sorgu !== "") {
              // The first press empties the field, the next one is the window's.
              olay.stopPropagation();
              setSorgu("");
            }
          }}
        />
        {ek}
      </label>
      {araniyor ? (
        <nav className="snavs sbul" aria-label={m.ayarlardaAra}>
          {bulunanlar.map(({ oge, araliklar }) => (
            <button
              key={`${oge.sayfa} ${oge.ad}`}
              type="button"
              className="sbul-oge"
              onClick={() => ac(oge)}
            >
              <span className="sbul-ad">
                {parcala(oge.ad, araliklar).map(({ metin, vurgulu, bas }) =>
                  vurgulu ? <mark key={bas}>{metin}</mark> : <span key={bas}>{metin}</span>,
                )}
              </span>
              <span className="sbul-yer">{m.sayfalar[oge.sayfa]}</span>
            </button>
          ))}
          <p className="sbul-yok" role="status">
            {bulunanlar.length === 0 ? m.ayarYok : ""}
          </p>
        </nav>
      ) : (
        children
      )}
    </>
  );
}
