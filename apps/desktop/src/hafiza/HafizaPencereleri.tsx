import { McpPencere, Risk } from "../mcp/McpPencere";
import { Simge } from "../ortak/Simge";
import type { MemoryEntry } from "../protokol/uretilen/MemoryEntry";
import { useHafizaMetinleri } from "./metinler";

interface SilmePenceresiProps {
  kayit: MemoryEntry;
  onSil: () => void;
  onKapat: () => void;
}

/** The text goes for good, so it is asked first. */
export function SilmePenceresi({ kayit, onSil, onKapat }: SilmePenceresiProps) {
  const m = useHafizaMetinleri();
  return (
    <McpPencere
      simge="cop"
      baslik={m.silBasligi}
      onKapat={onKapat}
      dugmeler={
        <button type="button" className="btn2 danger" onClick={onSil}>
          {m.sil}
        </button>
      }
    >
      <p className="hfz-alinti">{kayit.text}</p>
      <p className="mcp-p">{m.silAciklama}</p>
    </McpPencere>
  );
}

interface AcmaPenceresiProps {
  onAc: () => void;
  onKapat: () => void;
}

/** What merging does and what holds it, before it is turned on (v5f.py `hafiza_uyari`). */
export function AcmaPenceresi({ onAc, onKapat }: AcmaPenceresiProps) {
  const m = useHafizaMetinleri();
  return (
    <McpPencere
      simge="hafiza"
      baslik={m.acmaBasligi}
      onKapat={onKapat}
      dugmeler={
        <button type="button" className="btn2 pri" onClick={onAc}>
          {m.ac}
        </button>
      }
    >
      <Risk>{m.acmaRiski}</Risk>
      <div className="mcp-koruma">
        <span className="flbl">{m.koruma}</span>
        {[m.korumaOnay, m.korumaArsiv, m.korumaSinir, m.korumaGunluk].map((kural) => (
          <span key={kural} className="mcp-koruma-satir">
            <Simge ad="check" boyut={14} kalinlik={2} />
            <span>{kural}</span>
          </span>
        ))}
      </div>
    </McpPencere>
  );
}
