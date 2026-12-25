import { createContext, type ReactNode, useContext, useEffect } from "react";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { Simge } from "../ortak/Simge";
import type { DocumentChoices } from "../protokol/uretilen/DocumentChoices";

export interface HucreIslevleri {
  secenekler: readonly DocumentChoices[];
  /** Writes the choice between these places of the source. */
  onSec: (yer: { bas: number; son: number }, secilen: string) => void;
  /** A change is on its way; the next one is made from what comes back. */
  mesgul: boolean;
}

/** `null` where the document is only read. */
export const HucreBaglami = createContext<HucreIslevleri | null>(null);

interface SecmeliHucreProps {
  /** Which of the columns with choices it is in. */
  sutun: number;
  bas: number;
  son: number;
  /** What stands in the cell, as plain words. */
  deger: string;
  children: ReactNode;
}

const OGE = '[role="menuitemradio"]';

/** A cell whose word is picked from the few the agent thought of. */
export function SecmeliHucre({ sutun, bas, son, deger, children }: SecmeliHucreProps) {
  const islevler = useContext(HucreBaglami);
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const secenekler = islevler?.secenekler[sutun];

  useEffect(() => {
    if (acik) {
      const secili = menu.current?.querySelector<HTMLElement>('[aria-checked="true"]');
      (secili ?? menu.current?.querySelector<HTMLElement>(OGE))?.focus({ preventScroll: true });
      menu.current?.scrollIntoView?.({ block: "nearest" });
    }
  }, [acik, menu]);

  if (!islevler || !secenekler) {
    return children;
  }
  return (
    <div className="belge-hucre">
      <button
        ref={dugme}
        type="button"
        className="belge-secmeli"
        aria-label={`${secenekler.column}: ${deger}`}
        aria-haspopup="menu"
        aria-expanded={acik}
        aria-disabled={islevler.mesgul}
        onClick={() => !islevler.mesgul && degistir()}
      >
        <span>{children}</span>
        <Simge ad="chev" boyut={13} />
      </button>
      {acik && (
        <div
          ref={menu}
          className="belge-secenekler"
          role="menu"
          aria-label={secenekler.column}
          tabIndex={-1}
          onKeyDown={(olay) => oklarlaGez(olay, OGE)}
        >
          {secenekler.options.map((secenek) => (
            <button
              key={secenek}
              type="button"
              role="menuitemradio"
              aria-checked={secenek === deger}
              tabIndex={-1}
              onClick={() => {
                kapat();
                if (secenek !== deger) {
                  islevler.onSec({ bas, son }, secenek);
                }
              }}
            >
              <span>{secenek}</span>
              {secenek === deger && <Simge ad="check" boyut={14} kalinlik={2} />}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
