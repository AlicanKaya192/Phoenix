import { useEffect, useId, useState } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import type { SentPicture } from "../protokol/uretilen/SentPicture";
import type { TakenPicture } from "../protokol/uretilen/TakenPicture";
import { useResimMetinleri } from "./metinler";
import "./resim.css";

/** The page's policy lets it draw a blob and no address with the content in it. */
function Goruntu({ png, alt }: { png: string; alt: string }) {
  const [adres, setAdres] = useState<string | null>(null);
  useEffect(() => {
    const baytlar = Uint8Array.from(atob(png), (harf) => harf.charCodeAt(0));
    const yeni = URL.createObjectURL(new Blob([baytlar], { type: "image/png" }));
    setAdres(yeni);
    return () => URL.revokeObjectURL(yeni);
  }, [png]);
  return adres && <img src={adres} alt={alt} />;
}

const boy = ({ width, height }: { width: number; height: number }) => `${width}×${height}`;

interface ResimEkleriProps {
  resimler: TakenPicture[];
  onCikar: (resim: TakenPicture) => void;
}

/** The pictures of the message being written, exactly as the agent will get them. */
export function ResimEkleri({ resimler, onCikar }: ResimEkleriProps) {
  const m = useResimMetinleri();
  const [buyuk, setBuyuk] = useState<TakenPicture | null>(null);
  return (
    <>
      <ul className="rsm-ekler">
        {resimler.map((resim) => (
          <li key={resim.id}>
            <button
              type="button"
              className="rsm-kucuk"
              aria-label={`${m.buyut}: ${resim.title}`}
              title={resim.title}
              onClick={() => setBuyuk(resim)}
            >
              <Goruntu png={resim.png} alt="" />
            </button>
            <button
              type="button"
              className="rsm-cikar"
              aria-label={`${m.cikar}: ${resim.title}`}
              title={m.cikar}
              onClick={() => onCikar(resim)}
            >
              <Simge ad="x" boyut={10} kalinlik={2.4} />
            </button>
          </li>
        ))}
      </ul>
      {buyuk && <Onizleme resim={buyuk} onKapat={() => setBuyuk(null)} />}
    </>
  );
}

function Onizleme({ resim, onKapat }: { resim: TakenPicture; onKapat: () => void }) {
  const m = useResimMetinleri();
  const kimlik = useId();
  const ilk = useIlkOdak<HTMLButtonElement>();
  return (
    <div className="x4a-dim rsm-dim">
      <div
        className="rsm-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={kimlik}
        data-odak="icinde"
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="rsm-bas">
          <h2 id={kimlik}>{m.onizleme}</h2>
          <span className="faint">
            {resim.program} · {boy(resim)}
          </span>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} ref={ilk} onClick={onKapat} />
        </div>
        <Goruntu png={resim.png} alt={resim.title} />
      </div>
    </div>
  );
}

/** Under a message that was sent: that pictures went along, not the pictures. */
export function GidenResimler({ resimler }: { resimler: SentPicture[] }) {
  const m = useResimMetinleri();
  return (
    <span
      className="rsm-giden"
      title={resimler.map((resim) => `${resim.program} · ${boy(resim)}`).join("\n")}
    >
      <Simge ad="img" boyut={13} />
      {m.gonderilen(resimler.length)} · {[...new Set(resimler.map((it) => it.program))].join(", ")}
    </span>
  );
}
