import { useCallback, useEffect, useRef, useState } from "react";
import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { neden } from "../ayarlar/neden";
import { BeceriOnerisiAyari, type OneriAyari } from "../beceriOnerisi/BeceriOnerisiAyari";
import { type CikisYeri, useCikis } from "../ortak/cikis";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { LibraryEntry } from "../protokol/uretilen/LibraryEntry";
import type { LibraryKind } from "../protokol/uretilen/LibraryKind";
import type { LibraryListing } from "../protokol/uretilen/LibraryListing";
import { BeceriDuzenleyici, type BeceriFarki } from "./BeceriDuzenleyici";
import { BecerilerSayfasi } from "./BecerilerSayfasi";
import { useBeceriMetinleri } from "./metinler";
import { PhoenixBecerileri } from "./PhoenixBecerileri";
import { usePhoenixBeceriMetinleri } from "./phoenixMetinleri";

type Cekirdek = Pick<Istemci, "istek">;

interface CanliBecerilerProps {
  cekirdek: Cekirdek;
  /** Where the window finds the way out while a file is being changed. */
  cikis?: CikisYeri;
  /** Opens a page on the network in the user's browser. */
  onSayfaAc: (adres: string) => void;
  /** Whether agents may suggest skills; absent while the core has not said. */
  oneri?: OneriAyari | null;
  simdi?: () => Date;
}

interface Hata {
  baslik: string;
  neden: string;
}

/** A file as it was opened, or last saved. */
interface AcikDosya {
  dosya: LibraryEntry;
  metin: string;
  surum: string;
  saltOkunur: boolean;
}

/**
 * The commands and skills with the core behind them. The folders are looked at
 * when the page opens and when the user asks for it again, at no other time.
 */
export function CanliBeceriler({
  cekirdek,
  cikis,
  onSayfaAc,
  oneri,
  simdi = () => new Date(),
}: CanliBecerilerProps) {
  const m = useBeceriMetinleri();
  const [liste, setListe] = useState<LibraryListing | null>(null);
  const [secilenTur, setSecilenTur] = useState<LibraryKind | null>(null);
  const [aranan, setAranan] = useState("");
  const [acik, setAcik] = useState<AcikDosya | null>(null);
  const [bekliyor, setBekliyor] = useState(true);
  const [hata, setHata] = useState<Hata | null>(null);

  const tara = useCallback(async () => {
    setBekliyor(true);
    try {
      const cevap = await cekirdek.istek({ method: "list_library" });
      if (cevap.type === "library") {
        setListe(cevap.listing);
        setHata(null);
      }
    } catch (sorun) {
      setHata({ baslik: m.taranamadi, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  }, [cekirdek, m.taranamadi]);

  // Once for each time the page opens, whatever changes while it is open.
  const bakildi = useRef(false);
  useEffect(() => {
    if (!bakildi.current) {
      bakildi.current = true;
      void tara();
    }
  }, [tara]);

  const ac = async (dosya: LibraryEntry) => {
    setBekliyor(true);
    try {
      const cevap = await cekirdek.istek({
        method: "open_library_file",
        params: { id: dosya.id },
      });
      if (cevap.type !== "library_file") {
        return;
      }
      const { opening } = cevap;
      if (opening.outcome === "closed") {
        setHata({ baslik: `${m.acilamadi}: ${dosya.name}`, neden: m.sorun[opening.problem] });
        return;
      }
      setHata(null);
      setAcik({
        dosya,
        metin: opening.text,
        surum: opening.version,
        saltOkunur: opening.read_only,
      });
    } catch (sorun) {
      setHata({ baslik: `${m.acilamadi}: ${dosya.name}`, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };

  const hataKarti = hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />;
  if (acik) {
    return (
      <Duzenleme
        key={acik.dosya.id}
        cekirdek={cekirdek}
        acilan={acik}
        cikis={cikis}
        onKapat={(degisti) => {
          setAcik(null);
          if (degisti) {
            void tara();
          }
        }}
      />
    );
  }
  if (!liste) {
    return (
      <>
        {hataKarti}
        {bekliyor ? (
          <p className="help" role="status">
            {m.bakiliyor}
          </p>
        ) : (
          <div>
            <button type="button" className="btn2" onClick={() => void tara()}>
              {m.yenidenTara}
            </button>
          </div>
        )}
      </>
    );
  }
  const programlarin = liste.entries.filter((dosya) => !dosya.own);
  const beceriVar = programlarin.some((dosya) => dosya.kind === "skill");
  const ilkTur = beceriVar || programlarin.length === 0 ? "skill" : "command";
  return (
    <BecerilerSayfasi
      liste={liste}
      tur={secilenTur ?? ilkTur}
      onTur={setSecilenTur}
      arama={{ metin: aranan, onMetin: setAranan }}
      onAc={(dosya) => void ac(dosya)}
      onYenidenTara={() => void tara()}
      bekliyor={bekliyor}
      hata={hataKarti}
      phoenix={
        <>
          <PhoenixBecerileri
            cekirdek={cekirdek}
            liste={liste}
            onAc={(dosya) => void ac(dosya)}
            onDegisti={tara}
            onSayfaAc={onSayfaAc}
            bekliyor={bekliyor}
          />
          {oneri && <BeceriOnerisiAyari {...oneri} />}
        </>
      }
      simdi={simdi()}
    />
  );
}

interface DuzenlemeProps {
  cekirdek: Cekirdek;
  acilan: AcikDosya;
  cikis?: CikisYeri;
  /** Says whether the list is out of date. */
  onKapat: (degisti: boolean) => void;
}

/** What the user wrote stays here until it is saved or let go of, whatever the core answers. */
function Duzenleme({ cekirdek, acilan, cikis, onKapat }: DuzenlemeProps) {
  const m = useBeceriMetinleri();
  const pm = usePhoenixBeceriMetinleri();
  const { dosya, saltOkunur } = acilan;
  const [kayitli, setKayitli] = useState({ metin: acilan.metin, surum: acilan.surum });
  const [metin, setMetin] = useState(acilan.metin);
  const [fark, setFark] = useState<BeceriFarki | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const [phoenixte, setPhoenixte] = useState(false);
  const [hata, setHata] = useState<Hata | null>(null);
  /** The file is no longer the one the text was made from. */
  const [eskidi, setEskidi] = useState(false);
  const [eskiHali, setEskiHali] = useState<string | null>(null);
  // What was asked for while there were changes to lose; it waits for the user's answer.
  const [bekleyen, setBekleyen] = useState<(() => void) | null>(null);
  const degisti = metin !== kayitli.metin;
  const koru = (is: () => void) => (degisti ? setBekleyen(() => is) : is());
  useCikis(cikis, koru);

  const dene = async (baslik: string, is: () => Promise<void>) => {
    setBekliyor(true);
    setHata(null);
    try {
      await is();
    } catch (sorun) {
      setHata({ baslik, neden: neden(sorun) });
    } finally {
      setBekliyor(false);
    }
  };

  const farkiAl = async (surum: string) => {
    const cevap = await cekirdek.istek({
      method: "preview_library_file",
      params: { id: dosya.id, text: metin, version: surum },
    });
    if (cevap.type !== "library_preview") {
      return;
    }
    const { preview } = cevap;
    setEskidi(preview.outcome === "changed");
    setFark(preview.outcome === "ready" ? preview : null);
    if (preview.outcome === "refused") {
      setHata({ baslik: m.farkAlinamadi, neden: m.sorun[preview.problem] });
    }
  };

  /** Takes what is on the disk now for the old text; the user's own stays. */
  const yenisiyleKarsilastir = () =>
    dene(m.farkAlinamadi, async () => {
      const cevap = await cekirdek.istek({
        method: "open_library_file",
        params: { id: dosya.id },
      });
      if (cevap.type !== "library_file") {
        return;
      }
      const { opening } = cevap;
      if (opening.outcome === "closed") {
        setHata({ baslik: m.farkAlinamadi, neden: m.sorun[opening.problem] });
        return;
      }
      setKayitli({ metin: opening.text, surum: opening.version });
      setEskidi(false);
      if (opening.text !== metin) {
        await farkiAl(opening.version);
      }
    });

  const phoenixeEkle = () =>
    dene(pm.degismedi, async () => {
      const cevap = await cekirdek.istek({
        method: "change_skills",
        params: { change: { what: "copy", id: dosya.id } },
      });
      if (cevap.type === "skills_changed") {
        const { changed } = cevap;
        setPhoenixte(changed.outcome === "done");
        if (changed.outcome === "refused") {
          setHata({ baslik: pm.degismedi, neden: pm.sorun[changed.problem] });
        }
      }
    });

  const kaydet = (onaylanan: BeceriFarki) =>
    dene(m.kaydedilemedi, async () => {
      const cevap = await cekirdek.istek({
        method: "save_library_file",
        params: {
          id: dosya.id,
          text: metin,
          version: kayitli.surum,
          fingerprint: onaylanan.fingerprint,
        },
      });
      if (cevap.type !== "library_save") {
        return;
      }
      const { save } = cevap;
      setFark(null);
      if (save.outcome === "saved") {
        setKayitli({ metin, surum: save.version });
        setEskiHali(save.kept_at);
      } else if (save.outcome === "changed") {
        setEskidi(true);
      } else {
        const sebep = save.outcome === "refused" ? m.sorun[save.problem] : m.degistiNeden;
        setHata({ baslik: m.kaydedilemedi, neden: sebep });
      }
    });

  return (
    <BeceriDuzenleyici
      ad={dosya.name}
      yol={dosya.path}
      metin={metin}
      onMetin={(yeni) => {
        setMetin(yeni);
        // The difference belongs to the text it was made of.
        setFark(null);
        setEskiHali(null);
        setBekleyen(null);
      }}
      saltOkunur={saltOkunur}
      fark={fark}
      degisti={degisti}
      onFark={() => void dene(m.farkAlinamadi, () => farkiAl(kayitli.surum))}
      onKaydet={() => fark && void kaydet(fark)}
      onIptal={() => koru(() => onKapat(phoenixte || (dosya.own && eskiHali !== null)))}
      birakmaSorusu={bekleyen && { onBirak: bekleyen, onDon: () => setBekleyen(null) }}
      bekliyor={bekliyor}
      haber={
        <>
          {hata && <KayitHatasi baslik={hata.baslik} neden={hata.neden} />}
          {dosya.kind === "skill" && !dosya.own && (
            <div className="note2 bcr-haber">
              <Simge ad="info" boyut={14} />
              <span>{pm.yalnizProgram}</span>
              <span className="sp" />
              {phoenixte ? (
                <span className="pbc-eklendi" role="status">
                  <Simge ad="check" boyut={14} />
                  {pm.eklendi}
                </span>
              ) : (
                <button
                  type="button"
                  className="btn2 bcr-kucuk"
                  disabled={bekliyor || degisti}
                  onClick={() => void phoenixeEkle()}
                >
                  {pm.phoenixeEkle}
                </button>
              )}
            </div>
          )}
          {eskidi && (
            <div className="note2 ay-hata bcr-haber" role="alert">
              <Simge ad="alert" boyut={14} />
              <span className="pcol">
                <b>{m.degisti}</b>
                <span>{m.degistiNeden}</span>
              </span>
              <span className="sp" />
              <button
                type="button"
                className="btn2 bcr-kucuk"
                disabled={bekliyor}
                onClick={() => void yenisiyleKarsilastir()}
              >
                {m.yeniHaliyleKarsilastir}
              </button>
            </div>
          )}
          {eskiHali !== null && (
            <div className="note2 bcr-haber" role="status">
              <Simge ad="check" boyut={14} />
              <span>
                {m.kaydedildi} <span className="mono">{eskiHali}</span>
              </span>
            </div>
          )}
        </>
      }
    />
  );
}
