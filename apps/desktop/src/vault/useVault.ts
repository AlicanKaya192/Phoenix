import { useCallback, useEffect, useRef, useState } from "react";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { VaultListing } from "../protokol/uretilen/VaultListing";
import type { VaultSettings } from "../protokol/uretilen/VaultSettings";

export type VaultCekirdegi = Pick<Istemci, "istek">;

/** The notes are files anyone may change, so the folder is looked at again this often. */
export const YENILEME_MS = 4_000;

export type ListeDurumu =
  | { durum: "yukleniyor" }
  | { durum: "hazir"; liste: VaultListing }
  | { durum: "kapali" }
  | { durum: "okunamadi" };

export interface Vault {
  notlar: ListeDurumu;
  ayar: VaultSettings | null;
  /** Looks at the folder now; what did not change keeps its place on the screen. */
  yenile: () => Promise<void>;
  ayariYaz: (ayar: VaultSettings) => Promise<void>;
}

/** What the core's refusal means for the whole vault; `null` when it is about one request. */
export function vaultSorunu(hata: unknown): ListeDurumu | null {
  if (!(hata instanceof IstekHatasi)) {
    return null;
  }
  if (hata.kod === "vault_off") {
    return { durum: "kapali" };
  }
  return hata.kod === "vault_unavailable" ? { durum: "okunamadi" } : null;
}

/** The vault's notes and settings, followed for as long as the screen is open. */
export function useVault(cekirdek: VaultCekirdegi): Vault {
  const [notlar, setNotlar] = useState<ListeDurumu>({ durum: "yukleniyor" });
  const [ayar, setAyar] = useState<VaultSettings | null>(null);
  const sonHali = useRef("");

  const yenile = useCallback(async () => {
    let yeni: ListeDurumu;
    try {
      const cevap = await cekirdek.istek({ method: "list_vault_notes" });
      if (cevap.type !== "vault_notes") {
        return;
      }
      yeni = { durum: "hazir", liste: cevap.listing };
    } catch (hata) {
      // Notes already on the screen stay through a passing trouble.
      const ilk = sonHali.current === "";
      const sorun = vaultSorunu(hata) ?? (ilk ? { durum: "okunamadi" as const } : null);
      if (!sorun) {
        return;
      }
      yeni = sorun;
    }
    const hali = JSON.stringify(yeni);
    if (hali !== sonHali.current) {
      sonHali.current = hali;
      setNotlar(yeni);
    }
  }, [cekirdek]);

  const ayariOku = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "get_vault_settings" });
    if (cevap.type === "vault_settings") {
      setAyar(cevap.settings);
    }
  }, [cekirdek]);

  const ayariYaz = useCallback(
    async (yeni: VaultSettings) => {
      await cekirdek.istek({ method: "set_vault_settings", params: { settings: yeni } });
      await ayariOku();
    },
    [cekirdek, ayariOku],
  );

  useEffect(() => {
    ayariOku().catch((hata: unknown) => {
      console.error("phoenix: the vault's settings could not be read", hata);
    });
    void yenile();
    const gorunurse = () => {
      if (!document.hidden) {
        void yenile();
      }
    };
    const sayac = setInterval(gorunurse, YENILEME_MS);
    window.addEventListener("focus", gorunurse);
    return () => {
      clearInterval(sayac);
      window.removeEventListener("focus", gorunurse);
    };
  }, [yenile, ayariOku]);

  return { notlar, ayar, yenile, ayariYaz };
}
