import type { BackupSecret } from "../protokol/uretilen/BackupSecret";
import type { BackupSecrets } from "../protokol/uretilen/BackupSecrets";
import { useYedekMetinleri } from "./metinler";
import { Risk, YedekPenceresi } from "./YedekPenceresi";
import { useYedekZamani } from "./zaman";

interface BulguPenceresiProps {
  bulgular: BackupSecrets;
  /** The backup was to be made before a restore, which then goes on. */
  geriYuklenecek?: boolean;
  suruyor?: boolean;
  onGizle: () => void;
  onKapat: () => void;
  simdi: Date;
}

/** Where the scan found secrets, and the two ways out. What they say is not known here. */
export function BulguPenceresi({
  bulgular,
  geriYuklenecek = false,
  suruyor = false,
  onGizle,
  onKapat,
  simdi,
}: BulguPenceresiProps) {
  const m = useYedekMetinleri();
  const kalan = bulgular.total - bulgular.places.length;
  return (
    <YedekPenceresi
      simge="alert"
      baslik={m.bulguBaslik}
      onay={{
        ad: suruyor ? m.yedekleniyor : geriYuklenecek ? m.gizleyerekGeri : m.gizleyerek,
        onOnay: onGizle,
      }}
      suruyor={suruyor}
      onKapat={onKapat}
    >
      <Risk>{m.bulguAciklama}</Risk>
      <div className="yed-listeler">
        <section className="yed-liste" aria-label={m.bulgular}>
          <span className="yed-etiket">{m.bulgular}</span>
          {bulgular.places.map((yer) => (
            <BulguSatiri key={anahtari(yer)} yer={yer} simdi={simdi} />
          ))}
          {kalan > 0 && <p className="help">{m.bulguDaha(kalan)}</p>}
        </section>
      </div>
      <div className="yed-koruma">
        <span className="yed-etiket">{m.neYapmali}</span>
        <span>{m.gercekse}</span>
        <span>{m.gizleAciklama}</span>
      </div>
    </YedekPenceresi>
  );
}

function anahtari(yer: BackupSecret): string {
  return yer.kind === "event" ? `${yer.session_id}/${yer.event}` : yer.part;
}

function BulguSatiri({ yer, simdi }: { yer: BackupSecret; simdi: Date }) {
  const m = useYedekMetinleri();
  const zaman = useYedekZamani(simdi);
  if (yer.kind === "setting") {
    return (
      <div className="yed-degisim">
        <span>{m.parca[yer.part]}</span>
        <span className="sp" />
        <span className="faint">{m.ayar}</span>
      </div>
    );
  }
  return (
    <div className="yed-degisim">
      <span className="yed-oturum">{yer.title === "" ? m.adsiz : yer.title}</span>
      <span className="sp" />
      <span className="faint yed-yer">
        {m.olay(yer.event)} · {zaman(yer.at_ms)}
      </span>
    </div>
  );
}
