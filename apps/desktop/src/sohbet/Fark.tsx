import type { FarkSatiri, Fark as FarkVerisi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

const SATIR_SINIFI: Record<FarkSatiri["isaret"], string> = {
  " ": "dl",
  "+": "dl add",
  "-": "dl del",
};

/** A file change; only the design's sample data has one, and "open" is not wired yet. */
export function Fark({ fark }: { fark: FarkVerisi }) {
  const m = useSohbetMetinleri();
  return (
    <div className="diff">
      <div className="dhead">
        <Simge ad="edit" boyut={14} />
        <span className="mono">{fark.dosya}</span>
        <span className="okc">{`+${fark.eklenen}`}</span>
        <span className="errc">{`−${fark.silinen}`}</span>
        <span className="sp" />
        <button type="button" className="faint">
          {m.farkiAc}
        </button>
      </div>
      <div className="dbody mono">
        {fark.satirlar.map((satir) => (
          <div className={SATIR_SINIFI[satir.isaret]} key={`${satir.no}${satir.isaret}`}>
            <span className="ln">{satir.no}</span>
            <span className="sg">{satir.isaret}</span>
            <span>{satir.metin}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
