import { useEffect, useRef } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { useKayitMetinleri } from "./metinler";
import "./kayit.css";

interface KayitSorusuProps {
  /** The answer so far. */
  secili: boolean | null;
  ajan: AjanTuru;
  /** The message was to go without an answer; it goes with the next one. */
  bekliyor: boolean;
  onSec: (kaydedilsin: boolean) => void;
}

/** Asked above the composer of a new chat, before its first message goes. */
export function KayitSorusu({ secili, ajan, bekliyor, onSec }: KayitSorusuProps) {
  const m = useKayitMetinleri();
  const ilk = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (bekliyor) {
      ilk.current?.focus();
    }
  }, [bekliyor]);

  const not = bekliyor ? m.once : secili === false && ajan === "gemini" ? m.gemini : m.aciklama;
  return (
    <fieldset className={bekliyor ? "kyt bekliyor" : "kyt"} aria-label={m.soru}>
      <Simge ad="kayitsiz" boyut={16} />
      <div>
        <b>{m.soru}</b>
        <span role={bekliyor ? "alert" : undefined}>{not}</span>
      </div>
      <button ref={ilk} type="button" aria-pressed={secili === true} onClick={() => onSec(true)}>
        {m.evet}
      </button>
      <button type="button" aria-pressed={secili === false} onClick={() => onSec(false)}>
        {m.hayir}
      </button>
    </fieldset>
  );
}

/** Beside the title of a chat that is not kept. */
export function KayitsizIsareti() {
  const m = useKayitMetinleri();
  return (
    <span className="kyt-isaret" title={m.kayitsizAciklama}>
      <Simge ad="kayitsiz" boyut={14} />
      <span>{m.kayitsiz}</span>
    </span>
  );
}
