import { useState } from "react";
import { McpPencere, Risk } from "../mcp/McpPencere";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { UntrustedFolder } from "../protokol/uretilen/UntrustedFolder";
import { useSekme } from "../webSayfasi/sekme";
import { useKlasorGuveniMetinleri } from "./metinler";
import "./klasorGuveni.css";

interface GuvenPenceresiProps {
  cekirdek: Pick<Istemci, "istek">;
  klasor: UntrustedFolder;
  onCevap: (guvenildi: boolean) => void;
}

/** What was found in a folder, and whether the user trusts it; a tab only shows it. */
export function GuvenPenceresi({ cekirdek, klasor, onCevap }: GuvenPenceresiProps) {
  const m = useKlasorGuveniMetinleri();
  const { sekmede } = useSekme();
  const [bulunan, setBulunan] = useState(klasor);
  const [suruyor, setSuruyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);

  const guven = async () => {
    setSuruyor(true);
    setSorun(null);
    try {
      const { folder, fingerprint } = bulunan;
      await cekirdek.istek({ method: "trust_folder", params: { folder, fingerprint } });
      onCevap(true);
    } catch (hata) {
      const simdiki = hata instanceof IstekHatasi ? hata.guvenilmeyen : null;
      if (simdiki) {
        setBulunan(simdiki);
      }
      setSorun(simdiki ? m.degisti : m.olmadi);
      setSuruyor(false);
    }
  };

  return (
    <McpPencere
      simge="shield"
      baslik={m.baslik}
      suruyor={suruyor}
      sorun={sorun}
      onKapat={() => onCevap(false)}
      kapatmaAdi={sekmede ? m.kapat : m.vazgec}
      dugmeler={
        !sekmede && (
          <button
            type="button"
            className="btn2 pri"
            disabled={suruyor}
            onClick={() => void guven()}
          >
            {m.guven}
          </button>
        )
      }
    >
      <p className="mcp-p mono">{bulunan.folder}</p>
      <ul className="kgv-dosyalar mono" aria-label={m.dosyalar}>
        {bulunan.files.map((dosya) => (
          <li key={dosya}>{dosya}</li>
        ))}
      </ul>
      <Risk>{m.risk}</Risk>
      {sekmede && <p className="mcp-p">{m.sekmede}</p>}
    </McpPencere>
  );
}
