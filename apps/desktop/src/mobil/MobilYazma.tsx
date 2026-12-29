import { type FormEvent, type ReactNode, useState } from "react";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useMobilMetinleri } from "./metinler";

interface MobilYazmaProps {
  etiket: string;
  /** Whether it was taken; what was not stays in the box. */
  onGonder: (metin: string) => Promise<boolean>;
  /** Given while the agent works; an empty box then stops it. */
  onDurdur?: (() => void) | undefined;
  /** What stands beside the button, below the text. */
  children?: ReactNode;
}

/** Where the user writes: the text over the whole width, and below it what it goes with. */
export function MobilYazma({ etiket, onGonder, onDurdur, children }: MobilYazmaProps) {
  const m = useMobilMetinleri();
  const { gonder: gonderEtiketi } = useSohbetMetinleri();
  const [metin, setMetin] = useState("");
  const [gidiyor, setGidiyor] = useState(false);
  const bos = metin.trim() === "";
  const gonder = async (olay: FormEvent) => {
    olay.preventDefault();
    if (bos || gidiyor) {
      return;
    }
    setGidiyor(true);
    if (await onGonder(metin.trim())) {
      setMetin("");
    }
    setGidiyor(false);
  };
  return (
    <form className="mbl-yazma" onSubmit={(olay) => void gonder(olay)}>
      <textarea
        aria-label={etiket}
        placeholder={etiket}
        rows={1}
        value={metin}
        onChange={(olay) => setMetin(olay.target.value)}
      />
      <div className="mbl-yazma-alt">
        <div className="mbl-yazma-yani">{children}</div>
        {onDurdur && bos ? (
          <button
            type="button"
            className="mbl-gonder mbl-dur"
            aria-label={m.durdur}
            onClick={onDurdur}
          >
            <Simge ad="stop" boyut={16} />
          </button>
        ) : (
          <button
            type="submit"
            className="mbl-gonder"
            aria-label={gonderEtiketi}
            aria-busy={gidiyor}
            disabled={bos || gidiyor}
          >
            <Simge ad="up" boyut={18} />
          </button>
        )}
      </div>
    </form>
  );
}
