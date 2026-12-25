import { useEffect, useRef } from "react";

/** The island and the main window are pages of one origin: what one stores, the other hears of. */
const ISTEK_KAYDI = "phoenix.ada.ac";

/** Asks the main window to open a session; `null` only brings the window forward. */
export function sohbetteAcmayiIste(oturum: string | null): void {
  if (oturum === null) {
    return;
  }
  try {
    // The time makes a second wish for the same session news.
    localStorage.setItem(ISTEK_KAYDI, JSON.stringify({ oturum, anMs: Date.now() }));
  } catch {
    // Without storage the window comes forward with whatever it showed.
  }
}

const KALDIRILAN_KAYDI = "phoenix.ada.kaldirilan";

/** Tells the main window that a session is off the list; nothing else would. */
export function kaldirildiginiBildir(oturum: string): void {
  try {
    localStorage.setItem(KALDIRILAN_KAYDI, JSON.stringify({ oturum, anMs: Date.now() }));
  } catch {
    // Without storage the list is right again when it is read the next time.
  }
}

/** In the main window: calls `yenile` when the island took a session off the list. */
export function useAdaninKaldirdigi(yenile: () => void): void {
  const yenileyen = useRef(yenile);
  useEffect(() => {
    yenileyen.current = yenile;
  });
  useEffect(() => {
    const dinle = (olay: StorageEvent) => {
      if (olay.key === KALDIRILAN_KAYDI && olay.newValue !== null) {
        yenileyen.current();
      }
    };
    window.addEventListener("storage", dinle);
    return () => window.removeEventListener("storage", dinle);
  }, []);
}

/** In the main window: calls `ac` for each session the island asks for. */
export function useAdadanAcilan(ac: (oturum: string) => void): void {
  const acan = useRef(ac);
  useEffect(() => {
    acan.current = ac;
  });
  useEffect(() => {
    const dinle = (olay: StorageEvent) => {
      if (olay.key !== ISTEK_KAYDI || olay.newValue === null) {
        return;
      }
      const istek: { oturum?: unknown } = JSON.parse(olay.newValue);
      if (typeof istek.oturum === "string") {
        acan.current(istek.oturum);
      }
    };
    window.addEventListener("storage", dinle);
    return () => window.removeEventListener("storage", dinle);
  }, []);
}
