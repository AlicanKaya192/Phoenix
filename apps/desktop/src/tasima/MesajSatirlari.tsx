import { AJAN_ADLARI } from "../ortak/ajanlar";
import type { MovedMessage } from "../protokol/uretilen/MovedMessage";
import type { Speaker } from "../protokol/uretilen/Speaker";
import { useTasimaMetinleri } from "./metinler";
import type { TasimaMetinleri } from "./metinler/tr";
import "./tasima.css";

function konusan(m: TasimaMetinleri, kim: Speaker): string {
  switch (kim.kind) {
    case "user":
      return m.sen;
    case "agent":
      return AJAN_ADLARI[kim.agent].ad;
    case "tools":
      return m.araclar(AJAN_ADLARI[kim.agent].ad);
  }
}

interface MesajSatirlariProps {
  mesajlar: readonly MovedMessage[];
  /** Each message whole, rather than its beginning on one line. */
  tam?: boolean;
}

/** Who said what, as plain text: nothing an agent wrote is drawn as anything else. */
export function MesajSatirlari({ mesajlar, tam = false }: MesajSatirlariProps) {
  const m = useTasimaMetinleri();
  return mesajlar.map(({ from, text }, sira) => (
    // The messages never change once they are here.
    // biome-ignore lint/suspicious/noArrayIndexKey: see above
    <div key={sira} className={tam ? "tas-mesaj tam" : "tas-mesaj"}>
      <b>{konusan(m, from)}</b>
      <span>{text}</span>
    </div>
  ));
}
