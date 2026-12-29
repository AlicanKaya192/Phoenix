import { useSyncExternalStore } from "react";

/** What `MainActivity.kt` gives the page. */
interface YerelAgIzni {
  isAllowed: () => boolean;
  /** Asks the user, or opens the phone's settings where Android asks no more. */
  ask: () => void;
}

declare global {
  interface Window {
    PhoenixNetwork?: YerelAgIzni;
  }
}

/** The shell says it whenever the app is in front again. */
const DEGISTI = "phoenix-network";

function izle(degisti: () => void): () => void {
  window.addEventListener(DEGISTI, degisti);
  return () => window.removeEventListener(DEGISTI, degisti);
}

/** Whether the app may reach the user's own network; Android asks for that from version 17 on. */
export function useYerelAg(): boolean {
  return useSyncExternalStore(izle, () => window.PhoenixNetwork?.isAllowed() ?? true);
}
