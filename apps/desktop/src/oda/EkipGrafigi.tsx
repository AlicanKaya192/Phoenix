import { useEffect, useState } from "react";
import type { Izin, Sir } from "../durum/sohbet";
import { AJAN_ADLARI, type AjanTuru, AVATAR_RENGI } from "../ortak/ajanlar";
import { Halka } from "../ortak/Halka";
import { kisaSayiOndalikli } from "../ortak/sayi";
import type { Decision } from "../protokol/uretilen/Decision";
import { IzinKarti } from "../sohbet/IzinKarti";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { type SirDegerleri, SirKarti } from "../sohbet/SirKarti";
import {
  dugumYerleri,
  type EkipMesaji,
  type Kenar,
  KULLANICI,
  KULLANICI_YERI,
  type Yer,
} from "./ekip";
import { useOdaMetinleri } from "./metinler";
import type { OdaAjani } from "./odaDurumu";
import { ajanAdi, avatarHarfi, HAL_RENGI, OdaAvatari } from "./parcalar";

const SANIYE_MS = 1_000;
const DAKIKA_SN = 60;
/** Below this share the design draws a node's ring in the warning colour. */
const AZ_DOLU_YUZDE = 20;
/** How far a line bows out, up or down, in percent of the canvas. */
const KAVIS = { yukari: 8, asagi: 8 };
/** A line this long passes a whole column; it bows around the agents there. */
const UZUN_CIZGI = 38;
/** More room downwards, where the middle column sits lower. */
const UZUN_KAVIS = { yukari: 20, asagi: 34 };
/** The canvas grows by this much for each row: a node, its name below it and a gap. */
const SATIR_PX = 170;

export interface EkipAyrintisi {
  mesajlar: EkipMesaji[];
  kartlar: (Izin | Sir)[];
}

export interface EkipVerisi {
  kenarlar: readonly Kenar[];
  ayrinti: (kimlik: string) => EkipAyrintisi;
  izinYanitla?: (izin: Izin, karar: Decision) => Promise<void>;
  sirYanitla?: (sir: Sir, degerler: SirDegerleri) => Promise<void>;
  simdi: () => Date;
}

interface EkipGrafigiProps extends EkipVerisi {
  proje: string | null;
  ajanlar: readonly OdaAjani[];
}

/** The agents as nodes, what passed between them as lines, and the chosen one in detail. */
export function EkipGrafigi({ proje, ajanlar, kenarlar, ayrinti, ...eylemler }: EkipGrafigiProps) {
  const m = useOdaMetinleri();
  const [secim, setSecim] = useState<string | null>(null);
  const secili =
    ajanlar.find((ajan) => ajan.kimlik === secim) ??
    ajanlar.find((ajan) => ajan.durum === "izin") ??
    ajanlar[0];
  const { yerler, satir } = dugumYerleri(ajanlar.length);
  const yerBul = new Map<string, Yer>([[KULLANICI, KULLANICI_YERI]]);
  ajanlar.forEach((ajan, sira) => {
    const yer = yerler[sira];
    if (yer) {
      yerBul.set(ajan.kimlik, yer);
    }
  });
  const devirSayisi = kenarlar
    .filter((kenar) => kenar.tur === "devir")
    .reduce((toplam, kenar) => toplam + kenar.sayi, 0);
  const turler = [...new Set(ajanlar.map((ajan) => ajan.ajan))];
  return (
    <div className="gwrap">
      <section className="gcanvas" aria-label={m.ekipAkisi}>
        <div className="gtitle">
          <b>{m.ekipAkisi}</b>
          {proje && <span className="faint now">{proje}</span>}
          <span className="sp" />
          <span className="lg">
            {turler.map((tur) => (
              <span key={tur}>
                <i className="lgnokta" style={{ background: AVATAR_RENGI[tur] }} />
                {ajanAdi(tur, null)}
              </span>
            ))}
          </span>
        </div>
        {ajanlar.length === 0 ? (
          <p className="help gbos">{m.ajanYok}</p>
        ) : (
          <div className="gkaydir">
            <div className="gsahne" style={{ minHeight: satir * SATIR_PX }}>
              <Kenarlar kenarlar={kenarlar} yerler={yerBul} />
              <KullaniciDugumu />
              {ajanlar.map((ajan) => (
                <Dugum
                  key={ajan.kimlik}
                  ajan={ajan}
                  yer={yerBul.get(ajan.kimlik) ?? KULLANICI_YERI}
                  secili={ajan === secili}
                  onSec={() => setSecim(ajan.kimlik)}
                />
              ))}
            </div>
          </div>
        )}
        <dl className="gstat">
          <div>
            <dt className="faint">{m.devirler}</dt>
            <dd>{devirSayisi}</dd>
          </div>
          <div>
            <dt className="faint">{m.onay}</dt>
            <dd>{m.bekleyen(ajanlar.filter((ajan) => ajan.durum === "izin").length)}</dd>
          </div>
        </dl>
      </section>
      {secili && (
        <Ayrinti key={secili.kimlik} ajan={secili} {...ayrinti(secili.kimlik)} {...eylemler} />
      )}
    </div>
  );
}

function konum(yer: Yer) {
  return { left: `${yer.x}%`, top: `${yer.y}%` };
}

interface Cizgi {
  kenar: Kenar;
  bas: Yer;
  son: Yer;
  /** The curve's control point. */
  tepe: Yer;
  /** The middle of the curve, where its dot and label sit. */
  orta: Yer;
}

function cizgi(kenar: Kenar, bas: Yer, son: Yer): Cizgi {
  // The two directions between a pair bow to opposite sides.
  const yukari = kenar.kimden === KULLANICI || kenar.kimden < kenar.kime;
  const kavis = Math.abs(son.x - bas.x) > UZUN_CIZGI ? UZUN_KAVIS : KAVIS;
  const tepe = {
    x: (bas.x + son.x) / 2,
    y: (bas.y + son.y) / 2 + (yukari ? -kavis.yukari : kavis.asagi),
  };
  const orta = {
    x: (bas.x + 2 * tepe.x + son.x) / 4,
    y: (bas.y + 2 * tepe.y + son.y) / 4,
  };
  return { kenar, bas, son, tepe, orta };
}

function Kenarlar({
  kenarlar,
  yerler,
}: {
  kenarlar: readonly Kenar[];
  yerler: ReadonlyMap<string, Yer>;
}) {
  const m = useOdaMetinleri();
  const cizgiler = kenarlar.flatMap((kenar) => {
    const bas = yerler.get(kenar.kimden);
    const son = yerler.get(kenar.kime);
    return bas && son ? [cizgi(kenar, bas, son)] : [];
  });
  return (
    <>
      <svg className="gsvg" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        {cizgiler.map(({ kenar, bas, son, tepe }) => (
          <path
            key={`${kenar.kimden}>${kenar.kime}`}
            d={`M${bas.x} ${bas.y} Q${tepe.x} ${tepe.y} ${son.x} ${son.y}`}
            vectorEffect="non-scaling-stroke"
          />
        ))}
      </svg>
      {cizgiler.map(({ kenar, orta }) => (
        <span className="gkenar" key={`${kenar.kimden}>${kenar.kime}`} style={konum(orta)}>
          <i className="gnokta" />
          <span>{kenar.tur === "gorev" ? m.gorev : `${m.devir} ×${kenar.sayi}`}</span>
        </span>
      ))}
    </>
  );
}

function KullaniciDugumu() {
  const m = useOdaMetinleri();
  return (
    <span className="gnode" style={konum(KULLANICI_YERI)}>
      <span className="gav" style={{ background: "var(--muted)" }} aria-hidden="true">
        {m.sen.charAt(0)}
      </span>
      <span className="glab">
        <b>{m.sen}</b>
      </span>
    </span>
  );
}

interface DugumProps {
  ajan: OdaAjani;
  yer: Yer;
  secili: boolean;
  onSec: () => void;
}

function Dugum({ ajan, yer, secili, onSec }: DugumProps) {
  const m = useOdaMetinleri();
  const parliyor = ajan.durum === "izin" || ajan.durum === "calisiyor";
  return (
    <button
      type="button"
      className={`gnode${parliyor ? " glow" : ""}${secili ? " on" : ""}`}
      style={konum(yer)}
      aria-pressed={secili}
      onClick={onSec}
    >
      <span className="gav" style={{ background: AVATAR_RENGI[ajan.ajan] }} aria-hidden="true">
        {avatarHarfi(ajan.ajan, ajan.ad)}
      </span>
      {ajan.baglam && (
        <span className="grg">
          <Halka
            yuzde={ajan.baglam.yuzde}
            boyut={64}
            kalinlik={3}
            iz="transparent"
            renk={ajan.baglam.yuzde < AZ_DOLU_YUZDE ? "var(--warn)" : "var(--accent)"}
          />
        </span>
      )}
      <span className="glab">
        <b>{ajanAdi(ajan.ajan, ajan.ad)}</b>
        <span>{m.haller[ajan.durum]}</span>
        {ajan.model && <span className="mono faint">{ajan.model}</span>}
      </span>
    </button>
  );
}

type AyrintiProps = EkipAyrintisi &
  Pick<EkipVerisi, "izinYanitla" | "sirYanitla" | "simdi"> & { ajan: OdaAjani };

function Ayrinti({ ajan, mesajlar, kartlar, izinYanitla, sirYanitla, simdi }: AyrintiProps) {
  const m = useOdaMetinleri();
  const { yuzde } = useSohbetMetinleri();
  const tur: AjanTuru = ajan.ajan === "codex" ? "codex" : "claude";
  const ad = ajanAdi(ajan.ajan, ajan.ad);
  return (
    <aside className="insp" aria-label={ad}>
      <div className="ihead">
        <OdaAvatari ajan={ajan.ajan} ad={ajan.ad} boyut={40} />
        <span className="pcol">
          <b>{ad}</b>
          <span>{[ajan.model, AJAN_ADLARI[tur].urun].filter(Boolean).join(" · ")}</span>
        </span>
        <span className="sp" />
        <span className={`st st-${HAL_RENGI[ajan.durum]}`}>
          <i />
          {m.haller[ajan.durum]}
        </span>
      </div>
      <dl className="istats">
        <div>
          <dt className="faint">{m.baglam}</dt>
          <dd>{ajan.baglam ? yuzde(ajan.baglam.yuzde) : m.bilinmiyor}</dd>
        </div>
        <div>
          <dt className="faint">{m.token}</dt>
          <dd>{ajan.baglam ? kisaSayiOndalikli(ajan.baglam.kullanilan) : "—"}</dd>
        </div>
        <div>
          <dt className="faint">{m.sure}</dt>
          <dd>
            {ajan.turBasladiMs === null ? "—" : <Sure bas={ajan.turBasladiMs} simdi={simdi} />}
          </dd>
        </div>
      </dl>
      <h3 className="flbl">{m.sonMesajlar}</h3>
      {mesajlar.length === 0 && <p className="help gbos">{m.mesajsiz}</p>}
      {mesajlar.map((mesaj) => (
        <div className="imsg" key={mesaj.kimlik}>
          <b>{`${mesaj.kimden ?? m.sen} → ${mesaj.kime ?? m.sen}`}</b>
          <span>{mesaj.metin}</span>
        </div>
      ))}
      {kartlar.map((kart) =>
        kart.tur === "izin" ? (
          <IzinKarti
            key={kart.istekKimligi}
            izin={kart}
            ajan={tur}
            etkin={false}
            onYanit={izinYanitla && ((karar) => izinYanitla(kart, karar))}
          />
        ) : (
          <SirKarti
            key={kart.istekKimligi}
            sir={kart}
            ajanAdi={ad}
            onYanit={sirYanitla && ((degerler) => sirYanitla(kart, degerler))}
          />
        ),
      )}
    </aside>
  );
}

/** How long the turn has run, counted while it is shown. */
function Sure({ bas, simdi }: { bas: number; simdi: () => Date }) {
  const m = useOdaMetinleri();
  const [an, setAn] = useState(() => simdi().getTime());
  useEffect(() => {
    const sayac = setInterval(() => setAn(simdi().getTime()), SANIYE_MS);
    return () => clearInterval(sayac);
  }, [simdi]);
  const saniye = Math.max(0, Math.floor((an - bas) / SANIYE_MS));
  return <>{m.gecenSure(Math.floor(saniye / DAKIKA_SN), saniye % DAKIKA_SN)}</>;
}
