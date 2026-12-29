import { useContext, useId } from "react";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { Halka } from "../ortak/Halka";
import { Logo } from "../ortak/Logo";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge } from "../ortak/Simge";
import { GuncellemeBaglami } from "./baglam";
import "../sohbet/sohbet.css";
import "../uygulama/iceAktarma.css";
import "./guncelleme.css";
import type { BulunanSurum, GelenPaket } from "./kabuk";
import { useGuncellemeMetinleri } from "./metinler";
import { inenOran, inenYuzde, inisSatiri } from "./paket";
import type { Guncelleme } from "./useGuncelleme";
import { YeniliklerListesi } from "./YeniliklerPenceresi";

/** Whether an update stands before everything else and takes the keys. */
export function ekranOnde({ hal }: Guncelleme): boolean {
  return (
    (hal.tur === "iniyor" && !hal.arkada) || hal.tur === "soruluyor" || hal.tur === "kuruluyor"
  );
}

interface GuncellemeEkraniProps {
  calisan: number;
  /** What happens while it is installed, where that is not the computer's way. */
  kurulurkenNot?: string | undefined;
}

/** What an update has to show over any screen: the download, the question and the installation. */
export function GuncellemeEkrani({ calisan, kurulurkenNot }: GuncellemeEkraniProps) {
  const g = useContext(GuncellemeBaglami);
  if (!g?.surum) {
    return null;
  }
  const { hal, surum } = g;
  if (hal.tur === "soruluyor") {
    return (
      <AjanSorusu
        calisan={calisan}
        onBekle={g.ajanlariBekle}
        onKur={g.simdiKur}
        onVazgec={g.vazgec}
      />
    );
  }
  if (hal.tur === "kuruluyor") {
    return <Kuruluyor surum={surum} not={kurulurkenNot} />;
  }
  if (hal.tur === "iniyor" && !hal.arkada) {
    return (
      <Iniyor
        surum={surum}
        paket={hal.paket}
        gecenMs={Date.now() - hal.baslangicMs}
        onVazgec={g.vazgec}
        onArkada={() => g.arkadaSursun(true)}
      />
    );
  }
  return null;
}

interface IniyorProps {
  surum: BulunanSurum;
  paket: GelenPaket | null;
  gecenMs: number;
  onVazgec: () => void;
  onArkada: () => void;
}

/** The new version on its way (v4a.py `update`, the middle frame). */
export function Iniyor({ surum, paket, gecenMs, onVazgec, onArkada }: IniyorProps) {
  const m = useGuncellemeMetinleri();
  const dil = useContext(DilBaglami);
  const baslik = useId();
  const arkada = useIlkOdak<HTMLButtonElement>();
  return (
    <div
      className="gnc-ekran"
      role="dialog"
      aria-modal="true"
      aria-labelledby={baslik}
      data-odak="icinde"
      onKeyDown={(olay) => {
        odagiIcerideTut(olay);
        if (olay.key === "Escape") {
          onArkada();
        }
      }}
    >
      <div className="gnc-halka">
        <Halka yuzde={inenOran(paket) ?? 0} boyut={168} kalinlik={3} />
        <Logo size={84} />
      </div>
      <h1 id={baslik}>{m.indiriliyor(surum.version)}</h1>
      <b className="gnc-oran">{inenYuzde(paket, dil) ?? " "}</b>
      <span className="gnc-sayilar">{paket ? inisSatiri(paket, gecenMs, dil, m.kaldi) : " "}</span>
      {surum.notes && (
        <section className="gnc-yeni" aria-label={m.yenilikler}>
          <h2>{m.yenilikler}</h2>
          <YeniliklerListesi notlar={surum.notes} />
        </section>
      )}
      <span className="gnc-imza">
        <Simge ad="shield" boyut={13} />
        {m.imza}
      </span>
      <div className="gnc-dugmeler">
        <IkincilDugme onClick={onVazgec}>{m.vazgec}</IkincilDugme>
        <button ref={arkada} type="button" className="btn2" onClick={onArkada}>
          {m.arkada}
        </button>
      </div>
    </div>
  );
}

/** The last the user sees of the version that runs; there is nothing to press. */
export function Kuruluyor({ surum, not }: { surum: BulunanSurum; not?: string | undefined }) {
  const m = useGuncellemeMetinleri();
  return (
    <div className="gnc-ekran" role="status" data-hal="kuruluyor">
      <div className="gnc-halka">
        <Logo size={84} />
      </div>
      <h1>{m.kuruluyor(surum.version)}</h1>
      <p>{not ?? m.kuruluyorAlt}</p>
    </div>
  );
}

interface AjanSorusuProps {
  calisan: number;
  onBekle: () => void;
  onKur: () => void;
  onVazgec: () => void;
}

/** Asks before an installation stops agents that work (v4a.py `update`, the last frame). */
export function AjanSorusu({ calisan, onBekle, onKur, onVazgec }: AjanSorusuProps) {
  const m = useGuncellemeMetinleri();
  const baslik = useId();
  const bekle = useIlkOdak<HTMLButtonElement>();
  return (
    <div className="x4a-dim gnc-dim">
      <div
        className="x4a-modal gnc-soru"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslik}
        data-odak="icinde"
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            onVazgec();
          } else if (olay.key === "1") {
            onBekle();
          } else if (olay.key === "2") {
            onKur();
          }
        }}
      >
        <div className="x4a-mhead">
          <Simge ad="bot" boyut={18} />
          <h3 id={baslik}>{m.calisiyor(calisan)}</h3>
        </div>
        <p>{m.calisiyorAlt}</p>
        <div className="opts">
          <button ref={bekle} type="button" className="opt sel" onClick={onBekle}>
            <span className="k">1</span>
            {m.bitince}
            <span className="sp" />
            <span className="pill">{m.onerilen}</span>
          </button>
          <button type="button" className="opt" onClick={onKur}>
            <span className="k">2</span>
            {m.durdur}
          </button>
        </div>
        <span className="help">{m.durdurAlt}</span>
        <div className="gnc-dugmeler">
          <IkincilDugme onClick={onVazgec}>{m.vazgec}</IkincilDugme>
        </div>
      </div>
    </div>
  );
}
