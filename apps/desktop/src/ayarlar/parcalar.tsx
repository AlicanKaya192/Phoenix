import { type ReactNode, useContext, useId } from "react";
import { Simge } from "../ortak/Simge";
import { KilitBaglami, KilitNedeni } from "../politika/KilitNedeni";

// The settings pages' building blocks (v3.py `group`, `row`, `toggle`, `seg`).
// Controls of the design-data mode get no handler and do nothing when pressed.

interface GrupProps {
  baslik: string;
  /** Drawn after the title, such as the design's "Yeniden tara" link. */
  ek?: ReactNode;
  children: ReactNode;
}

export function Grup({ baslik, ek, children }: GrupProps) {
  return (
    <section className="sgrp" aria-label={baslik}>
      <h3>
        {baslik}
        {ek}
      </h3>
      <div className="sgbox">{children}</div>
    </section>
  );
}

interface SatirProps {
  ad: string;
  /** The design draws an empty line when a row has no description. */
  aciklama?: ReactNode;
  /** The question mark that explains the name. */
  yardim?: ReactNode;
  /** Drawn after the name, such as the mark of a loosened setting. */
  isaret?: ReactNode;
  /** The element id, where something else on the page leads to the row. */
  kimlik?: string;
  /** Why the policy file locks the row: it stands for the description and closes the controls. */
  kilit?: string | null;
  children?: ReactNode;
}

export function Satir({
  ad,
  aciklama = "",
  yardim,
  isaret,
  kimlik,
  kilit = null,
  children,
}: SatirProps) {
  const neden = useId();
  const kilitli = kilit !== null;
  return (
    <div className="srow2" id={kimlik}>
      <div className="lbl">
        <div className="ay-ad">
          <b>{ad}</b>
          {yardim}
          {isaret}
        </div>
        {kilitli ? <KilitNedeni kimlik={neden}>{kilit}</KilitNedeni> : <span>{aciklama}</span>}
      </div>
      <div className={kilitli ? "ctl pol-kapali" : "ctl"}>
        <KilitBaglami value={kilitli ? neden : null}>{children}</KilitBaglami>
      </div>
    </div>
  );
}

interface GecisSatiriProps {
  ad: string;
  aciklama?: string;
  onClick?: () => void;
}

/** A row that opens another view, with the design's chevron. */
export function GecisSatiri({ ad, aciklama = "", onClick }: GecisSatiriProps) {
  return (
    <button type="button" className="srow2 ay-gecis" onClick={onClick}>
      <span className="lbl">
        <b>{ad}</b>
        <span>{aciklama}</span>
      </span>
      <span className="ctl">
        <Simge ad="chevr" boyut={16} />
      </span>
    </button>
  );
}

interface AnahtarProps {
  acik: boolean;
  etiket: string;
  onDegistir?: (acik: boolean) => void;
  /** While a change is being saved, the switch waits. */
  bekliyor?: boolean;
  /** Another setting has to be on first. */
  kapali?: boolean;
}

export function Anahtar({
  acik,
  etiket,
  onDegistir,
  bekliyor = false,
  kapali = false,
}: AnahtarProps) {
  const kilit = useContext(KilitBaglami);
  return (
    <button
      type="button"
      role="switch"
      aria-checked={acik}
      aria-label={etiket}
      aria-describedby={kilit ?? undefined}
      aria-busy={bekliyor || undefined}
      className={acik ? "tg on" : "tg"}
      disabled={bekliyor || kapali || kilit !== null}
      onClick={() => onDegistir?.(!acik)}
    >
      <i />
    </button>
  );
}

export interface Secenek<T extends string> {
  deger: T;
  ad: string;
  /** The element id of why this one cannot be chosen. */
  kapaliNedeni?: string;
}

interface SecimProps<T extends string> {
  etiket: string;
  secenekler: readonly Secenek<T>[];
  secili: T;
  onSec?: (deger: T) => void;
  /** While a choice is being saved, the others wait. */
  bekliyor?: boolean;
}

/** The design's segmented control; one choice at a time. */
export function Secim<T extends string>({
  etiket,
  secenekler,
  secili,
  onSec,
  bekliyor = false,
}: SecimProps<T>) {
  const kilit = useContext(KilitBaglami);
  return (
    <fieldset className="seg" aria-label={etiket} aria-busy={bekliyor || undefined}>
      {secenekler.map(({ deger, ad, kapaliNedeni = kilit }) => (
        <button
          key={deger}
          type="button"
          className={deger === secili ? "on" : undefined}
          aria-pressed={deger === secili}
          aria-describedby={kapaliNedeni ?? undefined}
          disabled={bekliyor || kapaliNedeni !== null}
          onClick={() => onSec?.(deger)}
        >
          {ad}
        </button>
      ))}
    </fieldset>
  );
}

interface AcilirProps {
  deger: string;
  mono?: boolean;
}

/** The design's drop-down field, closed; it is named by the value it shows. */
export function Acilir({ deger, mono = false }: AcilirProps) {
  return (
    <button type="button" className={mono ? "select mono" : "select"} aria-haspopup="listbox">
      {deger}
      <Simge ad="chev" boyut={14} />
    </button>
  );
}
