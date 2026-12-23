import { useContext } from "react";
import { DilBaglami } from "../../dil/dil";
import { Simge } from "../../ortak/Simge";
import type { AskedBefore } from "../../protokol/uretilen/AskedBefore";
import { useEkipOdasiMetinleri } from "./metinler";
import "./ekipOdasi.css";

interface TirmanisProps {
  oncekiler: readonly AskedBefore[];
  /** Whether the question still waits for the user. */
  bekliyor: boolean;
}

/** Whom a stuck agent asked before the user (v5e.py `x5e-steps`). */
export function Tirmanis({ oncekiler, bekliyor }: TirmanisProps) {
  const { tirmanis: m } = useEkipOdasiMetinleri();
  const saat = new Intl.DateTimeFormat(useContext(DilBaglami), {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  if (oncekiler.length === 0) {
    return null;
  }
  return (
    <ol className="eko-adimlar">
      {oncekiler.map(({ name, at_ms }) => (
        <li key={`${name}-${at_ms}`}>
          <Simge ad="check" boyut={14} kalinlik={2.2} />
          <span>{m.soruldu(name, saat.format(new Date(at_ms)))}</span>
          <span className="faint">{m.birakti}</span>
        </li>
      ))}
      {bekliyor && (
        <li className="on">
          <i className="eko-simdi" />
          <span>{m.simdi}</span>
        </li>
      )}
    </ol>
  );
}
