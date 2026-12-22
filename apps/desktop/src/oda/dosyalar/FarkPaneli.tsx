import { type ReactNode, useContext, useId, useMemo } from "react";
import { DilBaglami } from "../../dil/dil";
import { FarkSatirlari } from "../../fark/FarkSatirlari";
import { AVATAR_RENGI } from "../../ortak/ajanlar";
import { Simge } from "../../ortak/Simge";
import type { ChangedFile } from "../../protokol/uretilen/ChangedFile";
import type { FileDifference } from "../../protokol/uretilen/FileDifference";
import { useOdaMetinleri } from "../metinler";
import { ajanAdi, OdaAvatari } from "../parcalar";
import { type DosyaIzi, degistiren } from "./dosyaGecmisi";
import type { DosyaVerisi } from "./dosyaVerisi";
import { useDosyaMetinleri } from "./metinler";
import type { Okuma } from "./useDosyalar";

/** A file read over and over would push the rest away. */
const EN_COK_IZ = 30;

type FarkPaneliProps = Pick<DosyaVerisi, "fark" | "izler" | "simdi" | "onFarkiAc"> & {
  dosya: ChangedFile;
};

/** One file: who changed it last, its difference and what the agents did with it. */
export function FarkPaneli({ dosya, fark, izler, simdi, onFarkiAc }: FarkPaneliProps) {
  const m = useDosyaMetinleri();
  const baslik = useId();
  const saat = useSaat(simdi);
  const gecmis = izler(dosya);
  const kim = degistiren(gecmis);
  return (
    <section className="card dos-fark" aria-labelledby={baslik}>
      <div className="ch">
        <h2 id={baslik}>{dosya.path.split("/").at(-1)}</h2>
        <span className="sp" />
        {kim && (
          <span className="dos-kim">
            <OdaAvatari ajan={kim.ajan} ad={kim.ad} boyut={20} />
            {`${ajanAdi(kim.ajan, kim.ad)} · ${saat(kim.anMs, "dakika")}`}
          </span>
        )}
      </div>
      <div className="diff dos-kutu">
        <div className="dhead">
          <Simge ad="edit" boyut={14} />
          <span className="mono dos-ad" title={dosya.path}>
            {dosya.path}
          </span>
          {dosya.added > 0 && <span className="okc">+{dosya.added}</span>}
          {dosya.removed > 0 && <span className="errc">−{dosya.removed}</span>}
          <span className="sp" />
          {onFarkiAc && (
            <button type="button" className="faint dos-ac" onClick={() => onFarkiAc(dosya.path)}>
              {m.farkiAc}
            </button>
          )}
        </div>
        {dosya.old_path !== null && <Not>{m.eskiYeri(dosya.old_path)}</Not>}
        <Fark fark={fark} dosya={dosya} />
      </div>
      <h3 className="dos-etiket">{m.gecmis}</h3>
      {gecmis.length === 0 ? (
        <p className="help dos-metin">{m.gecmisYok}</p>
      ) : (
        <ol className="dos-gecmis">
          {gecmis.slice(0, EN_COK_IZ).map((iz) => (
            <IzSatiri key={iz.kimlik} iz={iz} saat={saat(iz.anMs, "saniye")} />
          ))}
        </ol>
      )}
    </section>
  );
}

function Not({ children }: { children: ReactNode }) {
  return <p className="help dos-not">{children}</p>;
}

/** The lines, or in a few words why there are none. */
function Fark({ fark, dosya }: { fark: Okuma<FileDifference | null>; dosya: ChangedFile }) {
  const m = useDosyaMetinleri();
  const hunks = fark.deger?.hunks;
  // The room is drawn again every second; a long difference must not be.
  const satirlar = useMemo(() => hunks && <FarkSatirlari hunks={hunks} />, [hunks]);
  if (dosya.binary) {
    return <Not>{m.ikili}</Not>;
  }
  if (fark.deger === undefined) {
    return <Not>{fark.hata ? m.farkOkunamadi : m.farkOkunuyor}</Not>;
  }
  if (fark.deger === null) {
    return <Not>{m.artikDegismemis}</Not>;
  }
  return (
    <>
      {fark.hata && <Not>{m.eskiOlabilir}</Not>}
      {fark.deger.truncated && <Not>{m.uzun}</Not>}
      {hunks?.length === 0 ? (
        !fark.deger.truncated && <Not>{m.satirYok}</Not>
      ) : (
        <div className="dbody mono">
          <div className="dos-satirlar">{satirlar}</div>
        </div>
      )}
    </>
  );
}

function IzSatiri({ iz, saat }: { iz: DosyaIzi; saat: string }) {
  const oda = useOdaMetinleri();
  return (
    <li className="frow">
      <span className="mono faint">{saat}</span>
      <span className="fi">
        <Simge ad={iz.simge} boyut={14} renk={AVATAR_RENGI[iz.ajan]} />
      </span>
      <span>
        <b>{ajanAdi(iz.ajan, iz.ad)}</b> <span className="faint">{oda.eylemler[iz.eylem]}</span>
      </span>
    </li>
  );
}

/** Writes a time, with its day unless that is today. */
function useSaat(simdi: Date): (anMs: number, incelik: "dakika" | "saniye") => string {
  const dil = useContext(DilBaglami);
  return (anMs, incelik) => {
    const an = new Date(anMs);
    const bugun = an.toDateString() === simdi.toDateString();
    return new Intl.DateTimeFormat(dil, {
      ...(bugun ? {} : { day: "numeric", month: "short" }),
      hour: "2-digit",
      minute: "2-digit",
      ...(bugun && incelik === "saniye" ? { second: "2-digit" } : {}),
      hourCycle: "h23",
    }).format(an);
  };
}
