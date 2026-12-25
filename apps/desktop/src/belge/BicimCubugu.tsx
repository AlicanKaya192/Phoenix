import { type ReactNode, useState } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { type BelgeYeri, type Bicim, baglantiYap, bicimle } from "./duzenle";
import { useBelgeMetinleri } from "./metinler";

interface BicimCubuguProps {
  /** The Markdown the picked part stands in. */
  kaynak: string;
  yer: BelgeYeri;
  /** Takes the whole new source. */
  onDegistir: (yeni: string) => void;
}

const DUGMELER: readonly { bicim: Bicim; yuz: ReactNode }[] = [
  { bicim: "kalin", yuz: <b>B</b> },
  { bicim: "italik", yuz: <i>I</i> },
  { bicim: "baslik", yuz: <span>H</span> },
  { bicim: "liste", yuz: <Simge ad="liste" boyut={15} /> },
];

/** Changes the form of the picked words or block by hand; the agent is not asked. */
export function BicimCubugu({ kaynak, yer, onDegistir }: BicimCubuguProps) {
  const m = useBelgeMetinleri();
  const [adres, setAdres] = useState<string | null>(null);
  const [yanlis, setYanlis] = useState(false);
  // Any address tells whether the words can be one.
  const baglanabilir = baglantiYap(kaynak, yer, "https://a.test") !== null;

  const bagla = () => {
    const yeni = baglantiYap(kaynak, yer, adres ?? "");
    setYanlis(yeni === null);
    if (yeni !== null) {
      onDegistir(yeni);
    }
  };

  return (
    <div className="belge-bicim" role="toolbar" aria-label={m.bicim}>
      {DUGMELER.map(({ bicim, yuz }) => {
        const yeni = bicimle(kaynak, yer, bicim);
        return (
          <button
            key={bicim}
            type="button"
            className="ibtn"
            aria-label={m.bicimler[bicim]}
            title={m.bicimler[bicim]}
            disabled={yeni === null}
            onClick={() => yeni !== null && onDegistir(yeni)}
          >
            {yuz}
          </button>
        );
      })}
      <button
        type="button"
        className="ibtn"
        aria-label={m.baglanti}
        title={m.baglanti}
        aria-expanded={adres !== null}
        disabled={!baglanabilir}
        onClick={() => setAdres((onceki) => (onceki === null ? "" : null))}
      >
        <Simge ad="bag" boyut={15} />
      </button>
      {adres !== null && (
        <span className="belge-adres">
          <input
            // biome-ignore lint/a11y/noAutofocus: the button just pressed asks for it
            autoFocus
            type="text"
            inputMode="url"
            value={adres}
            aria-label={m.adres}
            aria-invalid={yanlis}
            placeholder="https://"
            onChange={(olay) => {
              setAdres(olay.target.value);
              setYanlis(false);
            }}
            onKeyDown={(olay) => {
              if (olay.key === "Enter") {
                olay.preventDefault();
                bagla();
              } else if (olay.key === "Escape") {
                olay.stopPropagation();
                setAdres(null);
              }
            }}
          />
          <SimgeDugmesi simge="check" boyut={15} etiket={m.baglantiYap} onClick={bagla} />
        </span>
      )}
    </div>
  );
}
