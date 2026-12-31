import { useContext } from "react";
import { useAdaSorMetinleri } from "../adaSor/metinler";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { type Dil, DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import type { SesParcasi } from "./kabuk";
import { ceviriler, type SesliMetinleri, useSesliMetinleri } from "./metinler";
import { SesliBaglami, type SesliSecimi } from "./SesliSaglayici";
import { CEVAP_YOLLARI, MIKROFON_TUSLARI, SESLER, SESLI_DILLER } from "./sesliAyari";

const MEGABAYT = 1_000_000;

/** A language by its name in the one the page is in. */
function dilAdi(hangi: Dil, sayfa: Dil): string {
  const ad = new Intl.DisplayNames(sayfa, { type: "language" }).of(hangi) ?? hangi;
  return ad.charAt(0).toLocaleUpperCase(sayfa) + ad.slice(1);
}

/** Speaking with Phoenix, on the island's settings page; nothing where it cannot be done. */
export function SesliAyarlari({ adaAcik }: { adaAcik: boolean }) {
  const { ayar: m } = useSesliMetinleri();
  // The keys for the microphone are like those to ask with, and may be taken as those may.
  const { ayar: tusMetni } = useAdaSorMetinleri();
  const sesli = useContext(SesliBaglami);
  const dil = useContext(DilBaglami);
  if (!sesli) {
    return null;
  }
  const { ayar, onDegistir, dosyalar, inen, indirmeSorunu } = sesli;
  const boyut = (parca: SesParcasi) =>
    new Intl.NumberFormat(dil, { style: "unit", unit: "megabyte" }).format(
      Math.round((dosyalar?.[parca]?.bytes ?? 0) / MEGABAYT),
    );
  const eksik = (parca: SesParcasi) => dosyalar?.[parca]?.is_there === false;
  /** What the row says about its files; `null` when they are there. */
  const dosyaYazisi = (parca: SesParcasi, yok: (boyut: string) => string) => {
    if (!eksik(parca)) {
      return null;
    }
    if (inen?.parca === parca) {
      const toplam = dosyalar?.[parca]?.bytes ?? 1;
      return m.iniyor(Math.min(99, Math.floor((inen.bayt / toplam) * 100)));
    }
    return indirmeSorunu?.parca === parca ? m.indirilemedi[indirmeSorunu.neden] : yok(boyut(parca));
  };
  const indirme = (parca: SesParcasi) =>
    eksik(parca) &&
    (inen?.parca === parca ? (
      <IkincilDugme onClick={sesli.onDurdur}>{m.durdur}</IkincilDugme>
    ) : (
      <IkincilDugme devreDisi={inen !== null} onClick={() => sesli.onIndir(parca)}>
        {m.indir}
      </IkincilDugme>
    ));
  return (
    <Grup baslik={m.grup}>
      <Satir
        ad={m.dinle}
        aciklama={
          adaAcik
            ? ayar.acik
              ? (dosyaYazisi("hearing", m.dinlemeDosyasi) ??
                (ayar.mikrofonKapali ? m.mikrofonSimdiKapali : kulakYazisi(m, sesli.kulak)))
              : m.dinleAciklama
            : m.adaKapali
        }
      >
        {ayar.acik && adaAcik && indirme("hearing")}
        <Anahtar acik={ayar.acik} etiket={m.dinle} onDegistir={(acik) => onDegistir({ acik })} />
      </Satir>
      {ayar.acik && (
        <>
          {adaAcik && !eksik("hearing") && eksik("on_card") && (
            <Satir ad={m.kart} aciklama={dosyaYazisi("on_card", m.kartDosyasi)}>
              {indirme("on_card")}
            </Satir>
          )}
          <Satir ad={m.mikrofon} aciklama={m.mikrofonAciklama}>
            <Anahtar
              acik={!ayar.mikrofonKapali}
              etiket={m.mikrofon}
              onDegistir={(acik) => onDegistir({ mikrofonKapali: !acik })}
            />
          </Satir>
          <Satir
            ad={m.mikrofonTusu}
            aciklama={
              sesli.tusDurumu === "taken"
                ? tusMetni.baskasinda
                : sesli.tusDurumu === "unsupported"
                  ? tusMetni.yok
                  : m.mikrofonTusuAciklama
            }
          >
            <AcilirSecim
              etiket={m.mikrofonTusu}
              secenekler={MIKROFON_TUSLARI.map((deger) => ({
                deger,
                ad: deger === "kapali" ? tusMetni.tuslar.kapali : m.mikrofonTuslari[deger],
              }))}
              secili={ayar.mikrofonTusu}
              onSec={(mikrofonTusu) => onDegistir({ mikrofonTusu })}
            />
          </Satir>
          <Satir ad={m.dil} aciklama={m.dilAciklama}>
            <AcilirSecim
              etiket={m.dil}
              secenekler={SESLI_DILLER.map((deger) => ({ deger, ad: dilAdi(deger, dil) }))}
              secili={ayar.dil}
              onSec={(yeni) => onDegistir({ dil: yeni })}
            />
          </Satir>
          <Satir ad={m.cevap} aciklama={m.cevapAciklama}>
            <Secim
              etiket={m.cevap}
              secenekler={CEVAP_YOLLARI.map((deger) => ({ deger, ad: m.yollar[deger] }))}
              secili={ayar.cevap}
              onSec={(cevap) => onDegistir({ cevap })}
            />
          </Satir>
          <Satir ad={m.sormadan} aciklama={m.sormadanAciklama}>
            <Anahtar
              acik={ayar.sormadan}
              etiket={m.sormadan}
              onDegistir={(sormadan) => onDegistir({ sormadan })}
            />
          </Satir>
          {ayar.cevap === "sesli" &&
            ayar.dil === "zh" &&
            !eksik("speaking") &&
            eksik("chinese") && (
              <Satir ad={m.cinceSes} aciklama={dosyaYazisi("chinese", m.cinceDosyasi)}>
                {indirme("chinese")}
              </Satir>
            )}
          {ayar.cevap === "sesli" ? (
            <Satir ad={m.ses} aciklama={dosyaYazisi("speaking", m.sesDosyasi) ?? m.sesAciklama}>
              {indirme("speaking") || (
                <IkincilDugme onClick={() => sesli.onDene(ceviriler[ayar.dil].ayar.ornek)}>
                  {m.dene}
                </IkincilDugme>
              )}
              <Secim
                etiket={m.ses}
                secenekler={SESLER.map((deger) => ({ deger, ad: m.sesler[deger] }))}
                secili={ayar.ses}
                onSec={(ses) => onDegistir({ ses })}
              />
            </Satir>
          ) : (
            <Satir ad={m.yer} aciklama={m.yerAciklama}>
              <IkincilDugme onClick={sesli.onOrtala}>{m.ortala}</IkincilDugme>
            </Satir>
          )}
        </>
      )}
    </Grup>
  );
}

function kulakYazisi(
  m: SesliMetinleri["ayar"],
  { durum, hazir, neden }: SesliSecimi["kulak"],
): string {
  if (durum === "unsupported") {
    return m.sagir.unsupported;
  }
  return neden ? m.sagir[neden] : hazir ? m.dinliyor : m.hazirlaniyor;
}
