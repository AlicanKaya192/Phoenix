import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import type { CizimAraci } from "./kabuk";
import { useOnizlemeMetinleri } from "./metinler";

/** Picking an element, or drawing on the page. */
export type Arac = "sec" | CizimAraci;

const ARACLAR: readonly (readonly [Arac, SimgeAdi])[] = [
  ["sec", "imlec"],
  ["pen", "edit"],
  ["box", "kare"],
  ["text", "yazi"],
];

interface CizimCubuguProps {
  arac: Arac;
  onArac: (arac: Arac) => void;
  /** The agent takes no pictures, and what is drawn reaches it only as one. */
  resimsiz: boolean;
  cizili: boolean;
  onGeriAl: () => void;
  onTemizle: () => void;
}

/** Under the page while the user shows what is to change: nothing can be drawn over the page itself. */
export function CizimCubugu({
  arac,
  onArac,
  resimsiz,
  cizili,
  onGeriAl,
  onTemizle,
}: CizimCubuguProps) {
  const { araclar: m } = useOnizlemeMetinleri();
  return (
    <div className="onz-araclar">
      <fieldset aria-label={m.ad}>
        {ARACLAR.map(([biri, simge]) => (
          <button
            key={biri}
            type="button"
            className={biri === arac ? "ibtn on" : "ibtn"}
            aria-pressed={biri === arac}
            aria-label={m[biri]}
            title={m[biri]}
            disabled={biri !== "sec" && resimsiz}
            onClick={() => onArac(biri)}
          >
            <Simge ad={simge} boyut={16} />
          </button>
        ))}
      </fieldset>
      {cizili && (
        <>
          <SimgeDugmesi simge="alinti" boyut={16} etiket={m.geriAl} onClick={onGeriAl} />
          <SimgeDugmesi simge="cop" boyut={16} etiket={m.temizle} onClick={onTemizle} />
        </>
      )}
      <span className="help">
        {resimsiz ? m.resimsiz : arac === "sec" ? m.secIpucu : m.cizIpucu}
      </span>
    </div>
  );
}
