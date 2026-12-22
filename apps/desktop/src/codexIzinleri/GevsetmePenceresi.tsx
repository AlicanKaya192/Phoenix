import { useEffect, useId, useRef, useState } from "react";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { CodexAccess } from "../protokol/uretilen/CodexAccess";
import { type Gevseme, VARSAYILAN } from "./erisim";
import { useCodexIzinMetinleri } from "./metinler";
import type { CodexIzinMetinleri } from "./metinler/tr";

interface GevsetmePenceresiProps {
  gevseme: Gevseme;
  /** What holds until the user agrees. */
  erisim: CodexAccess;
  onDegistir: (birDahaGosterme: boolean) => void;
  onKapat: () => void;
}

/** The setting that changes, from what to what, and what stays as it is. */
function degisim(m: CodexIzinMetinleri, gevseme: Gevseme, erisim: CodexAccess) {
  if (gevseme === "everywhere") {
    return {
      ayar: m.nereyeYazabilsin,
      eski: m.yazma[erisim.write_scope].ad,
      yeni: m.yazma.everywhere.ad,
      kalanlar: [m.sormaZamaniDegismez, m.geriDonebilirsin(m.yazma[VARSAYILAN.write_scope].ad)],
    };
  }
  const geriDonus = m.geriDonebilirsin(m.onay[VARSAYILAN.approval].ad);
  return {
    ayar: m.neZamanSorsun,
    eski: m.onay[erisim.approval].ad,
    yeni: m.onay[gevseme].ad,
    kalanlar:
      gevseme === "never"
        ? [m.yazmaYeriDegismez, m.komutlarGorunur, geriDonus]
        : [m.sorulanOnaydanGecer, m.yazmaYeriDegismez, geriDonus],
  };
}

/**
 * Says what a looser setting gives up before it is taken. Only the mildest
 * loosening can be told not to warn again; the others ask every time.
 */
export function GevsetmePenceresi({
  gevseme,
  erisim,
  onDegistir,
  onKapat,
}: GevsetmePenceresiProps) {
  const m = useCodexIzinMetinleri();
  const baslik = useId();
  const iptal = useRef<HTMLButtonElement>(null);
  const [birDahaGosterme, setBirDahaGosterme] = useState(false);
  useEffect(() => iptal.current?.focus(), []);
  const { ayar, eski, yeni, kalanlar } = degisim(m, gevseme, erisim);
  const metin = m.gevsetme[gevseme];

  return (
    <div className="x4a-dim">
      <div
        className="cxi-pencere"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslik}
        onKeyDown={(olay) => {
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="cxi-pbas">
          <Simge ad="shield" boyut={16} />
          <h2 id={baslik}>{metin.baslik}</h2>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        <div className="cxi-govde">
          <div className="cxi-degisim">
            <span>{ayar}</span>
            <span className="pill">{eski}</span>
            <Simge ad="arrow" boyut={14} />
            <span className="pill cxi-yeni">{yeni}</span>
          </div>
          <p className="cxi-ne">{metin.ne}</p>
          <div className="cxi-risk">
            <Simge ad="alert" boyut={16} />
            <span>{metin.risk}</span>
          </div>
          <div className="cxi-kalan">
            <span>{m.degismeyenler}</span>
            <ul>
              {kalanlar.map((kalan) => (
                <li key={kalan}>
                  <Simge ad="check" boyut={14} kalinlik={2} />
                  {kalan}
                </li>
              ))}
            </ul>
          </div>
          {gevseme === "when_needed" && (
            <label className="cxi-onay">
              <input
                type="checkbox"
                className="x4a-cb-girdi"
                aria-label={m.birDahaGosterme}
                checked={birDahaGosterme}
                onChange={(olay) => setBirDahaGosterme(olay.target.checked)}
              />
              <span className={birDahaGosterme ? "x4a-cb on" : "x4a-cb"}>
                {birDahaGosterme && <Simge ad="check" boyut={12} kalinlik={3} />}
              </span>
              <span>
                <b>{m.birDahaGosterme}</b>
                <span>{m.birDahaGostermeAciklama}</span>
              </span>
            </label>
          )}
        </div>
        <div className="cxi-dugmeler">
          <span className="sp" />
          <button ref={iptal} type="button" className="btn2" onClick={onKapat}>
            {m.iptal}
          </button>
          <button
            type="button"
            className="btn2 cxi-yinede"
            onClick={() => onDegistir(birDahaGosterme)}
          >
            {m.yineDeDegistir}
          </button>
        </div>
      </div>
    </div>
  );
}
