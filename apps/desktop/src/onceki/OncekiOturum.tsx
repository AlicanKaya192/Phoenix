import { useContext, useId, useState } from "react";
import { DilBaglami } from "../dil/dil";
import type { OncekiCevap } from "../durum/sohbet";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { PastPassage } from "../protokol/uretilen/PastPassage";
import { useOncekiMetinleri } from "./metinler";
import "./onceki.css";

/** What the core writes in the place of a secret. */
const MASKE = "••••••••";

/** In a chat: what the agent was given of the project's other sessions. */
export function OncekiOturum({ cevap }: { cevap: OncekiCevap }) {
  const m = useOncekiMetinleri();
  return (
    <section className="onc" aria-label={m.sordu}>
      <span className="onc-bas">
        <Simge ad="chat" boyut={14} />
        <b>{m.sordu}</b>
        <span className="mono onc-kes">{cevap.sorgu}</span>
        <span className="faint">{m.saltOkur}</span>
      </span>
      {cevap.parcalar.length === 0 && <span className="help">{m.bulunamadi}</span>}
      {cevap.parcalar.map((parca, sira) => (
        <Parca key={parca.seq} parca={parca} ilkAcik={sira === 0} />
      ))}
    </section>
  );
}

function Parca({ parca, ilkAcik }: { parca: PastPassage; ilkAcik: boolean }) {
  const m = useOncekiMetinleri();
  const gun = new Intl.DateTimeFormat(useContext(DilBaglami), { day: "numeric", month: "long" });
  const [acik, setAcik] = useState(ilkAcik);
  const govde = useId();
  return (
    <div className="onc-parca">
      <button
        type="button"
        className="onc-baslik"
        aria-expanded={acik}
        aria-controls={govde}
        onClick={() => setAcik(!acik)}
      >
        <Simge ad="chevr" boyut={13} />
        <span className="onc-kes">{parca.session_title}</span>
        <span className="faint">
          {[gun.format(new Date(parca.at_ms)), parca.agent && AJAN_ADLARI[parca.agent].ad]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="sp" />
        {parca.masked > 0 && <span className="pill">{m.maskelendi(parca.masked)}</span>}
      </button>
      <div id={govde} className="onc-govde" inert={!acik}>
        <div>
          <p className="onc-metin">
            <span className="onc-veri">{parca.by_user ? `${m.veri} · ${m.sen}` : m.veri}</span>
            <Maskeli metin={parca.text} maske={m.maske} />
          </p>
        </div>
      </div>
    </div>
  );
}

function Maskeli({ metin, maske }: { metin: string; maske: string }) {
  return metin.split(MASKE).map((bolum, sira) => (
    // biome-ignore lint/suspicious/noArrayIndexKey: the parts of a text that does not change
    <span key={sira}>
      {sira > 0 && <span className="mono onc-maske">•••• {maske}</span>}
      {bolum}
    </span>
  ));
}
