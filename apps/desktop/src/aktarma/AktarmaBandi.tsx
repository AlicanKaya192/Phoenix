import { Simge } from "../ortak/Simge";
import type { ChatSource } from "../protokol/uretilen/ChatSource";
import { KAYNAK_ADLARI } from "./kaynaklar";
import { useAktarmaMetinleri } from "./metinler";
import "../agac/agac.css";

/** Above a chat that was held in another program before: which one that was. */
export function AktarmaBandi({ kaynak }: { kaynak: ChatSource }) {
  const m = useAktarmaMetinleri();
  return (
    <div className="aga-bant">
      <Simge ad="indir" boyut={15} renk="var(--accent)" />
      <span className="aga-ayrildi">
        <b>{m.aktarildi(KAYNAK_ADLARI[kaynak])}</b>
      </span>
      <span className="faint">{m.asliDuruyor}</span>
    </div>
  );
}
