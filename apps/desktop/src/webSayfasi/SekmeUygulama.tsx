import { type ReactNode, useCallback, useEffect, useMemo, useState } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { IstekHatasi, Istemci, type SoketAc } from "../protokol/istemci";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { Kabuk } from "../uygulama/kabuk";
import { useWebSayfasiMetinleri } from "./metinler";
import { type PencereIsi, SekmeBaglami } from "./sekme";
import { SekmeGirisi, type SekmeHali, tarayiciKabugu } from "./tarayiciKabugu";
import "./webSayfasi.css";

/** Says when the core refused something because a tab asked for it. */
class SekmeIstemcisi extends Istemci {
  readonly #onYasak: () => void;

  constructor(baglantiAl: Kabuk["cekirdekBaglantisi"], onYasak: () => void, soketAc?: SoketAc) {
    super(baglantiAl, soketAc);
    this.#onYasak = onYasak;
  }

  override async istek(istek: Request): Promise<ResponseBody> {
    try {
      return await super.istek(istek);
    } catch (hata) {
      // What the page asks by itself is no reason to speak to the user.
      const kullaniciIstedi = navigator.userActivation?.isActive !== false;
      if (hata instanceof IstekHatasi && hata.kod === "forbidden" && kullaniciIstedi) {
        this.#onYasak();
      }
      throw hata;
    }
  }
}

/** What the tab is made of; it outlives every drawing of the page. */
export class SekmeKoku {
  readonly giris: SekmeGirisi;
  readonly kabuk: Kabuk;
  readonly cekirdek: Istemci;
  #hal: SekmeHali = "iceride";
  #dinleyici: { hal: (hal: SekmeHali) => void; is: (neden: PencereIsi) => void } | null = null;

  constructor(
    port: number,
    depo: Pick<Storage, "getItem" | "setItem" | "removeItem">,
    sor: (yol: string, govde: string) => Promise<Response>,
    soketAc?: SoketAc,
  ) {
    const onHal = (hal: SekmeHali) => {
      this.#hal = hal;
      this.#dinleyici?.hal(hal);
    };
    const penceredeYapilir = (neden: PencereIsi) => this.#dinleyici?.is(neden);
    this.giris = new SekmeGirisi({ port, depo, sor, onHal });
    this.kabuk = tarayiciKabugu(this.giris, penceredeYapilir);
    this.cekirdek = new SekmeIstemcisi(
      this.kabuk.cekirdekBaglantisi,
      () => penceredeYapilir("yetki"),
      soketAc,
    );
  }

  dinle(hal: (hal: SekmeHali) => void, is: (neden: PencereIsi) => void): () => void {
    this.#dinleyici = { hal, is };
    hal(this.#hal);
    return () => {
      this.#dinleyici = null;
    };
  }
}

interface SekmeUygulamaProps {
  kok: SekmeKoku;
  children: ReactNode;
}

/** Phoenix in a tab: the same page, and what a tab has to say beside it. */
export function SekmeUygulama({ kok, children }: SekmeUygulamaProps) {
  const [hal, setHal] = useState<SekmeHali>("iceride");
  const [pencereIsi, setPencereIsi] = useState<PencereIsi | null>(null);
  const [kararVerir, setKararVerir] = useState(false);
  const { cekirdek } = kok;

  const yetkiyiSor = useCallback(() => {
    cekirdek.istek({ method: "web_page", params: { request: { do: "look" } } }).then(
      (cevap) => {
        if (cevap.type === "web_page" && cevap.reply.kind === "state") {
          const { decides } = cevap.reply.state;
          setKararVerir(decides);
          if (decides) {
            setPencereIsi((neden) => (neden === "yetki" ? null : neden));
          }
        }
      },
      (hata: unknown) => {
        console.error("phoenix: the tab does not know what it may do", hata);
      },
    );
  }, [cekirdek]);

  const penceredeYapilir = useCallback(
    (neden: PencereIsi) => {
      setPencereIsi(neden);
      if (neden === "yetki") {
        yetkiyiSor();
      }
    },
    [yetkiyiSor],
  );

  useEffect(() => kok.dinle(setHal, penceredeYapilir), [kok, penceredeYapilir]);
  // The user may have changed it in the window, and comes back.
  useEffect(() => {
    yetkiyiSor();
    window.addEventListener("focus", yetkiyiSor);
    return () => window.removeEventListener("focus", yetkiyiSor);
  }, [yetkiyiSor]);

  const sekme = useMemo(
    () => ({ sekmede: true, kararVerir, penceredeYapilir }),
    [kararVerir, penceredeYapilir],
  );
  return (
    <SekmeBaglami value={sekme}>
      {/* What was being written stays there while Phoenix cannot be reached. */}
      <div className="wsy-sayfa" inert={hal !== "iceride"}>
        {children}
      </div>
      {hal !== "iceride" && <SekmeKapisi hal={hal} />}
      {hal === "iceride" && pencereIsi && (
        <PencereIsiNotu neden={pencereIsi} onKapat={() => setPencereIsi(null)} />
      )}
    </SekmeBaglami>
  );
}

function useGuvenlikYolu(): string {
  const { ayarlar, sayfalar } = useAyarMetinleri();
  return `${ayarlar} · ${sayfalar.guvenlik}`;
}

/** Stands over the page of a tab that is not let in, or has lost Phoenix. */
export function SekmeKapisi({ hal }: { hal: Exclude<SekmeHali, "iceride"> }) {
  const { sekme: m } = useWebSayfasiMetinleri();
  const yol = useGuvenlikYolu();
  return (
    <main className="wsy-kapi" role="alert">
      <Logo size={40} />
      <h1>{hal === "disarida" ? m.disarida : m.kopuk}</h1>
      <p>{hal === "disarida" ? m.disaridaAciklama(yol) : m.kopukAciklama}</p>
    </main>
  );
}

interface PencereIsiNotuProps {
  neden: PencereIsi;
  onKapat: () => void;
}

export function PencereIsiNotu({ neden, onKapat }: PencereIsiNotuProps) {
  const { sekme: m } = useWebSayfasiMetinleri();
  const yol = useGuvenlikYolu();
  return (
    <div className="wsy-not" role="status">
      <Simge ad="info" boyut={16} />
      <p>
        <b>{m.pencerede}</b> {neden === "yetki" ? m.yetki(yol) : m.kabuk}
      </p>
      <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
    </div>
  );
}
