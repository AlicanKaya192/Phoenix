import { useEffect, useState } from "react";

const VURGU_MS = 1800;

interface Hedef {
  oturum: string;
  seq: number;
}

/**
 * Scrolls to a message of the session in front once that session's events
 * are drawn, and lights it up for a moment.
 */
export function useMesajaGit(ondekiOturum: string | null): (hedef: Hedef) => void {
  const [hedef, setHedef] = useState<Hedef | null>(null);

  // Runs after every drawing: the session's events may come later.
  useEffect(() => {
    if (!hedef || hedef.oturum !== ondekiOturum) {
      return;
    }
    const mesaj = document.querySelector<HTMLElement>(
      `:is(.scroll, .yy-odak) [data-seq="${hedef.seq}"]`,
    );
    if (!mesaj) {
      return;
    }
    setHedef(null);
    mesaj.scrollIntoView?.({ block: "center" });
    mesaj.animate?.([{ background: "var(--accent-soft)" }, { background: "transparent" }], {
      duration: VURGU_MS,
      easing: "ease-in",
    });
  });

  return setHedef;
}
