import type { ReactNode } from "react";
import { Simge, type SimgeAdi } from "../ortak/Simge";

interface UstDugmeProps {
  etiket: string;
  onClick: () => void;
  simge?: SimgeAdi;
  /** Drawn in place of the icon. */
  children?: ReactNode;
  acik?: boolean;
}

/** A round button of a page's head; several in an `.mbl-dugmeler` stand as one. */
export function UstDugme({ etiket, onClick, simge, children, acik }: UstDugmeProps) {
  return (
    <button
      type="button"
      className="mbl-yuvarlak"
      aria-label={etiket}
      aria-expanded={acik}
      onClick={onClick}
    >
      {simge ? <Simge ad={simge} boyut={21} /> : children}
    </button>
  );
}
