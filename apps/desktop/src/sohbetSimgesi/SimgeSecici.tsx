import { type KeyboardEvent, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useSimgeMetinleri } from "./metinler";
import { SohbetSimgesi } from "./SohbetSimgesi";
import {
  CIZIM_ADLARI,
  type CizimAdi,
  RENKLER,
  type RenkAdi,
  type SecilenSimge,
  simgeYaz,
} from "./simgeler";

/** Kept free between the box and the window's edge. */
const KENAR = 8;
const SUTUN = 6;
const ADIMLAR: Record<string, number> = {
  ArrowRight: 1,
  ArrowLeft: -1,
  ArrowDown: SUTUN,
  ArrowUp: -SUTUN,
};

interface SimgeSeciciProps {
  baslik: string;
  x: number;
  y: number;
  simge: SecilenSimge | null;
  /** As the core keeps it; an empty one takes it away. */
  onSec: (simge: string) => void;
  onKapat: () => void;
}

/** Where the user picks what stands before a chat's name: a colour, then a drawing in it. */
export function SimgeSecici({ baslik, x, y, simge, onSec, onKapat }: SimgeSeciciProps) {
  const m = useSimgeMetinleri();
  const kimlik = useId();
  const kutu = useRef<HTMLDivElement>(null);
  const [yer, setYer] = useState({ left: x, top: y });
  const [renk, setRenk] = useState<RenkAdi>(simge?.renk ?? "turuncu");
  useLayoutEffect(() => {
    const { offsetWidth = 0, offsetHeight = 0 } = kutu.current ?? {};
    setYer({
      left: Math.max(KENAR, Math.min(x, window.innerWidth - offsetWidth - KENAR)),
      top: Math.max(KENAR, Math.min(y, window.innerHeight - offsetHeight - KENAR)),
    });
  }, [x, y]);
  useEffect(() => {
    const onceki = document.activeElement;
    const secili = kutu.current?.querySelector<HTMLElement>(".ssimge-izgara [aria-pressed=true]");
    (secili ?? kutu.current?.querySelector<HTMLElement>(".ssimge-izgara button"))?.focus();
    const disarida = (olay: Event) => {
      if (!kutu.current?.contains(olay.target as Node)) {
        onKapat();
      }
    };
    document.addEventListener("pointerdown", disarida);
    window.addEventListener("resize", onKapat);
    return () => {
      document.removeEventListener("pointerdown", disarida);
      window.removeEventListener("resize", onKapat);
      if (onceki instanceof HTMLElement) {
        onceki.focus();
      }
    };
  }, [onKapat]);
  const sec = (cizim: CizimAdi) => {
    onSec(simgeYaz({ cizim, renk }));
    onKapat();
  };
  const gez = (olay: KeyboardEvent<HTMLElement>) => {
    const adim = ADIMLAR[olay.key];
    const hepsi = [...olay.currentTarget.querySelectorAll<HTMLElement>("button")];
    const sira = hepsi.indexOf(document.activeElement as HTMLElement);
    if (adim !== undefined && sira >= 0) {
      olay.preventDefault();
      hepsi[sira + adim]?.focus();
    }
  };
  return (
    <div
      ref={kutu}
      className="acilir-kutu ssimge-kutu"
      style={yer}
      role="dialog"
      aria-label={m.baslik(baslik)}
      onKeyDown={(olay) => {
        if (olay.key === "Escape") {
          olay.stopPropagation();
          onKapat();
        }
      }}
    >
      <div className="ssimge-renkler" role="radiogroup" aria-label={m.renk}>
        {RENKLER.map((ad) => (
          <input
            key={ad}
            type="radio"
            className="ssimge-renk ssimge"
            name={kimlik}
            data-renk={ad}
            checked={ad === renk}
            aria-label={m.renkler[ad]}
            title={m.renkler[ad]}
            onChange={() => setRenk(ad)}
          />
        ))}
      </div>
      {/* biome-ignore lint/a11y/noStaticElementInteractions: the arrows go from one button to the next */}
      <div className="ssimge-izgara" onKeyDown={gez}>
        {CIZIM_ADLARI.map((cizim) => (
          <button
            key={cizim}
            type="button"
            aria-label={m.cizimler[cizim]}
            title={m.cizimler[cizim]}
            aria-pressed={simge?.cizim === cizim}
            onClick={() => sec(cizim)}
          >
            <SohbetSimgesi simge={{ cizim, renk }} boyut={18} />
          </button>
        ))}
      </div>
      {simge && (
        <button
          type="button"
          className="acilir-oge"
          onClick={() => {
            onSec("");
            onKapat();
          }}
        >
          {m.kaldir}
        </button>
      )}
    </div>
  );
}
