import type { ReactNode } from "react";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { type Kol, type KolHali, surenKolMu, useKollar } from "./kollar";
import { useKolMetinleri } from "./metinler";
import "./kollar.css";

const HAL_SIMGESI: Partial<Record<KolHali, SimgeAdi>> = {
  onay: "shield",
  sira: "saat",
  askida: "pause",
  bitti: "check",
  hata: "alert",
  durduruldu: "stop",
};

/** What a thread does, in a word and a sign. */
export function KolRozeti({ hal }: { hal: KolHali }) {
  const m = useKolMetinleri();
  const simge = HAL_SIMGESI[hal];
  return (
    <span className={`kol-hal kol-${hal}`}>
      {simge ? <Simge ad={simge} boyut={13} kalinlik={2} /> : <span className="pulse" />}
      <span>{m.haller[hal]}</span>
    </span>
  );
}

/** In the chat, where the agent gave the piece away: its name and what it does now. */
export function KolSatiri({ kol }: { kol: Kol }) {
  const m = useKolMetinleri();
  const islevler = useKollar();
  const hal = islevler?.hal(kol);
  const icerik = (
    <>
      <Simge ad="branch" boyut={14} />
      <span className="kol-ad" title={kol.baslik}>
        {kol.baslik}
      </span>
      {hal && <KolRozeti hal={hal} />}
    </>
  );
  if (!islevler) {
    return <div className="kol-satir">{icerik}</div>;
  }
  return (
    <button
      type="button"
      className="kol-satir"
      aria-expanded={islevler.acik === kol.kimlik}
      title={m.ac}
      onClick={() => islevler.ac(kol.kimlik)}
    >
      {icerik}
      <Simge ad="chevr" boyut={14} />
    </button>
  );
}

/** Above the composer as long as a thread is at work: one may wait for the user unseen. */
export function KolSeridi({ kollar }: { kollar: readonly Kol[] }) {
  const m = useKolMetinleri();
  const islevler = useKollar();
  const surenler = islevler
    ? kollar.flatMap((kol) => {
        const hal = islevler.hal(kol);
        return surenKolMu(hal) ? [{ kol, hal }] : [];
      })
    : [];
  if (!islevler || surenler.length === 0) {
    return null;
  }
  return (
    <section className="kol-serit" aria-label={m.surenler(surenler.length)}>
      <span className="kol-serit-ad">{m.surenler(surenler.length)}</span>
      <div className="kol-serit-liste">
        {surenler.map(({ kol, hal }) => (
          <button
            key={kol.kimlik}
            type="button"
            className="kol-cip"
            aria-expanded={islevler.acik === kol.kimlik}
            onClick={() => islevler.ac(kol.kimlik)}
          >
            <span className="kol-ad" title={kol.baslik}>
              {kol.baslik}
            </span>
            <KolRozeti hal={hal} />
          </button>
        ))}
      </div>
    </section>
  );
}

/** In the chat, where the answer of a thread set the agent going again. */
export function KolCevabiSatiri({ baslik }: { baslik: string }) {
  const m = useKolMetinleri();
  return (
    <div className="kol-cevap">
      <span className="hl" />
      <Simge ad="branch" boyut={13} />
      <span className="kol-cevap-ad">{m.cevapGeldi(baslik)}</span>
      <span className="hl" />
    </div>
  );
}

/** At the head of a thread: the piece of work it was given. */
export function KolGorevi({ gorev, children }: { gorev: string; children?: ReactNode }) {
  const m = useKolMetinleri();
  return (
    <section className="umsg kol-gorev" aria-label={m.gorev}>
      <span className="kol-gorev-ad">
        <Simge ad="branch" boyut={13} />
        {m.gorev}
      </span>
      {gorev}
      {children}
    </section>
  );
}
