import { useState } from "react";
import { McpPencere } from "../mcp/McpPencere";
import { useUygulamaMetinleri } from "./metinler";

interface SilmePenceresiProps {
  baslik: string;
  /** Rejects when it was not deleted. */
  onSil: () => Promise<void>;
  onKapat: () => void;
}

/** Says what goes and what stays before a chat is deleted for good. */
export function SilmePenceresi({ baslik, onSil, onKapat }: SilmePenceresiProps) {
  const { sohbetMenusu: m } = useUygulamaMetinleri();
  const [suruyor, setSuruyor] = useState(false);
  const [olmadi, setOlmadi] = useState(false);
  const sil = async () => {
    setSuruyor(true);
    setOlmadi(false);
    try {
      await onSil();
      onKapat();
    } catch {
      setSuruyor(false);
      setOlmadi(true);
    }
  };
  return (
    <McpPencere
      simge="cop"
      baslik={m.silinsinMi}
      suruyor={suruyor}
      sorun={olmadi ? m.silinemedi : null}
      onKapat={onKapat}
      dugmeler={
        <button
          type="button"
          className="btn2 tehlikeli"
          disabled={suruyor}
          onClick={() => void sil()}
        >
          {m.silOnay}
        </button>
      }
    >
      <p className="mcp-p">
        <b>{baslik}</b>
      </p>
      <p className="mcp-p">{m.silAciklama}</p>
      <p className="mcp-p faint">{m.silKalan}</p>
    </McpPencere>
  );
}
