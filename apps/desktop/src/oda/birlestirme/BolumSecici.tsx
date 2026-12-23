import type { BirlestirmeVerisi } from "./birlestirmeVerisi";
import { useBirlestirmeMetinleri } from "./metinler";
import "./birlestirme.css";

/** Goes between the changed files and the merge queue; stands at the end of both strips. */
export function BolumSecici({ acik, onBolum }: Pick<BirlestirmeVerisi, "acik" | "onBolum">) {
  const m = useBirlestirmeMetinleri();
  return (
    <fieldset className="seg bk-bolum" aria-label={m.bolum}>
      {[
        { kuyruk: false, ad: m.degisiklikler },
        { kuyruk: true, ad: m.baslik },
      ].map(({ kuyruk, ad }) => (
        <button
          key={ad}
          type="button"
          className={kuyruk === acik ? "on" : undefined}
          aria-pressed={kuyruk === acik}
          onClick={() => onBolum(kuyruk)}
        >
          {ad}
        </button>
      ))}
    </fieldset>
  );
}
