import { ORNEK_CEKIRDEK } from "../../sorulanModel/ornekModeller";
import * as dosyalar from "../dosyalar/ornekDosyalar";
import { KontrolOdasi } from "../KontrolOdasi";
import * as oda from "../ornekVeri";
import * as ornek from "./ornekPano";
import { PanoSekmesi } from "./PanoSekmesi";

const hicbirSey = () => {};

/** The design's two frames of the board: the panel of a card, and a card about to be deleted. */
export function PanoTasarimi({ silme = false }: { silme?: boolean }) {
  return (
    <KontrolOdasi
      ilkSekme="pano"
      ekip={oda.EKIP}
      dosyalar={dosyalar.KART_DOSYALARI}
      olcumler={oda.OLCUMLER}
      kullanim={null}
      pano={
        <PanoSekmesi
          cekirdek={ORNEK_CEKIRDEK}
          proje={ornek.PANO_PROJESI}
          klasor={ornek.PANO_KLASORU}
          kartlar={ornek.PANO_KARTLARI}
          oturumu={ornek.ornekOturum}
          ajanlar={ornek.PANO_AJANLARI}
          iste={ornek.ornekCevap}
          onBaslatildi={hicbirSey}
          onAjanlariOku={hicbirSey}
          ilk={
            silme
              ? { secili: ornek.SILINEN_KART, silinen: ornek.SILINEN_KART }
              : { secili: ornek.SECILI_KART, baslatilan: ornek.SECILI_KART }
          }
        />
      }
      proje={null}
      ajanlar={oda.AJANLAR}
      mesajlar={oda.MESAJLAR}
      etkinlikler={oda.ETKINLIKLER}
      sinir={oda.SINIR}
      durduruldu={false}
      onHepsiniDurdur={hicbirSey}
      onSurdur={hicbirSey}
      onKapat={hicbirSey}
    />
  );
}
