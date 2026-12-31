import { useState } from "react";
import { createPortal } from "react-dom";
import { KAYNAK_ADLARI } from "../aktarma/kaynaklar";
import { useAktarmaMetinleri } from "../aktarma/metinler";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import type { ChatSource } from "../protokol/uretilen/ChatSource";
import { useUygulamaMetinleri } from "./metinler";

/** Between the mark and the balloon under it. */
const ARALIK = 8;

/** With the user's voice, at their phone, or in the program it was brought from. */
type Nasil = "sesle" | "telefondan" | ChatSource;

/** Before the name of a chat that was not begun at this window; a balloon says how it was. */
export function AcilisIsareti({ nasil }: { nasil: Nasil }) {
  const { sesleAcildi, telefondanAcildi } = useUygulamaMetinleri();
  const { aktarildi } = useAktarmaMetinleri();
  const [simge, metin]: [SimgeAdi, string] =
    nasil === "sesle"
      ? ["mic", sesleAcildi]
      : nasil === "telefondan"
        ? ["phone", telefondanAcildi]
        : ["indir", aktarildi(KAYNAK_ADLARI[nasil])];
  const [yer, setYer] = useState<{ left: number; top: number } | null>(null);
  return (
    <>
      <span
        className="sesli-isaret"
        role="img"
        aria-label={metin}
        onPointerEnter={({ currentTarget }) => {
          const { left, bottom } = currentTarget.getBoundingClientRect();
          setYer({ left, top: bottom + ARALIK });
        }}
        onPointerLeave={() => setYer(null)}
      >
        <Simge ad={simge} boyut={13} />
      </span>
      {/* The list cuts off what reaches out of it. */}
      {yer &&
        createPortal(
          <div role="tooltip" className="sesli-balon" style={yer}>
            {metin}
          </div>,
          document.body,
        )}
    </>
  );
}
