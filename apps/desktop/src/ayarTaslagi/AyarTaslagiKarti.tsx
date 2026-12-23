import { type ReactNode, useContext, useEffect, useState } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { useCamMetinleri } from "../cam/metinler";
import { DilBaglami } from "../dil/dil";
import { Simge } from "../ortak/Simge";
import type { DraftAnswer } from "../protokol/uretilen/DraftAnswer";
import type { DraftRow } from "../protokol/uretilen/DraftRow";
import type { LookChoice } from "../protokol/uretilen/LookChoice";
import type { LookSetting } from "../protokol/uretilen/LookSetting";
import { useTaslakMetinleri } from "./metinler";
import {
  type AyarTaslagi,
  AyarTaslagiBaglami,
  degisiklikler,
  kilitliSayfalar,
  taslakHali,
} from "./taslakDurumu";
import { KOD_YAZISI_ADLARI, TEMALAR, YOGUNLUK_ADLARI } from "./useGorunumDurumu";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "./ayarTaslagi.css";

/** Long enough that a click meant for what stood here before does nothing. */
export const YENI_DUGME_BEKLEMESI_MS = 1000;

/** `false` for a moment after what the buttons are about has changed under the user's hand. */
function useYerlesti(anahtar: string, bastaDegisti: boolean): boolean {
  const [yerlesen, setYerlesen] = useState(bastaDegisti ? null : anahtar);
  useEffect(() => {
    if (yerlesen === anahtar) {
      return;
    }
    const sayac = setTimeout(() => setYerlesen(anahtar), YENI_DUGME_BEKLEMESI_MS);
    return () => clearTimeout(sayac);
  }, [yerlesen, anahtar]);
  return yerlesen === anahtar;
}

/** Phoenix's own names for the settings and their values; the agent's words never stand for them. */
function useAyarYazilari() {
  const ayar = useAyarMetinleri();
  const cam = useCamMetinleri();
  const dil = useContext(DilBaglami);
  const adlar: Record<LookSetting, string> = {
    theme: ayar.tema,
    text_size: ayar.yaziBoyutu,
    density: ayar.yogunluk,
    code_font: ayar.kodYaziTipi,
    smooth_transitions: ayar.akiciGecisler,
    ember_glow: ayar.korEfekti,
    reduced_motion: ayar.hareketiAzalt,
    glass: cam.anahtar,
  };
  const deger = (secim: LookChoice): string => {
    switch (secim.setting) {
      case "theme":
        return ayar.temalar[TEMALAR[secim.value]];
      case "text_size":
        return new Intl.NumberFormat(dil, { style: "percent" }).format(secim.value / 100);
      case "density":
        return ayar[YOGUNLUK_ADLARI[secim.value]];
      case "code_font":
        return KOD_YAZISI_ADLARI[secim.value] === "jetbrains"
          ? "JetBrains Mono"
          : ayar.bilgisayarinYazisi;
      default:
        return secim.value ? ayar.acik : ayar.kapali;
    }
  };
  return { adlar, deger };
}

/** What an agent would change in the window's look. Nothing changes before the user saves it. */
export function AyarTaslagiKarti({ taslak }: { taslak: AyarTaslagi }) {
  const m = useTaslakMetinleri();
  const ayar = useAyarMetinleri();
  const islevler = useContext(AyarTaslagiBaglami);
  const [gonderilen, setGonderilen] = useState<string | null>(null);
  const [olmadi, setOlmadi] = useState(false);
  const { satirlar } = taslak;
  const hal = taslakHali(taslak);
  const anahtar = `${taslak.taslakKimligi}:${hal}`;
  const yerlesti = useYerlesti(anahtar, taslak.yerineGecti);

  const secimler = degisiklikler(satirlar);
  const uygulanamaz = secimler.length === 0;
  const oncekiler =
    taslak.sonuc?.kind === "saved"
      ? taslak.sonuc.before
      : secimler.flatMap(({ setting }) => islevler?.simdi[setting] ?? []);
  const kaydedilebilir =
    oncekiler.length === secimler.length &&
    secimler.some((secim) => !oncekiler.some((onceki) => ayniMi(onceki, secim)));
  const baslik = uygulanamaz ? m.uygulanamaz : m.baslik;
  const gonderiliyor = gonderilen === anahtar;
  const yanitlanabilir = islevler?.yanitla !== undefined && !taslak.eskidi;

  const yanitla = async (yanit: DraftAnswer) => {
    setGonderilen(anahtar);
    setOlmadi(false);
    try {
      await islevler?.yanitla?.(taslak, yanit);
    } catch (hata) {
      console.error("phoenix: the answer to the draft was not accepted", hata);
      setGonderilen(null);
      setOlmadi(true);
    }
  };

  return (
    <fieldset
      className={`perm ${uygulanamaz && hal === "acik" ? "x4a-warn" : "x4a-nt"}`}
      aria-label={baslik}
    >
      <div className="phead ayt-bas">
        <Simge ad="sliders" boyut={16} renk={uygulanamaz ? "var(--warn)" : "var(--muted)"} />
        <b>{baslik}</b>
        <span className="sp" />
        <span className="pill">{m.hal[hal]}</span>
        {!uygulanamaz && (
          <span className="faint ayt-yer">{`${ayar.ayarlar} · ${ayar.sayfalar.gorunum}`}</span>
        )}
      </div>
      {uygulanamaz && <KilitNotu satirlar={satirlar} />}
      <ul className="ayt-satirlar" aria-label={baslik}>
        {satirlar.map((satir, sira) => (
          <TaslakSatiri
            // The rows of a card never change their order.
            // biome-ignore lint/suspicious/noArrayIndexKey: see above
            key={sira}
            satir={satir}
            onceki={oncekiler.find(
              ({ setting }) => satir.kind === "change" && setting === satir.to.setting,
            )}
            bekliyor={hal === "acik"}
            tumuKilitli={uygulanamaz}
          />
        ))}
      </ul>
      {!uygulanamaz && <KilitNotu satirlar={satirlar} />}
      {/* Always there, so that a screen reader speaks what appears in it. */}
      <div className="ayt-durum" role="status">
        {olmadi && (
          <p className="ayt-not ayt-uyari">
            <Simge ad="alert" boyut={14} />
            <span>{m.olmadi}</span>
          </p>
        )}
      </div>
      {yanitlanabilir && hal === "acik" && (
        <div className="ayt-dugmeler">
          {!uygulanamaz && <span className="help">{m.degismez}</span>}
          <button
            type="button"
            className="btn2"
            disabled={gonderiliyor}
            onClick={() => void yanitla({ kind: "dismiss" })}
          >
            {uygulanamaz ? m.kapat : ayar.vazgec}
          </button>
          <button
            type="button"
            className="btn2 pri"
            disabled={gonderiliyor || !kaydedilebilir || !yerlesti}
            onClick={() => void yanitla({ kind: "save", before: oncekiler })}
          >
            {ayar.kaydet}
          </button>
        </div>
      )}
      {yanitlanabilir && hal === "saved" && (
        <div className="ayt-dugmeler">
          <span className="help">{m.geriAlinca}</span>
          <button
            type="button"
            className="btn2"
            disabled={gonderiliyor || !yerlesti}
            onClick={() => void yanitla({ kind: "undo" })}
          >
            {m.geriAl}
          </button>
        </div>
      )}
    </fieldset>
  );
}

function ayniMi(bir: LookChoice, iki: LookChoice): boolean {
  return bir.setting === iki.setting && bir.value === iki.value;
}

/** Why some rows, or all of them, are closed, and where the user changes them. */
function KilitNotu({ satirlar }: { satirlar: readonly DraftRow[] }) {
  const m = useTaslakMetinleri();
  const ayar = useAyarMetinleri();
  const islevler = useContext(AyarTaslagiBaglami);
  const sayfalar = kilitliSayfalar(satirlar);
  const tumu = degisiklikler(satirlar).length === 0;
  if (sayfalar.length === 0 && !tumu) {
    return null;
  }
  const izinli = sayfalar.length === 0 || sayfalar.includes("guvenlik");
  const kilitMetni = izinli ? m.izinlerKapali : m.digerleriKapali;
  return (
    <div className={tumu ? "ayt-not" : "ayt-not ayt-uyari"}>
      {!tumu && <Simge ad="alert" boyut={14} />}
      <span>{tumu ? (sayfalar.length === 0 ? m.degerUymuyor : m.listeDisi) : kilitMetni}</span>
      {islevler &&
        sayfalar.map((sayfa) => (
          <button key={sayfa} type="button" className="lnk" onClick={() => islevler.sayfaAc(sayfa)}>
            {sayfa === "genel" ? ayar.ayarlar : ayar.sayfalar[sayfa]}
          </button>
        ))}
    </div>
  );
}

interface TaslakSatiriProps {
  satir: DraftRow;
  /** What the setting is, or was before the draft was saved. */
  onceki: LookChoice | undefined;
  bekliyor: boolean;
  tumuKilitli: boolean;
}

function TaslakSatiri({ satir, onceki, bekliyor, tumuKilitli }: TaslakSatiriProps) {
  const m = useTaslakMetinleri();
  const { adlar, deger } = useAyarYazilari();
  switch (satir.kind) {
    case "change": {
      const ayni = onceki !== undefined && ayniMi(onceki, satir.to);
      return (
        <Satir
          ad={adlar[satir.to.setting]}
          isaret={
            ayni && bekliyor ? (
              <span className="tag">{m.zatenBoyle}</span>
            ) : (
              <span className="okc mono">{m.fark}</span>
            )
          }
        >
          {onceki && !ayni && (
            <>
              <del className="mono ayt-eski">{deger(onceki)}</del>
              <Simge ad="arrow" boyut={12} />
            </>
          )}
          <span className="mono ayt-yeni">{deger(satir.to)}</span>
        </Satir>
      );
    }
    case "unfit":
      return (
        <Satir ad={adlar[satir.setting]} kapali isaret={<span className="tag">{m.uymuyor}</span>}>
          <span className="mono">{satir.value}</span>
        </Satir>
      );
    case "locked":
      return (
        <Satir
          ad={satir.area ? m.alanlar[satir.area] : satir.name}
          kapali
          kilitli
          isaret={<span className="tag">{tumuKilitli ? m.listeninDisinda : m.degistirmez}</span>}
        >
          <span className="mono">{satir.value}</span>
        </Satir>
      );
  }
}

interface SatirProps {
  ad: string;
  /** Not saved with the draft. */
  kapali?: boolean;
  kilitli?: boolean;
  isaret: ReactNode;
  children: ReactNode;
}

function Satir({ ad, kapali = false, kilitli = false, isaret, children }: SatirProps) {
  return (
    <li className={kapali ? "ayt-satir ayt-kapali" : "ayt-satir"}>
      <span className="ayt-ad">
        {kilitli && <Simge ad="lock" boyut={13} />}
        <span>{ad}</span>
      </span>
      <span className="ayt-deger">{children}</span>
      {isaret}
    </li>
  );
}
