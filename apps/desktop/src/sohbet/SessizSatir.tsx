import { useAdaMetinleri } from "../ada/metinler";
import type { SessizCalisma } from "../durum/sessizCalisma";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Kim } from "./Kim";

interface SessizSatirProps {
  ajan: AjanTuru;
  model: string | null;
  ne: SessizCalisma;
  /** It has said nothing in this turn yet: the line opens its block. */
  ilk: boolean;
}

/** Under the last word while the agent works and nothing new comes, so nobody thinks it stopped. */
export function SessizSatir({ ajan, model, ne, ilk }: SessizSatirProps) {
  const m = useAdaMetinleri();
  return (
    <div className="amsg">
      {ilk && <Kim ajan={ajan} alt={model} />}
      <p className="sessiz-satir">{m[ne](AJAN_ADLARI[ajan].ad)}</p>
    </div>
  );
}
