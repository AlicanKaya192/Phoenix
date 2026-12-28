import { useState } from "react";
import { useTarayiciMetinleri } from "../ajanTarayicisi/metinler";
import { Anahtar, Satir } from "../ayarlar/parcalar";
import { webKendiAcilir, webTercihiniKaydet } from "./webIsi";

/** Whether the page an agent works on comes up beside the chat by itself. */
export function WebAyari() {
  const { izle: m } = useTarayiciMetinleri();
  const [acik, setAcik] = useState(() => webKendiAcilir());
  return (
    <Satir ad={m.ayar} aciklama={m.ayarAciklama}>
      <Anahtar
        acik={acik}
        etiket={m.ayar}
        onDegistir={(yeni) => {
          setAcik(yeni);
          webTercihiniKaydet(yeni);
        }}
      />
    </Satir>
  );
}
