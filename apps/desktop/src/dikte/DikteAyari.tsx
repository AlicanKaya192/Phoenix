import { useContext, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { dilSecenekleri } from "../ayarlar/DilSecici";
import { Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { SesliBaglami } from "../sesli/SesliSaglayici";
import { dikteDiliniKaydet, kayitliDikteDili } from "./dikteDili";
import { useDikteMetinleri } from "./metinler";

/** Which language is spoken to the composer's microphone; nothing where there is none. */
export function DikteAyari() {
  const m = useDikteMetinleri();
  const sesli = useContext(SesliBaglami);
  const arayuzDili = useContext(DilBaglami);
  const [secilen, sec] = useState(() => kayitliDikteDili(arayuzDili));
  if (!sesli) {
    return null;
  }
  return (
    <Satir ad={m.dil} aciklama={m.dilAciklama}>
      <AcilirSecim
        etiket={m.dil}
        secenekler={dilSecenekleri(arayuzDili)}
        secili={secilen}
        onSec={(dil) => {
          dikteDiliniKaydet(dil);
          sec(dil);
        }}
      />
    </Satir>
  );
}
