import { useZamanYazisi } from "../devir/baglam";
import { birlestir } from "../dil/dil";
import type { CatalBasi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { useAgacMetinleri } from "./metinler";
import "./agac.css";

interface CatalBandiProps {
  catal: CatalBasi;
  /** Absent when the session it came from is not known here any more. */
  onAsil?: () => void;
  simdi: Date;
}

/** Above a branch's chat: the message it came from and the way back to it. */
export function CatalBandi({ catal, onAsil, simdi }: CatalBandiProps) {
  const m = useAgacMetinleri();
  const zaman = useZamanYazisi(simdi);
  const saat = zaman(new Date(catal.mesajMs));
  return (
    <div className="aga-bant">
      <Simge ad="catal" boyut={15} renk="var(--accent)" />
      <span className="aga-ayrildi">
        {birlestir(m.ayrildigiYer(saat, (metin) => <b key="saat">{metin}</b>))}
      </span>
      <span className="faint">{m.asilDegismez}</span>
      <span className="sp" />
      {onAsil && (
        <button type="button" className="lnk" onClick={onAsil}>
          {m.asilaGit}
        </button>
      )}
    </div>
  );
}
