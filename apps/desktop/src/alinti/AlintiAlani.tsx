import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EN_COK_ALINTI } from "./alinti";
import { useAlintiMetinleri } from "./metinler";
import { cubukYeri, type SecilenMesaj, secilenMesaj, secimKutusu } from "./secim";
import "./alinti.css";

export interface AlintiIslevleri {
  /** Puts the words over the message being written; absent where none can be. */
  alintila?: (yazi: string) => void;
  /** The message being written holds no more quotes. */
  dolu?: boolean;
  /** Opens a side chat to ask about the words in; absent where none can be opened. */
  yanSor?: (yazi: string) => void;
}

/** A session's flow; over words selected in its messages is a bar with what can be done. */
export function AlintiAlani({
  alintila,
  dolu = false,
  yanSor,
  children,
}: AlintiIslevleri & { children: ReactNode }) {
  const m = useAlintiMetinleri();
  const akis = useRef<HTMLDivElement>(null);
  const cubuk = useRef<HTMLDivElement>(null);
  const [secilen, setSecilen] = useState<SecilenMesaj | null>(null);
  const kullanilir = alintila !== undefined || yanSor !== undefined;

  useEffect(() => {
    if (!kullanilir) {
      return;
    }
    // While the mouse still draws the selection the bar would run after it.
    let basili = false;
    const bak = () => {
      // Moving the focus into the bar may already end the selection it is about.
      const cubukta = cubuk.current?.contains(document.activeElement);
      if (!basili && !cubukta && akis.current) {
        setSecilen(secilenMesaj(document.getSelection(), akis.current));
      }
    };
    const bas = (olay: PointerEvent) => {
      if (!cubuk.current?.contains(olay.target as Node)) {
        basili = true;
        setSecilen(null);
      }
    };
    const birak = () => {
      if (basili) {
        basili = false;
        bak();
      }
    };
    document.addEventListener("selectionchange", bak);
    document.addEventListener("pointerdown", bas, true);
    document.addEventListener("pointerup", birak, true);
    document.addEventListener("pointercancel", birak, true);
    return () => {
      setSecilen(null);
      document.removeEventListener("selectionchange", bak);
      document.removeEventListener("pointerdown", bas, true);
      document.removeEventListener("pointerup", birak, true);
      document.removeEventListener("pointercancel", birak, true);
    };
  }, [kullanilir]);

  useEffect(() => {
    if (!secilen) {
      return;
    }
    const { ust } = secimKutusu(secilen.araliklar);
    const kapat = () => setSecilen(null);
    // An answer that grows below scrolls the flow too, and the words stay where they are.
    const kaydi = () => {
      if (secimKutusu(secilen.araliklar).ust !== ust) {
        kapat();
      }
    };
    const tus = (olay: KeyboardEvent) => {
      const cubukta = cubuk.current?.contains(document.activeElement);
      if (olay.key === "Escape" && !olay.isComposing) {
        // Nothing else that Escape closes is meant while the bar is there.
        olay.stopPropagation();
        kapat();
      } else if (olay.key === "Tab" && !olay.shiftKey && !cubukta) {
        olay.preventDefault();
        cubuk.current?.querySelector<HTMLElement>("button:enabled")?.focus();
      }
    };
    document.addEventListener("scroll", kaydi, true);
    window.addEventListener("resize", kapat);
    document.addEventListener("keydown", tus, true);
    return () => {
      document.removeEventListener("scroll", kaydi, true);
      window.removeEventListener("resize", kapat);
      document.removeEventListener("keydown", tus, true);
    };
  }, [secilen]);

  // Each time it is drawn: a flow kept at its end moves the words up without scrolling.
  useLayoutEffect(() => {
    if (secilen && cubuk.current) {
      const { offsetWidth: en, offsetHeight: boy, style } = cubuk.current;
      const pencere = { en: window.innerWidth, boy: window.innerHeight };
      const { sol, ust } = cubukYeri(secimKutusu(secilen.araliklar), { en, boy }, pencere);
      style.left = `${sol}px`;
      style.top = `${ust}px`;
    }
  });

  const yap = (is: (yazi: string) => void) => () => {
    if (secilen) {
      document.getSelection()?.removeAllRanges();
      setSecilen(null);
      is(secilen.yazi);
    }
  };

  return (
    <>
      <div ref={akis} className="aln-alan">
        {children}
      </div>
      {secilen &&
        createPortal(
          <div
            ref={cubuk}
            className="aln-cubuk"
            role="toolbar"
            aria-label={m.cubuk}
            // The press would otherwise take the selection away before the click.
            onMouseDown={(olay) => olay.preventDefault()}
            onBlur={({ currentTarget, relatedTarget }) => {
              if (!currentTarget.contains(relatedTarget)) {
                setSecilen(null);
              }
            }}
          >
            {yanSor && (
              <button type="button" onClick={yap(yanSor)}>
                {m.yanSor}
              </button>
            )}
            {alintila && (
              <button
                type="button"
                disabled={dolu}
                title={dolu ? m.dolu(EN_COK_ALINTI) : undefined}
                onClick={yap(alintila)}
              >
                {m.alintila}
              </button>
            )}
          </div>,
          document.body,
        )}
    </>
  );
}
