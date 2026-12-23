import { McpPencere, Risk } from "../mcp/McpPencere";
import { useEkipMetinleri } from "./metinler";
import type { Acilis } from "./yetkiler";

interface AcmaPenceresiProps {
  baslik: string;
  /** Empty when nobody would be let do more. */
  acilislar: readonly Acilis[];
  onayla: string;
  onOnay: () => void;
  onKapat: () => void;
}

/** Names who would be let do what, before a role stops holding them back. */
export function AcmaPenceresi({ baslik, acilislar, onayla, onOnay, onKapat }: AcmaPenceresiProps) {
  const m = useEkipMetinleri();
  return (
    <McpPencere
      simge="bot"
      baslik={baslik}
      onKapat={onKapat}
      dugmeler={
        <button type="button" className="btn2 danger" onClick={onOnay}>
          {onayla}
        </button>
      }
    >
      {acilislar.length === 0 ? (
        <p className="mcp-p">{m.yetkiDegismez}</p>
      ) : (
        <>
          <Risk>{m.yetkiAcilir}</Risk>
          <ul className="ekp-acilanlar" aria-label={m.yetkiAcilir}>
            {acilislar.map(({ ajan, yetkiler }) => (
              <li key={ajan}>
                <b>{ajan}</b>
                <span>{yetkiler.map((yetki) => m.yetki[yetki]).join(", ")}</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </McpPencere>
  );
}

interface AjanSilmePenceresiProps {
  ad: string;
  kuralSayisi: number;
  onSil: () => void;
  onKapat: () => void;
}

export function AjanSilmePenceresi({ ad, kuralSayisi, onSil, onKapat }: AjanSilmePenceresiProps) {
  const m = useEkipMetinleri();
  return (
    <McpPencere
      simge="cop"
      baslik={m.ajanSilBasligi(ad)}
      onKapat={onKapat}
      dugmeler={
        <button type="button" className="btn2 danger" onClick={onSil}>
          {m.sil}
        </button>
      }
    >
      <p className="mcp-p">{m.ajanSilAciklama}</p>
      {kuralSayisi > 0 && <p className="mcp-p">{m.kurallariDaSilinir(kuralSayisi)}</p>}
    </McpPencere>
  );
}
