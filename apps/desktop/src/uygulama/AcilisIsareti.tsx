import { useState } from "react";
import { createPortal } from "react-dom";
import { Simge } from "../ortak/Simge";
import { useUygulamaMetinleri } from "./metinler";

/** Between the mark and the balloon under it. */
const ARALIK = 8;

interface AcilisIsaretiProps {
  /** With the user's voice, or at their phone. */
  nasil: "sesle" | "telefondan";
}

/** Before the name of a chat that was not begun at this window; a balloon says how it was. */
export function AcilisIsareti({ nasil }: AcilisIsaretiProps) {
  const { sesleAcildi, telefondanAcildi } = useUygulamaMetinleri();
  const metin = nasil === "sesle" ? sesleAcildi : telefondanAcildi;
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
        <Simge ad={nasil === "sesle" ? "mic" : "phone"} boyut={13} />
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
