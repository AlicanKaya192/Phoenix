import { useContext } from "react";
import { DilBaglami } from "../dil/dil";
import { McpPencere } from "../mcp/McpPencere";
import type { BulunanSurum } from "./kabuk";
import { useGuncellemeMetinleri } from "./metinler";
import { yenilikler } from "./yenilikler";

interface YeniliklerPenceresiProps {
  surum: BulunanSurum;
  onKapat: () => void;
}

export function YeniliklerPenceresi({ surum, onKapat }: YeniliklerPenceresiProps) {
  const m = useGuncellemeMetinleri();
  return (
    <McpPencere
      simge="indir"
      baslik={m.yeniliklerBaslik(surum.version)}
      kapatmaAdi={m.kapat}
      onKapat={onKapat}
      dugmeler={null}
    >
      <YeniliklerListesi notlar={surum.notes} />
    </McpPencere>
  );
}

export function YeniliklerListesi({ notlar }: { notlar: string | null }) {
  const satirlar = yenilikler(notlar, useContext(DilBaglami));
  return (
    <ul className="gnc-liste">
      {satirlar.map((satir) => (
        <li key={satir}>{satir}</li>
      ))}
    </ul>
  );
}
