import { type CSSProperties, type ReactNode, useContext, useId } from "react";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { Simge } from "../ortak/Simge";
import { CamGorseli } from "./CamGorseli";
import { CamBaglami, type CamGorunumu, type DosyaSorunu } from "./CamSaglayici";
import { EN_COK_BULANIKLIK, EN_COK_ORTU } from "./camAyari";
import { useCamMetinleri } from "./metinler";
import { EN_AZ_KONTRAST, kontrast, type Uclar } from "./okunurluk";
import { MANZARALAR, type Manzara } from "./palet";
import "./camAyarlari.css";

/** The longer side of the copies drawn in the preview and in the small tiles. */
const ONIZLEME_PIKSEL = 1100;
const KUCUK_PIKSEL = 480;
/** From this contrast between its own extremes on, a picture is called both very light and very dark. */
const COK_KARSIT = 15;

/** The background picture and the glass (v6e.py `cam_ayarlari`); nothing where no glass can be drawn. */
export function CamAyarlari() {
  const m = useCamMetinleri();
  const cam = useContext(CamBaglami);
  if (!cam) {
    return null;
  }
  return (
    <Grup baslik={m.grup}>
      <Satir ad={m.anahtar} aciklama={m.anahtarAciklama}>
        <Anahtar
          acik={cam.ayar.acik}
          etiket={m.anahtar}
          onDegistir={(acik) => cam.onDegistir({ acik })}
        />
      </Satir>
      {cam.saydamlikAzaltilmis ? (
        <p className="cam-sistem">
          <Simge ad="info" boyut={15} />
          {m.saydamlikAzaltilmis}
        </p>
      ) : (
        cam.ayar.acik && (
          <div className="cam-ayar">
            <div>
              <Onizleme cam={cam} />
              <Olcer cam={cam} />
            </div>
            <Alanlar cam={cam} />
          </div>
        )
      )}
    </Grup>
  );
}

interface CamProps {
  cam: CamGorunumu;
}

/** Numbers as the interface's language writes them. */
function useSayilar() {
  const dil = useContext(DilBaglami);
  return {
    yuzde: (deger: number) => new Intl.NumberFormat(dil, { style: "percent" }).format(deger / 100),
    /** Cut off rather than rounded: 4.49 must not read as 4.5. */
    oran: (deger: number) => {
      const ondalik = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
      return `${new Intl.NumberFormat(dil, ondalik).format(Math.floor(deger * 10) / 10)}:1`;
    },
  };
}

/** The window in small, with the same picture, cover and texts. */
function Onizleme({ cam }: CamProps) {
  const m = useCamMetinleri();
  const olculer = {
    "--cam-ortu": `${cam.ortu}%`,
    // The preview is about half the window's size, and so is its blur.
    "--cam-bulaniklik": `${cam.bulaniklik / 2}px`,
  } as CSSProperties;
  return (
    <figure className="cam-on" style={olculer} aria-label={m.onizleme}>
      <CamGorseli gorsel={cam.gorsel} enCok={ONIZLEME_PIKSEL} />
      <div className="cam-on-kenar cam-panel">
        <span>{m.ornek.oturumlar}</span>
        <b className="on">{m.ornek.seciliOturum}</b>
        <b>{m.ornek.ikinciOturum}</b>
        <b>{m.ornek.ucuncuOturum}</b>
      </div>
      <div className={cam.ayar.yer === "hepsi" ? "cam-on-sohbet cam-panel" : "cam-on-sohbet"}>
        <b>{m.ornek.anaMetin}</b>
        <span>{m.ornek.ikincilMetin}</span>
        <div className="cam-on-opak">
          <Simge ad="lock" boyut={13} />
          {m.ornek.opak}
        </div>
        <span className="sp" />
        <div className="cam-on-yaz">
          <span>{m.ornek.yaz}</span>
          <span className="sp" />
          <i />
        </div>
      </div>
    </figure>
  );
}

/** The contrast the calculation gives, so the user need not judge it by eye. */
function Olcer({ cam }: CamProps) {
  const m = useCamMetinleri();
  const { oran } = useSayilar();
  const satir = (ad: string, deger: number) => (
    <div className="cam-olcer-satir">
      <Simge ad={deger >= EN_AZ_KONTRAST ? "check" : "alert"} boyut={14} kalinlik={2.4} />
      <span>{ad}</span>
      <span className="mono">{oran(deger)}</span>
    </div>
  );
  return (
    <section className="cam-olcer" aria-label={m.okunurluk}>
      <div className="cam-olcer-satir">
        <b>{m.okunurluk}</b>
        <span className="cam-olcer-not">{m.okunurlukNotu}</span>
      </div>
      {satir(m.anaMetin, cam.kontrastlar.ana)}
      {satir(m.ikincilMetin, cam.kontrastlar.ikincil)}
      <div className="cam-olcer-satir">
        <span className="cam-olcer-not">{m.esik(oran(EN_AZ_KONTRAST))}</span>
      </div>
    </section>
  );
}

function Alanlar({ cam }: CamProps) {
  const m = useCamMetinleri();
  const { yuzde } = useSayilar();
  const uyariVar = cam.ortuCekildi || cam.dosyaSorunu !== null;
  const yerler = [
    { deger: "hepsi", ad: m.yer.hepsi },
    { deger: "kenar", ad: m.yer.kenar },
  ] as const;
  return (
    <div className={uyariVar ? "cam-alanlar cam-uyarili" : "cam-alanlar"}>
      <fieldset className="cam-gorseller" aria-label={m.gorsel}>
        <div className="cam-baslik">
          <b>{m.gorsel}</b>
          <span>{m.gorselNotu}</span>
        </div>
        <div className="cam-secenekler">
          {MANZARALAR.map((manzara) => (
            <HazirGorsel key={manzara} cam={cam} manzara={manzara} />
          ))}
          <DosyaSecenegi cam={cam} />
        </div>
      </fieldset>
      {/* Always there, so that a screen reader speaks what appears in it. */}
      <div className="cam-uyarilar" role="status">
        {cam.ortuCekildi && (
          <Uyari tur="uyari">
            <span>
              <b>{cokKarsit(cam.uclar) ? m.ortuCekildi.karsit : m.ortuCekildi.diger}</b>{" "}
              {m.ortuCekildi.sonuc(yuzde(cam.taban))}
            </span>
          </Uyari>
        )}
        {cam.dosyaSorunu && <DosyaUyarisi cam={cam} sorun={cam.dosyaSorunu} />}
      </div>
      <Kaydirac
        ad={m.ortu}
        not={m.ortuNotu}
        yazi={yuzde}
        deger={cam.ortu}
        taban={cam.taban}
        enCok={EN_COK_ORTU}
        tabanYazisi={m.taban(yuzde(cam.taban))}
        onDegistir={(ortu) => cam.onDegistir({ ortu })}
      />
      <Kaydirac
        ad={m.bulaniklik}
        yazi={(piksel) => `${piksel} px`}
        deger={cam.bulaniklik}
        taban={0}
        enCok={EN_COK_BULANIKLIK}
        onDegistir={(bulaniklik) => cam.onDegistir({ bulaniklik })}
      />
      <div className="cam-yer">
        <b>{m.camNerede}</b>
        <Secim
          etiket={m.camNerede}
          secenekler={yerler}
          secili={cam.ayar.yer}
          onSec={(yer) => cam.onDegistir({ yer })}
        />
      </div>
      {!uyariVar && (
        <div className="cam-dip">
          <Simge ad="lock" boyut={13} />
          <span>{m.dip}</span>
        </div>
      )}
    </div>
  );
}

function cokKarsit({ enKoyu, enAcik }: Uclar): boolean {
  return kontrast(enKoyu, enAcik) >= COK_KARSIT;
}

function HazirGorsel({ cam, manzara }: CamProps & { manzara: Manzara }) {
  const m = useCamMetinleri();
  const secili = cam.gorsel.tur === "manzara" && cam.gorsel.manzara === manzara;
  return (
    <button
      type="button"
      className={secili ? "cam-secenek on" : "cam-secenek"}
      aria-pressed={secili}
      onClick={() => cam.onManzara(manzara)}
    >
      <i>
        <CamGorseli gorsel={{ tur: "manzara", manzara }} enCok={KUCUK_PIKSEL} />
      </i>
      <span>{m.manzaralar[manzara]}</span>
    </button>
  );
}

/** The user's own picture: chosen, not found, or still to be picked. Pressing it always picks one. */
function DosyaSecenegi({ cam }: CamProps) {
  const m = useCamMetinleri();
  const { gorsel, dosyaSorunu, hazirDonuldu } = cam;
  if (gorsel.tur === "dosya") {
    return (
      <button
        type="button"
        className="cam-secenek on"
        aria-pressed={true}
        aria-label={`${gorsel.ad} · ${m.dosyadanSec}`}
        title={gorsel.ad}
        onClick={cam.onDosyaSec}
      >
        <i>
          <CamGorseli gorsel={gorsel} enCok={KUCUK_PIKSEL} />
        </i>
        <span>{gorsel.ad}</span>
      </button>
    );
  }
  if (hazirDonuldu && dosyaSorunu?.ad) {
    const { ad, neden } = dosyaSorunu;
    const yazi = neden === "missing" ? m.bulunamadi(ad) : m.acilamadi(ad);
    return (
      <button
        type="button"
        className="cam-secenek cam-hata"
        aria-label={`${yazi} · ${m.dosyadanSec}`}
        title={yazi}
        onClick={cam.onDosyaSec}
      >
        <i>
          <Simge ad="alert" boyut={20} />
        </i>
        <span>{yazi}</span>
      </button>
    );
  }
  return (
    <button type="button" className="cam-secenek cam-dosya" onClick={cam.onDosyaSec}>
      <i>
        <Simge ad="img" boyut={20} />
      </i>
      <span>{m.dosyadanSec}</span>
    </button>
  );
}

function Uyari({ tur, children }: { tur: "uyari" | "hata"; children: ReactNode }) {
  return (
    <div className={tur === "hata" ? "cam-uyari cam-uyari-hata" : "cam-uyari"}>
      <Simge ad="alert" boyut={15} kalinlik={2} />
      {children}
    </div>
  );
}

function DosyaUyarisi({ cam, sorun }: CamProps & { sorun: DosyaSorunu }) {
  const m = useCamMetinleri();
  const { baslik, aciklama } = m.dosyaSorunlari[sorun.neden];
  return (
    <Uyari tur="hata">
      <span>
        <b>{baslik}</b>{" "}
        {[aciklama, cam.hazirDonuldu ? m.hazirDonuldu : ""].filter(Boolean).join(" ")}
      </span>
      <button type="button" className="lnk" onClick={cam.onDosyaSec}>
        {m.yenidenSec}
      </button>
    </Uyari>
  );
}

interface KaydiracProps {
  ad: string;
  not?: string;
  /** How a value is written and read out. */
  yazi: (deger: number) => string;
  deger: number;
  /** The slider itself starts here; what lies before it is drawn as locked. */
  taban: number;
  enCok: number;
  tabanYazisi?: string;
  onDegistir: (deger: number) => void;
}

function Kaydirac({ ad, not, yazi, deger, taban, enCok, tabanYazisi, onDegistir }: KaydiracProps) {
  const kimlik = useId();
  const yer = (nokta: number) => `${(nokta / enCok) * 100}%`;
  const olculer = { "--taban": yer(taban), "--deger": yer(deger) } as CSSProperties;
  return (
    <div>
      <div className="cam-baslik">
        <label htmlFor={kimlik}>{ad}</label>
        {not && <span id={`${kimlik}n`}>{not}</span>}
        <span className="mono">{yazi(deger)}</span>
      </div>
      <div className={tabanYazisi ? "cam-kaydirac cam-tabanli" : "cam-kaydirac"} style={olculer}>
        {tabanYazisi && <i className="cam-kilit" />}
        <i className="cam-dolu" />
        <input
          id={kimlik}
          type="range"
          min={taban}
          max={enCok}
          value={deger}
          aria-valuetext={yazi(deger)}
          aria-describedby={not && `${kimlik}n`}
          onChange={(olay) => onDegistir(Math.max(taban, olay.currentTarget.valueAsNumber))}
        />
        {tabanYazisi && <span className="cam-taban">{tabanYazisi}</span>}
      </div>
    </div>
  );
}
