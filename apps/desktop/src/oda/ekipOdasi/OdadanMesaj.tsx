import type { OdadanGelen } from "../../durum/sohbet";
import { Simge } from "../../ortak/Simge";
import type { JsonValue } from "../../protokol/uretilen/serde_json/JsonValue";
import {
  ODADA_BEKLEME,
  ODADA_SORMA,
  ODAYA_NOT,
  ODAYA_YAZMA,
  ODAYI_OKUMA,
  odaMesaji,
} from "../../sohbet/arac";
import { useEkipOdasiMetinleri } from "./metinler";
import { Kimlik, useOlayMetni } from "./OdaMesaji";
import "./ekipOdasi.css";

/** In a chat: what started the turn came from the project's room, and from whom. */
export function OdadanMesaj({ gelen }: { gelen: OdadanGelen }) {
  const m = useEkipOdasiMetinleri();
  const { kimden } = gelen;
  const olayMetni = useOlayMetni();
  const olay = kimden.kind === "event" ? kimden.event : null;
  return (
    <section className="umsg eko-mesaj" data-seq={gelen.kimlik} aria-label={m.sohbette.odadan}>
      <span className="eko-mesajbas">
        <Simge ad="ekip" boyut={13} />
        {m.sohbette.odadan}
        <Simge ad="chevr" boyut={12} />
        <Kimlik kim={kimden} />
      </span>
      {olay ? olayMetni(olay) : gelen.metin}
      {kimden.kind === "agent" && (
        <span className="eko-hal">
          <Simge ad="shield" boyut={12} />
          {m.sohbette.sinirli(kimden.member.name)}
        </span>
      )}
      {olay?.what === "changed" && (
        <span className="eko-hal">
          <Simge ad="shield" boyut={12} />
          {m.bekleme.buTurdaOkur}
        </span>
      )}
    </section>
  );
}

/** The tool's own words for the whole room and for the user, in the user's language. */
function aliciAdi(kime: string, m: { oda: string; sen: string }): string {
  switch (kime.trim().toLowerCase()) {
    case "":
    case "room":
      return m.oda;
    case "user":
      return m.sen;
    default:
      return kime;
  }
}

/** What a call of one of the room's tools did; `null` for every other call. */
export function useOdaEylemi(): (arac: string, girdi: JsonValue) => string | null {
  const m = useEkipOdasiMetinleri();
  return (arac, girdi) => {
    switch (arac) {
      case ODAYA_YAZMA:
        return m.arac.yazdi(aliciAdi(odaMesaji(arac, girdi)?.kime ?? "", m));
      case ODAYI_OKUMA:
        return m.arac.okudu;
      case ODAYA_NOT:
        return m.arac.not;
      case ODADA_SORMA:
        return m.arac.sordu;
      case ODADA_BEKLEME:
        return m.arac.bekliyor;
      default:
        return null;
    }
  };
}
