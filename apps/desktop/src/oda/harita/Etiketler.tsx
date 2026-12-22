import { AVATAR_RENGI } from "../../ortak/ajanlar";
import { Simge } from "../../ortak/Simge";
import type { Devir } from "../ekip";
import { useOdaMetinleri } from "../metinler";
import type { OdaAjani } from "../odaDurumu";
import { ajanAdi } from "../parcalar";
import { HalSimgesi } from "./HalSimgesi";
import type { HaritaProjesi } from "./haritaVerisi";
import { useHaritaMetinleri } from "./metinler";
import { korSirasi } from "./renkler";
import { kunye, projeOzeti } from "./yazilar";
import { kimlikler } from "./yerlesim";

interface EtiketlerProps {
  projeler: readonly HaritaProjesi[];
  devirler: readonly Devir[];
  /** The project that is open, or on its way. */
  odak: string | null;
  kunyelerGorunur: boolean;
  /** Agents named in the wheel too: chosen, under the pointer or reached by key. */
  isaretliler: ReadonlySet<string | null>;
  secili: string | null;
  imlec: string | null;
  onAjan: (kimlik: string) => void;
  onProje: (anahtar: string) => void;
  onOdak: (kimlik: string) => void;
  onOdakGitti: (kimlik: string) => void;
}

/** Every text over the canvas. The scene moves them; an element here has no place of its own. */
export function Etiketler({
  projeler,
  devirler,
  odak,
  kunyelerGorunur,
  isaretliler,
  ...ortak
}: EtiketlerProps) {
  return (
    <>
      {kunyelerGorunur &&
        projeler.length > 1 &&
        projeler.map((proje, sira) => (
          <ProjeKunyesi
            key={proje.anahtar}
            proje={proje}
            sira={sira}
            onAc={() => ortak.onProje(proje.anahtar)}
          />
        ))}
      {projeler.flatMap((proje) =>
        proje.ajanlar.map((ajan) => {
          const yelpazede = proje.anahtar === odak;
          const adVar =
            yelpazede ||
            (kunyelerGorunur && (ajan.durum === "izin" || isaretliler.has(ajan.kimlik)));
          return (
            <AjanEtiketleri
              key={ajan.kimlik}
              ajan={ajan}
              yelpazede={yelpazede}
              adVar={adVar}
              {...ortak}
            />
          );
        }),
      )}
      {devirler.map((devir) => (
        <DevirEtiketi key={kimlikler.devir(devir)} devir={devir} />
      ))}
    </>
  );
}

interface ProjeKunyesiProps {
  proje: HaritaProjesi;
  sira: number;
  onAc: () => void;
}

function ProjeKunyesi({ proje, sira, onAc }: ProjeKunyesiProps) {
  const m = useHaritaMetinleri();
  const ozet = projeOzeti(proje.ajanlar, m);
  const sayi = m.ajanSayisi(proje.ajanlar.length);
  return (
    <button
      type="button"
      className="e pb"
      data-etiket={kimlikler.kunye(proje.anahtar)}
      aria-label={[m.projeyiAc(proje.ad), sayi, ...ozet.map(({ metin }) => metin)].join(", ")}
      onClick={onAc}
    >
      <span className="pb-sayi">
        <i className="pb-ton" style={{ background: `var(--harita-kor-${korSirasi(sira)})` }} />
        {sayi}
      </span>
      <span className="a">{proje.ad}</span>
      <span className="d">
        {ozet.map(({ hal, metin }, parca) => (
          <span key={metin}>
            {parca > 0 && " · "}
            <span className={hal === "izin" ? "uy" : undefined}>{metin}</span>
          </span>
        ))}
      </span>
    </button>
  );
}

interface AjanEtiketleriProps
  extends Pick<EtiketlerProps, "secili" | "imlec" | "onAjan" | "onOdak" | "onOdakGitti"> {
  ajan: OdaAjani;
  yelpazede: boolean;
  adVar: boolean;
}

function AjanEtiketleri({
  ajan,
  yelpazede,
  adVar,
  secili,
  imlec,
  onAjan,
  onOdak,
  onOdakGitti,
}: AjanEtiketleriProps) {
  const m = useHaritaMetinleri();
  const ad = ajanAdi(ajan.ajan, ajan.ad);
  const ek =
    ajan.durum === "calisiyor"
      ? null
      : ajan.durum === "sessiz"
        ? m.sesYok(ajan.sessizDakika ?? 0)
        : m.hapEki[ajan.durum];
  const sinif = [
    `e hp hp-${ajan.durum}`,
    secili === ajan.kimlik && "sec",
    imlec === ajan.kimlik && "iml",
  ];
  return (
    <>
      {ajan.arac && (
        <span
          className={`e ik ik-${ajan.durum}`}
          data-etiket={kimlikler.ikon(ajan.kimlik)}
          aria-hidden="true"
        >
          <Simge ad={ajan.arac} boyut={14} />
        </span>
      )}
      {adVar && (
        <button
          type="button"
          className={sinif.filter(Boolean).join(" ")}
          data-etiket={kimlikler.hap(ajan.kimlik)}
          aria-label={`${ad}, ${ek ?? m.haller[ajan.durum]}`}
          aria-pressed={secili === ajan.kimlik}
          onClick={() => onAjan(ajan.kimlik)}
          onFocus={() => onOdak(ajan.kimlik)}
          onBlur={() => onOdakGitti(ajan.kimlik)}
        >
          {ek && <HalSimgesi hal={ajan.durum} />}
          <span className="ad">{ad}</span>
          {ek && <span className="ek">{ek}</span>}
        </button>
      )}
      {yelpazede && (
        <div className="e et" data-etiket={kimlikler.uc(ajan.kimlik)}>
          <span className="is">{ajan.simdi}</span>
          <span className="ky">
            <i className="renk-nokta" style={{ background: AVATAR_RENGI[ajan.ajan] }} />
            <span className="ky-ad">{kunye(ajan)}</span>
          </span>
        </div>
      )}
    </>
  );
}

const DEVIR_SIMGESI = { yolda: "arrow", teslim: "check", hata: "x" } as const;

function DevirEtiketi({ devir }: { devir: Devir }) {
  const m = useHaritaMetinleri();
  const oda = useOdaMetinleri();
  return (
    <div className={`e hp dv dv-${devir.hal}`} data-etiket={kimlikler.devir(devir)}>
      <Simge ad={DEVIR_SIMGESI[devir.hal]} boyut={12} kalinlik={2.4} />
      <b>{`${oda.devir} ×${devir.sayi}`}</b>
      <span className="ek">{m.devirHalleri[devir.hal]}</span>
    </div>
  );
}
