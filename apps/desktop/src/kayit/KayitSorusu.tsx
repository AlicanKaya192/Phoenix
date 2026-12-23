import { useEffect, useRef } from "react";
import { Simge } from "../ortak/Simge";
import { useKayitMetinleri } from "./metinler";
import "./kayit.css";

interface KayitSorusuProps {
  /** The answer so far. */
  secili: boolean | null;
  /** The message was to go without an answer; it goes with the next one. */
  bekliyor: boolean;
  /** The folder the vault would have; `null` once it is on. */
  acilacakVault: string | null;
  onSec: (kaydedilsin: boolean) => void;
}

/** Asked above the composer of a new chat, before its first message goes. */
export function KayitSorusu({ secili, bekliyor, acilacakVault, onSec }: KayitSorusuProps) {
  const m = useKayitMetinleri();
  const ilk = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (bekliyor) {
      ilk.current?.focus();
    }
  }, [bekliyor]);

  return (
    <fieldset className={bekliyor ? "kyt bekliyor" : "kyt"} aria-label={m.soru}>
      <Simge ad="note" boyut={16} />
      <div className="kyt-soru">
        <b>{m.soru}</b>
        <span>{acilacakVault === null ? m.aciklama : m.kapali(acilacakVault)}</span>
        {bekliyor && <span role="alert">{m.once}</span>}
      </div>
      <div className="kyt-cevap">
        <button ref={ilk} type="button" aria-pressed={secili === true} onClick={() => onSec(true)}>
          {m.evet}
        </button>
        <button type="button" aria-pressed={secili === false} onClick={() => onSec(false)}>
          {m.hayir}
        </button>
      </div>
    </fieldset>
  );
}

/** Beside the title of a chat with a note in the vault; opens the note. */
export function VaultIsareti({ onAc }: { onAc?: () => void }) {
  const m = useKayitMetinleri();
  return (
    <button type="button" className="kyt-isaret" title={m.isaretAciklama} onClick={onAc}>
      <Simge ad="note" boyut={14} />
      <span>{m.isaret}</span>
    </button>
  );
}
