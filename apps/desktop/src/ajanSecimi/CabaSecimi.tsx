import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { cabaAdi, enCokMu } from "./cabalar";
import { useSecimMetinleri } from "./metinler";
import { Secenek } from "./satirlar";

interface CabaSecimiProps {
  /** Whose model works; its CLI picks the effort when the user does not. */
  ajan: AjanTuru;
  /** The efforts the chosen model can work with, from the least on. */
  duzeyler: readonly string[];
  /** `null` leaves it to the agent. */
  secili: string | null;
  onSec: (caba: string | null) => void;
}

/** How hard the chosen model works. */
export function CabaSecimi({ ajan, duzeyler, secili, onSec }: CabaSecimiProps) {
  const m = useSecimMetinleri();
  return (
    <fieldset className="sec-liste" aria-label={m.caba}>
      <p className="sec-not">{m.cabaAciklama}</p>
      <Secenek
        secili={secili === null}
        title={m.kendisiSecer(AJAN_ADLARI[ajan].urun)}
        onBas={() => onSec(null)}
      >
        <span>{m.cabaVarsayilan}</span>
      </Secenek>
      {duzeyler.map((duzey) => (
        <Secenek key={duzey} secili={duzey === secili} title={duzey} onBas={() => onSec(duzey)}>
          <span>{cabaAdi(m, ajan, duzey)}</span>
          {enCokMu(duzey) && <span className="sec-rozet uyari">{m.cokHarcar}</span>}
        </Secenek>
      ))}
    </fieldset>
  );
}
