import { createContext, type FormEvent, useContext, useId, useRef, useState } from "react";
import type { Sir } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

/** The values by name; `null` refuses to give them. */
export type SirDegerleri = Record<string, string> | null;

/**
 * Filled into the fields so they look typed in; only the design-data mode
 * provides it.
 */
export const SirOrnegiBaglami = createContext<string | null>(null);

interface SirKartiProps {
  sir: Sir;
  /** Who asks, as the title names it. */
  ajanAdi: string;
  /** Absent where the session cannot be answered from, such as a read-only one. */
  onYanit?: (degerler: SirDegerleri) => Promise<void>;
}

/** The agent asks for values to run one command with. */
export function SirKarti({ sir, ajanAdi, onYanit }: SirKartiProps) {
  const m = useSohbetMetinleri();
  const ornek = useContext(SirOrnegiBaglami);
  const kimlik = useId();
  // The values live only in the fields themselves, never in component state,
  // so nothing that state feeds can ever see them.
  const alanlar = useRef<(HTMLInputElement | null)[]>([]);
  const [dolu, setDolu] = useState(() => sir.adlar.map(() => ornek !== null));
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const yanitlanabilir = onYanit !== undefined && sir.verildi === null && !gonderiliyor;
  const hepsiDolu = dolu.every(Boolean);

  const alanlariBosalt = () => {
    for (const alan of alanlar.current) {
      if (alan) {
        alan.value = "";
      }
    }
    setDolu(sir.adlar.map(() => false));
  };

  const yanitla = async (ver: boolean) => {
    if (!yanitlanabilir || (ver && !hepsiDolu)) {
      return;
    }
    const degerler = ver
      ? Object.fromEntries(sir.adlar.map((ad, sira) => [ad, alanlar.current[sira]?.value ?? ""]))
      : null;
    alanlariBosalt();
    setGonderiliyor(true);
    try {
      await onYanit(degerler);
    } catch (hata) {
      // Only the kind of error: its text could repeat what was sent.
      console.error(
        "phoenix: the secret answer was not accepted",
        hata instanceof Error ? hata.name : typeof hata,
      );
      setGonderiliyor(false);
    }
  };

  const gonder = (olay: FormEvent) => {
    olay.preventDefault();
    void yanitla(true);
  };

  const baslik = m.degerIstiyor(ajanAdi);
  const sonuc =
    sir.verildi === null
      ? null
      : sir.verildi
        ? m.verildi
        : sir.kaynak === "timeout"
          ? m.zamanAsimi
          : m.verilmedi;
  const son = sir.adlar.length - 1;

  return (
    <form className="perm" aria-label={baslik} onSubmit={gonder}>
      <div className="phead">
        <Simge ad="lock" boyut={16} renk="var(--accent)" />
        <b>{baslik}</b>
        <span className="sp" />
        <span className="faint mono">{sir.komut}</span>
        {sonuc && <span className="faint">{sonuc}</span>}
      </div>
      {sir.adlar.map((ad, sira) => (
        <div className="x4a-sec" key={ad}>
          <label className="mono" htmlFor={`${kimlik}-${sira}`}>
            {ad}
          </label>
          <input
            id={`${kimlik}-${sira}`}
            ref={(alan) => {
              alanlar.current[sira] = alan;
            }}
            className="inp mono x4a-mask"
            type="password"
            autoComplete="off"
            spellCheck={false}
            defaultValue={ornek ?? undefined}
            disabled={!yanitlanabilir}
            onChange={(olay) => {
              const doluMu = olay.target.value !== "";
              setDolu((onceki) => onceki.map((eski, yer) => (yer === sira ? doluMu : eski)));
            }}
          />
          {sira === son && (
            <>
              <button
                type="button"
                className="btn2"
                disabled={!yanitlanabilir}
                onClick={() => void yanitla(false)}
              >
                {m.verme}
              </button>
              <button type="submit" className="btn2 pri" disabled={!yanitlanabilir || !hepsiDolu}>
                {m.ver}
              </button>
            </>
          )}
        </div>
      ))}
      <div className="sir-uyari">
        <Simge ad="alert" boyut={15} />
        <span>
          <b>{m.sirUyariBasi}</b> {m.sirUyari}
        </span>
      </div>
      <span className="help">{m.sirYardim}</span>
    </form>
  );
}
