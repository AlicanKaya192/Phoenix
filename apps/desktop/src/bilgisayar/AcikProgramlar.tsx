import { Tuslar } from "../komutlar/Tuslar";
import { Simge } from "../ortak/Simge";
import { useBilgisayarMetinleri } from "./metinler";
import "./bilgisayar.css";

/** Phoenix holds it in the whole system while a program is open to a chat. */
const DURDURMA_TUSU = ["Ctrl", "Alt", "Esc"];

interface AcikProgramlarProps {
  programlar: readonly string[];
  /** Those the agent may only look at and point in. */
  gosterilenler?: readonly string[];
  ajan: string;
  /** The key closes them too; not when another program has it. */
  tusVar: boolean;
  onKapat?: () => void;
}

/** Above the composer while the chat's agent may work in other programs. */
export function AcikProgramlar({
  programlar,
  gosterilenler = [],
  ajan,
  tusVar,
  onKapat,
}: AcikProgramlarProps) {
  const m = useBilgisayarMetinleri();
  const baslik = programlar.every((ad) => gosterilenler.includes(ad))
    ? m.gosterir(ajan)
    : m.acik(ajan);
  return (
    <section className="blg-serit" aria-label={baslik}>
      <Simge ad="monitor" boyut={16} renk="var(--accent)" />
      <div>
        <b>{baslik}</b>
        <span className="mono">{programlar.join(", ")}</span>
      </div>
      {tusVar && (
        <span className="blg-tuslar">
          <Tuslar adlar={DURDURMA_TUSU} />
        </span>
      )}
      <button type="button" onClick={onKapat} disabled={onKapat === undefined}>
        {m.kapat}
      </button>
    </section>
  );
}
