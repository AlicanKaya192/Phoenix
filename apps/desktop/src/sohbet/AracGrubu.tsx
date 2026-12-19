import { useState } from "react";
import type { AracGrubu as AracGrubuVerisi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { aracHedefi, aracSimgesi } from "./arac";
import { useSohbetMetinleri } from "./metinler";

/** A closed group shows only its latest calls, as the design does. */
const KAPALIYKEN_GORUNEN = 2;
const SANIYE_MS = 1_000;

export function AracGrubu({ grup }: { grup: AracGrubuVerisi }) {
  const m = useSohbetMetinleri();
  const [acik, setAcik] = useState(false);
  const gizli = acik ? 0 : Math.max(0, grup.araclar.length - KAPALIYKEN_GORUNEN);

  return (
    <div className="tools">
      <button type="button" className="thead" aria-expanded={acik} onClick={() => setAcik(!acik)}>
        <Simge ad={acik ? "chev" : "chevr"} boyut={14} />
        <span>{m.aracKullandi(grup.araclar.length)}</span>
        {gizli > 0 && <span className="faint">{m.gizli(gizli)}</span>}
        {grup.sureMs !== null && (
          <span className="faint">{m.sure(Math.round(grup.sureMs / SANIYE_MS))}</span>
        )}
      </button>
      {grup.araclar.slice(gizli).map((arac) => (
        <div className="tline" key={arac.kimlik}>
          <Simge ad={aracSimgesi(arac.ad)} boyut={14} />
          <span className="mono">{aracHedefi(arac.ad, arac.girdi)}</span>
          {arac.ozet && <span className="faint">{arac.ozet}</span>}
        </div>
      ))}
    </div>
  );
}
