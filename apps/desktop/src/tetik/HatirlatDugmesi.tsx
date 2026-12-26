import { createContext, useContext, useState } from "react";
import { Simge } from "../ortak/Simge";
import { useTetikMetinleri } from "./metinler";
import "./tetik.css";

/** Keeps words of a chat as a standing order; resolves to why it was not kept. */
export type Hatirlat = (metin: string) => Promise<string | null>;

/** `null` where standing orders are off. */
export const HatirlatBaglami = createContext<Hatirlat | null>(null);

/** Under the user's own message, while standing orders are on. */
export function HatirlatDugmesi({ metin }: { metin: string }) {
  const m = useTetikMetinleri();
  const hatirlat = useContext(HatirlatBaglami);
  const [hatirlatiliyor, setHatirlatiliyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);
  if (!hatirlat) {
    return null;
  }
  if (hatirlatiliyor) {
    return (
      <span className="tet-hatirlat" role="status">
        {m.talimat.hatirlatiliyor}
      </span>
    );
  }
  const ekle = async () => {
    const neden = await hatirlat(metin);
    setSorun(neden);
    setHatirlatiliyor(neden === null);
  };
  return (
    <>
      <button type="button" className="tet-hatirlat" onClick={() => void ekle()}>
        <Simge ad="simsek" boyut={13} />
        {m.talimat.herTurda}
      </button>
      {sorun && (
        <span className="tet-hatirlat tet-kotu" role="alert">
          {sorun}
        </span>
      )}
    </>
  );
}
