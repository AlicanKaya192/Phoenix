import { type CSSProperties, type ReactNode, useEffect, useState } from "react";
import { useAdaSorMetinleri } from "../adaSor/metinler";
import type { BilgisayarAdimi } from "../bilgisayar/adim";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import { useOranSozleri } from "../ilerleme/IlerlemeCubugu";
import type { Oran } from "../ilerleme/oran";
import { ajanAdi } from "../oda/parcalar";
import { Halka } from "../ortak/Halka";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { komutMu } from "../sohbet/arac";
import { AdimListesi, type AdimSatiri } from "./AdimListesi";
import type { KarakterHali } from "./adaAyari";
import type { AdaIcerigi } from "./adaIcerigi";
import { type AdaAdimi, sayilanAdimlar } from "./adimlar";
import { BasiliTut } from "./BasiliTut";
import { MikrofonDugmesi } from "./MikrofonDugmesi";
import { useAdaMetinleri } from "./metinler";
import type { AdaMetinleri } from "./metinler/tr";
import "./ada.css";

/** The design's widths of the closed island, by what it shows. */
const GENISLIK: Record<Exclude<AdaIcerigi["tur"], "yok">, number> = {
  bosta: 84,
  calisiyor: 340,
  dusunuyor: 340,
  cevap: 296,
  bitti: 240,
  hata: 296,
  izin: 520,
};
/** While the user asks something on it. */
const SORMA_GENISLIK = 580;
const ACIK_GENISLIK = 420;
const SERIT = { width: 240, height: 6 };
const KAPALI_YUKSEKLIK = 50;

/**
 * A longer command does not fit whole. What cannot be read here cannot be allowed
 * here: the user goes to the chat for it.
 */
const EN_UZUN_HEDEF = 4_000;

export interface AdaProps {
  icerik: Exclude<AdaIcerigi, { tur: "yok" }>;
  /** Opened by the pointer resting on it; a permission is always open. */
  acik?: boolean;
  /** Drawn as the thin strip that waits for the pointer. */
  serit?: boolean;
  onayVerilebilir: boolean;
  /** The user may say yes or no to the permission now. */
  sesiDinler?: boolean;
  karakter: KarakterHali;
  simdiMs: number;
  onSohbet: (oturum: string | null) => void;
  onYanit: (karar: "allow_once" | "deny") => void;
  /** Lets the user ask here; without it the button is not drawn. */
  onSor?: () => void;
  /** What else stands on the island, each with a button of its own. */
  ekler?: readonly { ad: string; onAc: () => void }[];
}

/** The island (v3b.py `island`, `island_board`). */
export function Ada(ozellikler: AdaProps) {
  return (
    <Kutu {...adaKutusu(ozellikler)}>
      <AdaIci {...ozellikler} />
    </Kutu>
  );
}

/** How large the island is, by what it shows. */
export function adaKutusu({ icerik, acik = false, serit = false }: AdaProps): KutuOlcusu {
  if (serit) {
    return { acik: false, genislik: SERIT.width, tur: "bosta", serit };
  }
  return icerik.tur === "izin"
    ? { acik: true, genislik: GENISLIK.izin, tur: "izin" }
    : { acik, genislik: acik ? ACIK_GENISLIK : GENISLIK[icerik.tur], tur: icerik.tur };
}

/** What stands in it. */
export function AdaIci(ozellikler: AdaProps) {
  const m = useAdaMetinleri();
  const { icerik, acik = false, serit = false } = ozellikler;
  if (serit) {
    return null;
  }
  if (icerik.tur === "izin") {
    return <IzinIstegi {...ozellikler} icerik={icerik} />;
  }
  return (
    <>
      <Ozet {...ozellikler} acik={acik} />
      {acik && "adimlar" in icerik && (
        <AdimListesi satirlar={satirlari(m, icerik)} adim={icerik.adim} />
      )}
      {acik && <Eylemler {...ozellikler} oturum={icerik.tur === "bosta" ? null : icerik.oturum} />}
    </>
  );
}

export interface KutuOlcusu {
  acik: boolean;
  genislik: number;
  tur: AdaIcerigi["tur"] | "sor" | "sesli" | "bildirim";
  serit?: boolean;
}

export const SORMA_KUTUSU: KutuOlcusu = { acik: true, genislik: SORMA_GENISLIK, tur: "sor" };

/** The island around the box the user asks in. */
export function SormaKutusu({ children }: { children: ReactNode }) {
  return <Kutu {...SORMA_KUTUSU}>{children}</Kutu>;
}

export function Kutu({
  acik,
  genislik,
  tur,
  serit = false,
  children,
}: KutuOlcusu & { children?: ReactNode }) {
  const olcu: CSSProperties = acik
    ? { width: genislik }
    : { width: genislik, height: serit ? SERIT.height : KAPALI_YUKSEKLIK };
  const sinif = serit ? "ada ada-serit" : acik ? "ada ada-acik" : "ada";
  return (
    <div className={sinif} style={olcu} data-tur={serit ? undefined : tur}>
      {children}
    </div>
  );
}

export function Karakter({ hal, boyut }: { hal: KarakterHali; boyut: number }) {
  return (
    <span className={`ada-karakter ${hal}`}>
      <Logo size={boyut} />
    </span>
  );
}

/** The character in a ring that fills as the agent goes on, with the number under it. */
function IlerleyenKarakter({ hal, oran }: { hal: KarakterHali; oran: Oran }) {
  const { sayi, yazi, oznitelikler } = useOranSozleri(oran);
  return (
    <span className="ada-ilerleme" {...oznitelikler}>
      <span className="ada-halka">
        <Halka yuzde={sayi} boyut={28} kalinlik={2.4} iz="var(--ada-cizgi)" />
        <Karakter hal={hal} boyut={17} />
      </span>
      <span className="mono">{yazi}</span>
    </span>
  );
}

/** Long enough to see that code is written, and too short to have to understand it. */
const KOD_MS = 1_500;

/** The code of a step that has just begun, for a moment; then what it does stands there again. */
function useYazilanKod(son: AdaAdimi | undefined): string | null {
  const kimlik = son?.kod ? son.kimlik : null;
  const [gecen, setGecen] = useState<string | null>(null);
  useEffect(() => {
    if (kimlik !== null) {
      const zaman = setTimeout(() => setGecen(kimlik), KOD_MS);
      return () => clearTimeout(zaman);
    }
  }, [kimlik]);
  return kimlik !== null && kimlik !== gecen ? (son?.kod ?? null) : null;
}

/** One line on the agent and one on what it does. */
export function Ozet({ icerik, karakter, simdiMs, acik }: AdaProps) {
  const m = useAdaMetinleri();
  const { baslik, alt } = yazilar(m, icerik);
  const oran = "adim" in icerik ? icerik.adim?.oran : null;
  const kod = useYazilanKod("adimlar" in icerik ? icerik.adimlar.at(-1) : undefined);
  return (
    <div className="ada-bas">
      {oran ? (
        <IlerleyenKarakter hal={karakter} oran={oran} />
      ) : (
        <Karakter hal={karakter} boyut={30} />
      )}
      {(icerik.tur !== "bosta" || acik) && (
        <div className="ada-yazi" role="status">
          <b>{baslik}</b>
          {kod !== null && (
            <span className="ada-kod mono" aria-hidden="true">
              {kod}
            </span>
          )}
          <span title={alt} className={kod === null ? undefined : "gizli"}>
            {alt}
          </span>
        </div>
      )}
      <Isaret icerik={icerik} simdiMs={simdiMs} />
      <MikrofonDugmesi />
    </div>
  );
}

export function yazilar(
  m: AdaMetinleri,
  icerik: Exclude<AdaIcerigi, { tur: "yok" }>,
): { baslik: string; alt: string } {
  if (icerik.tur === "bosta") {
    return { baslik: m.bosta, alt: m.calisanYok };
  }
  const kim = ajanAdi(icerik.kim.ajan, icerik.kim.ad);
  switch (icerik.tur) {
    case "calisiyor":
      return (
        bilgisayarda(m, icerik, kim) ?? {
          baslik: m.calisiyor(kim),
          alt: neYapiyor(m, icerik),
        }
      );
    case "dusunuyor":
      return (
        bilgisayarda(m, icerik, kim) ?? {
          baslik: m.dusunuyor(kim),
          alt: neYapiyor(m, icerik),
        }
      );
    case "bitti":
      return { baslik: m.bitti, alt: icerik.baslik };
    case "hata":
      return { baslik: m.durdu(kim), alt: m.nedenler[icerik.neden] };
    case "cevap":
      return { baslik: m.cevapBekliyor(kim), alt: icerik.baslik };
    case "izin":
      return {
        baslik: m.izinIstiyor(kim),
        alt: [icerik.proje, icerik.baslik].filter(Boolean).join(" · "),
      };
  }
}

type Suren = Extract<AdaIcerigi, { tur: "calisiyor" | "dusunuyor" }>;

/** Where it is on its own list, else what it does in plain words, else what it was asked for. */
function neYapiyor(m: AdaMetinleri, icerik: Suren): string {
  const son = icerik.adimlar.at(-1);
  return adimi(icerik) ?? (son && adimSozu(m, son)) ?? icerik.baslik;
}

/** The steps of its own list where it keeps one, else what it did one after the other. */
function satirlari(m: AdaMetinleri, { adim, adimlar }: Suren): AdimSatiri[] {
  return adim
    ? adim.hepsi.map(({ metin, biter }, sira) => ({ kimlik: `${sira}`, metin, biter }))
    : sayilanAdimlar(adimlar).map((biri) => ({
        kimlik: biri.kimlik,
        metin: adimSozu(m, biri),
        biter: biri.biter,
      }));
}

/** Such as "Writing: essay.docx". */
function adimSozu(m: AdaMetinleri, { tur, ne }: AdaAdimi): string {
  if (ne === null) {
    return m.adimlar[tur];
  }
  // What the agent says of a command says all of it.
  return tur === "komut" ? ne : `${m.adimlar[tur]}: ${ne}`;
}

/** Such as "2/5 Paint the roof". */
function adimi({ adim }: Suren): string | null {
  return adim ? `${adim.sira}/${adim.toplam} ${adim.metin}` : null;
}

function bilgisayarda(
  m: AdaMetinleri,
  icerik: Suren,
  kim: string,
): { baslik: string; alt: string } | null {
  const { programlar } = icerik;
  // A step in a window names its program itself.
  const adinda = icerik.adimlar.at(-1)?.tur === "bilgisayar";
  return programlar.length > 0
    ? {
        baslik: m.bilgisayarda(kim),
        alt: [adinda ? "" : programlar.join(", "), neYapiyor(m, icerik)]
          .filter(Boolean)
          .join(" · "),
      }
    : null;
}

function Isaret({ icerik, simdiMs }: Pick<AdaProps, "icerik" | "simdiMs">) {
  switch (icerik.tur) {
    case "calisiyor":
    case "dusunuyor":
      return icerik.calisan > 1 ? (
        <span className="ada-sayi mono">{icerik.calisan}</span>
      ) : (
        <span className={`ada-noktalar ${icerik.tur}`} aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      );
    case "bitti":
      return (
        <span className="ada-isaret tamam">
          <Simge ad="check" boyut={15} kalinlik={2.4} />
        </span>
      );
    case "hata":
      return <span className="ada-isaret hata">!</span>;
    case "izin":
    case "cevap":
      return <span className="ada-sure mono">{sure(simdiMs - icerik.anMs)}</span>;
    case "bosta":
      return null;
  }
}

/** Minutes and seconds, such as 0:42. */
function sure(ms: number): string {
  const saniye = Math.max(0, Math.floor(ms / 1000));
  return `${Math.floor(saniye / 60)}:${String(saniye % 60).padStart(2, "0")}`;
}

function Eylemler({ oturum, onSohbet, onSor, ekler = [] }: AdaProps & { oturum: string | null }) {
  const m = useAdaMetinleri();
  const sorMetni = useAdaSorMetinleri();
  return (
    <div className="ada-eylemler">
      <button type="button" className="ada-dugme" onClick={() => onSohbet(oturum)}>
        {oturum === null ? m.phoenixiAc : m.sohbetteAc}
      </button>
      {onSor && (
        <button type="button" className="ada-dugme" onClick={onSor}>
          {sorMetni.yeni}
        </button>
      )}
      {ekler.map(({ ad, onAc }) => (
        <button key={ad} type="button" className="ada-dugme" onClick={onAc}>
          {ad}
        </button>
      ))}
    </div>
  );
}

type IzinProps = AdaProps & { icerik: Extract<AdaIcerigi, { tur: "izin" }> };

/** The permission the agent waits for, with its answers. */
export function IzinIstegi(ozellikler: IzinProps) {
  const { icerik, onayVerilebilir, sesiDinler, onSohbet, onYanit } = ozellikler;
  const m = useAdaMetinleri();
  const [verildi, setVerildi] = useState<string | null>(null);
  const { istek } = icerik;
  const engel = reddedilmeNedeni(m, istek);
  // A step says it itself, beside what it is done to.
  const not = engel ?? (istek.yikici && !istek.adim ? m.yikici : null);
  const yanitlandi = verildi === istek.kimlik;
  return (
    <>
      <Ozet {...ozellikler} />
      {istek.adim ? (
        <AdimIstegi
          adim={istek.adim}
          kim={ajanAdi(icerik.kim.ajan, icerik.kim.ad)}
          riskli={istek.yikici}
        />
      ) : (
        <div className="ada-komut mono">
          {istek.hedef === null ? (
            m.izinTuru(komutMu(istek.arac) ? null : istek.arac)
          ) : (
            <>
              {komutMu(istek.arac) && <span className="ada-soluk">$ </span>}
              {kisalt(istek.hedef)}
            </>
          )}
        </div>
      )}
      {sesiDinler && (
        <p className="ada-not">
          <Simge ad="mic" boyut={13} />
          {m.sesleYanitla}
        </p>
      )}
      {onayVerilebilir && not && (
        <p className={istek.yikici ? "ada-not uyari" : "ada-not"}>
          <Simge ad={istek.yikici ? "alert" : "info"} boyut={13} />
          {not}
        </p>
      )}
      {/* A new request gets new buttons, which start their wait again. */}
      <div className="ada-eylemler" key={istek.kimlik}>
        {icerik.baskaBekleyen > 0 && (
          <span className="ada-soluk">{m.baskaBekleyen(icerik.baskaBekleyen)}</span>
        )}
        <span className="ada-bos" />
        <button
          type="button"
          className="ada-dugme"
          disabled={yanitlandi}
          onClick={() => {
            setVerildi(istek.kimlik);
            onYanit("deny");
          }}
        >
          {m.reddet}
        </button>
        <button type="button" className="ada-dugme" onClick={() => onSohbet(icerik.oturum)}>
          {m.sohbetteAc}
        </button>
        {onayVerilebilir && !engel && !yanitlandi && (
          <BasiliTut
            onTamam={() => {
              setVerildi(istek.kimlik);
              onYanit("allow_once");
            }}
          >
            {m.basiliTut}
          </BasiliTut>
        )}
      </div>
    </>
  );
}

interface AdimProps {
  adim: BilgisayarAdimi;
  kim: string;
  riskli: boolean;
}

/** A step in another program's window: which one, what is typed and on what. */
function AdimIstegi({ adim, kim, riskli }: AdimProps) {
  const m = useBilgisayarMetinleri();
  const acar = adim.eylem === "open" || adim.eylem === "guide";
  const metin = acar ? (adim.program ?? adim.uygulama) : adim.metin;
  const not = adim.eylem === "guide" ? m.rehberNotu : m.acmaNotu;
  return (
    <>
      {adim.eylem in m.kart && (
        <div className="ada-adim">
          {m.kart[adim.eylem as keyof typeof m.kart](kim, adim.uygulama)}
        </div>
      )}
      {metin !== null && <div className="ada-komut mono">{kisalt(metin)}</div>}
      <p className="ada-not">
        {acar ? (
          not
        ) : adim.oge ? (
          <span>
            {m.programinAdi} <b>{adim.oge}</b>
          </span>
        ) : (
          m.adYok
        )}
      </p>
      {riskli && (
        <p className="ada-not uyari">
          <Simge ad="alert" boyut={13} />
          {m.riskli}
        </p>
      )}
    </>
  );
}

function kisalt(metin: string): string {
  return metin.length > EN_UZUN_HEDEF ? `${metin.slice(0, EN_UZUN_HEDEF)}…` : metin;
}

/** Why this permission is not given on the island; `null` when it can be. */
function reddedilmeNedeni(
  m: AdaMetinleri,
  { hedef: arananHedef, adim }: IzinProps["icerik"]["istek"],
): string | null {
  const hedef = adim ? (adim.metin ?? "") : arananHedef;
  if (hedef === null) {
    return m.komutGizli;
  }
  return hedef.length > EN_UZUN_HEDEF ? m.uzunKomut : null;
}
