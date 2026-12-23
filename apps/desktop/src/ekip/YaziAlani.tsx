import { useState } from "react";

interface YaziAlaniProps {
  etiket: string;
  /** Beside the label, where it takes more than a name to say what to write. */
  aciklama?: string;
  deger: string;
  uzunluk: number;
  buyuk?: boolean;
  /** Left empty, a field that must say something goes back to what it said. */
  bosOlabilir?: boolean;
  onKaydet: (deger: string) => void;
}

/** One line of text that is saved when the user leaves it or presses Enter; Escape takes it back. */
export function YaziAlani({
  etiket,
  aciklama,
  deger,
  uzunluk,
  buyuk = false,
  bosOlabilir = false,
  onKaydet,
}: YaziAlaniProps) {
  const [yazilan, setYazilan] = useState(deger);
  const [kayitli, setKayitli] = useState(deger);
  if (deger !== kayitli) {
    setKayitli(deger);
    setYazilan(deger);
  }

  const bitir = () => {
    const yeni = yazilan.trim();
    if (yeni === deger || (yeni === "" && !bosOlabilir)) {
      setYazilan(deger);
    } else {
      onKaydet(yeni);
    }
  };

  return (
    <label className="field">
      <span className="flbl">
        {etiket}
        {aciklama && ` (${aciklama})`}
      </span>
      <input
        className={buyuk ? "inp ekp-buyuk" : "inp"}
        aria-label={etiket}
        value={yazilan}
        maxLength={uzunluk}
        onChange={(olay) => setYazilan(olay.target.value)}
        onBlur={bitir}
        onKeyDown={(olay) => {
          if (olay.key === "Enter") {
            olay.currentTarget.blur();
          } else if (olay.key === "Escape" && yazilan !== deger) {
            // The first one takes the text back; only the next leaves the page.
            olay.stopPropagation();
            setYazilan(deger);
          }
        }}
      />
    </label>
  );
}
