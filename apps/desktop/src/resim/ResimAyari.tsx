import { useState } from "react";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { Simge } from "../ortak/Simge";
import { resimAcikMi, resmiAc } from "./goruntuTercihi";
import { useResimMetinleri } from "./metinler";
import "./resim.css";

/** Whether the user can add pictures of windows to a message. */
export function ResimAyari() {
  const m = useResimMetinleri();
  const [acik, setAcik] = useState(() => resimAcikMi());
  return (
    <Grup baslik={m.baslik}>
      <Satir ad={m.ayar} aciklama={m.aciklama}>
        <Anahtar
          etiket={m.ayar}
          acik={acik}
          onDegistir={(yeni) => {
            resmiAc(yeni);
            setAcik(resimAcikMi());
          }}
        />
      </Satir>
      <p className="rsm-uyari" role="note">
        <Simge ad="alert" boyut={14} />
        <span>{m.uyari}</span>
      </p>
    </Grup>
  );
}
