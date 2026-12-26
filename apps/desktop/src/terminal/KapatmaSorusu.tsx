import { useId, useState } from "react";
import { McpPencere } from "../mcp/McpPencere";
import { useTerminalMetinleri } from "./metinler";
import "./terminal.css";

interface KapatmaSorusuProps {
  /** What still runs, by the programs' names. */
  calisanlar: readonly string[];
  onDurdur: () => void;
  onGizle: () => void;
  onVazgec: () => void;
}

/** Asked before a terminal closes with something at work in it (v5b.py `terminal`). */
export function KapatmaSorusu({ calisanlar, onDurdur, onGizle, onVazgec }: KapatmaSorusuProps) {
  const m = useTerminalMetinleri();
  const grup = useId();
  const [durdur, setDurdur] = useState(false);
  const secenek = (sira: number, yazi: string, durdurur: boolean) => (
    <label className={durdur === durdurur ? "trm-secenek on" : "trm-secenek"}>
      <input
        type="radio"
        name={grup}
        className="x4a-cb-girdi"
        checked={durdur === durdurur}
        onChange={() => setDurdur(durdurur)}
      />
      <span className="k" aria-hidden="true">
        {sira}
      </span>
      {yazi}
    </label>
  );
  return (
    <McpPencere
      simge="term"
      baslik={m.kapatilsinMi}
      onKapat={onVazgec}
      kapatmaAdi={m.vazgec}
      dugmeler={
        <button type="button" className="btn2 pri" onClick={durdur ? onDurdur : onGizle}>
          {m.uygula}
        </button>
      }
    >
      <p className="mcp-p">{m.calisiyor}</p>
      <div className="cmd mono trm-calisan">{calisanlar.join(", ")}</div>
      <div className="trm-secenekler" role="radiogroup" aria-label={m.kapatilsinMi}>
        {secenek(1, m.gizle, false)}
        {secenek(2, m.durdur, true)}
      </div>
    </McpPencere>
  );
}
