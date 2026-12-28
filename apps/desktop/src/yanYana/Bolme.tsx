import type { FocusEvent, PointerEvent, ReactNode } from "react";
import type { Baglam } from "../baglam/dokum";
import { AjanLogosu } from "../ortak/AjanLogosu";
import type { AjanTuru } from "../ortak/ajanlar";
import { Halka } from "../ortak/Halka";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { BolmeMenusu, type BolmeMenusuIslevleri } from "./BolmeMenusu";
import { useYanYanaMetinleri } from "./metinler";
import type { OturumHali } from "./oturumHali";
import { BolmeNo, HalRozeti } from "./parcalar";
import type { BirakmaYeri } from "./useSurukleme";
import "./yanYana.css";

export interface BolmeYeri {
  no: number;
  /** The user writes in this pane. */
  odakta: boolean;
  /** How many of the grid's columns it spans; `null` while it is a tab. */
  pay: number | null;
  /** Where a dragged session lands when it is dropped here; absent when nothing can be. */
  birakma?: { yer: BirakmaYeri; ustunde: boolean };
  onOdak: () => void;
  onKapat: () => void;
}

interface BolmeCercevesiProps extends BolmeYeri {
  /** What the pane is called: its session, or that it is empty. */
  ad: string;
  baslik: string;
  hal: OturumHali | null;
  /** The buttons before the one that closes it. */
  menu?: ReactNode;
  children: ReactNode;
}

const DUGMELER = "yy-dugmeler";

/** The frame every pane has: its number, title and state, and its buttons (v6e.py `pano`). */
function BolmeCercevesi({
  no,
  odakta,
  pay,
  birakma,
  onOdak,
  onKapat,
  ad,
  baslik,
  hal,
  menu,
  children,
}: BolmeCercevesiProps) {
  const m = useYanYanaMetinleri();
  // Closing another pane or opening its menu leaves the writing where it is.
  const odagiAl = (olay: PointerEvent | FocusEvent) => {
    if (!(olay.target as Element).closest(`.${DUGMELER}`)) {
      onOdak();
    }
  };
  const sinif = ["yy-bolme", odakta && "yy-odak", hal === "onay" && "yy-onayli"];
  return (
    <section
      className={sinif.filter(Boolean).join(" ")}
      aria-label={m.bolme(no, ad)}
      aria-current={odakta ? "true" : undefined}
      data-odakta={odakta ? "" : undefined}
      data-birakma={birakma?.yer}
      hidden={pay === null}
      style={pay === null ? undefined : { gridColumn: `span ${pay}` }}
      onPointerDown={odagiAl}
      onFocus={odagiAl}
    >
      <header className="yy-bas">
        <BolmeNo no={no} odakta={odakta} />
        <b className="yy-baslik">{baslik}</b>
        {hal && <HalRozeti hal={hal} />}
        <span className={DUGMELER}>
          {menu}
          <button
            type="button"
            className="yy-dugme"
            aria-label={m.kapat}
            title={m.kapat}
            onClick={onKapat}
          >
            <Simge ad="x" boyut={14} />
          </button>
        </span>
      </header>
      {children}
      {birakma?.ustunde && (
        <div className="yy-birak yy-birak-bolme">
          <b>{m.bolmeyeBirak}</b>
        </div>
      )}
    </section>
  );
}

interface OturumBolmesiProps extends BolmeYeri, BolmeMenusuIslevleri {
  baslik: string;
  /** `null` for a session that is only read: what it does is not known. */
  hal: OturumHali | null;
  ajanlar: AjanTuru[];
  /** The agent and its model, as the footer names them. */
  ajanMetni: string;
  baglam: Baglam | null;
  /** Whether the composer can write to this session. */
  yazilabilir: boolean;
  menuAcik?: boolean;
  /** The session's flow; the newest is at the bottom and stays in sight. */
  children: ReactNode;
}

/** A pane with a session in it. */
export function OturumBolmesi({
  hal,
  ajanlar,
  ajanMetni,
  baglam,
  yazilabilir,
  menuAcik,
  onTekBasina,
  onDegistir,
  children,
  ...yer
}: OturumBolmesiProps) {
  const m = useYanYanaMetinleri();
  const sohbet = useSohbetMetinleri();
  return (
    <BolmeCercevesi
      {...yer}
      ad={yer.baslik}
      hal={hal}
      menu={
        <BolmeMenusu
          onTekBasina={onTekBasina}
          onDegistir={onDegistir}
          onKapat={yer.onKapat}
          ilkAcik={menuAcik}
        />
      }
    >
      <div className="yy-kaydir">
        <div className="yy-akis">
          {children}
          {hal === "onay" && !yer.odakta && <div className="yy-not">{m.rakamNotu}</div>}
        </div>
      </div>
      <footer className="yy-alt">
        <span className="stack">
          {ajanlar.map((ajan) => (
            <AjanLogosu key={ajan} tur={ajan} boyut={16} halka="var(--surface)" />
          ))}
        </span>
        <span className="yy-ajan">{ajanMetni}</span>
        <span className="sp" />
        {yer.odakta && yazilabilir && (
          <span className="yy-buraya">
            <Simge ad="edit" boyut={12} kalinlik={2} />
            {m.burayaYaziyorsun}
          </span>
        )}
        {baglam && (
          <span className="yy-ctx">
            <Halka yuzde={baglam.yuzde} boyut={14} kalinlik={2.2} />
            <span className="yy-yuzde mono">{sohbet.yuzde(baglam.yuzde)}</span>
          </span>
        )}
      </footer>
    </BolmeCercevesi>
  );
}

interface BosBolmeCercevesiProps extends BolmeYeri {
  /** A new session is about to be written here. */
  yeni?: boolean;
  children: ReactNode;
}

/** A pane without a session. */
export function BosBolmeCercevesi({ yeni = false, children, ...yer }: BosBolmeCercevesiProps) {
  const m = useYanYanaMetinleri();
  return (
    <BolmeCercevesi
      {...yer}
      ad={yeni ? m.yeniOturum : m.bos}
      baslik={yeni ? m.yeniOturum : m.bosBolme}
      hal={null}
    >
      {children}
    </BolmeCercevesi>
  );
}
