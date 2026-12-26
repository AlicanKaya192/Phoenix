import { type CSSProperties, useContext, useEffect, useId, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { gunFarki } from "../durum/oturumlar";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru, AVATAR_RENGI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { QuotaWindow } from "../protokol/uretilen/QuotaWindow";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useYerelMetinleri } from "../yerel/metinler";
import "./kullanim.css";
import { type Kota, type KullanimDurumu, kullanimDurumu, type PencereDurumu } from "./kota";
import { useKullanimMetinleri } from "./metinler";
import type { KullanimMetinleri } from "./metinler/tr";

const DAKIKA_MS = 60_000;
const SAAT_DK = 60;
const GUN_DK = 24 * SAAT_DK;
const HAFTA_DK = 7 * GUN_DK;
/** A row's disc, as wide as the first column of its grid in `kullanim.css`. */
const ROZET_BOYUTU = 20;

/** A window's name by its length; the CLI's own name when it gave no length. */
function pencereAdi(pencere: QuotaWindow, m: KullanimMetinleri): string {
  const dk = pencere.duration_mins;
  if (dk === null) {
    return pencere.name;
  }
  if (dk === HAFTA_DK) {
    return m.haftalik;
  }
  return dk % GUN_DK === 0 ? m.gunluk(dk / GUN_DK) : m.saatlik(Math.round(dk / SAAT_DK));
}

/** The balloon starts a line with the name that the row has in mid-sentence. */
function basHarfiBuyuk(metin: string, dil: string): string {
  return metin.charAt(0).toLocaleUpperCase(dil) + metin.slice(1);
}

export function yasi(gecenMs: number, m: KullanimMetinleri): string {
  const dk = Math.floor(gecenMs / DAKIKA_MS);
  if (dk < 1) {
    return m.azOnce;
  }
  if (dk < SAAT_DK) {
    return m.dkOnce(dk);
  }
  return dk < GUN_DK ? m.saOnce(Math.floor(dk / SAAT_DK)) : m.gunOnce(Math.floor(dk / GUN_DK));
}

function kalan(ms: number, m: KullanimMetinleri): string {
  const dk = Math.ceil(ms / DAKIKA_MS);
  if (dk < SAAT_DK) {
    return m.kalanDakika(dk);
  }
  return dk < GUN_DK
    ? m.kalanSaat(Math.floor(dk / SAAT_DK), dk % SAAT_DK)
    : m.kalanGun(Math.floor(dk / GUN_DK), Math.floor((dk % GUN_DK) / SAAT_DK));
}

/** The agent's colour, which a row's state may replace. */
export function ajanRengi(ajan: AjanTuru): CSSProperties {
  return { "--ajan": AVATAR_RENGI[ajan] } as CSSProperties;
}

/** The share the row stands for, unless its window has started over since. */
function gecerliYuzde({ ana, hal }: KullanimDurumu): number | null {
  return hal === "yenilendi" ? null : (ana?.yuzde ?? null);
}

/** The moment, at most a minute old, so ages and reset times stay true while nothing happens. */
export function useSimdi(simdi: () => Date): Date {
  const [, setTik] = useState(0);
  useEffect(() => {
    const zamanlayici = window.setInterval(() => setTik((tik) => tik + 1), DAKIKA_MS);
    return () => window.clearInterval(zamanlayici);
  }, []);
  return simdi();
}

interface KullanimProps {
  /** The agents the core reported; none while it has not answered. */
  raporlar: readonly AgentReport[];
  kotalar: ReadonlyMap<AjanTuru, Kota>;
  /** How many local models are switched on; with none, they have no row. */
  yerelModel?: number;
  /** Leads to where an agent is installed or signed in. */
  onBagla?: () => void;
  simdi?: () => Date;
}

/** The sidebar's usage section: one row for each agent's account. */
export function Kullanim({
  raporlar,
  kotalar,
  yerelModel = 0,
  onBagla,
  simdi = () => new Date(),
}: KullanimProps) {
  const m = useKullanimMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const [acik, setAcik] = useState(true);
  const an = useSimdi(simdi);
  if (raporlar.length === 0) {
    return null;
  }
  const satirlar = raporlar.map((rapor) => ({
    ajan: rapor.agent,
    durum: kullanimDurumu(rapor, kotalar.get(rapor.agent), an.getTime()),
  }));
  return (
    <section className="kullanim" aria-label={m.kullanim}>
      <button
        type="button"
        className="kul-bas"
        aria-expanded={acik}
        aria-label={acik ? m.daralt : m.genislet}
        onClick={() => setAcik(!acik)}
      >
        <Simge ad="chev" boyut={13} kalinlik={2} />
        <span>{m.kullanim}</span>
        <span className="sp" />
        {acik ? (
          <span className="kul-aciklama">{m.kullanilan}</span>
        ) : (
          satirlar.map(({ ajan, durum }) => (
            <span
              key={ajan}
              className={`kul-mini kul-${durum.hal}`}
              style={ajanRengi(ajan)}
              title={AJAN_ADLARI[ajan].ad}
            >
              <MiniHalka yuzde={gecerliYuzde(durum)} />
              <span className="mono">
                {gecerliYuzde(durum) === null ? "—" : yuzde(gecerliYuzde(durum) ?? 0)}
              </span>
            </span>
          ))
        )}
      </button>
      {/* Folded, the rows stay to be drawn on their way, and nobody reaches them. */}
      <div className="kul-govde" inert={!acik}>
        <div>
          {satirlar.map(({ ajan, durum }) =>
            durum.hal === "yok" ? (
              <div key={ajan} className="kul-satir kul-yok">
                <AjanLogosu tur={ajan} boyut={ROZET_BOYUTU} halka="var(--side)" />
                <b>{AJAN_ADLARI[ajan].ad}</b>
                <span className="kul-alt">
                  <span title={m.bagliDegil}>{m.bagliDegil}</span>
                </span>
                <button
                  type="button"
                  className="kul-bagla"
                  aria-label={`${AJAN_ADLARI[ajan].ad}: ${m.bagla}`}
                  onClick={onBagla}
                >
                  {m.bagla}
                </button>
              </div>
            ) : (
              <KullanimSatiri key={ajan} ajan={ajan} durum={durum} an={an} />
            ),
          )}
          {yerelModel > 0 && <YerelSatir model={yerelModel} />}
        </div>
      </div>
    </section>
  );
}

/** The models on this computer (v6a.py `satir`, `yerel`): no account, so no quota. */
function YerelSatir({ model }: { model: number }) {
  const m = useYerelMetinleri();
  return (
    <div className="kul-satir kul-yerel">
      <AjanLogosu tur="local" boyut={ROZET_BOYUTU} halka="var(--side)" />
      <b>{m.ad}</b>
      <span className="kul-alt">
        <span title={m.acikModel(model)}>{m.acikModel(model)}</span>
      </span>
      <span className="kul-deger kul-soz">{m.kotaYok}</span>
    </div>
  );
}

interface SatirProps {
  ajan: AjanTuru;
  durum: KullanimDurumu;
  an: Date;
}

function KullanimSatiri({ ajan, durum, an }: SatirProps) {
  const m = useKullanimMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const kimlik = useId();
  const [balon, setBalon] = useState(false);
  useEffect(() => {
    if (!balon) {
      return;
    }
    // The pointer alone opens it too, so the key is heard wherever the focus is.
    const kapat = (olay: KeyboardEvent) => {
      if (olay.key === "Escape") {
        setBalon(false);
      }
    };
    window.addEventListener("keydown", kapat);
    return () => window.removeEventListener("keydown", kapat);
  }, [balon]);
  const { ana, hal } = durum;
  const ikinci = durum.pencereler.find((pencere) => pencere !== ana && pencere.yuzde !== null);

  let alt = ana ? pencereAdi(ana.pencere, m) : m.ilkMesajla;
  let sag = ana && ana.yuzde !== null ? yuzde(ana.yuzde) : m.bilinmiyor;
  if (hal === "eski" && durum.anMs !== null) {
    alt = yasi(an.getTime() - durum.anMs, m);
  } else if (hal === "yenilendi") {
    sag = m.yenilendi;
  }

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the pointer only opens what focus opens
    <div
      className="kul-kap"
      style={ajanRengi(ajan)}
      onMouseEnter={() => setBalon(true)}
      onMouseLeave={() => setBalon(false)}
    >
      <button
        type="button"
        className={`kul-satir kul-${hal}`}
        aria-describedby={balon ? kimlik : undefined}
        onFocus={() => setBalon(true)}
        onBlur={() => setBalon(false)}
        onClick={() => setBalon(true)}
      >
        <AjanLogosu tur={ajan} boyut={ROZET_BOYUTU} halka="var(--side)" />
        <b>{AJAN_ADLARI[ajan].ad}</b>
        <span className="kul-alt">
          {hal === "eski" && <Simge ad="saat" boyut={11} kalinlik={2} />}
          {hal === "doldu" ? <span className="kul-rozet">{m.doldu}</span> : <span>{alt}</span>}
        </span>
        <span className={ana && hal !== "yenilendi" ? "kul-deger mono" : "kul-deger kul-soz"}>
          {hal === "yenilendi" && <Simge ad="yenile" boyut={11} kalinlik={2.2} />}
          {hal === "yakin" && <Simge ad="alert" boyut={12} kalinlik={2} />}
          {sag}
        </span>
        <span className="kul-cubuklar" aria-hidden="true">
          <Olcer yuzde={ana?.yuzde ?? 0} />
          {ikinci && <Olcer yuzde={ikinci.yuzde ?? 0} ince />}
        </span>
      </button>
      {balon && <KullanimBalonu kimlik={kimlik} ajan={ajan} durum={durum} an={an} />}
    </div>
  );
}

const HALKA_YARICAPI = 5;
const HALKA_CEVRESI = 2 * Math.PI * HALKA_YARICAPI;

/** The folded section's ring; dashed while nothing is known. */
function MiniHalka({ yuzde }: { yuzde: number | null }) {
  return (
    <svg className="kul-halka" width="14" height="14" viewBox="0 0 14 14" aria-hidden="true">
      <circle
        cx="7"
        cy="7"
        r={HALKA_YARICAPI}
        strokeDasharray={yuzde === null ? "2 2.2" : undefined}
      />
      {yuzde !== null && yuzde > 0 && (
        <circle
          className="dolu"
          cx="7"
          cy="7"
          r={HALKA_YARICAPI}
          strokeDasharray={`${(HALKA_CEVRESI * yuzde) / 100} ${HALKA_CEVRESI}`}
          transform="rotate(-90 7 7)"
        />
      )}
    </svg>
  );
}

export function Olcer({ yuzde, ince = false }: { yuzde: number; ince?: boolean }) {
  return (
    <span className={ince ? "kul-olcer ince" : "kul-olcer"}>
      <i style={{ width: `${yuzde}%` }} />
    </span>
  );
}

interface BalonProps extends SatirProps {
  kimlik: string;
}

function KullanimBalonu({ kimlik, ajan, durum, an }: BalonProps) {
  const m = useKullanimMetinleri();
  const cli = AJAN_ADLARI[ajan].urun;
  const not = {
    normal: null,
    yakin: null,
    yok: null,
    bilinmiyor: m.ilkMesajNotu,
    eski: m.eskiNotu,
    yenilendi: m.yenilendiNotu,
    doldu: m.dolduNotu(AJAN_ADLARI[ajan].ad),
  }[durum.hal];
  return (
    <div id={kimlik} role="tooltip" className="kul-balon">
      <div className="kul-kim">
        <AjanLogosu tur={ajan} boyut={28} halka="var(--surface)" />
        <b>{cli}</b>
      </div>
      {(durum.hal === "bilinmiyor" ? [] : durum.pencereler).map((pencere) => (
        <PencereOlcer key={pencere.pencere.name} durum={pencere} an={an} />
      ))}
      {durum.hal === "bilinmiyor" && (
        <div className="kul-pencere kul-bilinmiyor">
          <Olcer yuzde={0} />
        </div>
      )}
      {not && <p>{not}</p>}
      {durum.anMs !== null && (
        <div className="kul-yas">
          <Simge ad="saat" boyut={13} />
          <span>
            <b>{m.sonBilinen}</b> · {yasi(an.getTime() - durum.anMs, m)} · {m.bildirdi(cli)}
          </span>
        </div>
      )}
    </div>
  );
}

interface PencereOlcerProps {
  durum: PencereDurumu;
  an: Date;
  /** Said after the time the window renews. */
  not?: string;
}

/** One quota window: its name, the share used and when it renews. */
export function PencereOlcer({ durum, an, not }: PencereOlcerProps) {
  const m = useKullanimMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const dil = useContext(DilBaglami);
  const { pencere, hal } = durum;
  const yenilenme = pencere.resets_at_ms === null ? null : new Date(pencere.resets_at_ms);

  // Days ahead the date says enough, unless the window is full and the wait matters.
  const kalanMs = yenilenme ? yenilenme.getTime() - an.getTime() : 0;

  const zaman = (tarih: Date) => {
    const saat = { hour: "2-digit", minute: "2-digit", hour12: false } as const;
    const bicim =
      gunFarki(an, tarih) === 0
        ? saat
        : ({ day: "numeric", month: "short", weekday: "long", ...saat } as const);
    return new Intl.DateTimeFormat(dil, bicim).format(tarih);
  };

  const alt = [
    yenilenme && hal !== "yenilendi" && m.yenilenir(zaman(yenilenme), yenilenme),
    yenilenme &&
      hal !== "yenilendi" &&
      (hal === "doldu" || kalanMs < GUN_DK * DAKIKA_MS) &&
      kalan(kalanMs, m),
    not,
  ].filter(Boolean);

  return (
    <div className={`kul-pencere kul-${hal}`}>
      <div className="kul-pbas">
        <span>{basHarfiBuyuk(m.pencere(pencereAdi(pencere, m)), dil)}</span>
        <span className="sp" />
        {durum.yuzde === null || hal === "yenilendi" ? (
          <span>{hal === "yenilendi" ? m.yenilendi : m.bilinmiyor}</span>
        ) : (
          <>
            {hal === "doldu" && <span className="kul-rozet">{m.doldu}</span>}
            <b className="mono">{yuzde(durum.yuzde)}</b>
            <span>{m.kullanildi}</span>
          </>
        )}
      </div>
      <Olcer yuzde={durum.yuzde ?? 0} />
      {alt.length > 0 && <div className="kul-palt">{alt.join(" · ")}</div>}
    </div>
  );
}
