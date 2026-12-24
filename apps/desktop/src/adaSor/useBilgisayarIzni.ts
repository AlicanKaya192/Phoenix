import { useCallback, useEffect, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { ComputerUse } from "../protokol/uretilen/ComputerUse";
import type { PermissionConfig } from "../protokol/uretilen/PermissionConfig";

/** Whether agents may use the computer: the same setting the main window shows. */
export function useBilgisayarIzni(cekirdek: Pick<Istemci, "istek">, acik: boolean) {
  /** `null` until the core has told. */
  const [kip, setKip] = useState<ComputerUse | null>(null);

  const oku = useCallback(async (): Promise<PermissionConfig | null> => {
    const cevap = await cekirdek.istek({ method: "get_permission_settings" });
    if (cevap.type !== "permission_settings") {
      return null;
    }
    setKip(cevap.settings.computer);
    return cevap.settings;
  }, [cekirdek]);

  useEffect(() => {
    if (acik) {
      oku().catch((hata: unknown) => {
        console.error("phoenix: the island could not ask what agents may do", hata);
      });
    }
  }, [acik, oku]);

  /** Read right before, so that nothing chosen in the main window meanwhile is undone. */
  const sec = async (yeni: ComputerUse) => {
    const ayar = await oku();
    if (ayar) {
      await cekirdek.istek({
        method: "set_permission_settings",
        params: { settings: { ...ayar, computer: yeni } },
      });
      await oku();
    }
  };
  return { kip, sec };
}
