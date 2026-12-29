import { useCallback, useEffect, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { PhoneRequest } from "../protokol/uretilen/PhoneRequest";
import type { PhoneState } from "../protokol/uretilen/PhoneState";

export interface TelefondaGoster {
  /** Whether the user can pick a chat for their phones: they may, and do not show every one. */
  secilir: boolean;
  gosterilen: (kimlik: string) => boolean;
  goster: (kimlik: string, goster: boolean) => Promise<void>;
}

/** Which chats the paired phones see. Looked up again whenever `sorulur` turns true. */
export function useTelefondaGoster(
  cekirdek: Pick<Istemci, "istek">,
  sorulur: boolean,
): TelefondaGoster {
  const [durum, setDurum] = useState<PhoneState | null>(null);

  const sor = useCallback(
    async (request: PhoneRequest) => {
      const cevap = await cekirdek.istek({ method: "phones", params: { request } });
      if (cevap.type === "phones" && cevap.reply.kind === "state") {
        setDurum(cevap.reply.state);
      }
    },
    [cekirdek],
  );

  useEffect(() => {
    if (sorulur) {
      sor({ do: "look" }).catch((hata: unknown) => {
        console.error("phoenix: the phones' chats are not known", hata);
      });
    }
  }, [sor, sorulur]);

  return {
    secilir: durum?.on === true && !durum.shows_all,
    gosterilen: (kimlik) => durum?.shown.includes(kimlik) ?? false,
    goster: (session_id, on) => sor({ do: "show", session_id, on }),
  };
}
