import type { ReactNode, Ref } from "react";
import { useKisayolYazisi } from "../komutlar/kisayollar";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { Pencere } from "../pencere/Pencere";
import { AyarAramasi } from "./AyarAramasi";
import { useAyarMetinleri } from "./metinler";
import type { AyarYeri } from "./useAyarDizini";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "./ayarlar.css";

/** The design's settings menu, in its order (v5_parti3.py `AYAR_MENUSU`). */
export const AYAR_SAYFALARI = [
  "genel",
  "ajanlar",
  "kurallar",
  "komutlar",
  "hesaplar",
  "mcp",
  "eklentiler",
  "ses",
  "telefon",
  "cihazlar",
  "ada",
  "vault",
  "hafiza",
  "gorunum",
  "guvenlik",
  "tetikleyiciler",
  "yedek",
  "kisayollar",
  "hakkinda",
] as const;
export type AyarSayfasi = (typeof AYAR_SAYFALARI)[number];

/** The pages this task draws; each has its title and description. */
export type CizilenSayfa =
  | "genel"
  | "ajanlar"
  | "kurallar"
  | "komutlar"
  | "hesaplar"
  | "mcp"
  | "eklentiler"
  | "telefon"
  | "ada"
  | "vault"
  | "hafiza"
  | "gorunum"
  | "guvenlik"
  | "tetikleyiciler"
  | "yedek"
  | "kisayollar"
  | "hakkinda";

const SIMGE: Record<AyarSayfasi, SimgeAdi> = {
  genel: "gear",
  ajanlar: "bot",
  kurallar: "book",
  komutlar: "term",
  hesaplar: "key",
  mcp: "fis",
  eklentiler: "parca",
  ses: "mic",
  telefon: "phone",
  cihazlar: "monitor",
  ada: "island",
  vault: "note",
  hafiza: "hafiza",
  gorunum: "palette",
  guvenlik: "lock",
  tetikleyiciler: "simsek",
  yedek: "yedek",
  kisayollar: "kbd",
  hakkinda: "info",
};

const ARAMASIZ = { dizin: [], onAc: () => {} };

interface AyarlarKabuguProps {
  /** The menu's pages; the live app lists only the ones with something working. */
  sayfalar: readonly AyarSayfasi[];
  aktif: CizilenSayfa;
  /** Drawn as the design's frame: growing with its page instead of scrolling it. */
  tasarim: boolean;
  /** What can be searched, and what is done with what the user picks of it. */
  arama?: { dizin: readonly AyarYeri[]; onAc: (yer: AyarYeri) => void; ilkSorgu?: string };
  govdeRef?: Ref<HTMLDivElement>;
  onSec?: (sayfa: AyarSayfasi) => void;
  onKapat?: () => void;
  children: ReactNode;
}

/** The settings window: its own menu on the left, the page on the right (v3.py `settings_shell`). */
export function AyarlarKabugu({
  sayfalar,
  aktif,
  tasarim,
  arama = ARAMASIZ,
  govdeRef,
  onSec,
  onKapat,
  children,
}: AyarlarKabuguProps) {
  const m = useAyarMetinleri();
  const kisayol = useKisayolYazisi("ayarlar");
  return (
    <Pencere yerlesim="ayarlar">
      <div className={tasarim ? "ayarlar tasarim" : "ayarlar"}>
        <aside className="sside" aria-label={m.ayarlar}>
          <div className="brand">
            <span className="word">{m.ayarlar}</span>
          </div>
          <AyarAramasi {...arama} ek={tasarim && kisayol && <span className="kbd">{kisayol}</span>}>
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
          </AyarAramasi>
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
          <div className="sbody" ref={govdeRef}>
            {children}
          </div>
        </main>
      </div>
    </Pencere>
  );
}
