import {
  type ReactNode,
  type KeyboardEvent as TusOlayi,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AVATAR_RENGI } from "../../ortak/ajanlar";
import { IkincilDugme } from "../../ortak/Dugme";
import { Logo } from "../../ortak/Logo";
import { projeAnahtari } from "../../ortak/projeKlasoru";
import { Simge } from "../../ortak/Simge";
import type { Devir, EkipVerisi } from "../ekip";
import { useOdaMetinleri } from "../metinler";
import type { AjanHali, OdaAjani } from "../odaDurumu";
import { ajanAdi } from "../parcalar";
import { Etiketler } from "./Etiketler";
import { HalSimgesi } from "./HalSimgesi";
import { AjanPaneli, EkipListesi } from "./HaritaPaneli";
import { type HaritaProjesi, projelereAyir, yogunluklar } from "./haritaVerisi";
import { useHaritaMetinleri } from "./metinler";
import { HaritaSahnesi, type SahneGirdisi, type SahneOlaylari } from "./sahne";
import { useAzHareket } from "./useAzHareket";
import { useDuyuru } from "./useDuyuru";
import { useOdak } from "./useOdak";
import { halSayisi, kalinSayi } from "./yazilar";
import { kimlikler } from "./yerlesim";
import "./harita.css";

const DAKIKA_MS = 60_000;
/** The slots the last hour's activity is counted in. */
const YOGUNLUK_DILIMI = 24;
const HALLER: readonly AjanHali[] = ["calisiyor", "izin", "sirada", "sessiz", "askida", "bosta"];

export interface EkipHaritasiProps extends EkipVerisi {
  ajanlar: readonly OdaAjani[];
  sinir: number | null;
  durduruldu: boolean;
  onSurdur: () => void;
  /** Stands first in the strip above the map. */
  secici?: ReactNode;
  /** The agent whose details are open at first; only the sample screens choose one. */
  ilkSecim?: string;
}

/** Where the focus goes once the change it follows is on the page. */
type OdakHedefi = "sahne" | "panel" | "liste" | { hap: string };

/** With one project the agent that waits for the user is open at once, card and all. */
function ilkSecilen(ajanlar: readonly OdaAjani[], tekProje: boolean): string | null {
  return tekProje ? (ajanlar.find((ajan) => ajan.durum === "izin")?.kimlik ?? null) : null;
}

/** The team as a map: one project as a fan of its agents, several as a wheel. */
export function EkipHaritasi({
  ajanlar,
  sinir,
  durduruldu,
  onSurdur,
  secici,
  ilkSecim,
  onYeniOturum,
  olayAnlari,
  ...ekip
}: EkipHaritasiProps) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  const projeler = useMemo(() => projelereAyir(ajanlar), [ajanlar]);
  const devirler = useMemo(
    () => ekip.kenarlar.filter((kenar): kenar is Devir => kenar.tur === "devir"),
    [ekip.kenarlar],
  );
  const yogunluk = useYogunluk(projeler, olayAnlari, ekip.simdi);
  const cokProje = projeler.length > 1;

  const [secim, setSecim] = useState(() => ilkSecim ?? ilkSecilen(ajanlar, projeler.length === 1));
  const [listeAcik, setListeAcik] = useState(false);
  const [imlec, setImlec] = useState<string | null>(null);
  const [ustunde, setUstunde] = useState<string | null>(null);
  const [gizliAd, setGizliAd] = useState(0);
  const [hareketSecimi, setHareketSecimi] = useState<boolean | null>(null);
  const azHareket = useAzHareket();
  const hareketKapali = hareketSecimi ?? azHareket;

  const secili = ajanlar.find((ajan) => ajan.kimlik === secim) ?? null;
  const odak = useOdak(projeler, secili && cokProje ? projeAnahtari(secili.klasor) : null);
  const [kunyelerGorunur, setKunyelerGorunur] = useState(!odak.acik);
  const panelAcik = secili !== null || listeAcik;

  const odaklanacak = useRef<OdakHedefi | null>(null);

  const ajanSec = (kimlik: string) => {
    const ajan = ajanlar.find((aday) => aday.kimlik === kimlik);
    if (!ajan) {
      return;
    }
    const proje = projeAnahtari(ajan.klasor);
    if (odak.odak !== proje || !odak.acik) {
      odak.projeAc(proje);
    }
    setSecim(kimlik);
    setListeAcik(false);
    odaklanacak.current = "panel";
  };
  const projeAc = (anahtar: string) => {
    odak.projeAc(anahtar);
    setSecim(null);
    setListeAcik(false);
    odaklanacak.current = "sahne";
  };
  const carkaDon = () => {
    odak.carkaDon();
    setSecim(null);
    setListeAcik(false);
    odaklanacak.current = "sahne";
  };
  const paneliKapat = () => {
    odaklanacak.current = secili ? { hap: secili.kimlik } : "liste";
    setSecim(null);
    setListeAcik(false);
  };
  /** One step back; false when there is nowhere to go back to. */
  const geri = (): boolean => {
    if (panelAcik) {
      paneliKapat();
    } else if (cokProje && odak.acik) {
      carkaDon();
    } else {
      return false;
    }
    return true;
  };

  const girdi: SahneGirdisi = {
    projeler,
    devirler,
    yogunluk,
    durduruldu,
    hareketKapali,
    odak: odak.odak,
    acik: odak.acik,
    panelAcik,
    secili: secili?.kimlik ?? null,
    imlec,
  };
  const olaylar: SahneOlaylari = {
    onAjan: ajanSec,
    onProje: projeAc,
    onBosluk: geri,
    onUstunde: setUstunde,
    onCarkaVarildi: odak.carkaVarildi,
    onKunyeler: setKunyelerGorunur,
    onGizliAd: setGizliAd,
  };
  const sahne = useSahne(girdi, olaylar);
  const panelBasligi = useRef<HTMLHeadingElement>(null);
  const listeDugmesi = useRef<HTMLButtonElement>(null);

  const hapaOdaklan = (kimlik: string) => {
    const id = CSS.escape(kimlikler.hap(kimlik));
    const hap = sahne.etiketler.current?.querySelector<HTMLElement>(`[data-etiket="${id}"]`);
    (hap ?? sahne.sahne.current)?.focus({ preventScroll: true });
  };
  // Pressing something often removes it; the focus must not fall off the map.
  useLayoutEffect(() => {
    const hedef = odaklanacak.current;
    odaklanacak.current = null;
    if (hedef === "sahne") {
      sahne.sahne.current?.focus({ preventScroll: true });
    } else if (hedef === "panel") {
      panelBasligi.current?.focus({ preventScroll: true });
    } else if (hedef === "liste") {
      listeDugmesi.current?.focus();
    } else if (hedef !== null) {
      hapaOdaklan(hedef.hap);
    }
  });

  /** The next agent in the order they stand in; the one that waits for the user comes first. */
  const oklaGez = (adim: 1 | -1) => {
    const gezilen = cokProje && odak.acik ? odaktakiler(projeler, odak.odak) : ajanlar;
    const sira = gezilen.findIndex((ajan) => ajan.kimlik === (imlec ?? secili?.kimlik));
    const yeni =
      sira < 0
        ? (gezilen.find((ajan) => ajan.durum === "izin") ?? gezilen[0])
        : gezilen[(sira + adim + gezilen.length) % gezilen.length];
    if (yeni) {
      setImlec(yeni.kimlik);
      if (secili) {
        setSecim(yeni.kimlik);
      }
      odaklanacak.current = { hap: yeni.kimlik };
    }
  };
  const tusaBas = (olay: TusOlayi) => {
    const hedef = olay.target as HTMLElement;
    const yaziAlani = hedef.matches("input, textarea");
    if (olay.key === "Escape" && !yaziAlani && geri()) {
      olay.preventDefault();
    } else if (olay.key.startsWith("Arrow") && sahne.sahne.current?.contains(hedef)) {
      oklaGez(olay.key === "ArrowLeft" || olay.key === "ArrowUp" ? -1 : 1);
      olay.preventDefault();
    }
  };

  const gorunenler = cokProje && odak.acik ? odaktakiler(projeler, odak.odak) : ajanlar;
  const baslikId = useId();
  const aciklamaId = useId();
  const duyuru = useDuyuru(ajanlar);

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: only shortcuts for what the buttons do
    <div className="harita" onKeyDown={tusaBas}>
      <div className="harita-arac">
        {secici}
        <Yol projeler={projeler} odak={odak.acik ? odak.odak : null} onCark={carkaDon} />
        <Sayac ajanlar={gorunenler} devirler={devirler} gizliAd={gizliAd} />
        <span className="sp" />
        <Gosterge ajanlar={ajanlar} />
      </div>
      <div className="harita-govde">
        <section
          className="harita-sahne"
          ref={sahne.sahne}
          tabIndex={-1}
          aria-labelledby={baslikId}
          aria-describedby={aciklamaId}
        >
          <h2 id={baslikId} className="harita-okur">
            {oda.ekipAkisi}
          </h2>
          <p id={aciklamaId} className="harita-okur">
            {m.nasilGezilir}
          </p>
          <div className="devad" ref={sahne.devAd} aria-hidden="true" />
          <div aria-hidden="true">
            <canvas ref={sahne.tuval} />
          </div>
          <div className="etiketler" ref={sahne.etiketler}>
            <Etiketler
              projeler={projeler}
              devirler={devirler}
              odak={odak.odak}
              kunyelerGorunur={kunyelerGorunur}
              isaretliler={new Set([secim, imlec, ustunde])}
              secili={secili?.kimlik ?? null}
              imlec={imlec}
              onAjan={ajanSec}
              onProje={projeAc}
              onOdak={setImlec}
              onOdakGitti={(kimlik) => setImlec((onceki) => (onceki === kimlik ? null : onceki))}
            />
          </div>
          <div
            className={durduruldu || ajanlar.length === 0 ? "gobek-logo kul" : "gobek-logo"}
            ref={sahne.logo}
            aria-hidden="true"
          >
            <Logo size={52} />
          </div>
          <GobekYazisi
            proje={projeler.find((proje) => proje.anahtar === odak.odak) ?? null}
            ogeRef={sahne.gobekYazisi}
          />
          <div className="e dosya-adi" ref={sahne.dosyaAdi} aria-hidden="true" />
        </section>
        {ajanlar.length === 0 && <BosHarita onYeniOturum={onYeniOturum} />}
        {ajanlar.length > 0 && <TusIpucu cark={cokProje && !odak.acik} />}
        <div className={panelAcik ? "harita-ust panelli" : "harita-ust"}>
          <button
            type="button"
            className="ibtn"
            ref={listeDugmesi}
            aria-pressed={listeAcik}
            onClick={() => {
              setSecim(null);
              setListeAcik(!listeAcik);
              odaklanacak.current = listeAcik ? "liste" : "panel";
            }}
          >
            <Simge ad="liste" boyut={14} kalinlik={2} />
            {m.liste}
          </button>
          <button
            type="button"
            className="ibtn"
            aria-label={hareketKapali ? m.hareketiBaslat : m.hareketiDurdur}
            title={hareketKapali ? m.hareketiBaslat : m.hareketiDurdur}
            onClick={() => setHareketSecimi(!hareketKapali)}
          >
            <Simge ad={hareketKapali ? "play" : "pause"} boyut={14} kalinlik={2.4} />
          </button>
        </div>
        {secili ? (
          <AjanPaneli
            key={secili.kimlik}
            {...ekip}
            ajan={secili}
            proje={projeler.find((proje) => proje.ajanlar.includes(secili))?.ad ?? ""}
            sinir={sinir}
            durduruldu={durduruldu}
            onSurdur={onSurdur}
            baslikRef={panelBasligi}
            onKapat={paneliKapat}
          />
        ) : (
          listeAcik && (
            <EkipListesi
              projeler={projeler}
              devirler={devirler}
              sinir={sinir}
              baslikRef={panelBasligi}
              onAjan={ajanSec}
              onKapat={paneliKapat}
            />
          )
        )}
      </div>
      <div className="harita-okur" aria-live="polite">
        {duyuru}
      </div>
    </div>
  );
}

function odaktakiler(projeler: readonly HaritaProjesi[], odak: string | null) {
  return projeler.find((proje) => proje.anahtar === odak)?.ajanlar ?? [];
}

/** The scene lives as long as the map and hears of every change. */
function useSahne(girdi: SahneGirdisi, olaylar: SahneOlaylari) {
  const ogeler = {
    sahne: useRef<HTMLElement>(null),
    tuval: useRef<HTMLCanvasElement>(null),
    etiketler: useRef<HTMLDivElement>(null),
    devAd: useRef<HTMLDivElement>(null),
    logo: useRef<HTMLDivElement>(null),
    gobekYazisi: useRef<HTMLDivElement>(null),
    dosyaAdi: useRef<HTMLDivElement>(null),
  };
  const sahne = useRef<HaritaSahnesi | null>(null);
  const son = useRef({ girdi, olaylar });
  son.current = { girdi, olaylar };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the refs never change
  useLayoutEffect(() => {
    const bul = <T,>(ref: { current: T | null }): T => {
      if (!ref.current) {
        throw new Error("the team map is missing a part of its page");
      }
      return ref.current;
    };
    const canli = new HaritaSahnesi(
      {
        sahne: bul(ogeler.sahne),
        tuval: bul(ogeler.tuval),
        etiketler: bul(ogeler.etiketler),
        devAd: bul(ogeler.devAd),
        logo: bul(ogeler.logo),
        gobekYazisi: bul(ogeler.gobekYazisi),
        dosyaAdi: bul(ogeler.dosyaAdi),
      },
      son.current.girdi,
      son.current.olaylar,
    );
    sahne.current = canli;
    return () => canli.kapat();
  }, []);
  useLayoutEffect(() => sahne.current?.guncelle(girdi, olaylar));
  return ogeler;
}

/** Each project's activity over the last hour, counted again every minute. */
function useYogunluk(
  projeler: readonly HaritaProjesi[],
  olayAnlari: EkipVerisi["olayAnlari"],
  simdi: () => Date,
): ReadonlyMap<string, readonly number[]> {
  const [an, setAn] = useState(() => simdi().getTime());
  useEffect(() => {
    const sayac = setInterval(() => setAn(simdi().getTime()), DAKIKA_MS);
    return () => clearInterval(sayac);
  }, [simdi]);
  return useMemo(() => {
    const anlar = projeler.map((proje) => proje.ajanlar.flatMap((ajan) => olayAnlari(ajan.kimlik)));
    const degerler = yogunluklar(anlar, an, YOGUNLUK_DILIMI);
    return new Map(projeler.map((proje, sira) => [proje.anahtar, degerler[sira] ?? []]));
  }, [projeler, olayAnlari, an]);
}

interface YolProps {
  projeler: readonly HaritaProjesi[];
  odak: string | null;
  onCark: () => void;
}

function Yol({ projeler, odak, onCark }: YolProps) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  const acik = projeler.find((proje) => proje.anahtar === odak);
  if (projeler.length > 1 && acik) {
    return (
      <span className="yol">
        <button type="button" onClick={onCark}>
          <span className="geri-ok">
            <Simge ad="arrow" boyut={14} kalinlik={2} />
          </span>
          {m.tumEkip}
        </button>
        <span aria-hidden="true">›</span>
        <b>{acik.ad}</b>
      </span>
    );
  }
  const ad = projeler.length > 1 ? m.projeSayisi(projeler.length) : projeler[0]?.ad;
  return (
    <span className="yol">
      <b>{ad ?? oda.ekip}</b>
    </span>
  );
}

interface SayacProps {
  ajanlar: readonly OdaAjani[];
  devirler: readonly Devir[];
  gizliAd: number;
}

function Sayac({ ajanlar, devirler, gizliAd }: SayacProps) {
  const m = useHaritaMetinleri();
  const kimlikleri = new Set(ajanlar.map((ajan) => ajan.kimlik));
  const devir = devirler
    .filter((aday) => kimlikleri.has(aday.kimden) || kimlikleri.has(aday.kime))
    .reduce((toplam, aday) => toplam + aday.sayi, 0);
  const onay = halSayisi(ajanlar, "izin");
  return (
    <span className="sayac">
      {kalinSayi(
        [
          m.ajanSayisi(ajanlar.length),
          m.calisanSayisi(halSayisi(ajanlar, "calisiyor")),
          m.devirSayisi(devir),
          "",
        ].join(" · "),
      )}
      {onay > 0 ? <span className="uy">{m.onaySayisi(onay)}</span> : kalinSayi(m.onaySayisi(0))}
      {gizliAd > 0 && ` · ${m.gizliAd(gizliAd)}`}
    </span>
  );
}

function Gosterge({ ajanlar }: { ajanlar: readonly OdaAjani[] }) {
  const m = useHaritaMetinleri();
  return (
    <span className="gosterge">
      {HALLER.map((hal) => (
        <span key={hal}>
          <HalSimgesi hal={hal} />
          {m.haller[hal]}
        </span>
      ))}
      {[...new Set(ajanlar.map((ajan) => ajan.ajan))].map((tur) => (
        <span key={tur}>
          <i className="renk-nokta" style={{ background: AVATAR_RENGI[tur] }} />
          {ajanAdi(tur, null)}
        </span>
      ))}
    </span>
  );
}

interface GobekYazisiProps {
  proje: HaritaProjesi | null;
  ogeRef: React.Ref<HTMLDivElement>;
}

function GobekYazisi({ proje, ogeRef }: GobekYazisiProps) {
  const m = useHaritaMetinleri();
  return (
    <div className="gobek-yazisi" ref={ogeRef}>
      {proje && (
        <>
          <b>{proje.ad}</b>
          {` · ${m.ajanSayisi(proje.ajanlar.length)}`}
        </>
      )}
    </div>
  );
}

function BosHarita({ onYeniOturum }: Pick<EkipVerisi, "onYeniOturum">) {
  const m = useHaritaMetinleri();
  return (
    <div className="harita-bos">
      <b>{m.bosBaslik}</b>
      <span>{m.bosAciklama}</span>
      {onYeniOturum && (
        <IkincilDugme simge="plus" cesit="birincil" onClick={onYeniOturum}>
          {m.yeniOturum}
        </IkincilDugme>
      )}
    </div>
  );
}

function TusIpucu({ cark }: { cark: boolean }) {
  const { ipucu } = useHaritaMetinleri();
  return (
    <div className="tus-ipucu" aria-hidden="true">
      <kbd>←</kbd> <kbd>→</kbd> {ipucu.ajan} · <kbd>Enter</kbd> {ipucu.ayrinti} · <kbd>Esc</kbd>{" "}
      {ipucu.geri}
      {cark && ` · ${ipucu.dilim}`}
    </div>
  );
}
