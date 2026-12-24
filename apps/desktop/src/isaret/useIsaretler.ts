import { useEffect, useRef } from "react";
import { bilgisayarAdimi } from "../bilgisayar/adim";
import type { Istemci } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import type { IsaretKabugu } from "../uygulama/kabuk";

/** What the agent does next may change the window, so the mark would stand at the wrong place. */
function isaretiBitirirMi(olay: Event): boolean {
  if (olay.type === "tool_started") {
    const eylem = bilgisayarAdimi(olay.tool, olay.input)?.eylem;
    return eylem !== undefined && eylem !== "point" && eylem !== "apps";
  }
  return olay.type === "computer_apps" || olay.type === "session_ended";
}

/** Has the shell show where an agent points, and take the mark away once it says nothing more. */
export function useIsaretler(
  cekirdek: Pick<Istemci, "olaylariDinle">,
  kabuk: Pick<IsaretKabugu, "goster" | "sil"> | undefined,
  /** The name of the session's agent, which stands above its words. */
  kim: (oturum: string) => string,
): void {
  const adi = useRef(kim);
  useEffect(() => {
    adi.current = kim;
  });
  useEffect(() => {
    if (!kabuk) {
      return;
    }
    // Whose mark it is; another chat's steps leave it alone.
    let gosteren: string | null = null;
    const bildir = (hata: unknown) => {
      console.error("phoenix: the mark on the screen could not be changed", hata);
    };
    return cekirdek.olaylariDinle((olay) => {
      if (olay.type === "computer_pointed") {
        const { left, top, width, height, text, session_id } = olay;
        gosteren = session_id;
        kabuk
          .goster({ left, top, width, height, text, who: adi.current(session_id) })
          .catch(bildir);
      } else if (olay.session_id === gosteren && isaretiBitirirMi(olay)) {
        gosteren = null;
        kabuk.sil().catch(bildir);
      }
    });
  }, [cekirdek, kabuk]);
}
