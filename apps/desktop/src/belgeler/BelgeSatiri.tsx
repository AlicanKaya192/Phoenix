import { useContext } from "react";
import type { BelgeParcasi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { BelgeBaglami } from "./belgeler";
import { useBelgelerMetinleri } from "./metinler";
import "../kollar/kollar.css";

/** In the chat, where the agent wrote a document or changed it. */
export function BelgeSatiri({ belge: { kimlik, baslik, degisti } }: { belge: BelgeParcasi }) {
  const m = useBelgelerMetinleri();
  const islevler = useContext(BelgeBaglami);
  const icerik = (
    <>
      <Simge ad="file" boyut={14} />
      <span className="kol-ad" title={baslik}>
        {baslik}
      </span>
      <span className="kol-hal">{degisti ? m.degisti : m.belge}</span>
    </>
  );
  if (!islevler) {
    return <div className="kol-satir">{icerik}</div>;
  }
  return (
    <button
      type="button"
      className="kol-satir"
      aria-expanded={islevler.acik === kimlik}
      title={m.ac}
      onClick={() => islevler.ac(kimlik)}
    >
      {icerik}
      <Simge ad="chevr" boyut={14} />
    </button>
  );
}
