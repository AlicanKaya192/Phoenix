import { KART_DOSYALARI } from "../dosyalar/ornekDosyalar";
import { KontrolOdasi } from "../KontrolOdasi";
import * as oda from "../ornekVeri";
import { EkipOdasi } from "./EkipOdasi";
import { KAPALI_ODA, LIDERLI_ODA, LIDERSIZ_ODA, ODA_ANI } from "./ornekOda";

const hicbirSey = () => {};

const ODALAR = { lider: LIDERLI_ODA, secim: LIDERSIZ_ODA, kapali: KAPALI_ODA };

/** The design's two frames of the room, and the room before it is opened. */
export function EkipOdasiTasarimi({ hal }: { hal: keyof typeof ODALAR }) {
  return (
    <KontrolOdasi
      ilkSekme="ekip"
      ilkOda
      ekip={oda.EKIP}
      ekipOdasi={(secici) => (
        <EkipOdasi
          secici={secici}
          proje="Odyssey"
          oda={ODALAR[hal]}
          sor={async () => null}
          simdi={() => ODA_ANI}
          liderSeciliyor={hal === "secim"}
        />
      )}
      dosyalar={KART_DOSYALARI}
      olcumler={oda.OLCUMLER}
      kullanim={null}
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
