import { useId, useState } from "react";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { disariOkurMu } from "../projesiz/useProjesiz";
import type { MovePreview } from "../protokol/uretilen/MovePreview";
import { MesajSatirlari } from "./MesajSatirlari";
import { useTasimaMetinleri } from "./metinler";
import "./tasima.css";

export type OnizlemeDurumu =
  { tur: "hazirlaniyor" } | { tur: "hazirlanamadi" } | { tur: "hazir"; onizleme: MovePreview };

/** Why the last attempt moved nothing. */
export type TasimaSorunu = "degisti" | "baslatilamadi";

interface TasimaPenceresiProps {
  /** The agent the chat would go to. */
  hedef: AjanTuru;
  /** The chat has no project. */
  projesiz?: boolean;
  durum: OnizlemeDurumu;
  sorun?: TasimaSorunu | null;
  suruyor?: boolean;
  /** The design-data mode also draws the whole text open. */
  ilkAcik?: boolean;
  onTasi: () => void;
  onKapat: () => void;
}

/** Shows what of a chat would go to another provider, and moves it once the user agrees. */
export function TasimaPenceresi({
  hedef,
  projesiz = false,
  durum,
  sorun = null,
  suruyor = false,
  ilkAcik = false,
  onTasi,
  onKapat,
}: TasimaPenceresiProps) {
  const m = useTasimaMetinleri();
  const projesizMetni = useProjesizMetinleri();
  const baslik = useId();
  const iptal = useIlkOdak<HTMLButtonElement>();
  const { ad } = AJAN_ADLARI[hedef];
  const kapat = () => {
    // What becomes of a move under way is still to be told.
    if (!suruyor) {
      onKapat();
    }
  };
  const uyari =
    durum.tur === "hazirlanamadi"
      ? m.hazirlanamadi
      : sorun && { degisti: m.degisti, baslatilamadi: m.baslatilamadi(ad) }[sorun];

  return (
    <div className="x4a-dim tas-dim">
      <div className="tas-yigin">
        <span className="tas-etiket">
          <Simge ad="info" boyut={13} />
          {m.kapaliGelir}
        </span>
        <div
          className="tas-pencere"
          role="dialog"
          aria-modal="true"
          aria-labelledby={baslik}
          data-odak="icinde"
          onKeyDown={(olay) => {
            odagiIcerideTut(olay);
            if (olay.key === "Escape") {
              kapat();
            }
          }}
        >
          <div className="tas-bas">
            <Simge ad="arrow" boyut={16} />
            <h2 id={baslik}>{m.baslik(ad)}</h2>
            <span className="sp" />
            <SimgeDugmesi simge="x" etiket={m.kapat} onClick={kapat} />
          </div>
          <div className="tas-uyari">
            <Simge ad="alert" boyut={15} />
            <span>{m.uyari}</span>
          </div>
          {projesiz && disariOkurMu(hedef) && (
            <span className="help">{projesizMetni.disariOkur(ad)}</span>
          )}
          {durum.tur === "hazir" && <Gidecekler onizleme={durum.onizleme} ilkAcik={ilkAcik} />}
          {durum.tur === "hazirlaniyor" && <span className="help">{m.hazirlaniyor}</span>}
          {uyari && (
            <span className="tas-sorun" role="alert">
              {uyari}
            </span>
          )}
          <div className="tas-dugmeler">
            <button ref={iptal} type="button" className="btn2" onClick={kapat}>
              {m.iptal}
            </button>
            <button
              type="button"
              className="btn2 pri"
              disabled={durum.tur !== "hazir"}
              aria-disabled={suruyor || undefined}
              onClick={() => {
                // Not disabled meanwhile: a disabled button would lose the focus.
                if (!suruyor) {
                  onTasi();
                }
              }}
            >
              {suruyor ? m.tasiniyor : m.tasi}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

interface GideceklerProps {
  onizleme: MovePreview;
  ilkAcik: boolean;
}

/** The first messages at a glance or, when asked for, the text to the letter. */
export function Gidecekler({ onizleme, ilkAcik }: GideceklerProps) {
  const m = useTasimaMetinleri();
  const [acik, setAcik] = useState(ilkAcik);
  const kalan = onizleme.messages - onizleme.opening.length;
  const { left_out: disarida, shortened: kisa } = onizleme;
  const kesintiler = [
    ...(disarida > 0 ? [m.disaridaKalan(disarida)] : []),
    ...(kisa > 0 ? [m.kisaltilan(kisa)] : []),
  ];
  return (
    <>
      <div className="tas-gidecekler">
        <span className="tas-baslik">{m.gidecekler}</span>
        <div className="tas-liste">
          {acik ? (
            // biome-ignore lint/a11y/noNoninteractiveTabindex: the keyboard scrolls it
            <section className="tas-metin" aria-label={m.tamMetin} tabIndex={0}>
              {onizleme.text}
            </section>
          ) : (
            <MesajSatirlari mesajlar={onizleme.opening} />
          )}
          <div className="tas-toplam">
            <button type="button" aria-expanded={acik} onClick={() => setAcik(!acik)}>
              {acik ? m.dahaAz : kalan > 0 ? m.mesajDaha(kalan) : m.tamaminiGoster}
              <Simge ad="chev" boyut={12} />
            </button>
            <span className="sp" />
            <span className="mono">{m.toplam(onizleme.messages, onizleme.approx_tokens)}</span>
          </div>
        </div>
      </div>
      {kesintiler.length > 0 && (
        <div className="tas-tarama tas-kesinti">
          <Simge ad="info" boyut={14} />
          <b>{m.uzunSohbet}</b>
          <span>{kesintiler.join(" · ")}</span>
        </div>
      )}
      <div className="tas-tarama">
        <Simge ad="lock" boyut={14} />
        <b>{m.sirTaramasi}</b>
        <span>{onizleme.masked_lines > 0 ? m.maskelendi(onizleme.masked_lines) : m.sirYok}</span>
      </div>
      <span className="help">{m.tasinmayanlar}</span>
    </>
  );
}
