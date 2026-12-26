import { useEffect, useState } from "react";
import type { Event } from "../protokol/uretilen/Event";
import type { Kabuk } from "../uygulama/kabuk";
import { useDiscordMetinleri } from "./metinler";

/**
 * The public id of the application registered with Discord, whose name and
 * picture the profile shows. Without one the setting is not offered.
 */
export const DISCORD_KIMLIGI: string | null = "1586468887380099165";

const KAYIT_ANAHTARI = "phoenix.discord";
const ACIK = "acik";

function kayitliMi(): boolean {
  try {
    return localStorage.getItem(KAYIT_ANAHTARI) === ACIK;
  } catch {
    // Storage can be turned off; nothing is shown then.
    return false;
  }
}

function kaydet(acik: boolean): void {
  try {
    if (acik) {
      localStorage.setItem(KAYIT_ANAHTARI, ACIK);
    } else {
      localStorage.removeItem(KAYIT_ANAHTARI);
    }
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

/** Whether the last thing heard of the session's turn is that it started. */
function turSuruyorMu(olaylar: readonly Event[]): boolean {
  for (let sira = olaylar.length - 1; sira >= 0; sira -= 1) {
    switch (olaylar[sira]?.type) {
      case "user_message":
      case "handoff_delivered":
      case "turn_continued":
        return true;
      case "turn_finished":
      case "agent_lost":
      case "session_ended":
        return false;
    }
  }
  return false;
}

export interface DiscordAyari {
  acik: boolean;
  onDegistir: (acik: boolean) => void;
}

/**
 * Keeps the Discord profile up to date while the user wants it there: how many
 * agents work and nothing about what they work on. Off until it is turned on;
 * `null` when there is no application to show it as.
 */
export function useDiscordDurumu(
  kabuk: Pick<Kabuk, "discordDurumu">,
  kimlik: string | null,
  olaylar: ReadonlyMap<string, readonly Event[]>,
): DiscordAyari | null {
  const m = useDiscordMetinleri();
  const [acik, setAcik] = useState(kayitliMi);
  const calisan = [...olaylar.values()].filter(turSuruyorMu).length;
  const metin = calisan > 0 ? m.calisan(calisan) : m.bosta;
  const gosterilen = acik ? metin : null;

  useEffect(() => {
    if (kimlik !== null) {
      kabuk
        .discordDurumu(gosterilen === null ? null : { client_id: kimlik, text: gosterilen })
        .catch((hata: unknown) => {
          console.error("phoenix: could not change the Discord status", hata);
        });
    }
  }, [kabuk, kimlik, gosterilen]);

  if (kimlik === null) {
    return null;
  }
  return {
    acik,
    onDegistir: (yeni) => {
      setAcik(yeni);
      kaydet(yeni);
    },
  };
}
