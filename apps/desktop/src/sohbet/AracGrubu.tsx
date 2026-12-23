import { useContext, useState } from "react";
import type { AracGrubu as AracGrubuVerisi } from "../durum/sohbet";
import { YaridaRozeti } from "../kopma/KopmaSatirlari";
import { Simge } from "../ortak/Simge";
import { aracHedefi, aracSimgesi, goreliYol, KlasorBaglami } from "./arac";
import { useSohbetMetinleri } from "./metinler";

/** A closed group shows only its latest calls, as the design does. */
const KAPALIYKEN_GORUNEN = 2;
const SANIYE_MS = 1_000;

export function AracGrubu({ grup }: { grup: AracGrubuVerisi }) {
  const m = useSohbetMetinleri();
  const klasor = useContext(KlasorBaglami);
  const [acik, setAcik] = useState(false);
  const gizli = acik ? 0 : Math.max(0, grup.araclar.length - KAPALIYKEN_GORUNEN);

  const gorunen = grup.araclar.slice(gizli);

  return (
    <div className="tools">
      <div className={acik ? "tools-satirlar acik" : "tools-satirlar"}>
        <button type="button" className="thead" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          <Simge ad={acik ? "chev" : "chevr"} boyut={14} />
          <span>{m.aracKullandi(grup.araclar.length)}</span>
          {gizli > 0 && <span className="faint">{m.gizli(gizli)}</span>}
          {grup.sureMs !== null && (
            <span className="faint">{m.sure(Math.round(grup.sureMs / SANIYE_MS))}</span>
          )}
        </button>
        {gorunen.map((arac) => {
          const hedef = aracHedefi(arac.ad, arac.girdi);
          return (
            <div
              className={gorunen.length === 1 ? "tline tools-satir tek" : "tline tools-satir"}
              key={arac.kimlik}
            >
              <Simge ad={aracSimgesi(arac.ad)} boyut={14} />
              <span className="mono tools-hedef" title={hedef}>
                {goreliYol(hedef, klasor)}
              </span>
              {arac.ozet && <span className="tools-ozet">{arac.ozet}</span>}
              {arac.yarida && <YaridaRozeti />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
