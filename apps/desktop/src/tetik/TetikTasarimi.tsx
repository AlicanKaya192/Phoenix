import { ORNEK_CEKIRDEK, ORNEK_KLASOR, SIMDI } from "./ornekTetikler";
import { Tetikleyiciler } from "./Tetikleyiciler";

/** The design's frames: the page, a hook being added, and the warning before the webhook. */
export function TetikTasarimi({ pencere }: { pencere?: "kanca" | "uyari" }) {
  return (
    <Tetikleyiciler
      cekirdek={ORNEK_CEKIRDEK}
      projeler={[ORNEK_KLASOR]}
      proje={ORNEK_KLASOR}
      onKlasorSec={async () => null}
      simdi={() => SIMDI}
      ilkPencere={pencere}
    />
  );
}
