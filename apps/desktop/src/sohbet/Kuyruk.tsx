import { SiradakiMetin } from "../alinti/AlintiliMetin";
import type { SiradakiMesaj } from "../durum/sohbet";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

interface KuyrukProps {
  mesajlar: SiradakiMesaj[];
  /**
   * Editing and removing a waiting message. The core cannot do either yet,
   * so only the design's sample data draws these controls.
   */
  duzenleme?: { onDuzenle: (kimlik: string) => void; onKaldir: (kimlik: string) => void };
}

/** The messages waiting behind the running turn, above the composer. */
export function Kuyruk({ mesajlar, duzenleme }: KuyrukProps) {
  const m = useSohbetMetinleri();
  return (
    <section className="x4a-queue" aria-label={m.siradaMesaj(mesajlar.length)}>
      <div className="x4a-qhead">
        <b>{m.siradaMesaj(mesajlar.length)}</b>
      </div>
      <ol className="x4a-qlist">
        {mesajlar.map((mesaj, sira) => (
          <li className="x4a-qrow" key={mesaj.kimlik}>
            {duzenleme && (
              <span className="faint">
                <Simge ad="grip" boyut={14} />
              </span>
            )}
            <span className="k">{sira + 1}</span>
            <span className="x4a-qt">
              <SiradakiMetin metin={mesaj.metin} />
            </span>
            {duzenleme && (
              <>
                <SimgeDugmesi
                  simge="edit"
                  boyut={14}
                  etiket={m.mesajiDuzenle}
                  onClick={() => duzenleme.onDuzenle(mesaj.kimlik)}
                />
                <SimgeDugmesi
                  simge="x"
                  boyut={14}
                  etiket={m.kuyruktanCikar}
                  onClick={() => duzenleme.onKaldir(mesaj.kimlik)}
                />
              </>
            )}
          </li>
        ))}
      </ol>
      <div className="x4a-qfoot">{m.siraNotu}</div>
    </section>
  );
}
