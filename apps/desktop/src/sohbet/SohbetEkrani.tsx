import type { ReactNode } from "react";
import "./sohbet.css";
import { useSohbetMetinleri } from "./metinler";

interface SohbetEkraniProps {
  ust: ReactNode;
  yazmaKutusu: ReactNode;
  children: ReactNode;
}

/** The main area: header, the scrolling flow, and the composer under it. */
export function SohbetEkrani({ ust, yazmaKutusu, children }: SohbetEkraniProps) {
  const m = useSohbetMetinleri();
  return (
    <main className="main">
      {ust}
      <section className="scroll" aria-label={m.akis}>
        <div className="col">{children}</div>
      </section>
      {yazmaKutusu}
    </main>
  );
}
