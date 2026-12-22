import { type KeyboardEvent, useEffect, useRef, useState } from "react";
import { oklarlaGez } from "../ortak/acilirMenu";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useYanYanaMetinleri } from "./metinler";
import type { OturumHali } from "./oturumHali";
import { HalSimgesi, Tus } from "./parcalar";

export interface AcilabilirOturum {
  kimlik: string;
  baslik: string;
  hal: OturumHali | null;
}

interface OturumListesiProps {
  /** The sessions no pane shows, in the sidebar's order. */
  oturumlar: AcilabilirOturum[];
  odakta: boolean;
  /** Drawn as if its field had the focus; the design's sample shows it. */
  aramadaCiz?: boolean;
  onAc: (kimlik: string) => void;
  onYeniOturum: () => void;
}

const ARAMA = "input";
const SATIR = ".yy-satir";

/** An empty pane: the other sessions to pick from, and a new one (v6e.py `bos_pano`). */
export function OturumListesi({
  oturumlar,
  odakta,
  aramadaCiz = false,
  onAc,
  onYeniOturum,
}: OturumListesiProps) {
  const m = useYanYanaMetinleri();
  const [arama, setArama] = useState("");
  const alan = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (odakta) {
      alan.current?.focus();
    }
  }, [odakta]);

  const aranan = arama.trim().toLocaleLowerCase();
  const bulunanlar = oturumlar.filter((oturum) =>
    oturum.baslik.toLocaleLowerCase().includes(aranan),
  );
  const ilk = bulunanlar[0];

  const tus = (olay: KeyboardEvent<HTMLDivElement>) => {
    const aramada = olay.target === alan.current;
    if (aramada && olay.key === "Enter" && ilk) {
      olay.preventDefault();
      onAc(ilk.kimlik);
    } else if (!aramada || olay.key === "ArrowDown") {
      oklarlaGez(olay, `${ARAMA}, ${SATIR}`);
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the arrow keys only move between the field and the buttons in it
    <div className={aramadaCiz ? "yy-bos yy-aramada" : "yy-bos"} onKeyDown={tus}>
      <label className="yy-ara">
        <Simge ad="search" boyut={15} />
        <input
          ref={alan}
          type="text"
          aria-label={m.oturumAra}
          placeholder={m.oturumAra}
          value={arama}
          onChange={(olay) => setArama(olay.target.value)}
        />
      </label>
      {ilk ? (
        <ul className="yy-satirlar">
          {bulunanlar.map((oturum) => (
            <li key={oturum.kimlik}>
              <button
                type="button"
                className={oturum === ilk ? "yy-satir yy-ilk" : "yy-satir"}
                onClick={() => onAc(oturum.kimlik)}
              >
                <span className="yy-isaret">{oturum.hal && <HalSimgesi hal={oturum.hal} />}</span>
                <span className="stitle">{oturum.baslik}</span>
                {oturum.hal && <span className="yy-satir-hal">{m.haller[oturum.hal]}</span>}
                {oturum === ilk && (
                  <span className="yy-enter" aria-hidden="true">
                    <Tus>{m.tusEnter}</Tus>
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="yy-yok">{oturumlar.length === 0 ? m.baskaOturumYok : m.sonucYok}</p>
      )}
      <div className="yy-bos-alt">
        <IkincilDugme simge="plus" simgeBoyutu={14} onClick={onYeniOturum}>
          {m.yeniOturum}
        </IkincilDugme>
        <span>{m.surukleNotu}</span>
      </div>
    </div>
  );
}
