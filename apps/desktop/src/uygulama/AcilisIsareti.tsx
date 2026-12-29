import { useState } from "react";
import { createPortal } from "react-dom";
import { Simge } from "../ortak/Simge";
import { useUygulamaMetinleri } from "./metinler";

/** Between the mark and the balloon under it. */
const ARALIK = 8;

/** Before the name of a chat that began with the user's voice; a balloon says so. */
export function SesliIsareti() {
  const { sesleAcildi } = useUygulamaMetinleri();
  const [yer, setYer] = useState<{ left: number; top: number } | null>(null);
  return (
    <>
      <span
        className="sesli-isaret"
        role="img"
        aria-label={sesleAcildi}
        onPointerEnter={({ currentTarget }) => {
          const { left, bottom } = currentTarget.getBoundingClientRect();
          setYer({ left, top: bottom + ARALIK });
        }}
        onPointerLeave={() => setYer(null)}
      >
        <Simge ad="mic" boyut={13} />
      </span>
      {/* The list cuts off what reaches out of it. */}
      {yer &&
        createPortal(
          <div role="tooltip" className="sesli-balon" style={yer}>
            {sesleAcildi}
          </div>,
          document.body,
        )}
    </>
  );
}
