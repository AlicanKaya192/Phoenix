import { Simge } from "../ortak/Simge";
import { useFarkMetinleri } from "./metinler";
import type { RiskliKalip } from "./riskliKalip";

/** The bar stays a line or two; the rest are found on their lines. */
const EN_COK_SATIR = 3;

interface RiskRozetiProps {
  risk: RiskliKalip;
  acik: boolean;
  onClick: () => void;
}

/** At the end of the line that holds the pattern; opens the reason. */
export function RiskRozeti({ risk, acik, onClick }: RiskRozetiProps) {
  const m = useFarkMetinleri().riskli;
  return (
    <button
      type="button"
      className="fark-rozet"
      data-risk={risk.no}
      aria-expanded={acik}
      aria-label={`${m.baslik} · ${m.satirNo(risk.no)}: ${risk.kalip}`}
      onClick={onClick}
    >
      <Simge ad="alert" boyut={12} />
      {risk.kalip}
    </button>
  );
}

/** Below the line: what was found and what it can lead to. */
export function RiskKutusu({ risk }: { risk: RiskliKalip }) {
  const m = useFarkMetinleri().riskli;
  return (
    <div className="fark-risk">
      <div className="fark-risk-bas">
        <Simge ad="alert" boyut={14} />
        <b>{`${m.baslik} · ${m.satirNo(risk.no)}`}</b>
      </div>
      <dl>
        <dt>{m.kalip}</dt>
        <dd className="mono">{risk.kalip}</dd>
        <dt>{m.neden}</dt>
        <dd>{m.nedenler[risk.tur]}</dd>
      </dl>
      <span className="help">{m.not}</span>
    </div>
  );
}

interface RisklerProps {
  riskler: readonly RiskliKalip[];
  /** Goes to the line. */
  onSec: (no: number) => void;
}

/** The bar below the difference with the first risky lines of the file. */
export function Riskler({ riskler, onSec }: RisklerProps) {
  const m = useFarkMetinleri().riskli;
  const kalan = riskler.length - EN_COK_SATIR;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a bar of buttons, not a form's fieldset
    <div className="fark-riskler" role="group" aria-label={m.sayi(riskler.length)}>
      <b>{m.sayi(riskler.length)}</b>
      {riskler.slice(0, EN_COK_SATIR).map((risk) => (
        <button key={risk.no} type="button" onClick={() => onSec(risk.no)}>
          <span className="mono">{m.satirNo(risk.no)}</span>
          <span className="mono">{risk.kalip}</span>
          <span className="faint">{m.ad[risk.tur]}</span>
        </button>
      ))}
      {kalan > 0 && <span className="faint">{`+${kalan}`}</span>}
      <span className="sp" />
      <span className="faint">{m.yalnizcaUyari}</span>
    </div>
  );
}
