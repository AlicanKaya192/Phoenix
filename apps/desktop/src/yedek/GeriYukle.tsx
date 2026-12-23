import type { ReactNode } from "react";
import type { BackupChange } from "../protokol/uretilen/BackupChange";
import type { BackupClosed } from "../protokol/uretilen/BackupClosed";
import type { BackupPreview } from "../protokol/uretilen/BackupPreview";
import { useYedekMetinleri, type YedekMetinleri } from "./metinler";
import { Korumalar, YedekPenceresi } from "./YedekPenceresi";
import { useKucukZaman } from "./zaman";

interface GeriYukleProps {
  /** `null` while the backup is looked through. */
  onizleme: BackupPreview | null;
  /** When the listed file is from; the preview knows better. */
  zaman: number;
  /** What stands in the way, with what the user can do about it. */
  haber?: ReactNode;
  /** Drawn instead of the usual words on the button that restores. */
  onayAdi?: string;
  suruyor?: boolean;
  onGeriYukle: () => void;
  onKapat: () => void;
  simdi: Date;
}

/** What restoring a backup would do, before it is done (v5c.py `geri_yukle`). */
export function GeriYukle({
  onizleme,
  zaman,
  haber,
  onayAdi,
  suruyor = false,
  onGeriYukle,
  onKapat,
  simdi,
}: GeriYukleProps) {
  const m = useYedekMetinleri();
  const tarih = useKucukZaman(simdi);
  return (
    <YedekPenceresi
      simge="yedek"
      baslik={m.geriYukleBaslik(tarih(onizleme?.at_ms ?? zaman))}
      onay={{
        ad: suruyor ? m.geriYukleniyor : (onayAdi ?? m.geriYukle),
        onOnay: onGeriYukle,
        kapali: onizleme === null,
      }}
      suruyor={suruyor}
      onKapat={onKapat}
    >
      {onizleme && (
        <>
          <Korumalar baslik={m.once} ogeler={[m.yedekAlinir, m.silinmez]} />
          <div className="yed-listeler">
            <Degisecekler onizleme={onizleme} />
            {onizleme.closed.length > 0 && <Kapananlar kapananlar={onizleme.closed} />}
          </div>
          <p className="help">
            {m.yedekBilgisi(onizleme.version, m.oturum(onizleme.sessions))}. {m.yenidenBaslar}
          </p>
        </>
      )}
      {haber}
    </YedekPenceresi>
  );
}

function Degisecekler({ onizleme }: { onizleme: BackupPreview }) {
  const m = useYedekMetinleri();
  const { added_sessions: eklenen, missing_sessions: cikan, changes } = onizleme;
  const bos = eklenen === 0 && cikan === 0 && changes.length === 0;
  return (
    <section className="yed-liste" aria-label={m.degisecekler}>
      <span className="yed-etiket">{m.degisecekler}</span>
      {eklenen > 0 && <Satir isaret="A" ad={m.oturumlar} anlati={m.eklenir(eklenen)} />}
      {cikan > 0 && <Satir isaret="D" ad={m.oturumlar} anlati={m.cikar(cikan)} />}
      {changes.map((degisim) => (
        <Satir
          key={degisim.part}
          isaret="M"
          ad={m.parca[degisim.part]}
          anlati={sayilari(degisim) ?? m.degisir}
        />
      ))}
      {bos && <p className="help">{m.degismez}</p>}
    </section>
  );
}

/** From how many to how many, where that is what changes. */
function sayilari({ before, after }: BackupChange): string | null {
  return before === null || after === null || before === after ? null : `${before} → ${after}`;
}

interface SatirProps {
  /** Added, changed or gone, as the design marks it. */
  isaret: "A" | "M" | "D";
  ad: string;
  anlati: string;
}

function Satir({ isaret, ad, anlati }: SatirProps) {
  return (
    <div className="yed-degisim">
      <span className={`mono yed-isaret yed-${isaret}`} aria-hidden="true">
        {isaret}
      </span>
      <span>{ad}</span>
      <span className="sp" />
      <span className="faint">{anlati}</span>
    </div>
  );
}

function kapananAdi(m: YedekMetinleri, kapanan: BackupClosed): string {
  return "count" in kapanan ? m.kapanan[kapanan.kind](kapanan.count) : m.kapanan[kapanan.kind]();
}

function Kapananlar({ kapananlar }: { kapananlar: readonly BackupClosed[] }) {
  const m = useYedekMetinleri();
  return (
    <section className="yed-liste" aria-label={m.kapaliGelecekler}>
      <span className="yed-etiket">{m.kapaliGelecekler}</span>
      {kapananlar.map((kapanan) => (
        <div key={kapanan.kind} className="yed-degisim">
          <span>{kapananAdi(m, kapanan)}</span>
          <span className="sp" />
          <span className="pill yed-uyarili">{m.kapali}</span>
        </div>
      ))}
    </section>
  );
}
