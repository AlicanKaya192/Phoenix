import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { McpPencere, Risk } from "../mcp/McpPencere";
import type { AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { PolitikaBaglami } from "../politika/kilitler";
import type { Arac } from "./CizimCubugu";
import type { OnizlemeHaberi, OnizlemeKabugu, OnizlemeYeri } from "./kabuk";
import { useOnizlemeMetinleri } from "./metinler";
import { Onizleme } from "./Onizleme";
import { ciziliMesaj, ogeliMesaj, type SecilenOge } from "./oge";
import { useYer, yeriOlc } from "./useYer";

/** Where the page is made before its room was measured. */
const YERSIZ: OnizlemeYeri = { x: 0, y: 0, width: 1, height: 1 };

interface CanliOnizlemeProps {
  kabuk: OnizlemeKabugu;
  /** The link the user came by; opened at once. */
  ilkAdres?: string;
  ajan: AjanTuru | null;
  /** `goruntu` is a PNG as base64. Rejects when the message did not reach the core. */
  onMesaj: (mesaj: string, goruntu: string | null) => Promise<void>;
  onKapat: () => void;
}

/** The preview as the shell shows it; it ends with the panel. */
export function CanliOnizleme({ kabuk, ilkAdres, ajan, onMesaj, onKapat }: CanliOnizlemeProps) {
  const m = useOnizlemeMetinleri();
  const disKapali = useContext(PolitikaBaglami)?.limits.network === "off";
  const alan = useRef<HTMLDivElement>(null);
  const sonYer = useRef<string | null>(null);
  const [adres, setAdres] = useState(ilkAdres ?? "");
  const [sayfa, setSayfa] = useState<{ adres: string; yerel: boolean } | null>(null);
  const [sorulan, setSorulan] = useState<{ adres: string; site: string } | null>(null);
  const [sorun, setSorun] = useState<string | null>(null);
  const [tasarim, setTasarim] = useState(false);
  const [arac, setArac] = useState<Arac>("sec");
  /** Something may be drawn on the page. */
  const [cizili, setCizili] = useState(false);
  const [secilen, setSecilen] = useState<SecilenOge | null>(null);
  const [istek, setIstek] = useState("");
  const [gonderiliyor, setGonderiliyor] = useState(false);

  const olmadi = useCallback(() => setSorun(m.acilamadi), [m]);
  const yerlestir = useCallback(
    (yer: OnizlemeYeri | null) => {
      const yazi = JSON.stringify(yer);
      if (yazi !== sonYer.current) {
        sonYer.current = yazi;
        kabuk.yerlestir(yer).catch(olmadi);
      }
    },
    [kabuk, olmadi],
  );
  useYer(alan, yerlestir);

  const yer = () => (alan.current && yeriOlc(alan.current)) ?? YERSIZ;
  // The page was made where it was asked for, which may be out of date by now.
  const yeniden = () => {
    sonYer.current = null;
    if (alan.current) {
      yerlestir(yeriOlc(alan.current));
    }
  };

  const haber = (gelen: OnizlemeHaberi) => {
    switch (gelen.kind) {
      case "opened":
        setSayfa({ adres: gelen.address, yerel: gelen.is_local });
        setAdres(gelen.address);
        setSorulan(null);
        setSorun(null);
        setSecilen(null);
        // The page before took what was drawn on it along.
        setCizili(tasarim && arac !== "sec");
        if (tasarim && arac !== "sec") {
          kabuk.isaretle({ do: "draw", tool: arac }).catch(olmadi);
        }
        break;
      case "asked":
        setSorulan({ adres: gelen.address, site: gelen.site });
        break;
      case "refused":
        setSorun(m.acilmaz);
        break;
      case "picked":
        setSecilen(gelen.element);
        // The next click picks another one, until the user goes back to browsing.
        kabuk.ogeSec(true).catch(olmadi);
        break;
    }
  };
  // The shell keeps the first one it was given for as long as the page is open.
  const sonHaber = useRef(haber);
  sonHaber.current = haber;

  const git = (hedef: string) => {
    setSorun(null);
    kabuk.ac(hedef, yer(), (gelen) => sonHaber.current(gelen)).then(yeniden, olmadi);
  };
  const tasarimaGec = (acik: boolean) => {
    setTasarim(acik);
    setArac("sec");
    if (!acik) {
      setSecilen(null);
      setCizili(false);
      kabuk.isaretle({ do: "clear" }).catch(olmadi);
    }
    kabuk.ogeSec(acik).catch(olmadi);
  };
  const aracSec = (yeni: Arac) => {
    setArac(yeni);
    setSorun(null);
    kabuk.ogeSec(yeni === "sec").catch(olmadi);
    if (yeni === "sec") {
      kabuk.isaretle({ do: "rest" }).catch(olmadi);
      return;
    }
    setCizili(true);
    kabuk.isaretle({ do: "draw", tool: yeni }).catch(olmadi);
  };
  const temizle = () => {
    kabuk.isaretle({ do: "clear" }).catch(olmadi);
    if (arac === "sec") {
      setCizili(false);
    } else {
      kabuk.isaretle({ do: "draw", tool: arac }).catch(olmadi);
    }
  };
  const yanitla = (izin: boolean) => {
    if (sorulan) {
      setSorulan(null);
      kabuk.yanitla(sorulan.site, izin, yer()).then(yeniden, olmadi);
    }
  };
  const gonder = async () => {
    if (!sayfa || !(secilen || cizili)) {
      return;
    }
    setGonderiliyor(true);
    setSorun(null);
    try {
      const goruntu = cizili ? await kabuk.goruntu() : null;
      if (cizili && goruntu === null) {
        setSorun(m.goruntuYok);
        return;
      }
      const mesaj = secilen
        ? ogeliMesaj(istek, secilen, sayfa.adres, cizili)
        : ciziliMesaj(istek, sayfa.adres);
      await onMesaj(mesaj, goruntu);
      setIstek("");
      tasarimaGec(false);
    } catch {
      setSorun(m.gonderilemedi);
    } finally {
      setGonderiliyor(false);
    }
  };

  const ilkGidis = useRef(git);
  useEffect(() => {
    if (ilkAdres) {
      ilkGidis.current(ilkAdres);
    }
  }, [ilkAdres]);
  useEffect(
    () => () => {
      // The panel is gone; nobody is left to tell.
      kabuk.kapat().catch(() => {});
    },
    [kabuk],
  );

  return (
    <>
      <Onizleme
        adres={adres}
        onAdres={setAdres}
        onGit={() => git(adres)}
        sayfa={sayfa && (sayfa.yerel ? "yerel" : "dis")}
        sorun={sorun}
        tasarim={tasarim}
        onTasarim={tasarimaGec}
        arac={arac}
        onArac={aracSec}
        cizili={cizili}
        onGeriAl={() => kabuk.isaretle({ do: "undo" }).catch(olmadi)}
        onTemizle={temizle}
        secilen={secilen}
        istek={istek}
        onIstek={setIstek}
        ajan={ajan}
        gonderiliyor={gonderiliyor}
        onGonder={() => void gonder()}
        onYenile={() => kabuk.yenile().catch(olmadi)}
        onKapat={onKapat}
        alan={alan}
      />
      {sorulan && (
        <DisAdres
          nereden={sayfa?.adres ?? null}
          nereye={sorulan.adres}
          kapali={disKapali}
          onYanit={yanitla}
        />
      )}
    </>
  );
}

interface DisAdresProps {
  /** The page that leads there; `null` when the user typed it. */
  nereden: string | null;
  nereye: string;
  /** The policy file allows none. */
  kapali?: boolean;
  onYanit: (izin: boolean) => void;
}

/** Asked before the preview leaves this computer (v5b.py `onizleme`, second state). */
export function DisAdres({ nereden, nereye, kapali = false, onYanit }: DisAdresProps) {
  const m = useOnizlemeMetinleri();
  return (
    <McpPencere
      simge="globe"
      baslik={m.disBaslik}
      onKapat={() => onYanit(false)}
      kapatmaAdi={m.vazgec}
      dugmeler={
        !kapali && (
          <button type="button" className="btn2 pri" onClick={() => onYanit(true)}>
            {m.ac}
          </button>
        )
      }
    >
      <p className="mcp-p">{m.disAciklama}</p>
      <div className="onz-yol">
        {nereden && (
          <>
            <span className="mono faint">{nereden}</span>
            <Simge ad="arrow" boyut={14} />
          </>
        )}
        <span className="mono">{nereye}</span>
      </div>
      <Risk>{kapali ? m.politikaKapali : m.disUyari}</Risk>
    </McpPencere>
  );
}
