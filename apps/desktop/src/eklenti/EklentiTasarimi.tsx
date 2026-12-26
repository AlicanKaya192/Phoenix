import type { Plugin } from "../protokol/uretilen/Plugin";
import { EklentilerSayfasi } from "./EklentilerSayfasi";
import { ORNEK_CEKIRDEK, ORNEK_EKLENTILER, ORNEK_TEKLIF } from "./ornekEklentiler";

const PENCERELER = {
  kur: { tur: "kur", klasor: ORNEK_TEKLIF.folder, teklif: ORNEK_TEKLIF },
  ac: { tur: "ac", eklenti: ORNEK_EKLENTILER[1] as Plugin },
} as const;

/** The design's frames: the page, a plugin being installed, and the warning before one is switched on. */
export function EklentiTasarimi({ pencere }: { pencere?: keyof typeof PENCERELER }) {
  return (
    <EklentilerSayfasi
      cekirdek={ORNEK_CEKIRDEK}
      onKlasorSec={async () => null}
      onMcp={() => {}}
      ilkPencere={pencere && PENCERELER[pencere]}
    />
  );
}
