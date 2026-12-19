import type { ReactNode } from "react";
import { Logo } from "../ortak/Logo";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useAyarMetinleri } from "./metinler";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "./ayarlar.css";

/** The design's settings menu, in its order (v3.py `SET_NAV`). */
export const AYAR_SAYFALARI = [
  "genel",
  "ajanlar",
  "kurallar",
  "hesaplar",
  "ses",
  "telefon",
  "ada",
  "vault",
  "gorunum",
  "guvenlik",
  "kisayollar",
  "hakkinda",
] as const;
export type AyarSayfasi = (typeof AYAR_SAYFALARI)[number];

/** The pages this task draws; each has its title and description. */
export type CizilenSayfa = "genel" | "hesaplar" | "gorunum" | "guvenlik" | "hakkinda";

const SIMGE: Record<AyarSayfasi, SimgeAdi> = {
  genel: "gear",
  ajanlar: "bot",
  kurallar: "book",
  hesaplar: "key",
  ses: "mic",
  telefon: "phone",
  ada: "island",
  vault: "note",
  gorunum: "palette",
  guvenlik: "lock",
  kisayollar: "kbd",
  hakkinda: "info",
};

interface AyarlarKabuguProps {
  /** The menu's pages; the live app lists only the ones with something working. */
  sayfalar: readonly AyarSayfasi[];
  aktif: CizilenSayfa;
  /**
   * Drawn as the design's frame: with the search field, which searches nothing yet,
   * and growing with its page instead of scrolling it.
   */
  tasarim: boolean;
  onSec?: (sayfa: AyarSayfasi) => void;
  onKapat?: () => void;
  children: ReactNode;
}

/** The settings window: its own menu on the left, the page on the right (v3.py `settings_shell`). */
export function AyarlarKabugu({
  sayfalar,
  aktif,
  tasarim,
  onSec,
  onKapat,
  children,
}: AyarlarKabuguProps) {
  const m = useAyarMetinleri();
  return (
    <div className={tasarim ? "ayarlar tasarim" : "ayarlar"}>
      <aside className="sside" aria-label={m.ayarlar}>
        <div className="brand">
          <Logo size={26} />
          <span className="word">{m.ayarlar}</span>
        </div>
        {tasarim && (
          <label className="ssearch">
            <Simge ad="search" boyut={15} />
            <input type="search" placeholder={m.ayarlardaAra} />
            <span className="kbd">{m.kisayolAyarlar}</span>
          </label>
        )}
        <nav className="snavs">
          {sayfalar.map((sayfa) => (
            <button
              key={sayfa}
              type="button"
              className={sayfa === aktif ? "snav on" : "snav"}
              aria-current={sayfa === aktif ? "page" : undefined}
              onClick={() => onSec?.(sayfa)}
            >
              <Simge ad={SIMGE[sayfa]} />
              <span>{m.sayfalar[sayfa]}</span>
            </button>
          ))}
        </nav>
        <span className="sp" />
        <button type="button" className="back" onClick={onKapat}>
          <Simge ad="chat" boyut={15} />
          {m.sohbeteDon}
        </button>
      </aside>
      <main className="smain">
        <header className="shead">
          <div>
            <h1>{m.sayfalar[aktif]}</h1>
            <p>{m.aciklamalar[aktif]}</p>
          </div>
        </header>
        <div className="sbody">{children}</div>
      </main>
    </div>
  );
}
