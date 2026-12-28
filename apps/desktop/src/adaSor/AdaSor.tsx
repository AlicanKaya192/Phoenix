import { type KeyboardEvent, type ReactNode, useEffect, useRef } from "react";
import type { AdaIcerigi } from "../ada/adaIcerigi";
import { useAdaMetinleri } from "../ada/metinler";
import { AjanModelMenusu } from "../ajanSecimi/AjanModelMenusu";
import { ajaninModeli, modelVeCaba } from "../ajanSecimi/cabalar";
import { useSecimMetinleri } from "../ajanSecimi/metinler";
import { KIPLER } from "../bilgisayar/BilgisayarAyari";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Logo } from "../ortak/Logo";
import { klasorAdi } from "../ortak/projeKlasoru";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { useProjesizMetinleri } from "../projesiz/metinler";
import { disariOkurMu } from "../projesiz/useProjesiz";
import type { ComputerUse } from "../protokol/uretilen/ComputerUse";
import { AjanMesaji, BaglantiAcBaglami } from "../sohbet/AjanMesaji";
import { useAdaSorMetinleri } from "./metinler";
import { type AdaSorDurumu, EK_LISTELERI, type EkListesi, type Liste } from "./useAdaSor";
import "./adaSor.css";

/** While the window gets the keys, the page loses them for a moment and has them again. */
const ODAK_GERI_GELIR_MS = 100;

interface AdaSorProps {
  sor: AdaSorDurumu;
  /** What the agent does now, or the permission it waits for. */
  hal: ReactNode;
  /** What else the island has; the lists the user turned on, each with what it shows. */
  ekler?: AdaSorEkleri;
  /** Another agent that waits for the user, in words. */
  baskasi: string | null;
  onSohbet: (oturum: string | null) => void;
  onKapat: () => void;
}

export interface AdaSorEkleri {
  listeler: readonly { ad: EkListesi; etiket: string; simge: SimgeAdi; icerik: ReactNode }[];
  /** Where that is something Phoenix may do itself: does it, and tells whether it could. */
  anla: (metin: string) => (() => Promise<boolean>) | null;
  /** What Phoenix did last, in words. */
  yapilan: string | null;
  temizle: () => void;
}

/** The box the user asks in, on the island. */
export function AdaSor({ sor, hal, ekler, baskasi, onSohbet, onKapat }: AdaSorProps) {
  const m = useAdaSorMetinleri();
  const ada = useAdaMetinleri();
  const alan = useRef<HTMLTextAreaElement>(null);
  const { liste, listeyiAc } = sor;
  const sohbette = sor.oturum !== null;
  const ekListesi = ekler?.listeler.find(({ ad }) => ad === liste);

  useEffect(() => {
    if (liste === null) {
      alan.current?.focus();
    }
  }, [liste]);

  // Turning to another window ends it, unless something would be lost from sight.
  const bakilan = liste === null || EK_LISTELERI.some((ad) => ad === liste);
  const bos = !sohbette && sor.metin === "" && sor.soru === null && bakilan;
  useEffect(() => {
    if (!bos) {
      return;
    }
    let zaman: ReturnType<typeof setTimeout> | undefined;
    const odakGitti = () => {
      clearTimeout(zaman);
      zaman = setTimeout(() => {
        if (!document.hasFocus()) {
          onKapat();
        }
      }, ODAK_GERI_GELIR_MS);
    };
    window.addEventListener("blur", odakGitti);
    return () => {
      clearTimeout(zaman);
      window.removeEventListener("blur", odakGitti);
    };
  }, [bos, onKapat]);

  const tusaBas = (olay: KeyboardEvent) => {
    if (olay.key !== "Escape" || olay.nativeEvent.isComposing) {
      return;
    }
    if (liste === null) {
      onKapat();
    } else {
      listeyiAc(null);
    }
  };
  const gonder = () => {
    listeyiAc(null);
    const { metin } = sor;
    // In a chat the words are for its agent, whatever they are.
    const kendisi = sohbette ? null : ekler?.anla(metin);
    if (kendisi) {
      sor.yaz("");
      void kendisi().then((oldu) => oldu || sor.gonder(metin));
    } else {
      sor.gonder();
    }
  };

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Esc closes the box from wherever the focus is in it
    <div className="as" onKeyDown={tusaBas}>
      {sor.soru !== null && liste === null && (
        <BaglantiAcBaglami value={() => onSohbet(sor.oturum)}>
          <p className="as-soru" title={sor.soru}>
            {sor.soru}
          </p>
          {sor.yanit !== "" && <Yanit metin={sor.yanit} />}
        </BaglantiAcBaglami>
      )}
      {liste === null && hal}
      {ekler?.yapilan && (
        <p className="as-soru" role="status">
          {ekler.yapilan}
        </p>
      )}
      {sor.sorun && (
        <p className="as-sorun" role="alert">
          <Simge ad="alert" boyut={14} />
          {sor.sorun === "projeGerek" ? m.projeGerek(AJAN_ADLARI[sor.ajan].ad) : m[sor.sorun]}
        </p>
      )}
      <form
        className="as-yaz"
        onSubmit={(olay) => {
          olay.preventDefault();
          gonder();
        }}
      >
        {!sohbette && <Logo size={30} />}
        <textarea
          ref={alan}
          rows={1}
          aria-label={m.yerTutucu}
          placeholder={sohbette ? m.devam : m.yerTutucu}
          value={sor.metin}
          onChange={(olay) => {
            ekler?.temizle();
            sor.yaz(olay.target.value);
          }}
          onKeyDown={(olay) => {
            // While a word is being composed, as in Japanese, Enter only accepts it.
            if (olay.key === "Enter" && !olay.shiftKey && !olay.nativeEvent.isComposing) {
              olay.preventDefault();
              gonder();
            }
          }}
        />
        <button
          type="submit"
          className="as-gonder"
          aria-label={m.gonder}
          title={m.gonder}
          disabled={sor.metin.trim() === ""}
        >
          <Simge ad="up" boyut={17} kalinlik={2.2} />
        </button>
      </form>
      <div className="as-alt">
        {sohbette ? (
          // A permission has that button of its own.
          sor.durum.tur !== "izin" && (
            <button type="button" className="ada-dugme" onClick={() => onSohbet(sor.oturum)}>
              {ada.sohbetteAc}
            </button>
          )
        ) : (
          <Secimler sor={sor} liste={liste} onListe={listeyiAc} />
        )}
        {sor.bilgisayar !== null && (
          <button
            type="button"
            className="as-cip"
            aria-pressed={sor.bilgisayar !== "off"}
            aria-expanded={liste === "bilgisayar"}
            onClick={() => listeyiAc(liste === "bilgisayar" ? null : "bilgisayar")}
          >
            <Simge ad="monitor" boyut={14} />
            <span>{sor.bilgisayar === "off" ? m.bilgisayarKapali : m.bilgisayarAcik}</span>
            <Simge ad="chev" boyut={13} />
          </button>
        )}
        {ekler?.listeler.map(({ ad, etiket, simge }) => (
          <button
            key={ad}
            type="button"
            className="as-cip"
            aria-label={etiket}
            title={etiket}
            aria-expanded={liste === ad}
            onClick={() => listeyiAc(liste === ad ? null : ad)}
          >
            <Simge ad={simge} boyut={14} />
          </button>
        ))}
        {baskasi && (
          <button type="button" className="as-cip as-bekleyen" onClick={onKapat}>
            {baskasi}
          </button>
        )}
        <span className="ada-bos" />
        {sohbette && <SimgeDugmesi simge="plus" etiket={m.yeni} onClick={sor.yeniSoru} />}
        <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
      </div>
      {ekListesi?.icerik}
      {!sohbette && liste === "model" && (
        <AjanModelMenusu
          raporlar={sor.raporlar}
          secilenAjan={sor.ajan}
          secilenModel={sor.model}
          secilenCaba={sor.caba}
          listeler={sor.listeler}
          onModel={sor.modelSec}
          onCaba={sor.cabaSec}
          onBak={sor.bak}
          onListele={sor.listele}
          onYenidenTara={sor.yenidenTara}
          onHesaplar={() => onSohbet(null)}
          yerel={sor.yerel ?? undefined}
        />
      )}
      {!sohbette && liste === "yer" && (
        <Yerler
          sor={sor}
          onSec={(yer) => {
            sor.yerSec(yer);
            listeyiAc(null);
          }}
        />
      )}
      {liste === "bilgisayar" && sor.bilgisayar !== null && (
        <BilgisayarKipleri
          secili={sor.bilgisayar}
          onSec={(kip) => {
            sor.bilgisayarSec(kip);
            listeyiAc(null);
          }}
        />
      )}
    </div>
  );
}

/** The answer; what is written last stays in sight. */
function Yanit({ metin }: { metin: string }) {
  const kutu = useRef<HTMLDivElement>(null);
  const altta = useRef(true);
  // biome-ignore lint/correctness/useExhaustiveDependencies: it grows with the text
  useEffect(() => {
    if (kutu.current && altta.current) {
      kutu.current.scrollTop = kutu.current.scrollHeight;
    }
  }, [metin]);
  return (
    <div
      ref={kutu}
      className="as-yanit amsg"
      aria-live="polite"
      onScroll={({ currentTarget: { scrollTop, scrollHeight, clientHeight } }) => {
        altta.current = scrollHeight - scrollTop - clientHeight < 8;
      }}
    >
      <AjanMesaji metin={metin} />
    </div>
  );
}

interface SecimlerProps {
  sor: AdaSorDurumu;
  liste: Liste;
  onListe: (liste: Liste) => void;
}

/** Whom the question goes to, where that works, and whether the vault gets a note of it. */
function Secimler({ sor, liste, onListe }: SecimlerProps) {
  const m = useAdaSorMetinleri();
  const secimMetni = useSecimMetinleri();
  const { ajan, model, caba, yer, kayit } = sor;
  const secili = modelVeCaba(
    secimMetni,
    ajan,
    model?.name ?? ajaninModeli(secimMetni, ajan, caba),
    caba,
  );
  const yerAdi = yer === null ? m.projesiz : klasorAdi(yer);
  const degistir = (hangisi: "model" | "yer") => () => onListe(liste === hangisi ? null : hangisi);
  return (
    <>
      <button
        type="button"
        className="as-cip"
        aria-label={m.secim(`${AJAN_ADLARI[ajan].ad}, ${secili}`)}
        title={m.secim(`${AJAN_ADLARI[ajan].ad}, ${secili}`)}
        aria-expanded={liste === "model"}
        onClick={degistir("model")}
      >
        <AjanLogosu tur={ajan} boyut={16} halka="var(--ada-dugme)" />
        <span>{secili}</span>
        <Simge ad="chev" boyut={13} />
      </button>
      <button
        type="button"
        className="as-cip"
        aria-label={m.yer(yerAdi)}
        title={m.yer(yer ?? m.projesiz)}
        aria-expanded={liste === "yer"}
        onClick={degistir("yer")}
      >
        <Simge ad="folder" boyut={14} />
        <span>{yerAdi}</span>
        <Simge ad="chev" boyut={13} />
      </button>
      {kayit !== null && (
        <button
          type="button"
          className="as-cip"
          aria-pressed={kayit}
          onClick={() => sor.kayitSec(!kayit)}
        >
          <Simge ad="book" boyut={14} />
          <span>{kayit ? m.kaydedilir : m.kaydedilmez}</span>
        </button>
      )}
    </>
  );
}

function Yerler({ sor, onSec }: { sor: AdaSorDurumu; onSec: (yer: string | null) => void }) {
  const m = useAdaSorMetinleri();
  const projesizMetni = useProjesizMetinleri();
  const { projeler, projesizOlur, yer, ajan } = sor;
  const { ad } = AJAN_ADLARI[ajan];
  return (
    <fieldset className="as-yerler" aria-label={m.yerler}>
      <button
        type="button"
        aria-pressed={yer === null}
        disabled={!projesizOlur}
        onClick={() => onSec(null)}
      >
        <b>{m.projesiz}</b>
        {!projesizOlur && <span className="as-ayrinti">{m.projeGerek(ad)}</span>}
        {disariOkurMu(ajan) && <span className="as-ayrinti">{projesizMetni.disariOkur(ad)}</span>}
      </button>
      {projeler.map((proje) => (
        <button
          key={proje}
          type="button"
          aria-pressed={yer === proje}
          title={proje}
          onClick={() => onSec(proje)}
        >
          <b>{klasorAdi(proje)}</b>
          <span className="as-ayrinti mono">{proje}</span>
        </button>
      ))}
    </fieldset>
  );
}

interface BilgisayarKipleriProps {
  secili: ComputerUse;
  onSec: (kip: ComputerUse) => void;
}

/** The setting of the main window, where the user notices that it is off. */
function BilgisayarKipleri({ secili, onSec }: BilgisayarKipleriProps) {
  const m = useBilgisayarMetinleri();
  const [herSohbette] = m.sinirlar;
  return (
    <fieldset className="as-yerler" aria-label={m.ayar}>
      {KIPLER.map((kip) => (
        <button key={kip} type="button" aria-pressed={kip === secili} onClick={() => onSec(kip)}>
          <b>{m.kipler[kip]}</b>
        </button>
      ))}
      <p className="as-ayrinti">
        {m.aciklama} {herSohbette}
      </p>
    </fieldset>
  );
}

/** Whether the content is about an agent that cannot go on without the user. */
export function bekliyorMu(
  icerik: AdaIcerigi,
): icerik is Extract<AdaIcerigi, { tur: "izin" | "cevap" }> {
  return icerik.tur === "izin" || icerik.tur === "cevap";
}
