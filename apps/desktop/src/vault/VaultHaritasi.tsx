import {
  type ReactNode,
  type KeyboardEvent as TusOlayi,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { DilBaglami } from "../dil/dil";
import { useAzHareket } from "../oda/harita/useAzHareket";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSurukleme } from "../pencere/usePencere";
import type { VaultNoteEntry } from "../protokol/uretilen/VaultNoteEntry";
import { dosyaAdi, katla } from "./agac";
import { DuzSahne } from "./harita/duzSahne";
import { gunYazisi } from "./harita/gunYazisi";
import { HaritaPaneli, kumeAdi } from "./harita/HaritaPaneli";
import { GORUNUMLER, type Gorunum } from "./harita/kamera";
import {
  type HaritaSahnesi,
  type SahneGirdisi,
  type SahneOlaylari,
  VaultSahnesi,
} from "./harita/sahne";
import { type HaritaVerisi, haritaVerisi } from "./harita/veri";
import { useVaultMetinleri } from "./metinler";
import "./harita/harita.css";

const OKLAR: Record<string, readonly [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};
const YAKINLASMA: Record<string, number> = { "+": 1.25, "=": 1.25, "-": 0.8 };
const DUGME_YAKINLASMASI = 1.3;

export interface VaultHaritasiProps {
  notlar: readonly VaultNoteEntry[];
  simdi: () => Date;
  onNotAc: (yol: string) => void;
  onYeniNot: () => void;
  /** The screen's tabs, at the start of the header. */
  bas: ReactNode;
  /** Chosen at first; only the sample screens choose one. */
  ilkSecim?: string;
  ilkGorunum?: Gorunum;
}

/** The vault to be looked at: its folders as balloons, its notes by their age, or its links. */
export function VaultHaritasi({
  notlar,
  simdi,
  onNotAc,
  onYeniNot,
  bas,
  ilkSecim,
  ilkGorunum = "halka",
}: VaultHaritasiProps) {
  const m = useVaultMetinleri();
  const surukleme = useSurukleme();
  const dil = useContext(DilBaglami);
  const veri = useMemo(() => haritaVerisi(notlar, simdi()), [notlar, simdi]);
  const siralar = useMemo(() => new Map(veri.yollar.map((yol, not) => [yol, not])), [veri]);

  const [gorunum, setGorunum] = useState<Gorunum>(ilkGorunum);
  // Kept by name: the places in the lists change when a note comes or goes.
  const [secim, setSecim] = useState<string | null>(ilkSecim ?? null);
  const [odakKlasoru, setOdakKlasoru] = useState<{ klasor: string | null } | null>(null);
  const [arama, setArama] = useState("");
  const [sigmayan, setSigmayan] = useState(0);
  const [duyuru, setDuyuru] = useState("");
  const [hareketSecimi, setHareketSecimi] = useState<boolean | null>(null);
  const azHareket = useAzHareket();
  const hareketKapali = hareketSecimi ?? azHareket;

  const secili = (secim === null ? undefined : siralar.get(secim)) ?? null;
  const odakSirasi = veri.kumeler.findIndex(({ klasor }) => klasor === odakKlasoru?.klasor);
  const odak = odakKlasoru && odakSirasi >= 0 ? odakSirasi : null;
  const aranan = arama.trim();
  const eslesenler = useMemo(() => eslesenleriBul(veri, aranan), [veri, aranan]);
  const bos = veri.yollar.length === 0;
  const halkada = gorunum === "halka";

  const notKumesi = (not: number) => {
    const kume = veri.kumeler[veri.kume[not] ?? 0];
    return kume ? kumeAdi(kume, veri.kumeler, m) : "";
  };
  const bagYazisi = (not: number) => m.bagSayisi(veri.baglar[not]?.length ?? 0);
  const sec = (not: number | null) => {
    if (not === secili) {
      return;
    }
    setSecim(not === null ? null : (veri.yollar[not] ?? null));
    setDuyuru(
      not === null ? m.secimBirakildi : `${veri.adlar[not]}, ${notKumesi(not)}, ${bagYazisi(not)}`,
    );
  };
  const klasorAdi = (kume: number, yol: string | null, derinlik: number) => {
    const kok = veri.kumeler[kume];
    return derinlik === 0 && kok ? kumeAdi(kok, veri.kumeler, m) : dosyaAdi(yol ?? "");
  };
  const kumeyeBak = (kume: number | null) => {
    const bulunan = kume === null ? undefined : veri.kumeler[kume];
    setOdakKlasoru(bulunan ? { klasor: bulunan.klasor } : null);
    setSecim(null);
  };
  const notuAc = (not: number) => {
    const yol = veri.yollar[not];
    if (yol !== undefined) {
      onNotAc(yol);
    }
  };
  const gorunumSec = (yeni: Gorunum) => {
    setGorunum(yeni);
    setDuyuru(m.gorunumDuyurusu(m.gorunum[yeni]));
  };

  const { ogeler, sahne, cizilemiyor } = useSahne(
    {
      veri,
      gorunum,
      secili,
      odak,
      eslesenler,
      hareketKapali,
      ipucu: (not) =>
        `${veri.adlar[not]}\n${notKumesi(not)} · ${gunYazisi(veri.gun[not] ?? 0, dil)} · ${bagYazisi(not)}\n${m.notIpucu}`,
      klasorAdi,
    },
    { onSec: sec, onAc: notuAc, onKume: kumeyeBak, onSigmayan: setSigmayan },
  );

  const panelBasligi = useRef<HTMLHeadingElement>(null);
  const panelden = useRef(false);
  // A press in the list replaces the list; the focus must not fall off the page.
  useLayoutEffect(() => {
    if (panelden.current) {
      panelden.current = false;
      panelBasligi.current?.focus({ preventScroll: true });
    }
  });
  const panelIsi =
    <T,>(is: (deger: T) => void) =>
    (deger: T) => {
      panelden.current = true;
      is(deger);
    };

  const sahneTusu = (olay: TusOlayi<HTMLElement>) => {
    if (olay.target !== olay.currentTarget || olay.ctrlKey || olay.metaKey || olay.altKey) {
      return;
    }
    const yon = OKLAR[olay.key];
    const kat = YAKINLASMA[olay.key];
    if (yon) {
      const komsu = sahne.current?.komsu(...yon) ?? null;
      if (komsu !== null) {
        sec(komsu);
      }
    } else if (kat) {
      sahne.current?.yakinlas(kat);
    } else if (olay.key === "0") {
      sahne.current?.sifirla();
    } else if (olay.key === "Enter" && secili !== null) {
      notuAc(secili);
    } else if (olay.key !== "Escape" || !geriAl()) {
      return;
    }
    olay.preventDefault();
  };
  /** Lets go of one thing; false when nothing is held. */
  const geriAl = (): boolean => {
    if (secili !== null) {
      sec(null);
    } else if (odak !== null) {
      kumeyeBak(null);
    } else if (arama !== "") {
      setArama("");
    } else {
      return false;
    }
    return true;
  };

  return (
    <>
      <header className="top vlt-top" {...surukleme}>
        {bas}
        <span className="meta">
          <span>{m.haritaOzeti(veri.yollar.length, veri.kumeler.length, veri.bagSayisi)}</span>
        </span>
        <span className="sp" />
        <label className="vh-ara">
          <Simge ad="search" boyut={15} />
          <input
            type="text"
            autoComplete="off"
            spellCheck={false}
            placeholder={m.haritadaAra}
            aria-label={m.haritadaAra}
            value={arama}
            onChange={(olay) => setArama(olay.target.value)}
            onKeyDown={(olay) => {
              const ilk = eslesenler?.[0];
              if (olay.key === "Escape" && arama !== "") {
                olay.preventDefault();
                setArama("");
              } else if (olay.key === "Enter" && ilk !== undefined) {
                sec(ilk);
                ogeler.sahne.current?.focus({ preventScroll: true });
              }
            }}
          />
          <span aria-live="polite">
            {eslesenler && (eslesenler.length ? m.eslesme(eslesenler.length) : m.eslesmeYok)}
          </span>
        </label>
        <fieldset className="seg" aria-label={m.haritaGorunumu}>
          {GORUNUMLER.map((bu) => (
            <button
              key={bu}
              type="button"
              className={bu === gorunum ? "on" : undefined}
              aria-pressed={bu === gorunum}
              disabled={bos}
              onClick={() => gorunumSec(bu)}
            >
              {m.gorunum[bu]}
            </button>
          ))}
        </fieldset>
      </header>
      <div className="vh-govde">
        <section
          className="vh-sahne"
          ref={ogeler.sahne}
          // biome-ignore lint/a11y/noNoninteractiveTabindex: the arrows walk the map from here
          tabIndex={0}
          role="application"
          aria-label={m.sahne}
          onKeyDown={sahneTusu}
        >
          <canvas ref={ogeler.tuval} />
          <canvas ref={ogeler.ustTuval} />
          <div className="vh-etiketler" ref={ogeler.etiketler} hidden={cizilemiyor}>
            {halkada &&
              veri.kumeler.map((kume, sira) => (
                <button
                  key={kume.klasor}
                  type="button"
                  className="vh-kume yok"
                  data-kume={sira}
                  onClick={() => kumeyeBak(sira)}
                >
                  {kumeAdi(kume, veri.kumeler, m)}
                  <i>{m.sayi(kume.notlar.length)}</i>
                </button>
              ))}
            {halkada &&
              m.bantlar.map((bant, sira) => (
                <div key={bant} className="vh-bant yok" data-bant={sira} aria-hidden="true">
                  {bant}
                </div>
              ))}
            {halkada && (
              <div className="vh-bant vh-merkez yok" data-merkez aria-hidden="true">
                {m.vault}
              </div>
            )}
          </div>
          {!bos && !cizilemiyor && secili === null && odak === null && (
            <p className="vh-aciklama" data-engel>
              {m.gorunumAciklama[gorunum]}
            </p>
          )}
          {sigmayan > 0 && !cizilemiyor && <p className="vh-gizli">{m.sigmayanAd(sigmayan)}</p>}
          {bos ? (
            <div className="vh-bos">
              <h2>{m.bosBaslik}</h2>
              <p>{m.bosHarita}</p>
              <IkincilDugme cesit="birincil" onClick={onYeniNot}>
                {m.yeniNot}
              </IkincilDugme>
            </div>
          ) : cizilemiyor ? (
            <p className="vh-bos">{m.cizilemiyor}</p>
          ) : (
            <Lejant />
          )}
          {!cizilemiyor && (
            <div className="vh-denet" data-engel>
              <SahneDugmesi
                etiket={m.uzaklastir}
                onClick={() => sahne.current?.yakinlas(1 / DUGME_YAKINLASMASI)}
              >
                <Simge ad="eksi" boyut={14} kalinlik={2} />
              </SahneDugmesi>
              <SahneDugmesi
                etiket={m.yakinlastir}
                onClick={() => sahne.current?.yakinlas(DUGME_YAKINLASMASI)}
              >
                <Simge ad="plus" boyut={14} kalinlik={2} />
              </SahneDugmesi>
              <SahneDugmesi etiket={m.sifirla} onClick={() => sahne.current?.sifirla()}>
                <Simge ad="sifirla" boyut={14} kalinlik={2} />
              </SahneDugmesi>
              <span className="vh-ayrac" />
              <SahneDugmesi
                etiket={hareketKapali ? m.hareketiBaslat : m.hareketiDurdur}
                onClick={() => setHareketSecimi(!hareketKapali)}
              >
                <Simge ad={hareketKapali ? "play" : "pause"} boyut={14} kalinlik={2} />
              </SahneDugmesi>
            </div>
          )}
        </section>
        <aside className="vh-panel" aria-label={m.haritaListesi}>
          <div className="vh-panel-ic">
            <HaritaPaneli
              veri={veri}
              secili={secili}
              odak={odak}
              arama={aranan}
              eslesenler={eslesenler}
              baslikRef={panelBasligi}
              onSec={panelIsi(sec)}
              onKume={panelIsi(kumeyeBak)}
              onNotAc={notuAc}
              onAramayiTemizle={() => panelIsi(setArama)("")}
            />
          </div>
          <p className="vh-kisayol">
            {halkada ? m.fareIpucu : m.duzFareIpucu}
            <br />
            {m.tusIpucu}
          </p>
        </aside>
      </div>
      <div className="vlt-okur" aria-live="polite">
        {duyuru}
      </div>
    </>
  );
}

const HIC = () => {};

/** The ring as a picture of itself: it lives, and nothing of it can be pressed or read out. */
export function HaritaResmi({ notlar, simdi }: Pick<VaultHaritasiProps, "notlar" | "simdi">) {
  const m = useVaultMetinleri();
  const veri = useMemo(() => haritaVerisi(notlar, simdi()), [notlar, simdi]);
  const { ogeler } = useSahne(
    {
      veri,
      gorunum: "halka",
      secili: null,
      odak: null,
      eslesenler: null,
      hareketKapali: useAzHareket(),
      ipucu: () => "",
      klasorAdi: () => "",
    },
    { onSec: HIC, onAc: HIC, onKume: HIC, onSigmayan: HIC },
  );
  return (
    <section className="vh-sahne vh-resim" ref={ogeler.sahne} aria-hidden="true" inert>
      <canvas ref={ogeler.tuval} />
      <canvas ref={ogeler.ustTuval} />
      <div className="vh-etiketler" ref={ogeler.etiketler}>
        {veri.kumeler.map((kume, sira) => (
          <span key={kume.klasor} className="vh-kume yok" data-kume={sira}>
            {kumeAdi(kume, veri.kumeler, m)}
          </span>
        ))}
      </div>
    </section>
  );
}

/** The notes whose name holds what is looked for, the best linked first; `null` without a search. */
function eslesenleriBul(veri: HaritaVerisi, aranan: string): number[] | null {
  if (aranan === "") {
    return null;
  }
  const katlanmis = katla(aranan);
  return veri.adlar
    .flatMap((ad, not) => (katla(ad).includes(katlanmis) ? [not] : []))
    .sort((a, b) => (veri.baglar[b]?.length ?? 0) - (veri.baglar[a]?.length ?? 0) || a - b);
}

function Lejant() {
  const { lejant } = useVaultMetinleri();
  return (
    <div className="vh-lejant" data-engel>
      <span>
        <b>{lejant.renk}</b>
        {lejant.kume}
      </span>
      <span>
        <b>{lejant.parlaklik}</b>
        {lejant.yas}
        <i />
        {lejant.bugun}
        <i />
        <i />
        <i />
        {lejant.eski}
      </span>
      <span>
        <b>{lejant.tane}</b>
        {lejant.bag}
      </span>
    </div>
  );
}

interface SahneDugmesiProps {
  etiket: string;
  onClick: () => void;
  children: ReactNode;
}

function SahneDugmesi({ etiket, onClick, children }: SahneDugmesiProps) {
  return (
    <button type="button" aria-label={etiket} title={etiket} onClick={onClick}>
      {children}
    </button>
  );
}

/** The scene lives as long as its kind is looked at, and hears of every change. */
function useSahne(girdi: SahneGirdisi, olaylar: SahneOlaylari) {
  const ogeler = {
    sahne: useRef<HTMLElement>(null),
    tuval: useRef<HTMLCanvasElement>(null),
    ustTuval: useRef<HTMLCanvasElement>(null),
    etiketler: useRef<HTMLDivElement>(null),
  };
  const [cizilemiyor, setCizilemiyor] = useState(false);
  const sahne = useRef<HaritaSahnesi | null>(null);
  const Sahne = girdi.gorunum === "halka" ? VaultSahnesi : DuzSahne;
  const son = useRef({ girdi, olaylar });
  son.current = { girdi, olaylar };
  // biome-ignore lint/correctness/useExhaustiveDependencies: the refs never change; another kind of scene is a new one
  useLayoutEffect(() => {
    const bul = <T,>(ref: { current: T | null }): T => {
      if (!ref.current) {
        throw new Error("the vault map is missing a part of its page");
      }
      return ref.current;
    };
    const canli = new Sahne(
      {
        sahne: bul(ogeler.sahne),
        tuval: bul(ogeler.tuval),
        ustTuval: bul(ogeler.ustTuval),
        etiketler: bul(ogeler.etiketler),
      },
      son.current.girdi,
      son.current.olaylar,
    );
    sahne.current = canli;
    setCizilemiyor(!canli.cizebilir);
    return () => canli.kapat();
  }, [Sahne]);
  useLayoutEffect(() => sahne.current?.guncelle(girdi, olaylar));
  return { ogeler, sahne, cizilemiyor };
}
