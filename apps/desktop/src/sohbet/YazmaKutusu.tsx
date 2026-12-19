import type { FormEvent, KeyboardEvent, ReactNode } from "react";
import type { Baglam } from "../durum/sohbet";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Halka } from "../ortak/Halka";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

interface YazmaKutusuProps {
  metin: string;
  onMetin: (metin: string) => void;
  /** Absent where nothing can be sent, such as a read-only session. */
  onGonder?: () => void;
  ipucu: string;
  baglam: Baglam | null;
  model: string;
  /** The design's agent chip, or the delivery picker while a turn runs. */
  cip: ReactNode;
  /** Replaces the usual placeholder, as while a turn runs. */
  yerTutucu?: string;
  /** Drawn above the composer: the messages waiting behind the turn. */
  ust?: ReactNode;
  /** Drawn inside the composer above the text: the files added to the message. */
  ekler?: ReactNode;
  /** Before a session starts, the model chip picks the agent to start. */
  ajanSecici?: AjanSecici;
}

export interface AjanSecici {
  secili: AjanTuru;
  secenekler: readonly AjanTuru[];
  onSec: (ajan: AjanTuru) => void;
}

const BIN = 1_000;
const MILYON = 1_000_000;

/** Token counts as the design writes them: 82k, 1M. */
function kisaSayi(sayi: number): string {
  if (sayi >= MILYON) {
    return `${Math.round((sayi / MILYON) * 10) / 10}M`;
  }
  return sayi >= BIN ? `${Math.round(sayi / BIN)}k` : String(sayi);
}

export function YazmaKutusu({
  metin,
  onMetin,
  onGonder,
  ipucu,
  baglam,
  model,
  cip,
  yerTutucu,
  ust,
  ekler,
  ajanSecici,
}: YazmaKutusuProps) {
  const m = useSohbetMetinleri();

  const gonder = (olay?: FormEvent) => {
    olay?.preventDefault();
    if (onGonder && metin.trim() !== "") {
      onGonder();
    }
  };

  const tusaBas = (olay: KeyboardEvent<HTMLTextAreaElement>) => {
    if (olay.key === "Enter" && (olay.ctrlKey || olay.metaKey)) {
      gonder(olay);
    }
  };

  const ayrinti = baglam
    ? `${kisaSayi(baglam.kullanilan)} / ${kisaSayi(baglam.pencere)}`
    : m.bilinmiyor;

  return (
    <div className="compwrap">
      {ust}
      <form className="comp" onSubmit={gonder}>
        {ekler}
        <textarea
          className="ph"
          rows={1}
          aria-label={m.mesaj}
          placeholder={yerTutucu ?? m.yerTutucu}
          value={metin}
          disabled={!onGonder}
          onChange={(olay) => onMetin(olay.target.value)}
          onKeyDown={tusaBas}
        />
        <div className="cbar">
          <SimgeDugmesi simge="plus" boyut={18} cesit="cerceveli" etiket={m.ekle} />
          <SimgeDugmesi simge="sliders" boyut={17} cesit="cerceveli" etiket={m.secenekler} />
          {cip}
          <span className="sp" />
          <span className="ctx" title={m.baglamBaslik(ayrinti)}>
            <Halka yuzde={baglam?.yuzde ?? 0} />
            <span className="mono">{baglam ? m.yuzde(baglam.yuzde) : m.bilinmiyor}</span>
          </span>
          {ajanSecici ? (
            // The chip as the design draws it; the list it opens is the system's own.
            <span className="model secici">
              {AJAN_ADLARI[ajanSecici.secili].ad}
              <Simge ad="chev" boyut={14} />
              <select
                aria-label={m.ajan}
                value={ajanSecici.secili}
                onChange={(olay) => ajanSecici.onSec(olay.target.value as AjanTuru)}
              >
                {ajanSecici.secenekler.map((ajan) => (
                  <option key={ajan} value={ajan}>
                    {AJAN_ADLARI[ajan].ad}
                  </option>
                ))}
              </select>
            </span>
          ) : (
            <button type="button" className="model">
              {model}
              <Simge ad="chev" boyut={14} />
            </button>
          )}
          <button type="submit" className="send" aria-label={m.gonder} disabled={!onGonder}>
            <Simge ad="up" boyut={18} kalinlik={2.2} />
          </button>
        </div>
      </form>
      <div className="hint">{ipucu}</div>
    </div>
  );
}
