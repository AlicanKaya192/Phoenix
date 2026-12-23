import { useId } from "react";
import { useAgacMetinleri } from "../agac/metinler";
import { useFarkMetinleri } from "../fark/metinler";
import { Simge } from "../ortak/Simge";
import "./devir.css";
import { useDevirMetinleri } from "./metinler";

interface CevapEylemleriProps {
  onKopyala: () => void;
  /** Absent under an earlier reply: only the last one is handed over. */
  onDevret?: () => void;
  /** Absent when the session changed no file. */
  onFark?: () => void;
  /** Starts a branch after the reply; absent where the agent cannot have one. */
  onCatalla?: () => void;
  /** Under an earlier reply they wait until the block is pointed at or focused. */
  eski?: boolean;
}

/** What can be done with a finished reply, drawn under it. */
export function CevapEylemleri({
  onKopyala,
  onDevret,
  onFark,
  onCatalla,
  eski = false,
}: CevapEylemleriProps) {
  const m = useDevirMetinleri();
  const fark = useFarkMetinleri();
  const agac = useAgacMetinleri();
  const ipucu = useId();
  return (
    <div className={eski ? "dev-eylemler dev-eski" : "dev-eylemler"}>
      <button type="button" className="dev-eylem" onClick={onKopyala}>
        <Simge ad="copy" boyut={14} />
        {m.kopyala}
      </button>
      {onCatalla && (
        <button type="button" className="dev-eylem" onClick={onCatalla}>
          <Simge ad="catal" boyut={14} />
          {agac.catalla}
        </button>
      )}
      {onFark && (
        <button type="button" className="dev-eylem" onClick={onFark}>
          <Simge ad="edit" boyut={14} />
          {fark.farkiAc}
        </button>
      )}
      {onDevret && (
        <span>
          <button type="button" className="dev-eylem" aria-describedby={ipucu} onClick={onDevret}>
            <Simge ad="devret" boyut={14} />
            {m.devret}
          </button>
          <span id={ipucu} role="tooltip" className="dev-ipucu">
            {m.devretIpucu}
          </span>
        </span>
      )}
    </div>
  );
}
