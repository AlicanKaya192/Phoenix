import { AjanLogosu } from "../../ortak/AjanLogosu";
import { Simge } from "../../ortak/Simge";
import type { RoomAuthor } from "../../protokol/uretilen/RoomAuthor";
import type { RoomEvent } from "../../protokol/uretilen/RoomEvent";
import type { RoomMember } from "../../protokol/uretilen/RoomMember";
import type { RoomMessage } from "../../protokol/uretilen/RoomMessage";
import type { RoomTarget } from "../../protokol/uretilen/RoomTarget";
import { OdaAvatari, Saat, YUZEY } from "../parcalar";
import { useEkipOdasiMetinleri } from "./metinler";
import { ozelAd } from "./odaVerisi";

const MESAJ_AVATARI = 18;

export function UyeAvatari({ uye, boyut }: { uye: RoomMember; boyut: number }) {
  const ad = ozelAd(uye);
  return ad === null ? (
    <AjanLogosu tur={uye.agent} boyut={boyut} halka={YUZEY} />
  ) : (
    <OdaAvatari ajan={uye.agent} ad={ad} boyut={boyut} />
  );
}

/** What an agent had waited for, in the user's words. */
export function useOlayMetni(): (olay: RoomEvent) => string {
  const { bekleme: b } = useEkipOdasiMetinleri();
  return (olay) => {
    const ad = olay.member.name;
    switch (olay.what) {
      case "stopped":
        return b.bitti(ad);
      case "ended":
        return b.kapandi(ad);
      case "needs_user":
        return b.seniBekliyor(ad);
      case "changed":
        return b.degistirdi(ad, olay.files.join(", "));
    }
  };
}

/** Somebody in the room, or the room itself. */
export function Kimlik({ kim }: { kim: RoomAuthor | RoomTarget }) {
  const m = useEkipOdasiMetinleri();
  if (kim.kind === "agent") {
    return (
      <span className="eko-kim">
        <UyeAvatari uye={kim.member} boyut={MESAJ_AVATARI} />
        <b>{kim.member.name}</b>
      </span>
    );
  }
  if (kim.kind === "event") {
    return (
      <span className="eko-kim">
        <span className="eko-yuvarlak" aria-hidden="true">
          <Simge ad="saat" boyut={13} />
        </span>
        <b>Phoenix</b>
      </span>
    );
  }
  return (
    <span className="eko-kim">
      <span className="eko-yuvarlak" aria-hidden="true">
        {kim.kind === "user" ? m.sen.charAt(0) : <Simge ad="ekip" boyut={13} />}
      </span>
      <b>{kim.kind === "user" ? m.sen : m.oda}</b>
    </span>
  );
}

interface OdaMesajiProps {
  mesaj: RoomMessage;
  /** The session that leads now. */
  lider: string | null;
  simdi: Date;
}

/** One message of the room (v5e.py `_mesaj`). */
export function OdaMesaji({ mesaj, lider, simdi }: OdaMesajiProps) {
  const m = useEkipOdasiMetinleri();
  const { from: kimden, to: kime } = mesaj;
  const liderden = kimden.kind === "agent" && kimden.member.session_id === lider;
  const olayMetni = useOlayMetni();
  const turler = { user: m.gorev, agent: m.mesaj, event: m.bekleme.haber };
  const tur = mesaj.no_reply ? m.yanitGerekmez : turler[kimden.kind];
  return (
    <li className="mrow">
      <div className="mh">
        <Kimlik kim={kimden} />
        {liderden && <span className="pill eko-lider">{m.lider}</span>}
        <Simge ad="arrow" boyut={12} />
        <Kimlik kim={kime} />
        <span className={mesaj.no_reply ? "tag eko-yanitsiz" : "tag"}>{tur}</span>
        <span className="sp" />
        <Saat anMs={mesaj.at_ms} simdi={simdi} />
      </div>
      <div className="mt eko-metin">
        {kimden.kind === "event" ? olayMetni(kimden.event) : mesaj.text}
      </div>
      {mesaj.fate === "shown" && <div className="eko-hal">{m.turBaslamadi}</div>}
      {mesaj.fate === "on_its_way" && <div className="eko-hal">{m.yolda}</div>}
      {mesaj.fate === "lost" && (
        <div className="eko-hal eko-ulasmadi">
          <Simge ad="alert" boyut={12} />
          {m.ulasmadi}
        </div>
      )}
    </li>
  );
}
