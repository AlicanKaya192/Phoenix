import { AcilirSecim } from "../ayarlar/AcilirSecim";
import type { Delivery } from "../protokol/uretilen/Delivery";
import { useSohbetMetinleri } from "./metinler";

const SIRA: readonly Delivery[] = ["queue", "interject", "interrupt"];

interface GonderimSeciciProps {
  secili: Delivery;
  onSec: (gonderim: Delivery) => void;
}

/** How a message written while a turn runs is delivered; one of the composer's small buttons. */
export function GonderimSecici({ secili, onSec }: GonderimSeciciProps) {
  const m = useSohbetMetinleri();
  const ad: Record<Delivery, string> = {
    queue: m.kuyrugaAl,
    interject: m.arayaSok,
    interrupt: m.kesVeBaslat,
  };
  return (
    <span className="cbar-secim">
      <AcilirSecim
        etiket={m.gonderimBicimi}
        secenekler={SIRA.map((deger) => ({ deger, ad: ad[deger] }))}
        secili={secili}
        onSec={onSec}
      />
    </span>
  );
}
