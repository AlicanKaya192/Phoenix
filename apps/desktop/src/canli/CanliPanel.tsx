import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { usePanelGenisligi } from "../belge/PanelKenari";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Event } from "../protokol/uretilen/Event";
import {
  type CalisanKomut,
  calisanKomutlar,
  type Olcum,
  olcumler,
  type YazilanDosya,
  yazilanDosyalar,
} from "./canliDurum";
import { useCanliMetinleri } from "./metinler";
import "./canli.css";

const SEKMELER = ["kod", "sonuc"] as const;
type Sekme = (typeof SEKMELER)[number];

/** Of a very long output the end is what counts, and the page stays quick. */
const EN_UZUN_CIKTI = 20_000;

interface CanliPanelProps {
  olaylar: readonly Event[];
  klasor: string | null;
  onKapat: () => void;
}

/** Beside the chat while the agent works: the code as it writes it, and what comes of it. */
export function CanliPanel({ olaylar, klasor, onKapat }: CanliPanelProps) {
  const m = useCanliMetinleri();
  const { stil, kenar } = usePanelGenisligi("canli");
  const [sekme, setSekme] = useState<Sekme>("kod");
  const dosyalar = useMemo(() => yazilanDosyalar(olaylar, klasor), [olaylar, klasor]);
  const komutlar = useMemo(() => calisanKomutlar(olaylar), [olaylar]);
  return (
    <aside className="yan-panel cnl" aria-label={m.ad} style={stil}>
      {kenar}
      <div className="cnl-bas">
        <div className="cnl-sekmeler" role="tablist" aria-label={m.ad}>
          {SEKMELER.map((biri) => (
            <button
              key={biri}
              type="button"
              role="tab"
              id={`cnl-${biri}`}
              aria-selected={biri === sekme}
              aria-controls="cnl-govde"
              onClick={() => setSekme(biri)}
            >
              {m[biri]}
            </button>
          ))}
        </div>
        <span className="sp" />
        <SimgeDugmesi simge="x" boyut={15} etiket={m.gizle} onClick={onKapat} />
      </div>
      <div className="cnl-govde" role="tabpanel" id="cnl-govde" aria-labelledby={`cnl-${sekme}`}>
        {sekme === "kod" ? <Kod dosyalar={dosyalar} /> : <Sonuclar komutlar={komutlar} />}
      </div>
    </aside>
  );
}

/** The last one, until the user goes back to another; `null` follows again. */
function useGosterilen<T extends { kimlik: string }>(hepsi: readonly T[]) {
  const [secilen, setSecilen] = useState<string | null>(null);
  const yer = hepsi.findIndex(({ kimlik }) => kimlik === secilen);
  const sira = yer < 0 ? hepsi.length - 1 : yer;
  return {
    gosterilen: hepsi[sira],
    sira,
    git: (yeni: number) =>
      setSecilen(yeni >= hepsi.length - 1 ? null : (hepsi[Math.max(0, yeni)]?.kimlik ?? null)),
  };
}

interface GezginProps {
  sira: number;
  toplam: number;
  git: (sira: number) => void;
}

function Gezgin({ sira, toplam, git }: GezginProps) {
  const m = useCanliMetinleri();
  if (toplam < 2) {
    return null;
  }
  return (
    <span className="cnl-gezgin">
      <SimgeDugmesi
        simge="chevr"
        boyut={14}
        etiket={m.onceki}
        devreDisi={sira === 0}
        onClick={() => git(sira - 1)}
      />
      <span className="mono">
        {sira + 1}/{toplam}
      </span>
      <SimgeDugmesi
        simge="chevr"
        boyut={14}
        etiket={m.sonraki}
        devreDisi={sira === toplam - 1}
        onClick={() => git(sira + 1)}
      />
    </span>
  );
}

function Kod({ dosyalar }: { dosyalar: readonly YazilanDosya[] }) {
  const m = useCanliMetinleri();
  const { gosterilen, sira, git } = useGosterilen(dosyalar);
  const alan = useRef<HTMLElement>(null);
  const suruyor = gosterilen?.biter === false;
  // biome-ignore lint/correctness/useExhaustiveDependencies: every new piece is read at the end
  useLayoutEffect(() => {
    if (alan.current && suruyor) {
      alan.current.scrollTop = alan.current.scrollHeight;
    }
  }, [gosterilen?.satirlar, suruyor]);
  if (!gosterilen) {
    return <Bos simge="kod" metin={m.kodYok} />;
  }
  const { dosya, satirlar, biter, hata } = gosterilen;
  return (
    <>
      <div className="cnl-dosya">
        <Hal suruyor={!biter} hata={hata} />
        <span className="mono cnl-ad" title={dosya}>
          {dosya}
        </span>
        <Gezgin sira={sira} toplam={dosyalar.length} git={git} />
      </div>
      <section ref={alan} className="cnl-kod mono" aria-label={dosya} key={gosterilen.kimlik}>
        <div className="cnl-satirlar">
          {satirlar.map(({ isaret, metin }, no) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: the lines of one call never change
              key={no}
              className={isaret === "+" ? "dl" : isaret === "-" ? "dl del" : "dl cnl-soluk"}
            >
              <span className="ln">{no + 1}</span>
              <span>{metin}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

function Sonuclar({ komutlar }: { komutlar: readonly CalisanKomut[] }) {
  const m = useCanliMetinleri();
  const { gosterilen, sira, git } = useGosterilen(komutlar);
  const cikti = gosterilen?.cikti ?? null;
  const cizilen = useMemo(() => (cikti === null ? [] : olcumler(cikti)), [cikti]);
  const alan = useRef<HTMLPreElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another output begins at its end again
  useLayoutEffect(() => {
    if (alan.current) {
      alan.current.scrollTop = alan.current.scrollHeight;
    }
  }, [cikti]);
  if (!gosterilen) {
    return <Bos simge="term" metin={m.sonucYok} />;
  }
  const { komut, ne, hata } = gosterilen;
  return (
    <>
      <div className="cnl-dosya">
        <Hal suruyor={cikti === null} hata={hata} />
        <span className={ne ? "cnl-ad" : "cnl-ad mono"} title={komut}>
          {ne ?? komut}
        </span>
        <Gezgin sira={sira} toplam={komutlar.length} git={git} />
      </div>
      {cizilen.length > 0 && (
        <div className="cnl-olcumler">
          {cizilen.map((olcum) => (
            <Cizgi key={olcum.ad} olcum={olcum} />
          ))}
        </div>
      )}
      {cikti === null ? (
        <p className="cnl-bekler">{m.calisiyor}</p>
      ) : cikti.trim() === "" ? (
        <p className="cnl-bekler">{m.ciktiYok}</p>
      ) : (
        <pre ref={alan} className={hata ? "cnl-cikti mono errc" : "cnl-cikti mono"}>
          {cikti.slice(-EN_UZUN_CIKTI)}
        </pre>
      )}
    </>
  );
}

const CIZIM = { en: 200, boy: 48, pay: 3 };

/** One number over the course of a training, and where it stands at the end. */
function Cizgi({ olcum: { ad, degerler } }: { olcum: Olcum }) {
  const dil = useCanliMetinleri();
  const enAz = Math.min(...degerler);
  const aralik = Math.max(...degerler) - enAz || 1;
  const { en, boy, pay } = CIZIM;
  const noktalar = degerler.map((deger, sira) => {
    const x = pay + (sira / (degerler.length - 1)) * (en - 2 * pay);
    const y = boy - pay - ((deger - enAz) / aralik) * (boy - 2 * pay);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });
  const son = degerler.at(-1);
  return (
    <figure className="cnl-olcum">
      <figcaption>
        <span className="mono">{ad}</span>
        <b className="mono">{son}</b>
      </figcaption>
      <svg viewBox={`0 0 ${en} ${boy}`} role="img" aria-label={dil.olcum(ad, degerler.length)}>
        <polyline points={noktalar.join(" ")} />
      </svg>
    </figure>
  );
}

function Hal({ suruyor, hata }: { suruyor: boolean; hata: boolean }) {
  if (suruyor) {
    return <i className="cnl-nokta" aria-hidden="true" />;
  }
  return hata ? (
    <Simge ad="alert" boyut={14} renk="var(--err)" />
  ) : (
    <Simge ad="check" boyut={14} renk="var(--ok)" />
  );
}

function Bos({ simge, metin }: { simge: "kod" | "term"; metin: string }) {
  return (
    <div className="cnl-bos">
      <Simge ad={simge} boyut={22} />
      <p>{metin}</p>
    </div>
  );
}
