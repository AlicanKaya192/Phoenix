import { AJAN_ADLARI } from "../../ortak/ajanlar";
import { BaglantiKoptu, IstekHatasi, type Istemci } from "../../protokol/istemci";
import type { Event } from "../../protokol/uretilen/Event";
import type { RoomMember } from "../../protokol/uretilen/RoomMember";
import type { RoomRefusal } from "../../protokol/uretilen/RoomRefusal";
import type { RoomReply } from "../../protokol/uretilen/RoomReply";
import type { RoomRequest } from "../../protokol/uretilen/RoomRequest";
import type { RoomView } from "../../protokol/uretilen/RoomView";
import type { OturumOlaylari } from "../odaDurumu";

const ODA_ARACLARI = "mcp__phoenix__room_";

type Klasorsuz<T> = T extends { folder: string } ? Omit<T, "folder"> : never;

/** What the room is asked; the project's folder is added where it is sent. */
export type OdaIstegi = Klasorsuz<RoomRequest>;

/** Why nothing was done; `null` when it was. */
export type OdaSorunu = RoomRefusal | "ulasilamadi";
export type OdayaSor = (istek: OdaIstegi) => Promise<OdaSorunu | null>;

export async function odayiIste(
  cekirdek: Pick<Istemci, "istek">,
  folder: string,
  istek: OdaIstegi,
): Promise<RoomReply | null> {
  try {
    const request = { ...istek, folder } as RoomRequest;
    const cevap = await cekirdek.istek({ method: "room", params: { request } });
    if (cevap.type !== "room") {
      throw new TypeError(`the core answered a room request with ${cevap.type}`);
    }
    return cevap.reply;
  } catch (hata) {
    // Only what the core or the connection said; anything else is a fault of ours.
    if (hata instanceof IstekHatasi || hata instanceof BaglantiKoptu) {
      return null;
    }
    throw hata;
  }
}

/** The user's own name for an agent, or `null` for one that only has its CLI's. */
export function ozelAd({ agent, name }: RoomMember): string | null {
  return name.startsWith(AJAN_ADLARI[agent].ad) ? null : name;
}

export function liderUyesi({ leader, members }: RoomView): RoomMember | null {
  return members.find((uye) => uye.session_id === leader) ?? null;
}

/**
 * How often something has happened that can change a room. The core tells of
 * the sessions only, so a change of this number is the reason to look again.
 */
export function odaHareketi(olaylar: OturumOlaylari): number {
  let sayi = 0;
  for (const kayit of olaylar.values()) {
    const cagrilar = new Set<string>();
    for (const olay of kayit) {
      if (olay.type === "tool_started" && olay.tool.startsWith(ODA_ARACLARI)) {
        cagrilar.add(olay.tool_use_id);
      } else if (degistirirMi(olay, cagrilar)) {
        sayi += 1;
      }
    }
  }
  return sayi;
}

function degistirirMi(olay: Event, cagrilar: ReadonlySet<string>): boolean {
  switch (olay.type) {
    case "room_received":
    case "handoff_delivered":
    case "handoff_failed":
    case "session_started":
    case "agent_changed":
    case "session_ended":
      return true;
    case "tool_finished":
      return cagrilar.has(olay.tool_use_id);
    default:
      return false;
  }
}

/** The members an unfinished "@…" at the start of the message may mean. */
export function seslenilenler(metin: string, uyeler: readonly RoomMember[]): readonly RoomMember[] {
  const aranan = /^@(\S*)$/.exec(metin)?.[1];
  if (aranan === undefined) {
    return [];
  }
  const kucuk = (ad: string) => ad.toLocaleLowerCase("tr");
  return uyeler.filter((uye) => kucuk(uye.name).startsWith(kucuk(aranan)));
}
