import { useEffect, useState } from "react";
import type { Izin } from "../durum/sohbet";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import type { Decision } from "../protokol/uretilen/Decision";
import { aracHedefi, komutMu } from "./arac";
import { useSohbetMetinleri } from "./metinler";

interface IzinKartiProps {
  izin: Izin;
  ajan: AjanTuru;
  /** The waiting card that answers the 1, 2, 3 keys; only one at a time. */
  etkin: boolean;
  /** Absent where the session cannot be answered from, such as a read-only one. */
  onYanit?: (karar: Decision) => Promise<void>;
}

interface Secenek {
  karar: Decision;
  metin: string;
}

function yaziAlanindaMi(hedef: EventTarget | null): boolean {
  return (
    hedef instanceof HTMLElement &&
    (hedef.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(hedef.tagName))
  );
}

/** Whether a dialog or a menu covers the card; the user then means that one. */
function ortuluMu(): boolean {
  return document.querySelector("[role=dialog], [role=menu]") !== null;
}

export function IzinKarti({ izin, ajan, etkin, onYanit }: IzinKartiProps) {
  const m = useSohbetMetinleri();
  const ajanAdi = AJAN_ADLARI[ajan].ad;
  const yikici = izin.risk === "destructive";
  // Codex starts every command from the same shell, so the core never remembers one.
  const yalnizBuKomut = ajan === "codex" && komutMu(izin.arac);
  const secenekler: Secenek[] = [
    { karar: "allow_once", metin: m.birKez },
    // The core names what the answer would cover; without a name the call is asked every time.
    ...(izin.oturumKapsami === null
      ? []
      : [
          {
            karar: "allow_for_session" as const,
            metin: m.oturumdaSorma(izin.oturumKapsami),
          },
        ]),
    { karar: "deny", metin: m.hayir(ajanAdi) },
  ];
  // For a destructive call the refusal is the answer the keyboard starts on.
  const [vurgu, setVurgu] = useState(yikici ? secenekler.length - 1 : 0);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const yanitlanabilir = onYanit !== undefined && izin.karar === null && !gonderiliyor;

  const yanitla = async (karar: Decision) => {
    if (!yanitlanabilir) {
      return;
    }
    setGonderiliyor(true);
    try {
      await onYanit(karar);
    } catch (hata) {
      console.error("phoenix: the permission answer was not accepted", hata);
      setGonderiliyor(false);
    }
  };

  useEffect(() => {
    if (!etkin || !yanitlanabilir) {
      return;
    }
    const tusaBas = (olay: KeyboardEvent) => {
      if (olay.ctrlKey || olay.altKey || olay.metaKey || yaziAlanindaMi(olay.target)) {
        return;
      }
      // A key still held down from the card before must not answer this one.
      if (olay.repeat || ortuluMu()) {
        return;
      }
      const secenek = secenekler[Number(olay.key) - 1];
      if (secenek) {
        olay.preventDefault();
        void yanitla(secenek.karar);
      }
    };
    window.addEventListener("keydown", tusaBas);
    return () => window.removeEventListener("keydown", tusaBas);
  });

  const baslik = komutMu(izin.arac) ? m.komutIstiyor(ajanAdi) : m.aracIstiyor(ajanAdi, izin.arac);
  const secili = izin.karar ? secenekler.findIndex((s) => s.karar === izin.karar) : vurgu;

  return (
    <fieldset className="perm" aria-label={baslik}>
      <div className="phead">
        <Simge ad="shield" boyut={16} renk="var(--accent)" />
        <b>{baslik}</b>
        <span className="sp" />
        {yikici && (
          <span className="x4a-flag">
            <Simge ad="alert" boyut={12} kalinlik={2} />
            {m.yikiciKomut}
          </span>
        )}
        {izin.telefonaGitti && (
          <span className="faint">
            <Simge ad="phone" boyut={13} /> {m.telefonaGitti}
          </span>
        )}
        {izin.kaynak === "timeout" && <span className="faint">{m.zamanAsimi}</span>}
      </div>
      <div className="cmd mono">
        {komutMu(izin.arac) && <span className="faint">$ </span>}
        {aracHedefi(izin.arac, izin.girdi)}
      </div>
      {izin.aciklama && <div className="x4a-desc">{izin.aciklama}</div>}
      <div className="opts">
        {secenekler.map((secenek, sira) => (
          <button
            key={secenek.karar}
            type="button"
            className={sira === secili ? "opt sel" : "opt"}
            disabled={!yanitlanabilir}
            onClick={() => void yanitla(secenek.karar)}
            onMouseEnter={() => setVurgu(sira)}
            onFocus={() => setVurgu(sira)}
          >
            <span className="k">{sira + 1}</span>
            {secenek.metin}
          </button>
        ))}
        {(yikici || yalnizBuKomut) && (
          <div className="x4a-note">
            <Simge ad="info" boyut={13} />
            {yikici ? m.yikiciNot : m.yalnizBuKomut}
          </div>
        )}
      </div>
    </fieldset>
  );
}
