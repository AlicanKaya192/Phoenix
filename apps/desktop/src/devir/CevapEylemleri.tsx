import { useId } from "react";
import { Simge } from "../ortak/Simge";
import "./devir.css";
import { useDevirMetinleri } from "./metinler";

interface CevapEylemleriProps {
  onKopyala: () => void;
  onDevret: () => void;
}

/** What can be done with the last finished reply, drawn under it. */
export function CevapEylemleri({ onKopyala, onDevret }: CevapEylemleriProps) {
  const m = useDevirMetinleri();
  const ipucu = useId();
  return (
    <div className="dev-eylemler">
      <button type="button" className="dev-eylem" onClick={onKopyala}>
        <Simge ad="copy" boyut={14} />
        {m.kopyala}
      </button>
      <span>
        <button type="button" className="dev-eylem" aria-describedby={ipucu} onClick={onDevret}>
          <Simge ad="devret" boyut={14} />
          {m.devret}
        </button>
        <span id={ipucu} role="tooltip" className="dev-ipucu">
          {m.devretIpucu}
        </span>
      </span>
    </div>
  );
}
