import {
  type CSSProperties,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useTerminalMetinleri } from "./metinler";
import {
  EN_AZ_YUKSEKLIK,
  ILK_YUKSEKLIK,
  kayitliYukseklik,
  terminalYuksekligi,
  USTE_KALAN,
  yuksekligiKaydet,
} from "./yukseklik";
import "./terminal.css";

/** How far one press of an arrow key moves the edge. */
const ADIM = 16;

export interface CerceveSekmesi {
  no: number;
  ad: string;
  klasor: string;
}

interface TerminalCercevesiProps {
  sekmeler: readonly CerceveSekmesi[];
  secili: number | null;
  onSec: (no: number) => void;
  onSekmeKapat: (no: number) => void;
  onYeni: () => void;
  onKapat: () => void;
  /** It has the whole column; otherwise its upper edge can be drawn. */
  dolu: boolean;
  /** Over the terminal: what to do with the words marked in it. */
  secim?: ReactNode;
  /** The terminal itself, or what stands there without one. */
  children: ReactNode;
}

/** The terminals' tabs and the one shown (v5b.py `terminal`), in the column beside the chat. */
export function TerminalCercevesi({
  sekmeler,
  secili,
  onSec,
  onSekmeKapat,
  onYeni,
  onKapat,
  dolu,
  secim,
  children,
}: TerminalCercevesiProps) {
  const m = useTerminalMetinleri();
  const [yukseklik, setYukseklik] = useState(kayitliYukseklik);
  const stil = {
    "--trm-yukseklik": `${yukseklik}px`,
    "--trm-en-az": `${EN_AZ_YUKSEKLIK}px`,
    "--trm-uste-kalan": `${USTE_KALAN}px`,
  } as CSSProperties;
  return (
    <section className={dolu ? "trm dolu" : "trm"} aria-label={m.terminal} style={stil}>
      {!dolu && <UstKenar yukseklik={yukseklik} onYukseklik={setYukseklik} />}
      <div className="trm-bas">
        <div className="trm-sekmeler">
          {sekmeler.map(({ no, ad, klasor }) => (
            <span key={no} className={no === secili ? "trm-sekme on" : "trm-sekme"}>
              <button
                type="button"
                className="trm-sekme-ad"
                aria-pressed={no === secili}
                title={[ad, klasor].filter(Boolean).join(" · ")}
                onClick={() => onSec(no)}
              >
                <Simge ad="term" boyut={14} />
                <span>{[ad, klasor].filter(Boolean).join(" · ")}</span>
              </button>
              <button
                type="button"
                className="trm-sekme-x"
                aria-label={m.sekmeyiKapat(ad)}
                title={m.sekmeyiKapat(ad)}
                onClick={() => onSekmeKapat(no)}
              >
                <Simge ad="x" boyut={12} />
              </button>
            </span>
          ))}
        </div>
        <SimgeDugmesi simge="plus" boyut={15} etiket={m.yeni} onClick={onYeni} />
        <span className="sp" />
        <span className="trm-not" title={m.gormez}>
          <Simge ad="lock" boyut={13} />
          <span>{m.gormez}</span>
        </span>
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={onKapat} />
      </div>
      <div className="trm-govde">
        {children}
        {secim}
      </div>
      <p className="trm-alt" title={m.uzaktanAcilmaz}>
        {m.uzaktanAcilmaz}
      </p>
    </section>
  );
}

interface UstKenarProps {
  yukseklik: number;
  onYukseklik: (yukseklik: number) => void;
}

/** The edge the panel is drawn taller or shorter by. */
function UstKenar({ yukseklik, onYukseklik }: UstKenarProps) {
  const m = useTerminalMetinleri();
  const oge = useRef<HTMLDivElement>(null);
  const tutulan = useRef<{ y: number; yukseklik: number } | null>(null);

  const ayarla = (istenen: number) => {
    const toplam = oge.current?.parentElement?.parentElement?.clientHeight;
    const yeni = terminalYuksekligi(istenen, toplam || Number.MAX_SAFE_INTEGER);
    onYukseklik(yeni);
    return yeni;
  };
  const tut = (olay: PointerEvent<HTMLElement>) => {
    if (olay.button === 0) {
      olay.currentTarget.setPointerCapture(olay.pointerId);
      const gorunen = oge.current?.parentElement?.clientHeight || yukseklik;
      tutulan.current = { y: olay.clientY, yukseklik: gorunen };
    }
  };
  const cek = (olay: PointerEvent) => {
    if (tutulan.current) {
      ayarla(tutulan.current.yukseklik + tutulan.current.y - olay.clientY);
    }
  };
  const birak = (olay: PointerEvent) => {
    if (tutulan.current && tutulan.current.y !== olay.clientY) {
      yuksekligiKaydet(ayarla(tutulan.current.yukseklik + tutulan.current.y - olay.clientY));
    }
    tutulan.current = null;
  };
  const tus = (olay: KeyboardEvent) => {
    const fark = { ArrowUp: ADIM, ArrowDown: -ADIM }[olay.key];
    if (fark !== undefined) {
      olay.preventDefault();
      yuksekligiKaydet(ayarla(yukseklik + fark));
    }
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: an edge that is moved, not a rule between texts
    <div
      ref={oge}
      role="separator"
      className="trm-kenar"
      tabIndex={0}
      aria-orientation="horizontal"
      aria-label={m.yukseklik}
      aria-valuemin={EN_AZ_YUKSEKLIK}
      aria-valuenow={yukseklik}
      onPointerDown={tut}
      onPointerMove={cek}
      onPointerUp={birak}
      onPointerCancel={birak}
      onDoubleClick={() => yuksekligiKaydet(ayarla(ILK_YUKSEKLIK))}
      onKeyDown={tus}
    />
  );
}
