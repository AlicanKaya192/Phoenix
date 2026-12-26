import { PENCERESIZ, PencereBaglami } from "../pencere/usePencere";
import { Akis } from "../sohbet/Akis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { SohbetEkrani } from "../sohbet/SohbetEkrani";
import { UstSerit } from "../sohbet/UstSerit";
import { YazmaKutusu } from "../sohbet/YazmaKutusu";
import { Cerceve } from "../uygulama/Cerceve";
import { KenarCubugu } from "../uygulama/KenarCubugu";
import * as veri from "../uygulama/tasarimVerisi";
import { PencereIsiNotu } from "./SekmeUygulama";
import { type Sekme, SekmeBaglami } from "./sekme";

const hicbirSey = () => {};

const OKUYAN_SEKME: Sekme = { sekmede: true, kararVerir: false, penceredeYapilir: hicbirSey };

/** A tab whose agent waits for the window's answer, after the user went for the settings. */
export function SekmeTasarimi() {
  const { ipucu } = useSohbetMetinleri();
  return (
    <SekmeBaglami value={OKUYAN_SEKME}>
      <PencereBaglami value={PENCERESIZ}>
        <Cerceve
          kenar={
            <KenarCubugu
              proje={veri.PROJE}
              gruplar={veri.OTURUM_GRUPLARI}
              seciliKimlik={veri.SECILI_OTURUM}
              ajanOzeti={veri.AJAN_OZETI}
              telefonBagli={false}
            />
          }
        >
          <SohbetEkrani
            ust={<UstSerit baslik={veri.BASLIK} dal={veri.DAL} ajanlar={["claude"]} />}
            yazmaKutusu={
              <YazmaKutusu
                metin=""
                onMetin={hicbirSey}
                onGonder={hicbirSey}
                ipucu={ipucu(veri.PROJE.ad)}
                baglam={veri.BAGLAM}
                model={veri.MODEL}
                cip={null}
              />
            }
          >
            <Akis ogeler={veri.UYARILAR} />
          </SohbetEkrani>
        </Cerceve>
        <PencereIsiNotu neden="yetki" onKapat={hicbirSey} />
      </PencereBaglami>
    </SekmeBaglami>
  );
}
