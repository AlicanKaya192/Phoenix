import { useEffect, useRef } from "react";

/** As `DIGITS` of `phoenix-link`. */
export const HANE = 8;
const SIRALAR = Array.from({ length: HANE }, (_, sira) => sira);

interface KodKutulariProps {
  etiket: string;
  kod: string;
  kapali: boolean;
  onKod: (kod: string) => void;
}

/** A box for each digit. One field lies over them all, so that a number can be pasted or read out. */
export function KodKutulari({ etiket, kod, kapali, onKod }: KodKutulariProps) {
  const alan = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!kapali) {
      alan.current?.focus();
    }
  }, [kapali]);
  return (
    <div className="mbl-haneler">
      <input
        ref={alan}
        aria-label={etiket}
        inputMode="numeric"
        autoComplete="one-time-code"
        value={kod}
        disabled={kapali}
        onChange={({ target }) => onKod(target.value.replace(/\D/g, "").slice(0, HANE))}
      />
      {SIRALAR.map((sira) => (
        <span
          key={sira}
          className="mbl-hane"
          aria-hidden="true"
          data-sirada={sira === kod.length || undefined}
        >
          {kod[sira]}
        </span>
      ))}
    </div>
  );
}
