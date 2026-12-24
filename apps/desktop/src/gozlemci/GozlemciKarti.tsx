import { Simge } from "../ortak/Simge";
import type { AskedModel } from "../protokol/uretilen/AskedModel";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import type { WatcherMiss } from "../protokol/uretilen/WatcherMiss";
import { aracHedefi, komutMu } from "../sohbet/arac";
import { sorulanAdi } from "../sorulanModel/sorulanModel";
import { useGozlemciMetinleri } from "./metinler";
import "./gozlemci.css";

/** What the watcher said about the agent's work, or that it could not look. */
export interface GozlemciSozu {
  tur: "gozlemci";
  soz:
    | {
        tur: "uyari";
        model: AskedModel;
        metin: string;
        /** The call it is about, when the model named one. */
        cagri: { arac: string; girdi: JsonValue } | null;
      }
    | { tur: "bakamadi"; neden: WatcherMiss };
}

export function GozlemciKarti({ soz }: { soz: GozlemciSozu["soz"] }) {
  const m = useGozlemciMetinleri();
  if (soz.tur === "bakamadi") {
    return (
      <div className="goz-bakamadi" role="note">
        <Simge ad="search" boyut={14} renk="var(--muted)" />
        <span>{m.bakamadi[soz.neden]}</span>
      </div>
    );
  }
  return (
    <div className="perm x4a-warn" role="alert">
      <div className="phead">
        <Simge ad="search" boyut={16} renk="var(--warn)" />
        <b>{m.kart}</b>
        <span className="sp" />
      </div>
      <p className="goz-metin">{soz.metin}</p>
      {soz.cagri && (
        <div className="cmd mono">
          {komutMu(soz.cagri.arac) && <span className="faint">$ </span>}
          {aracHedefi(soz.cagri.arac, soz.cagri.girdi)}
        </div>
      )}
      <div className="x4a-act">
        <span>{m.kartNotu(sorulanAdi(soz.model))}</span>
      </div>
    </div>
  );
}
