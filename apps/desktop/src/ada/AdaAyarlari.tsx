import { useContext } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { GorunumBaglami } from "../gorunum/GorunumSaglayici";
import { Ada } from "./Ada";
import { AdaBaglami } from "./AdaSaglayici";
import { ADA_EKRANLARI, ADA_ZAMANLARI, type AdaAyari, KARAKTER_HALLERI } from "./adaAyari";
import type { AdaIcerigi } from "./adaIcerigi";
import { useAdaMetinleri } from "./metinler";

const ORNEK = {
  tur: "calisiyor",
  oturum: "",
  kim: { ajan: "claude", ad: null },
  hedef: "pytest -q",
  programlar: [],
  baslik: "",
  calisan: 1,
} satisfies AdaIcerigi;

const hicbirSey = () => {};

/** The settings with a plain switch. */
type AcikKapali = {
  [Ad in keyof AdaAyari]: AdaAyari[Ad] extends boolean ? Ad : never;
}[keyof AdaAyari];

/** The page's small desktop, with the island at work on it. */
export function AdaMasasi({ karakter }: Pick<AdaAyari, "karakter">) {
  return (
    <div className="ada-masa" aria-hidden="true">
      <div className="ada-alan">
        <Ada
          icerik={ORNEK}
          onayVerilebilir={false}
          karakter={karakter}
          simdiMs={0}
          onSohbet={hicbirSey}
          onYanit={hicbirSey}
        />
      </div>
    </div>
  );
}

/** The island's settings page (v3b.py `island_page`); nothing where there is no island. */
export function AdaAyarlari() {
  const { ayar: m } = useAdaMetinleri();
  const ayarMetni = useAyarMetinleri();
  const ada = useContext(AdaBaglami);
  const gorunum = useContext(GorunumBaglami);
  if (!ada) {
    return null;
  }
  const { ayar, onDegistir } = ada;
  const anahtar = (alan: AcikKapali, ad: string, aciklama: string) => (
    <Satir ad={ad} aciklama={aciklama}>
      <Anahtar acik={ayar[alan]} etiket={ad} onDegistir={(acik) => onDegistir({ [alan]: acik })} />
    </Satir>
  );
  return (
    <>
      <AdaMasasi karakter={ayar.karakter} />
      <Grup baslik={m.grup}>
        {anahtar("goster", m.goster, m.gosterAciklama)}
        <Satir ad={m.neZaman}>
          <Secim
            etiket={m.neZaman}
            secenekler={ADA_ZAMANLARI.map((deger) => ({ deger, ad: m.zamanlar[deger] }))}
            secili={ayar.neZaman}
            onSec={(neZaman) => onDegistir({ neZaman })}
          />
        </Satir>
        <Satir ad={m.ekran}>
          <AcilirSecim
            etiket={m.ekran}
            secenekler={ADA_EKRANLARI.map((deger) => ({ deger, ad: m.ekranlar[deger] }))}
            secili={ayar.ekran}
            onSec={(ekran) => onDegistir({ ekran })}
          />
        </Satir>
        {anahtar("uzerineGelinceAc", m.uzerineGelince, m.uzerineGelinceAciklama)}
        {anahtar("onay", m.onay, m.onayAciklama)}
        {anahtar("paylasimdaGizle", m.paylasim, m.paylasimAciklama)}
        {anahtar("komut", m.komut, m.komutAciklama)}
        {anahtar("tamEkrandaGizle", m.tamEkran, m.tamEkranAciklama)}
      </Grup>
      <Grup baslik={m.karakterGrubu}>
        <Satir ad={m.karakter} aciklama={m.karakterAciklama}>
          <Secim
            etiket={m.karakter}
            secenekler={KARAKTER_HALLERI.map((deger) => ({ deger, ad: m.karakterler[deger] }))}
            secili={ayar.karakter}
            onSec={(karakter) => onDegistir({ karakter })}
          />
        </Satir>
        {gorunum && (
          <Satir ad={ayarMetni.hareketiAzalt} aciklama={ayarMetni.sistemAyarinaUyar}>
            <Anahtar
              acik={gorunum.azHareket}
              etiket={ayarMetni.hareketiAzalt}
              onDegistir={gorunum.onAzHareket}
            />
          </Satir>
        )}
      </Grup>
    </>
  );
}
