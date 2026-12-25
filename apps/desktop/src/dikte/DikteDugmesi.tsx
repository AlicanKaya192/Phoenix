import { useContext } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { dilSecenekleri } from "../ayarlar/DilSecici";
import { type Dil, DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSesliMetinleri } from "../sesli/metinler";
import type { SesliSecimi } from "../sesli/SesliSaglayici";
import { useDikteMetinleri } from "./metinler";
import type { Dikte, DikteSorunu } from "./useDikte";
import "../sesli/sesli.css";
import "./dikte.css";

const MEGABAYT = 1_000_000;

interface DikteDugmesiProps {
  hal: Dikte["hal"];
  /** Nothing can be written here. */
  devreDisi: boolean;
  dil: Dil;
  onDil: (dil: Dil) => void;
  onBas: () => void;
}

/** The microphone beside the message, and the language it is spoken to in. */
export function DikteDugmesi({ hal, devreDisi, dil, onDil, onBas }: DikteDugmesiProps) {
  const m = useDikteMetinleri();
  const arayuzDili = useContext(DilBaglami);
  return (
    <span className="dkt">
      <button
        type="button"
        className="ibtn b dkt-dugme"
        aria-label={m.sesleYaz}
        title={m.sesleYaz}
        aria-pressed={hal === "aciliyor" || hal === "dinliyor"}
        disabled={devreDisi || hal === "bitiyor"}
        onClick={onBas}
      >
        <Simge ad="mic" boyut={17} />
      </button>
      <AcilirSecim
        etiket={m.dil}
        secenekler={dilSecenekleri(arayuzDili)}
        secili={dil}
        onSec={onDil}
        alanYazisi={dil.slice(0, 2).toUpperCase()}
      />
    </span>
  );
}

interface DikteSeridiProps {
  dikte: Pick<Dikte, "hal" | "sorun" | "yazdi" | "sorunuYaz">;
  sesli: SesliSecimi;
}

/** Above the buttons: that it listens, or why it does not and what can be done about it. */
export function DikteSeridi({ dikte, sesli }: DikteSeridiProps) {
  const m = useDikteMetinleri();
  const { hal, sorun } = dikte;
  if (sorun === "no_files") {
    return <DosyaSeridi sesli={sesli} />;
  }
  if (sorun) {
    return <SorunSeridi sorun={sorun} onKapat={() => dikte.sorunuYaz(null)} />;
  }
  if (hal === "kapali") {
    return null;
  }
  const dinliyor = dikte.yazdi ? m.dinliyor : m.ilkYazi;
  return (
    <div className="dkt-serit">
      {hal === "dinliyor" && (
        <span className="ses-dalga" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
      )}
      <p role="status">{hal === "dinliyor" ? dinliyor : m[hal]}</p>
    </div>
  );
}

interface SorunSeridiProps {
  sorun: Exclude<DikteSorunu, "no_files">;
  onKapat: () => void;
}

function SorunSeridi({ sorun, onKapat }: SorunSeridiProps) {
  const m = useDikteMetinleri();
  const { kapat, ayar } = useSesliMetinleri();
  // What the settings say of these is about an ear that goes on by itself.
  const yazi =
    sorun === "no_microphone" || sorun === "gone" || sorun === "baslamadi"
      ? m.sorun[sorun]
      : ayar.sagir[sorun];
  return (
    <div className="dkt-serit sorunlu">
      <Simge ad="alert" boyut={15} />
      <p role="alert">{yazi}</p>
      <button type="button" className="ibtn" aria-label={kapat} title={kapat} onClick={onKapat}>
        <Simge ad="x" boyut={14} />
      </button>
    </div>
  );
}

/** The model has to be fetched first, by the same way as in the settings. */
function DosyaSeridi({ sesli }: { sesli: SesliSecimi }) {
  const m = useDikteMetinleri();
  const { ayar } = useSesliMetinleri();
  const dil = useContext(DilBaglami);
  const { dosyalar, inen, indirmeSorunu, onIndir, onDurdur } = sesli;
  if (dosyalar?.hearing.is_there) {
    return null;
  }
  const toplam = dosyalar?.hearing.bytes ?? 1;
  if (inen?.parca === "hearing") {
    return (
      <div className="dkt-serit">
        <p>{ayar.iniyor(Math.min(99, Math.floor((inen.bayt / toplam) * 100)))}</p>
        <IkincilDugme onClick={onDurdur}>{ayar.durdur}</IkincilDugme>
      </div>
    );
  }
  const boyut = new Intl.NumberFormat(dil, { style: "unit", unit: "megabyte" }).format(
    Math.round(toplam / MEGABAYT),
  );
  return (
    <div className="dkt-serit">
      <p role="alert">
        {indirmeSorunu?.parca === "hearing"
          ? ayar.indirilemedi[indirmeSorunu.neden]
          : m.dosyaYok(boyut)}
      </p>
      <IkincilDugme devreDisi={inen !== null} onClick={() => onIndir("hearing")}>
        {ayar.indir}
      </IkincilDugme>
    </div>
  );
}
