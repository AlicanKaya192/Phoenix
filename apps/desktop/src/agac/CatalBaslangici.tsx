import { useState } from "react";
import { useZaman } from "../devir/baglam";
import type { CatalBasi } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import type { MovedMessage } from "../protokol/uretilen/MovedMessage";
import { AjanMesaji } from "../sohbet/AjanMesaji";
import { Kim } from "../sohbet/Kim";
import { useAgacMetinleri } from "./metinler";
import "./agac.css";

/** What stands before the branch without being asked for: about two turns. */
const SON_MESAJLAR = 6;

/** The start of a branch: what was said before it, faded, and the line it begins at. */
export function CatalBaslangici({ catal }: { catal: CatalBasi }) {
  const m = useAgacMetinleri();
  const zaman = useZaman();
  const [tumu, setTumu] = useState(false);
  const { mesajlar, disaridaKalan } = catal;
  const gizlenen = tumu ? 0 : Math.max(0, mesajlar.length - SON_MESAJLAR);
  return (
    <>
      <div className="aga-gecmis">
        {gizlenen > 0 ? (
          <button type="button" className="lnk" onClick={() => setTumu(true)}>
            {m.oncekiler(gizlenen)}
          </button>
        ) : (
          disaridaKalan > 0 && <span className="help">{m.disaridaKalan(disaridaKalan)}</span>
        )}
        {mesajlar.slice(gizlenen).map((mesaj, sira) => (
          // The messages never change; opening the rest only puts some before them.
          // biome-ignore lint/suspicious/noArrayIndexKey: see above
          <EskiMesaj key={gizlenen + sira} mesaj={mesaj} />
        ))}
      </div>
      <div className="handoff">
        <span className="hl" />
        <Simge ad="catal" boyut={14} renk="var(--accent)" />
        <b>{m.basladi}</b>
        <span className="faint">{zaman(new Date(catal.anMs))}</span>
        <span className="hl" />
      </div>
      {catal.kopya && (
        <div className="note2">
          <Simge ad="info" boyut={14} />
          {m.kopya}
        </div>
      )}
    </>
  );
}

function EskiMesaj({ mesaj: { from, text } }: { mesaj: MovedMessage }) {
  switch (from.kind) {
    case "user":
      return <div className="umsg">{text}</div>;
    case "agent":
      return (
        <div className="amsg">
          <Kim ajan={from.agent} alt={null} />
          <AjanMesaji metin={text} />
        </div>
      );
    case "tools":
      return <div className="aga-araclar mono">{text}</div>;
  }
}
