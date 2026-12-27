import { type RefObject, useEffect, useState } from "react";
import type { AyarYeri } from "./useAyarDizini";

/** Pages read what they show from the core, and grow above the setting meanwhile. */
const YERLESME_MS = 2500;
const ISARET = "ay-bulundu";

/** Where the page says `ad`: the setting's row, else the group it is the title of. */
function yeriniBul(sayfa: HTMLElement, ad: string): Element | null {
  const yazilar = [...sayfa.querySelectorAll("b, span, h2, h3")].filter(
    (oge) => oge.firstChild?.nodeValue === ad,
  );
  const satir = yazilar.find((oge) => oge.closest(".srow2"))?.closest(".srow2");
  return satir ?? yazilar[0]?.closest("button, fieldset, section") ?? yazilar[0] ?? null;
}

/** Brings the setting the user looked for into view and marks it, until they move on. */
export function useAyaraGit(govde: RefObject<HTMLElement | null>): (yer: AyarYeri) => void {
  const [aranan, setAranan] = useState<{ ad: string } | null>(null);

  useEffect(() => {
    const sayfa = govde.current;
    if (!aranan || !sayfa) {
      return;
    }
    let bulunan: Element | null = null;
    const git = () => {
      const oge = yeriniBul(sayfa, aranan.ad);
      if (oge !== bulunan) {
        bulunan?.classList.remove(ISARET);
        oge?.classList.add(ISARET);
        bulunan = oge;
      }
      oge?.scrollIntoView?.({ block: "center" });
    };
    git();
    const gozcu = new MutationObserver(git);
    gozcu.observe(sayfa, { childList: true, subtree: true });
    const birak = () => gozcu.disconnect();
    const sure = setTimeout(birak, YERLESME_MS);
    const bitir = () => {
      birak();
      bulunan?.classList.remove(ISARET);
    };
    // The page is the user's again as soon as they touch it.
    sayfa.addEventListener("wheel", birak, { passive: true });
    sayfa.addEventListener("pointerdown", bitir);
    return () => {
      clearTimeout(sure);
      bitir();
      sayfa.removeEventListener("wheel", birak);
      sayfa.removeEventListener("pointerdown", bitir);
    };
  }, [aranan, govde]);

  return ({ ad }) => setAranan({ ad });
}
