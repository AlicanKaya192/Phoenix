import { type ReactNode, useContext } from "react";
import { Logo } from "../ortak/Logo";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { usePencereMetinleri } from "./metinler";
import { PencereBaglami } from "./usePencere";
import "../ortak/ortak.css";
import "./pencere.css";

/** The brand's name is the same in every language. */
const MARKA = "Phoenix";

interface PencereProps {
  /** The screen under the bar; the bar's left part is as wide as that screen's menu. */
  yerlesim: "sohbet" | "ayarlar" | "oda";
  /** Shown at the start of the bar's left part, before the mark. */
  bas?: ReactNode;
  /** Shown at the end of it. */
  ek?: ReactNode;
  children: ReactNode;
}

/**
 * The window: Phoenix's own title bar and the screen under it (v6a.py `pencereli`).
 * Tauri moves the window by the bar and fills the screen on a double click. Where
 * the system draws the frame, the bar only carries the name.
 */
export function Pencere({ yerlesim, bas, ek, children }: PencereProps) {
  const { kendiCercevesi, odakta } = useContext(PencereBaglami);
  return (
    <div className={`pencere pencere-${yerlesim}${kendiCercevesi ? " dugmeli" : ""}`}>
      <header
        className={odakta ? "pencere-serit" : "pencere-serit odak-disi"}
        data-tauri-drag-region={kendiCercevesi ? "deep" : undefined}
      >
        <div className="pencere-sol">
          {bas}
          <Logo size={18} tekRenk={odakta ? undefined : "var(--muted)"} />
          <span className="pencere-ad">{MARKA}</span>
          <span className="sp" />
          {ek}
        </div>
        {kendiCercevesi && <PencereDugmeleri />}
      </header>
      {children}
    </div>
  );
}

function PencereDugmeleri() {
  const m = usePencereMetinleri();
  const { kaplamis, onKucult, onKapla, onKapat } = useContext(PencereBaglami);
  return (
    <div className="pencere-dugmeler">
      <PencereDugmesi simge="kucult" etiket={m.kucult} onClick={onKucult} />
      <PencereDugmesi
        simge={kaplamis ? "onceki" : "kapla"}
        etiket={kaplamis ? m.oncekiBoyut : m.kapla}
        onClick={onKapla}
      />
      <PencereDugmesi simge="kapat" etiket={m.kapat} onClick={onKapat} />
    </div>
  );
}

interface PencereDugmesiProps {
  simge: Extract<SimgeAdi, "kucult" | "kapla" | "onceki" | "kapat">;
  etiket: string;
  onClick: () => void;
}

function PencereDugmesi({ simge, etiket, onClick }: PencereDugmesiProps) {
  return (
    <button
      type="button"
      className={simge === "kapat" ? "pencere-dugme kapat" : "pencere-dugme"}
      aria-label={etiket}
      onClick={onClick}
    >
      <Simge ad={simge} kalinlik={1.2} />
    </button>
  );
}
