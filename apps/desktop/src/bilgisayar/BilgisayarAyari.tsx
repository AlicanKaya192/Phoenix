import { Grup, Satir, Secim } from "../ayarlar/parcalar";
import { Simge } from "../ortak/Simge";
import { useKilitler } from "../politika/kilitler";
import type { ComputerUse } from "../protokol/uretilen/ComputerUse";
import { useBilgisayarMetinleri } from "./metinler";
import "./bilgisayar.css";

export const KIPLER: readonly ComputerUse[] = ["off", "ask_every_action", "ask_risky_only"];

interface BilgisayarAyariProps {
  kip: ComputerUse;
  onKip?: (kip: ComputerUse) => void;
  bekliyor?: boolean;
}

/** Whether agents may work in the windows of other programs. */
export function BilgisayarAyari({ kip, onKip, bekliyor = false }: BilgisayarAyariProps) {
  const m = useBilgisayarMetinleri();
  const kilitler = useKilitler();
  return (
    <Grup baslik={m.baslik}>
      <Satir ad={m.ayar} aciklama={m.aciklama} kilit={kilitler.bilgisayar}>
        <Secim
          etiket={m.ayar}
          secenekler={KIPLER.map((deger) => ({ deger, ad: m.kipler[deger] }))}
          secili={kip}
          onSec={onKip}
          bekliyor={bekliyor}
        />
      </Satir>
      {kip !== "off" && (
        <ul className="blg-sinirlar">
          {m.sinirlar.map((sinir) => (
            <li key={sinir}>
              <Simge ad="shield" boyut={13} />
              {sinir}
            </li>
          ))}
        </ul>
      )}
    </Grup>
  );
}
