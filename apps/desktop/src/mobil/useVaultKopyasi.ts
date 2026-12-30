import { useCallback, useEffect, useRef, useState } from "react";
import type { PhoneNote } from "../protokol/uretilen/PhoneNote";
import type { MobilKabuk } from "./kabuk";

/** What `Notes.kt` gives the page. */
interface TelefonNotlari {
  /** Has the user pick a folder; the answer comes as an event. */
  pick: () => void;
  /** Whether the note stands there now. */
  write: (path: string, text: string) => boolean;
}

declare global {
  interface Window {
    PhoenixNotes?: TelefonNotlari;
  }
}

const SECILDI = "phoenix-notes";

export interface VaultKopyasi {
  /** The shell can write into a folder of the phone. */
  yapilir: boolean;
  suruyor: boolean;
  biten: number;
  sonuc: { yazilan: number; kalan: number } | null;
  basla: (notlar: readonly PhoneNote[]) => void;
}

/** Copies the notes, one after another, into a folder the user picks. */
export function useVaultKopyasi(kabuk: MobilKabuk): VaultKopyasi {
  const [suruyor, setSuruyor] = useState(false);
  const [biten, setBiten] = useState(0);
  const [sonuc, setSonuc] = useState<VaultKopyasi["sonuc"]>(null);
  const bekleyen = useRef<readonly PhoneNote[]>([]);
  const birakildi = useRef(false);

  const kopyala = useCallback(
    async (notlar: readonly PhoneNote[]) => {
      setSuruyor(true);
      setBiten(0);
      let yazilan = 0;
      for (const [sira, { path }] of notlar.entries()) {
        if (birakildi.current) {
          return;
        }
        try {
          const cevap = await kabuk.cagir({ do: "vault_note", path });
          if (cevap.kind === "vault_note" && window.PhoenixNotes?.write(path, cevap.text)) {
            yazilan += 1;
          }
        } catch (hata) {
          console.warn("phoenix: a note was not copied", hata);
        }
        setBiten(sira + 1);
      }
      setSonuc({ yazilan, kalan: notlar.length - yazilan });
      setSuruyor(false);
    },
    [kabuk],
  );

  useEffect(() => {
    birakildi.current = false;
    const secildi = (olay: Event) => {
      const notlar = bekleyen.current;
      bekleyen.current = [];
      if ((olay as CustomEvent<{ picked: boolean }>).detail.picked && notlar.length > 0) {
        void kopyala(notlar);
      }
    };
    window.addEventListener(SECILDI, secildi);
    return () => {
      birakildi.current = true;
      window.removeEventListener(SECILDI, secildi);
    };
  }, [kopyala]);

  return {
    yapilir: window.PhoenixNotes !== undefined,
    suruyor,
    biten,
    sonuc,
    basla: (notlar) => {
      setSonuc(null);
      bekleyen.current = notlar;
      window.PhoenixNotes?.pick();
    },
  };
}
