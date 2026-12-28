import type { ReactNode } from "react";
import { Simge } from "../ortak/Simge";

interface SecenekProps {
  secili: boolean;
  onBas: () => void;
  title?: string;
  /** The digit that picks it too. */
  rakam?: number;
  children: ReactNode;
}

/** Something to choose: its name, and the mark once it is chosen. */
export function Secenek({ secili, onBas, title, rakam, children }: SecenekProps) {
  return (
    <button
      type="button"
      className="sec-satir"
      aria-pressed={secili}
      aria-keyshortcuts={rakam?.toString()}
      title={title}
      onClick={onBas}
    >
      {children}
      <span className="sp" />
      {secili ? (
        <Simge ad="check" boyut={16} kalinlik={2.2} renk="var(--accent)" />
      ) : (
        rakam !== undefined && (
          <span className="sec-rakam" aria-hidden="true">
            {rakam}
          </span>
        )
      )}
    </button>
  );
}

interface AcanProps {
  /** The name of what it opens. */
  yanda: string;
  acik: boolean;
  /** Pressed, or reached with the keys. */
  onAc: () => void;
  /** The pointer came to rest on it. */
  onUzerinde: () => void;
  etiket?: string;
  children: ReactNode;
}

/** A row with more beside it. */
export function Acan({ yanda, acik, onAc, onUzerinde, etiket, children }: AcanProps) {
  return (
    <button
      type="button"
      className="sec-satir sec-acan"
      data-yanda={yanda}
      aria-haspopup="true"
      aria-expanded={acik}
      aria-label={etiket}
      title={etiket}
      onClick={onAc}
      onPointerEnter={onUzerinde}
    >
      {children}
      <Simge ad="chevr" boyut={15} />
    </button>
  );
}
