import type { ReactNode, Ref } from "react";
import { Simge, type SimgeAdi } from "./Simge";

interface SimgeDugmesiProps {
  simge: SimgeAdi;
  /** The accessible name; an icon alone says nothing to a screen reader. */
  etiket: string;
  boyut?: number;
  kalinlik?: number;
  cesit?: "duz" | "cerceveli";
  devreDisi?: boolean;
  onClick?: () => void;
  ref?: Ref<HTMLButtonElement>;
  children?: ReactNode;
}

/** Buttons the design shows but this version does not wire yet do nothing when pressed. */
export function SimgeDugmesi({
  simge,
  etiket,
  boyut = 16,
  kalinlik,
  cesit = "duz",
  devreDisi = false,
  onClick,
  ref,
  children,
}: SimgeDugmesiProps) {
  return (
    <button
      ref={ref}
      type="button"
      className={cesit === "cerceveli" ? "ibtn b" : "ibtn"}
      aria-label={etiket}
      title={etiket}
      disabled={devreDisi}
      onClick={onClick}
    >
      <Simge ad={simge} boyut={boyut} kalinlik={kalinlik} />
      {children}
    </button>
  );
}

interface IkincilDugmeProps {
  simge?: SimgeAdi;
  simgeBoyutu?: number;
  cesit?: "normal" | "birincil";
  onClick?: () => void;
  children: ReactNode;
  /** Drawn but not clickable, as when nothing is chosen yet. */
  devreDisi?: boolean;
  /** The accessible name, where the same words stand on more than one button. */
  etiket?: string;
  /** The tooltip, where a narrow window leaves only the icon. */
  ipucu?: string;
}

export function IkincilDugme({
  simge,
  simgeBoyutu = 15,
  cesit = "normal",
  devreDisi = false,
  etiket,
  ipucu,
  onClick,
  children,
}: IkincilDugmeProps) {
  return (
    <button
      type="button"
      className={cesit === "birincil" ? "btn2 pri" : "btn2"}
      disabled={devreDisi}
      aria-label={etiket}
      title={ipucu}
      onClick={onClick}
    >
      {simge && <Simge ad={simge} boyut={simgeBoyutu} />}
      {children}
    </button>
  );
}
