import { type ReactNode, useRef } from "react";
import { useRakamTuslari } from "./kisayollar";
import "./yanYana.css";

interface BolmeIzgarasiProps {
  sutunlar: number;
  /** The tabs above the panes, when some do not fit. */
  sekmeler?: ReactNode;
  /** Nothing covers the panes, so the number keys answer in the focused one. */
  onde?: boolean;
  children: ReactNode;
}

/** The panes side by side (v6e.py `izgara`). */
export function BolmeIzgarasi({ sutunlar, sekmeler, onde = true, children }: BolmeIzgarasiProps) {
  const izgara = useRef<HTMLDivElement>(null);
  useRakamTuslari(izgara, onde);
  return (
    <>
      {sekmeler}
      <div
        ref={izgara}
        className="yy-izgara"
        style={{ gridTemplateColumns: `repeat(${sutunlar}, minmax(0, 1fr))` }}
      >
        {children}
      </div>
    </>
  );
}
