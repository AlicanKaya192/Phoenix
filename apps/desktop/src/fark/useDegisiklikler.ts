import { useEffect, useRef, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { ProjectChanges } from "../protokol/uretilen/ProjectChanges";

/** A burst of finished tools is answered with one look. */
const TOPLAMA_MS = 300;

export type Degisiklikler =
  | { durum: "okunuyor" }
  /** The folder is in no repository. */
  | { durum: "depoYok" }
  | { durum: "okunamadi" }
  | { durum: "hazir"; proje: ProjectChanges };

const OKUNUYOR: Degisiklikler = { durum: "okunuyor" };

/**
 * What changed in a folder, looked at again whenever `vesile` changes. What
 * was seen stays until the next answer; a late answer never replaces a newer
 * one.
 */
export function useDegisiklikler(
  cekirdek: Pick<Istemci, "istek">,
  klasor: string | null,
  vesile: unknown,
): Degisiklikler {
  const [bulunan, setBulunan] = useState<{ klasor: string | null; sonuc: Degisiklikler }>({
    klasor: null,
    sonuc: OKUNUYOR,
  });
  const ilkBakis = useRef<string | null>(null);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `vesile` is the reason to look again
  useEffect(() => {
    if (klasor === null) {
      return;
    }
    let gecerli = true;
    const bak = async () => {
      let sonuc: Degisiklikler;
      try {
        const cevap = await cekirdek.istek({
          method: "project_changes",
          params: { folder: klasor },
        });
        sonuc =
          cevap.type === "project_changes" && cevap.changes
            ? { durum: "hazir", proje: cevap.changes }
            : { durum: "depoYok" };
      } catch {
        sonuc = { durum: "okunamadi" };
      }
      if (gecerli) {
        setBulunan({ klasor, sonuc });
      }
    };
    const bekleme = setTimeout(bak, ilkBakis.current === klasor ? TOPLAMA_MS : 0);
    ilkBakis.current = klasor;
    return () => {
      gecerli = false;
      clearTimeout(bekleme);
    };
  }, [cekirdek, klasor, vesile]);

  return bulunan.klasor === klasor ? bulunan.sonuc : OKUNUYOR;
}
