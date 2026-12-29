import type { ReactNode } from "react";
import { GuncellemeSeridi } from "../guncelleme/GuncellemeSeridi";
import "./sohbet.css";
import { useSohbetMetinleri } from "./metinler";

interface SohbetEkraniProps {
  ust: ReactNode;
  /** A band under the header, such as the goal of the sample data. */
  ustAlt?: ReactNode;
  yazmaKutusu: ReactNode;
  /** The sessions side by side, in place of the one flow. */
  izgara?: ReactNode;
  /** Drawn over the flow, such as where a dragged session can be dropped. */
  ortu?: ReactNode;
  /** The flow is a session's: it opens at the newest message and stays there. */
  sondan?: boolean;
  /** Under the composer of a chat that begins; with it the composer stands in the middle. */
  acilis?: ReactNode;
  /** The flow of the one session shown. */
  children?: ReactNode;
}

/** The main area: header, the scrolling flow, and the composer under it. */
export function SohbetEkrani({
  ust,
  ustAlt,
  yazmaKutusu,
  izgara,
  ortu,
  sondan = false,
  acilis,
  children,
}: SohbetEkraniProps) {
  const m = useSohbetMetinleri();
  return (
    <main className={acilis ? "main acilis" : "main"}>
      {ust}
      <GuncellemeSeridi />
      {ustAlt}
      {izgara || (
        <div className="scroll-yer">
          <section className={sondan ? "scroll sondan" : "scroll"} aria-label={m.akis}>
            <div className="col">{children}</div>
          </section>
          {ortu}
        </div>
      )}
      {yazmaKutusu}
      {acilis && (
        <div className="acilis-alt">
          <div className="col">{acilis}</div>
        </div>
      )}
    </main>
  );
}
