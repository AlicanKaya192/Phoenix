import { type ReactNode, useEffect, useRef, useState } from "react";

/** The button takes no press at first, so a click meant for what stood there before is lost. */
export const HAZIR_OLMA_MS = 1000;
/** How long it has to be held. */
export const TUTMA_MS = 1000;

interface BasiliTutProps {
  onTamam: () => void;
  children: ReactNode;
}

/** A button that acts only when it is held down; a click does nothing. */
export function BasiliTut({ onTamam, children }: BasiliTutProps) {
  const [hazir, setHazir] = useState(false);
  const [tutuluyor, setTutuluyor] = useState(false);
  const tamam = useRef(onTamam);
  useEffect(() => {
    tamam.current = onTamam;
  });
  useEffect(() => {
    const zaman = setTimeout(() => setHazir(true), HAZIR_OLMA_MS);
    return () => clearTimeout(zaman);
  }, []);
  useEffect(() => {
    if (!tutuluyor) {
      return;
    }
    const zaman = setTimeout(() => {
      setTutuluyor(false);
      tamam.current();
    }, TUTMA_MS);
    return () => clearTimeout(zaman);
  }, [tutuluyor]);
  const birak = () => setTutuluyor(false);
  return (
    <button
      type="button"
      className={tutuluyor ? "ada-dugme ada-tut tutuluyor" : "ada-dugme ada-tut"}
      disabled={!hazir}
      onPointerDown={(olay) => setTutuluyor(olay.button === 0)}
      onPointerUp={birak}
      onPointerLeave={birak}
      onPointerCancel={birak}
    >
      <span>{children}</span>
    </button>
  );
}
