import type { Soru, YanSoru as YanSoruVerisi } from "../durum/sohbet";
import { AjanAvatari } from "../ortak/Avatar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

/*
 * Pieces the design draws that the core cannot report yet: the session's
 * goal, side questions, the sleep indicator, questions with choices and
 * attachments. Only the design's sample data shows them.
 */

export function HedefSatiri({ hedef }: { hedef: string }) {
  const m = useSohbetMetinleri();
  return (
    <div className="x4a-goal">
      <b>{m.hedef}</b>
      <span className="x4a-goal-metin">{hedef}</span>
      <SimgeDugmesi simge="edit" boyut={14} etiket={m.hedefiDuzenle} />
    </div>
  );
}

export function YanSoru({ yanSoru }: { yanSoru: YanSoruVerisi }) {
  const m = useSohbetMetinleri();
  return (
    <div className="x4a-side">
      <div className="x4a-sh">
        <span className="tag">{m.yanSoru}</span>
        <span className="faint">{m.yanSoruAciklama}</span>
      </div>
      <div className="x4a-sq">{yanSoru.soru}</div>
      <div className="x4a-sa">
        <AjanAvatari tur={yanSoru.ajan} boyut={18} halka="var(--bg)" />
        <span>{yanSoru.cevap}</span>
      </div>
    </div>
  );
}

export function UykuGostergesi() {
  const m = useSohbetMetinleri();
  return (
    <span className="x4a-awake">
      <Simge ad="cup" boyut={14} />
      <span>{m.uykuEngelleniyor}</span>
      <span className="faint">{m.uykuAciklama}</span>
    </span>
  );
}

interface SoruKartiProps {
  soru: Soru;
  /** Who asks, as the title names it. */
  ajanAdi: string;
  /** The agent whose question tool asked. */
  urun: string;
}

export function SoruKarti({ soru, ajanAdi, urun }: SoruKartiProps) {
  const m = useSohbetMetinleri();
  const baslik = m.soruyor(ajanAdi);
  return (
    <fieldset className="perm x4a-nt" aria-label={baslik}>
      <div className="phead">
        <Simge ad="q" boyut={16} renk="var(--muted)" />
        <b>{baslik}</b>
        <span className="sp" />
        <span className="faint">{m.soruAraci(urun)}</span>
      </div>
      <div>{soru.soru}</div>
      <div className="opts">
        {soru.secenekler.map((secenek, sira) => (
          <button key={secenek} type="button" className={sira === soru.secili ? "opt sel" : "opt"}>
            <span className="k">{sira + 1}</span>
            {secenek}
          </button>
        ))}
        <button type="button" className="opt">
          <span className="k">
            <Simge ad="edit" boyut={11} />
          </span>
          {m.baskaBirSey}
        </button>
      </div>
    </fieldset>
  );
}

/** A file added to the message; an image shows only its thumbnail. */
export type Ek = { tur: "gorsel" } | { tur: "dosya"; ad: string; boyut: string };

function EkiKaldir() {
  const m = useSohbetMetinleri();
  return (
    <button type="button" className="x4a-x" aria-label={m.ekiKaldir} title={m.ekiKaldir}>
      <Simge ad="x" boyut={10} kalinlik={2.4} />
    </button>
  );
}

export function EkListesi({ ekler }: { ekler: Ek[] }) {
  return (
    <div className="x4a-att">
      {ekler.map((ek, sira) =>
        ek.tur === "gorsel" ? (
          // An image has no name drawn to key it by, and the sample never reorders.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <span key={sira} className="x4a-thumb">
            <Simge ad="img" boyut={18} />
            <EkiKaldir />
          </span>
        ) : (
          <span key={ek.ad} className="x4a-file">
            <Simge ad="file" boyut={15} />
            <span className="mono">{ek.ad}</span>
            <span className="faint">{ek.boyut}</span>
            <EkiKaldir />
          </span>
        ),
      )}
    </div>
  );
}
