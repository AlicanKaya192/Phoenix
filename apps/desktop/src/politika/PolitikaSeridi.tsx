import { useContext, useId } from "react";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { PolicyState } from "../protokol/uretilen/PolicyState";
import { PolitikaBaglami } from "./kilitler";
import { usePolitikaMetinleri } from "./metinler";
import type { PolitikaMetinleri } from "./metinler/tr";
import "./politika.css";

/** What is wrong with the file and on which line; nothing it says is repeated. */
export function politikaSorunu(
  { line, problem }: Extract<PolicyState, { kind: "broken" }>,
  m: PolitikaMetinleri,
): string {
  return line === null ? m.sorunlar[problem] : `${m.satir(line)}: ${m.sorunlar[problem]}`;
}

interface PolitikaSeridiProps {
  onYenidenOku?: () => void;
  bekliyor?: boolean;
}

/** Says that a policy file holds the settings, or what is wrong with it (v5c.py `politika`). */
export function PolitikaSeridi({ onYenidenOku, bekliyor = false }: PolitikaSeridiProps) {
  const politika = useContext(PolitikaBaglami);
  const m = usePolitikaMetinleri();
  const baslik = useId();
  if (!politika || politika.state.kind === "absent") {
    return null;
  }
  const { path, state } = politika;
  const bozuk = state.kind === "broken";
  const sorun = bozuk && politikaSorunu(state, m);
  return (
    <section className={bozuk ? "pol-serit pol-bozuk" : "pol-serit"} aria-labelledby={baslik}>
      <Simge ad={bozuk ? "alert" : "lock"} boyut={16} />
      {/* What reading again brought is told without a look at the screen. */}
      <div className="pcol pol-ne" role="status">
        <b id={baslik}>{bozuk ? m.okunamadi : m.etkin}</b>
        {/* There is no path where the system did not name one. */}
        <span className="mono">{[path, sorun].filter(Boolean).join(" · ")}</span>
      </div>
      <span className="pol-aciklama">{bozuk ? m.okunamadiAciklama : m.etkinAciklama}</span>
      {bozuk && (
        <IkincilDugme devreDisi={bekliyor} onClick={onYenidenOku}>
          {m.yenidenOku}
        </IkincilDugme>
      )}
    </section>
  );
}
