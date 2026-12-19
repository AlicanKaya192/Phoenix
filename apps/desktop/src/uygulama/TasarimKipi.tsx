import { AjanAvatari } from "../ortak/Avatar";
import { Akis } from "../sohbet/Akis";
import { IlkAcilis } from "../sohbet/IlkAcilis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import type { TasarimEkrani } from "./adres";
import { Cerceve } from "./Cerceve";
import { IceAktarma } from "./IceAktarma";
import { KenarCubugu } from "./KenarCubugu";
import * as veri from "./tasarimVerisi";

// The sample screens answer nothing; their controls look live but do nothing.
const hicbirSey = () => {};
const hicbirSeyYapma = async () => {};

function SohbetKenari() {
  return (
    <KenarCubugu
      proje={veri.PROJE}
      gruplar={veri.OTURUM_GRUPLARI}
      seciliKimlik={veri.SECILI_OTURUM}
      ajanOzeti={veri.AJAN_OZETI}
      kullaniciOzeti={veri.KULLANICI_OZETI}
      telefonBagli
    />
  );
}

function SohbetYazmaKutusu({ ipucu }: { ipucu: string }) {
  return (
    <YazmaKutusu
      metin=""
      onMetin={hicbirSey}
      onGonder={hicbirSey}
      ipucu={ipucu}
      baglam={veri.BAGLAM}
      model={veri.MODEL}
      cip={
        <span className="chip">
          <AjanAvatari tur="codex" boyut={16} halka="var(--surface)" />
          {veri.CIP}
        </span>
      }
    />
  );
}

/** Draws a screen with the design's sample data, without connecting to the core. */
export function TasarimKipi({ ekran }: { ekran: TasarimEkrani }) {
  const m = useSohbetMetinleri();
  const ust = <UstSerit baslik={veri.BASLIK} dal={veri.DAL} ajanlar={["claude", "codex"]} />;

  switch (ekran) {
    case "sohbet":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis ogeler={veri.SOHBET} izinYanitla={hicbirSeyYapma} />
          </SohbetEkrani>
        </Cerceve>
      );
    case "ilk-acilis":
      return (
        <Cerceve
          kenar={
            <KenarCubugu
              proje={null}
              gruplar={[]}
              seciliKimlik={null}
              ajanOzeti={veri.ILK_ACILIS_AJAN_OZETI}
              kullaniciOzeti={veri.ILK_ACILIS_KULLANICI_OZETI}
              telefonBagli={false}
            />
          }
        >
          <SohbetEkrani
            ust={<UstSerit baslik={m.yeniOturum} dal={null} ajanlar={[]} />}
            yazmaKutusu={
              <YazmaKutusu
                metin=""
                onMetin={hicbirSey}
                onGonder={hicbirSey}
                ipucu={m.ipucu(m.projeSecilmedi)}
                baglam={veri.BAGLAM}
                model={veri.MODEL}
                cip={null}
              />
            }
          >
            <IlkAcilis
              ajanlar={veri.ILK_ACILIS_AJANLARI.map((ajan) => ({
                ...ajan,
                terminalDugmesi: ajan.ad === veri.GIRIS_BEKLEYEN ? m.terminaliAc : null,
              }))}
              onKlasorSec={hicbirSey}
            />
          </SohbetEkrani>
        </Cerceve>
      );
    case "ice-aktarma":
      return (
        <>
          <TasarimKipi ekran="sohbet" />
          <IceAktarma
            girdiler={veri.ICE_AKTARMA}
            simdi={veri.ICE_AKTARMA_SIMDI}
            baslangicSecimi={veri.ICE_AKTARMA_SECILI}
            onEkle={hicbirSey}
            onKapat={hicbirSey}
          />
        </>
      );
    case "ajan-durumlari":
      return (
        <Cerceve kenar={<SohbetKenari />}>
          <SohbetEkrani
            ust={ust}
            yazmaKutusu={<SohbetYazmaKutusu ipucu={m.ipucu(veri.PROJE.ad)} />}
          >
            <Akis
              ogeler={veri.AJAN_DURUMLARI.map((blok) => ({
                ...blok,
                alt: blok.alt ?? m.baslatilamadi,
              }))}
            />
          </SohbetEkrani>
        </Cerceve>
      );
  }
}
