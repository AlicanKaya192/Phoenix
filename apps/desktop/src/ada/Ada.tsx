import { type CSSProperties, type ReactNode, useState } from "react";
import { useAdaSorMetinleri } from "../adaSor/metinler";
import type { BilgisayarAdimi } from "../bilgisayar/adim";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import { ajanAdi } from "../oda/parcalar";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { komutMu } from "../sohbet/arac";
import type { KarakterHali } from "./adaAyari";
import type { AdaIcerigi } from "./adaIcerigi";
import { BasiliTut } from "./BasiliTut";
import { useAdaMetinleri } from "./metinler";
import type { AdaMetinleri } from "./metinler/tr";
import "./ada.css";

/** The design's widths of the closed island, by what it shows. */
const GENISLIK: Record<Exclude<AdaIcerigi["tur"], "yok">, number> = {
  bosta: 84,
  calisiyor: 290,
  dusunuyor: 280,
  cevap: 296,
  bitti: 240,
  hata: 296,
  izin: 520,
};
/** While the user asks something on it. */
const SORMA_GENISLIK = 580;
/** The closed island while an agent has the user's programs open. */
const BILGISAYARDA_GENISLIK = 330;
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
    : { acik, genislik: acik ? ACIK_GENISLIK : kapaliGenislik(icerik), tur: icerik.tur };
}

/** What stands in it. */
export function AdaIci(ozellikler: AdaProps) {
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
      {acik && <Eylemler {...ozellikler} oturum={icerik.tur === "bosta" ? null : icerik.oturum} />}
    </>
  );
}

function kapaliGenislik(icerik: AdaProps["icerik"]): number {
  return "programlar" in icerik && icerik.programlar.length > 0
    ? BILGISAYARDA_GENISLIK
    : GENISLIK[icerik.tur];
}

export interface KutuOlcusu {
  acik: boolean;
  genislik: number;
  tur: AdaIcerigi["tur"] | "sor" | "sesli";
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

/** One line on the agent and one on what it does. */
export function Ozet({ icerik, karakter, simdiMs, acik }: AdaProps) {
  const m = useAdaMetinleri();
  const { baslik, alt } = yazilar(m, icerik);
  return (
    <div className="ada-bas">
      <Karakter hal={karakter} boyut={30} />
      {(icerik.tur !== "bosta" || acik) && (
        <div className="ada-yazi" role="status">
          <b>{baslik}</b>
          <span title={alt}>{alt}</span>
        </div>
      )}
      <Isaret icerik={icerik} simdiMs={simdiMs} />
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
          alt: adimi(icerik) ?? icerik.hedef ?? icerik.baslik,
        }
      );
    case "dusunuyor":
      return (
        bilgisayarda(m, icerik, kim) ?? {
          baslik: m.dusunuyor(kim),
          alt: adimi(icerik) ?? (icerik.arac > 0 ? m.aracKullandi(icerik.arac) : icerik.baslik),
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

/** Such as "2/5 Paint the roof". */
function adimi({ adim }: Extract<AdaIcerigi, { tur: "calisiyor" | "dusunuyor" }>): string | null {
  return adim ? `${adim.sira}/${adim.toplam} ${adim.metin}` : null;
}

function bilgisayarda(
  m: AdaMetinleri,
  icerik: Extract<AdaIcerigi, { tur: "calisiyor" | "dusunuyor" }>,
  kim: string,
): { baslik: string; alt: string } | null {
  const { programlar, baslik } = icerik;
  return programlar.length > 0
    ? {
        baslik: m.bilgisayarda(kim),
        alt: [programlar.join(", "), adimi(icerik) ?? baslik].filter(Boolean).join(" · "),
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

function Eylemler({ oturum, onSohbet, onSor }: AdaProps & { oturum: string | null }) {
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
